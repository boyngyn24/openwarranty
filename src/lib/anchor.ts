import { useCallback, useState } from 'react'
import { useAccount, usePublicClient, useSwitchChain, useWriteContract } from 'wagmi'
import { parseEventLogs, zeroAddress, type Hex, type PublicClient } from 'viem'
import { ARC_CHAIN_ID, REGISTRY_ABI, REGISTRY_ADDRESS } from '@/contracts/registry'
import { circleAnchor } from './circleSession'
import { useSession } from './session'
import { logActivity, type ActivityInput } from './activity'
import { eventTypeIndex, recomputeLocal } from './commitment'
import { readOnchainEvent } from './verify'
import type { AnchorState, LifecycleEvent, Product } from './types'

export type AnchorErrorKind = 'rejected' | 'funds' | 'wrongController' | 'sequence' | 'reverted' | 'network' | 'noContract' | 'expired' | 'walletParams' | 'unknown'

/**
 * A short, single-line reason taken from the raw error, for display next to a failed anchor. viem puts the
 * wallet's own wording in `details` / `cause`, so include it: "Invalid parameters" alone says nothing.
 */
export function errorDetail(e: unknown): string {
  const err = e as { shortMessage?: string; message?: string; details?: string; cause?: { message?: string; details?: string } }
  const head = err?.shortMessage ?? err?.message ?? ''
  const why = err?.cause?.details ?? err?.details ?? err?.cause?.message ?? ''
  const text = why && !head.includes(why) ? `${head} (${why})` : head
  return text.replace(/\s+/g, ' ').trim().slice(0, 260)
}

/** True when the wallet (or the RPC behind it) refused the transaction fields, not the user and not the contract. */
function isInvalidParams(e: unknown): boolean {
  // viem wraps the wallet's error two or three levels deep (ContractFunctionExecutionError > TransactionExecutionError > RPC error).
  let cur = e as { code?: number; name?: string; shortMessage?: string; message?: string; cause?: unknown } | undefined
  for (let depth = 0; cur && depth < 6; depth++) {
    if (cur.code === -32602 || cur.name === 'InvalidParamsRpcError') return true
    if (`${cur.shortMessage ?? ''} ${cur.message ?? ''}`.toLowerCase().includes('invalid parameters were provided')) return true
    cur = cur.cause as typeof cur
  }
  return false
}

export function classifyError(e: unknown): AnchorErrorKind {
  const err = e as { code?: number; message?: string; shortMessage?: string; cause?: { code?: number } }
  const msg = `${err?.shortMessage ?? ''} ${err?.message ?? ''}`.toLowerCase()
  if (err?.code === 155104 || msg.includes('expired')) return 'expired'
  if (isInvalidParams(e)) return 'walletParams'
  if (err?.code === 4001 || err?.cause?.code === 4001 || msg.includes('user rejected') || msg.includes('user denied') || msg.includes('cancel')) return 'rejected'
  if (msg.includes('unauthorizedcontroller')) return 'wrongController'
  if (msg.includes('insufficient funds') || msg.includes('exceeds balance') || msg.includes('insufficient balance')) return 'funds'
  if (msg.includes('revert') || msg.includes('terminal state') || msg.includes('transaction failed') || msg.includes('transaction denied')) return 'reverted'
  if (msg.includes('network') || msg.includes('timeout') || msg.includes('fetch')) return 'network'
  return 'unknown'
}

/** Events currently being submitted from this tab, so a stale PENDING row can be told apart from a live one. */
const inFlight = new Set<string>()

/** 25 gwei: above the 20 gwei floor of Arc's mempool, near what the network quotes. */
const FEE_FLOOR = 25_000_000_000n

type Diagnosis = { kind: 'adopt'; anchoredAt: number } | { kind: AnchorErrorKind; detail: string }

/**
 * A rejected simulation often carries no revert data. Ask the registry directly why: the event may already be
 * on chain (then the local FAILED row is simply stale), another wallet may control the product, or earlier
 * events may be missing so the version does not follow.
 */
