import { useCallback, useEffect, useState } from 'react'
import { decodeEventLog, type Hex } from 'viem'
import { ARC_CHAIN_ID, REGISTRY_ABI, REGISTRY_ADDRESS, REGISTRY_DEPLOY_BLOCK } from '@/contracts/registry'
import { requireChain } from '@/onchain-facts'
import { EVENT_TYPES } from './types'

/** One anchored event as the registry emitted it. Everything here is already public on Arc. */
export interface AnchorLog {
  txHash: string
  block: number
  logIndex: number
  productKey: string
  eventKey: string
  controller: string
  eventType: number
  version: number
  timestamp: number // seconds
}

export interface ChainStats {
  total: number
  products: number
  wallets: number
  byType: number[]
  perDay: { day: string; count: number }[]
  topWallets: { address: string; count: number }[]
  recent: AnchorLog[]
  firstAt?: number
  lastAt?: number
  /** highest block the answer covers, and when it was read */
  throughBlock: number
  fetchedAt: number
}

const DAYS = 30
const PAGE = 1000 // the explorer returns at most this many logs per call

interface RawLog {
  blockNumber: string
  data: string
  logIndex: string
  topics: string[]
  transactionHash: string
}

async function page(fromBlock: number): Promise<RawLog[]> {
  const base = requireChain(ARC_CHAIN_ID).explorerBase
  const url = `${base}/api?module=logs&action=getLogs&fromBlock=${fromBlock}&toBlock=latest&address=${REGISTRY_ADDRESS}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`explorer ${res.status}`)
  const j = (await res.json()) as { status?: string; message?: string; result?: RawLog[] | string }
  if (Array.isArray(j.result)) return j.result
  if (j.message === 'No logs found') return []
  throw new Error(typeof j.result === 'string' ? j.result : (j.message ?? 'explorer error'))
}

/** Reads every EventAnchored log since the deployment block, a page at a time. */
export async function fetchAnchorLogs(): Promise<AnchorLog[]> {
  if (!REGISTRY_ADDRESS) return []
  const seen = new Set<string>()
  const out: AnchorLog[] = []
  let from = REGISTRY_DEPLOY_BLOCK
  for (let guard = 0; guard < 200; guard++) {
    const logs = await page(from)
    let lastBlock = from
    for (const l of logs) {
      const block = Number(BigInt(l.blockNumber))
      lastBlock = Math.max(lastBlock, block)
      const key = `${l.transactionHash}:${l.logIndex}`
      if (seen.has(key)) continue
      seen.add(key)
      try {
        const d = decodeEventLog({ abi: REGISTRY_ABI, data: l.data as Hex, topics: l.topics as [Hex, ...Hex[]] })
        if (d.eventName !== 'EventAnchored') continue
        out.push({
          txHash: l.transactionHash,
          block,
          logIndex: Number(BigInt(l.logIndex)),
          productKey: d.args.productKey,
          eventKey: d.args.eventKey,
          controller: d.args.controller,
          eventType: Number(d.args.eventType),
          version: Number(d.args.version),
          timestamp: Number(d.args.timestamp),
        })
      } catch {
        // not an event of this registry: skip
      }
    }
    if (logs.length < PAGE) break
    from = lastBlock // the next page starts in the same block: the dedupe set drops the overlap
  }
  return out.sort((a, b) => a.block - b.block || a.logIndex - b.logIndex)
}

const localDay = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Pure aggregation, so it can be tested without a network. */
export function summarize(logs: AnchorLog[], now: number, throughBlock = 0): ChainStats {
  const products = new Set<string>()
  const wallets = new Map<string, number>()
  const byType = EVENT_TYPES.map(() => 0)
  const days = new Map<string, number>()
  for (let i = DAYS - 1; i >= 0; i--) days.set(localDay(now - i * 86_400_000), 0)
  for (const l of logs) {
    products.add(l.productKey)
    const w = l.controller.toLowerCase()
    wallets.set(w, (wallets.get(w) ?? 0) + 1)
    if (byType[l.eventType] !== undefined) byType[l.eventType]++
    const k = localDay(l.timestamp * 1000)
    if (days.has(k)) days.set(k, (days.get(k) ?? 0) + 1)
  }
  return {
    total: logs.length,
    products: products.size,
    wallets: wallets.size,
    byType,
    perDay: [...days].map(([day, count]) => ({ day, count })),
    topWallets: [...wallets].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([address, count]) => ({ address, count })),
    recent: [...logs].reverse().slice(0, 8),
    firstAt: logs[0]?.timestamp,
    lastAt: logs[logs.length - 1]?.timestamp,
    throughBlock: throughBlock || (logs[logs.length - 1]?.block ?? REGISTRY_DEPLOY_BLOCK),
    fetchedAt: now,
  }
}

const TTL = 60_000
let cache: { at: number; stats: ChainStats } | null = null
/** The public logs behind the numbers, kept in memory only (never stored), so one wallet's share can be answered. */
let loadedLogs: AnchorLog[] | null = null
let inflight: Promise<ChainStats> | null = null
const listeners = new Set<() => void>()

/** Shared by every panel on the page, cached for a minute. */
export function loadChainStats(force = false): Promise<ChainStats> {
  if (!force && cache && Date.now() - cache.at < TTL) return Promise.resolve(cache.stats)
  inflight ??= fetchAnchorLogs()
    .then((logs) => {
      const now = Date.now()
      loadedLogs = logs
      const stats = summarize(logs, now)
      cache = { at: now, stats }
      persist(stats)
      listeners.forEach((l) => l())
      return stats
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}

export interface MyChainStats {
  count: number
  products: number
  /** events per event type index */
  byType: number[]
  firstAt?: number
  lastAt?: number
}

/** What one wallet has anchored on the registry. Null until the public logs have loaded. */
export function myChainStats(address: string | undefined): MyChainStats | null {
  if (!address || !loadedLogs) return null
  const a = address.toLowerCase()
  const mine = loadedLogs.filter((l) => l.controller.toLowerCase() === a)
  const byType = EVENT_TYPES.map(() => 0)
  for (const l of mine) if (byType[l.eventType] !== undefined) byType[l.eventType]++
  return {
    count: mine.length,
    products: new Set(mine.map((l) => l.productKey)).size,
    byType,
    firstAt: mine[0]?.timestamp,
    lastAt: mine[mine.length - 1]?.timestamp,
  }
}

const STORE_KEY = 'openwarranty:chainstats:v1'
let stored: ChainStats | null | undefined

/** The last result of an earlier visit: shown at once while the fresh numbers load, never treated as current. */
function storedStats(): ChainStats | null {
  if (stored !== undefined) return stored
  stored = null
  try {
    const v = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null') as ChainStats | null
    if (v && typeof v.total === 'number' && Array.isArray(v.byType) && Array.isArray(v.perDay) && Array.isArray(v.recent)) stored = v
  } catch {
    stored = null
  }
  return stored
}

function persist(stats: ChainStats) {
  stored = stats
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(stats))
  } catch {
    // storage full or unavailable: the in-memory copy still serves this visit
  }
}

export function cachedChainStats(): ChainStats | null {
  return cache?.stats ?? storedStats()
}

export interface ChainStatsState {
  stats: ChainStats | null
  loading: boolean
  error: boolean
  refresh: () => void
}

export function useChainStats(): ChainStatsState {
  const [stats, setStats] = useState<ChainStats | null>(() => cachedChainStats())
  const [loading, setLoading] = useState(() => !cachedChainStats())
  const [error, setError] = useState(false)

  useEffect(() => {
    let alive = true
    loadChainStats(false)
      .then((s) => alive && setStats(s))
      .catch(() => alive && setError(true))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [])

  const refresh = useCallback(() => {
    setLoading(true)
    setError(false)
    loadChainStats(true)
      .then(setStats)
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [])

  return { stats, loading, error, refresh }
}
