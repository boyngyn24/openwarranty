import { keccak256, toHex, type Hex, type PublicClient } from 'viem'
import { ARC_RPC_URLS } from './arcRpc'
import { ARC_CHAIN_ID, REGISTRY_ABI, REGISTRY_ADDRESS, REGISTRY_DEPLOY_BLOCK } from '@/contracts/registry'
import { requireChain } from '@/onchain-facts'
import { apiUrl } from './api'
import { errorDetail } from './anchor'

export type Level = 'ok' | 'warn' | 'fail'
export interface Check {
  id: string
  level: Level
  detail: string
}

export interface DiagInput {
  client: PublicClient
  address?: Hex
  kind: 'evm' | 'circle' | null
  walletChainId?: number
}

const T = <V,>(p: Promise<V>, ms: number): Promise<V> =>
  Promise.race([p, new Promise<V>((_, rej) => setTimeout(() => rej(new Error(`timeout after ${ms / 1000}s`)), ms))])

async function rpc(url: string, method: string): Promise<string> {
  const res = await T(fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: [] }) }), 7000)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const j = (await res.json()) as { result?: string; error?: { message?: string } }
  if (!j.result) throw new Error(j.error?.message ?? 'no result')
  return j.result
}

/** Every step an anchor depends on, each with a plain result. Nothing here sends a transaction. */
export async function runDiagnostics({ client, address, kind, walletChainId }: DiagInput): Promise<Check[]> {
  const out: Check[] = []

  // 1. the RPC providers
  const rows = await Promise.all(
    ARC_RPC_URLS.map(async (url) => {
      const t0 = Date.now()
      try {
        const [id, block] = await Promise.all([rpc(url, 'eth_chainId'), rpc(url, 'eth_blockNumber')])
        const right = parseInt(id, 16) === ARC_CHAIN_ID
        return { host: new URL(url).host, ok: right, text: right ? `block ${parseInt(block, 16)}, ${Date.now() - t0} ms` : `wrong chain ${parseInt(id, 16)}` }
      } catch (e) {
        return { host: new URL(url).host, ok: false, text: (e as Error).message }
      }
    }),
  )
  const up = rows.filter((r) => r.ok).length
  out.push({ id: 'rpc', level: up === 0 ? 'fail' : rows[0].ok ? 'ok' : 'warn', detail: rows.map((r) => `${r.ok ? 'ok' : 'down'} ${r.host} (${r.text})`).join('; ') })

  // 2. the registry
  if (!REGISTRY_ADDRESS) out.push({ id: 'registry', level: 'fail', detail: 'VITE_REGISTRY_ADDRESS is not set in this build' })
  else {
    try {
      const code = await T(client.getCode({ address: REGISTRY_ADDRESS }), 8000)
      out.push({ id: 'registry', level: code && code !== '0x' ? 'ok' : 'fail', detail: code && code !== '0x' ? REGISTRY_ADDRESS : `no contract code at ${REGISTRY_ADDRESS}` })
    } catch (e) {
      out.push({ id: 'registry', level: 'fail', detail: errorDetail(e) })
    }
  }

  // 3. the wallet
  if (!address || !kind) out.push({ id: 'wallet', level: 'warn', detail: 'not signed in' })
  else if (kind === 'circle') out.push({ id: 'wallet', level: 'ok', detail: `Google wallet ${address}; fees are sponsored` })
  else {
    const onArc = walletChainId === ARC_CHAIN_ID
    out.push({ id: 'wallet', level: onArc ? 'ok' : 'warn', detail: `${address}; wallet network ${walletChainId ?? 'unknown'}${onArc ? '' : ` (needs ${ARC_CHAIN_ID}; the app asks the wallet to switch)`}` })
    try {
      const bal = await T(client.getBalance({ address }), 8000)
      const usdc = Number(bal) / 1e18
      out.push({ id: 'balance', level: usdc >= 0.02 ? 'ok' : 'fail', detail: `${usdc.toFixed(4)} USDC for fees (an anchor costs about 0.006 USDC)` })
    } catch (e) {
      out.push({ id: 'balance', level: 'fail', detail: errorDetail(e) })
    }
  }

  // 4. fees
  try {
    const f = await T(client.estimateFeesPerGas(), 8000)
    const gwei = Number(f.maxFeePerGas ?? 0n) / 1e9
    out.push({ id: 'fees', level: gwei >= 20 ? 'ok' : 'warn', detail: `network quotes ${gwei.toFixed(1)} gwei; Arc's mempool needs at least 20` })
  } catch (e) {
    out.push({ id: 'fees', level: 'warn', detail: errorDetail(e) })
  }

  // 5. a dry run of the real call, for a throwaway product that cannot collide with anything
  if (address && REGISTRY_ADDRESS) {
    const stamp = `${address}-${Date.now()}`
    try {
      await T(
        client.simulateContract({
          address: REGISTRY_ADDRESS,
          abi: REGISTRY_ABI,
          functionName: 'anchorEvent',
          args: [keccak256(toHex(`p-${stamp}`)), keccak256(toHex(`e-${stamp}`)), keccak256(toHex(`c-${stamp}`)), `0x${'00'.repeat(32)}`, 1, 0],
          account: address,
        }),
        10_000,
      )
      out.push({ id: 'dryrun', level: 'ok', detail: 'anchorEvent would succeed for a new product' })
    } catch (e) {
      out.push({ id: 'dryrun', level: 'fail', detail: errorDetail(e) })
    }
  }

  // 6. the backend
  try {
    const res = await T(fetch(apiUrl('/health')), 8000)
    out.push({ id: 'backend', level: res.ok ? 'ok' : 'fail', detail: `${apiUrl('/health')} -> HTTP ${res.status}` })
  } catch (e) {
    out.push({ id: 'backend', level: 'fail', detail: `${apiUrl('/health')}: ${(e as Error).message}` })
  }

  // 7. the explorer that feeds the public numbers
  try {
    const base = requireChain(ARC_CHAIN_ID).explorerBase
    const res = await T(fetch(`${base}/api?module=logs&action=getLogs&fromBlock=${REGISTRY_DEPLOY_BLOCK}&toBlock=${REGISTRY_DEPLOY_BLOCK}&address=${REGISTRY_ADDRESS}`), 8000)
    out.push({ id: 'explorer', level: res.ok ? 'ok' : 'warn', detail: `${base} -> HTTP ${res.status}` })
  } catch (e) {
    out.push({ id: 'explorer', level: 'warn', detail: errorDetail(e) })
  }
  return out
}