async function diagnose(client: PublicClient, product: Product, ev: LifecycleEvent, me: string): Promise<Diagnosis | undefined> {
  const registry = REGISTRY_ADDRESS
  if (!registry) return undefined
  const stored = await readOnchainEvent(client, ev.eventKey as Hex)
  if (stored) {
    if (stored.commitment.toLowerCase() === ev.commitment.toLowerCase()) return { kind: 'adopt', anchoredAt: stored.anchoredAt * 1000 }
    return { kind: 'reverted', detail: 'event key already used by different content' }
  }
  const productKey = product.productKey as Hex
  const [controller, count] = await Promise.all([
    client.readContract({ address: registry, abi: REGISTRY_ABI, functionName: 'controllerOf', args: [productKey] }),
    client.readContract({ address: registry, abi: REGISTRY_ABI, functionName: 'eventCountOf', args: [productKey] }),
  ])
  if (controller !== zeroAddress && controller.toLowerCase() !== me.toLowerCase()) return { kind: 'wrongController', detail: controller }
  if (Number(count) + 1 !== ev.version) return { kind: 'sequence', detail: `chain has ${count} event(s), this is #${ev.version}` }
  return undefined
}

/** The registry already holds this event with the same content: mark the local row confirmed. */
export function confirmFromChain(update: UpdateProduct, productId: string, ev: LifecycleEvent, anchoredAtMs?: number) {
  if (ev.anchor.status === 'CONFIRMED') return
  patchAnchor(update, productId, ev.eventKey, { status: 'CONFIRMED', txHash: ev.anchor.txHash, anchoredAt: anchoredAtMs })
}

type UpdateProduct = (id: string, fn: (p: Product) => Product) => void

function patchAnchor(update: UpdateProduct, productId: string, eventKey: string, patch: AnchorState) {
  update(productId, (p) => ({
    ...p,
    events: p.events.map((e) => (e.eventKey === eventKey ? { ...e, anchor: patch } : e)),
  }))
}

export interface AnchorOutcome {
  ok: boolean
  kind?: AnchorErrorKind
  detail?: string
}

