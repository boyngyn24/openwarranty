import { useCallback, useState } from 'react'
import { useAccount, usePublicClient, useSwitchChain, useWriteContract } from 'wagmi'
import { parseEventLogs, type Hex } from 'viem'
import { ARC_CHAIN_ID, REGISTRY_ABI, REGISTRY_ADDRESS } from '@/contracts/registry'
import { circleAnchor } from './circleSession'
import { useSession } from './session'
import { logActivity, type ActivityInput } from './activity'
import { eventTypeIndex } from './commitment'
import type { AnchorState, LifecycleEvent, Product } from './types'

export type AnchorErrorKind = 'rejected' | 'funds' | 'wrongController' | 'reverted' | 'network' | 'noContract' | 'expired' | 'unknown'

/** A short, single-line reason taken from the raw error, for display next to a failed anchor. */
export function errorDetail(e: unknown): string {
  const err = e as { shortMessage?: string; message?: string }
  return (err?.shortMessage ?? err?.message ?? '').replace(/\s+/g, ' ').trim().slice(0, 220)
}

export function classifyError(e: unknown): AnchorErrorKind {
  const err = e as { code?: number; message?: string; shortMessage?: string; cause?: { code?: number } }
  const msg = `${err?.shortMessage ?? ''} ${err?.message ?? ''}`.toLowerCase()
  if (err?.code === 155104 || msg.includes('expired')) return 'expired'
  if (err?.code === 4001 || err?.cause?.code === 4001 || msg.includes('user rejected') || msg.includes('user denied') || msg.includes('cancel')) return 'rejected'
  if (msg.includes('unauthorizedcontroller')) return 'wrongController'
  if (msg.includes('insufficient funds') || msg.includes('exceeds balance') || msg.includes('insufficient balance')) return 'funds'
  if (msg.includes('revert') || msg.includes('terminal state') || msg.includes('transaction failed') || msg.includes('transaction denied')) return 'reverted'
  if (msg.includes('network') || msg.includes('timeout') || msg.includes('fetch')) return 'network'
  return 'unknown'
}

/** Events currently being submitted from this tab, so a stale PENDING row can be told apart from a live one. */
const inFlight = new Set<string>()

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
        await client.simulateContract({
          address: registry,
          abi: REGISTRY_ABI,
          functionName: 'anchorEvent',
          args,
          account: address,
        })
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
          hash = await writeContractAsync({
            address: registry,
            abi: REGISTRY_ABI,
            functionName: 'anchorEvent',
            args,
            chainId: ARC_CHAIN_ID,
          })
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