export function useAnchor(update: UpdateProduct) {
  const { chainId } = useAccount()
  const { address, kind } = useSession()
  const [stage, setStage] = useState<'pin' | 'sending' | null>(null)
  const { switchChainAsync } = useSwitchChain()
  const { writeContractAsync } = useWriteContract()
  const client = usePublicClient({ chainId: ARC_CHAIN_ID })

  const anchorOne = useCallback(
    async (product: Product, ev: LifecycleEvent): Promise<AnchorOutcome> => {
      const registry = REGISTRY_ADDRESS
      if (!registry) return { ok: false, kind: 'noContract' }
      if (!address || !client) return { ok: false, kind: 'unknown' }
      const key = ev.eventKey
      inFlight.add(key)
      const prior = ev.anchor
      const note = (kind: ActivityInput['kind'], extra: Partial<ActivityInput> = {}) =>
        logActivity(address, { kind, productId: product.id, productName: product.core.name, eventType: ev.type, ...extra })
      try {
        if (kind === 'evm' && chainId !== ARC_CHAIN_ID) await switchChainAsync({ chainId: ARC_CHAIN_ID })
        const args = [
          product.productKey as Hex,
          ev.eventKey as Hex,
          ev.commitment as Hex,
          ev.prevEventKey as Hex,
          ev.version,
          eventTypeIndex(ev.type),
        ] as const
        // Fee and gas lookups do not depend on the simulation, so they run beside it instead of after it.
        const prep =
          kind === 'circle'
            ? undefined
            : Promise.all([
                client.estimateFeesPerGas().catch(() => undefined),
                client.estimateContractGas({ address: registry, abi: REGISTRY_ABI, functionName: 'anchorEvent', args, account: address }).catch(() => undefined),
              ])
        prep?.catch(() => undefined)
        try {
          await client.simulateContract({
            address: registry,
            abi: REGISTRY_ABI,
            functionName: 'anchorEvent',
            args,
            account: address,
          })
        } catch (simErr) {
          const d = await diagnose(client, product, ev, address).catch(() => undefined)
          if (d?.kind === 'adopt') {
            patchAnchor(update, product.id, key, { status: 'CONFIRMED', anchoredAt: d.anchoredAt })
            note('anchor_confirmed', { detail: 'on-chain' })
            return { ok: true }
          }
          if (d) {
            patchAnchor(update, product.id, key, { status: 'FAILED', error: d.kind, detail: d.detail })
            note('anchor_failed', { detail: d.kind })
            return { ok: false, kind: d.kind, detail: d.detail }
          }
          throw simErr
        }
        patchAnchor(update, product.id, key, { status: 'PENDING' })
        let hash: Hex
        if (kind === 'circle') {
          // Google wallet: Circle builds the transaction, the user approves with their PIN, gas is sponsored.
          hash = (await circleAnchor(
            {
              productKey: product.productKey,
              eventKey: ev.eventKey,
              commitment: ev.commitment,
              prevEventKey: ev.prevEventKey,
              version: ev.version,
              eventType: eventTypeIndex(ev.type),
            },
            setStage,
          )) as Hex
        } else {
          // Arc's mempool rejects a maxFeePerGas under 20 gwei. Some wallets estimate lower, so set it explicitly.
          const [est, estimatedGas] = (await prep) ?? [undefined, undefined]
          const maxFeePerGas = est?.maxFeePerGas && est.maxFeePerGas > FEE_FLOOR ? est.maxFeePerGas : FEE_FLOOR
          const maxPriorityFeePerGas = est?.maxPriorityFeePerGas && est.maxPriorityFeePerGas < maxFeePerGas ? est.maxPriorityFeePerGas : 1_000_000_000n
          // Fixing the gas limit here means the wallet does not have to estimate it through its own saved RPC.
          const gas = estimatedGas ? (estimatedGas * 13n) / 10n : undefined
          const base = { address: registry, abi: REGISTRY_ABI, functionName: 'anchorEvent', args, chainId: ARC_CHAIN_ID, ...(gas ? { gas } : {}) } as const

          // Some wallets (MetaMask with a stale saved Arc network) reject EIP-1559 fields with "Invalid parameters".
          // Arc accepts all three shapes, so on that exact error try the next one instead of failing the anchor.
          const attempts: Array<() => Promise<Hex>> = [
            () => writeContractAsync({ ...base, maxFeePerGas, maxPriorityFeePerGas }),
            async () => {
              const price = await client.getGasPrice().catch(() => FEE_FLOOR)
              return writeContractAsync({ ...base, gasPrice: price > FEE_FLOOR ? price : FEE_FLOOR })
            },
            () => writeContractAsync(base),
          ]
          let sent: Hex | undefined
          let lastErr: unknown
          for (const send of attempts) {
            try {
              sent = await send()
              break
            } catch (err) {
              lastErr = err
              if (!isInvalidParams(err)) throw err
            }
          }
          if (!sent) throw lastErr
          hash = sent
        }
        patchAnchor(update, product.id, key, { status: 'PENDING', txHash: hash })
        note('anchor_submitted', { txHash: hash })
        const receipt = await client.waitForTransactionReceipt({ hash })
        if (receipt.status !== 'success') {
          patchAnchor(update, product.id, key, { status: 'FAILED', txHash: hash, error: 'reverted' })
          note('anchor_failed', { txHash: hash, detail: 'reverted' })
          return { ok: false, kind: 'reverted' }
        }
        const logs = parseEventLogs({ abi: REGISTRY_ABI, eventName: 'EventAnchored', logs: receipt.logs }).filter(
          (l) =>
            l.address.toLowerCase() === registry.toLowerCase() &&
            l.args.eventKey.toLowerCase() === ev.eventKey.toLowerCase() &&
            l.args.commitment.toLowerCase() === ev.commitment.toLowerCase(),
        )
        if (logs.length === 0) {
          patchAnchor(update, product.id, key, { status: 'FAILED', txHash: hash, error: 'no-log' })
          note('anchor_failed', { txHash: hash, detail: 'no-log' })
          return { ok: false, kind: 'reverted', detail: 'no-log' }
        }
        patchAnchor(update, product.id, key, {
          status: 'CONFIRMED',
          txHash: hash,
          blockNumber: receipt.blockNumber.toString(),
          anchoredAt: Number(logs[0].args.timestamp) * 1000,
        })
        note('anchor_confirmed', { txHash: hash, detail: receipt.blockNumber.toString() })
        return { ok: true }
      } catch (e) {
        const kind = classifyError(e)
        if (kind === 'rejected') {
          patchAnchor(update, product.id, key, prior.status === 'PENDING' ? { status: 'LOCAL' } : prior)
          note('anchor_cancelled')
        } else {
          // The transaction can land even when reading its status failed (a dropped poll, a closed tab):
          // if the registry already holds this exact event, it is anchored, not failed.
          const onchain = client ? await readOnchainEvent(client, ev.eventKey as Hex).catch(() => null) : null
          if (onchain && onchain.commitment.toLowerCase() === recomputeLocal(ev).toLowerCase()) {
            patchAnchor(update, product.id, key, { status: 'CONFIRMED', anchoredAt: onchain.anchoredAt * 1000 })
            note('anchor_confirmed', { detail: 'on-chain' })
            return { ok: true }
          }
          patchAnchor(update, product.id, key, { status: 'FAILED', error: kind, detail: errorDetail(e) })
          note('anchor_failed', { detail: kind })
        }
        return { ok: false, kind }
      } finally {
        setStage(null)
        inFlight.delete(key)
      }
    },
    [address, chainId, client, kind, switchChainAsync, update, writeContractAsync],
  )

  /** Anchors every not-yet-confirmed event in order. Stops at the first failure. */
  const anchorAll = useCallback(
    async (product: Product): Promise<AnchorOutcome & { done: number }> => {
      let done = 0
      let current = product
      for (const ev of product.events) {
        if (ev.anchor.status === 'CONFIRMED') continue
        const latest = current.events.find((e) => e.eventKey === ev.eventKey) ?? ev
        const r = await anchorOne(current, latest)
        if (!r.ok) return { ...r, done }
        done++
        current = {
          ...current,
          events: current.events.map((e) => (e.eventKey === ev.eventKey ? { ...e, anchor: { status: 'CONFIRMED' } } : e)),
        }
      }
      return { ok: true, done }
    },
    [anchorOne],
  )

  /** Resolves PENDING rows left behind by a closed tab or a reload. */
  const reconcile = useCallback(
    async (product: Product) => {
      const registry = REGISTRY_ADDRESS
      if (!client || !registry) return
      for (const ev of product.events) {
        if (ev.anchor.status !== 'PENDING' || inFlight.has(ev.eventKey)) continue
        if (!ev.anchor.txHash) {
          patchAnchor(update, product.id, ev.eventKey, { status: 'LOCAL' })
          continue
        }
        try {
          const receipt = await client.getTransactionReceipt({ hash: ev.anchor.txHash as Hex })
          if (receipt.status !== 'success') {
            patchAnchor(update, product.id, ev.eventKey, { status: 'FAILED', txHash: ev.anchor.txHash, error: 'reverted' })
            continue
          }
          const ok = parseEventLogs({ abi: REGISTRY_ABI, eventName: 'EventAnchored', logs: receipt.logs }).find(
            (l) =>
              l.address.toLowerCase() === registry.toLowerCase() &&
              l.args.eventKey.toLowerCase() === ev.eventKey.toLowerCase() &&
              l.args.commitment.toLowerCase() === ev.commitment.toLowerCase(),
          )
          if (ok) {
            logActivity(address, {
              kind: 'anchor_confirmed',
              productId: product.id,
              productName: product.core.name,
              eventType: ev.type,
              txHash: ev.anchor.txHash,
              detail: receipt.blockNumber.toString(),
            })
            patchAnchor(update, product.id, ev.eventKey, {
              status: 'CONFIRMED',
              txHash: ev.anchor.txHash,
              blockNumber: receipt.blockNumber.toString(),
              anchoredAt: Number(ok.args.timestamp) * 1000,
            })
          } else {
            patchAnchor(update, product.id, ev.eventKey, { status: 'FAILED', txHash: ev.anchor.txHash, error: 'no-log' })
          }
        } catch {
          // receipt not available yet: leave PENDING
        }
      }
    },
    [address, client, update],
  )

  return {
    anchorOne,
    anchorAll,
    reconcile,
    stage,
    ready: Boolean(REGISTRY_ADDRESS),
    connected: Boolean(address),
    onArc: kind === 'circle' || chainId === ARC_CHAIN_ID,
  }
}
