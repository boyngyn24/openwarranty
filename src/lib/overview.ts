import type { AnchorStatus, Product } from './types'
import { warrantyStatus, type WarrantyStatus } from './warranty'

export const DAY = 24 * 3600 * 1000
export const WEEK = 7 * DAY

/** Monday 00:00 of the week that holds `ts`, in local time. */
export function weekStart(ts: number): number {
  const d = new Date(ts)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime()
}

export interface WeekBucket {
  start: number
  counts: Record<AnchorStatus, number>
  total: number
}

/** Lifecycle events grouped by the week they were recorded, oldest first, split by their anchor status now. */
export function weeklyBuckets(products: Product[], weeks: number, now: number): WeekBucket[] {
  const first = weekStart(now) - (weeks - 1) * WEEK
  const out: WeekBucket[] = Array.from({ length: weeks }, (_, i) => ({
    start: first + i * WEEK,
    counts: { LOCAL: 0, PENDING: 0, CONFIRMED: 0, FAILED: 0 },
    total: 0,
  }))
  for (const e of products.flatMap((p) => p.events)) {
    const i = Math.floor((e.createdAt - first) / WEEK)
    if (i < 0 || i >= weeks) continue
    out[i].counts[e.anchor.status] += 1
    out[i].total += 1
  }
  return out
}

export interface ExpiryPick {
  product: Product
  status: WarrantyStatus
  /** 0 at the warranty start, 1 at the end. */
  progress: number
  start: number
  end: number
}

const parse = (d: string | undefined): number | null => {
  if (!d) return null
  const t = new Date(`${d}T00:00:00`).getTime()
  return Number.isFinite(t) ? t : null
}

/** The warranty that ends next. If none is still running, the one that ended most recently. */
export function nextToExpire(products: Product[], now: number): ExpiryPick | null {
  const live = products.filter((p) => !p.archived && p.warranty?.end)
  const rows = live
    .map((p) => {
      const end = parse(p.warranty?.end)
      const start = parse(p.warranty?.start) ?? parse(p.purchase?.date) ?? (end ? end - 365 * DAY : null)
      return end && start ? { product: p, end, start, status: warrantyStatus(p, now) } : null
    })
    .filter((r): r is NonNullable<typeof r> => r !== null)
  if (rows.length === 0) return null
  const upcoming = rows.filter((r) => r.end >= now).sort((a, b) => a.end - b.end)
  const pick = upcoming[0] ?? rows.sort((a, b) => b.end - a.end)[0]
  const span = Math.max(1, pick.end - pick.start)
  return { ...pick, progress: Math.min(1, Math.max(0, (now - pick.start) / span)) }
}

/** yyyy-mm-dd for a local timestamp (toISOString would shift the day for time zones ahead of UTC). */
export function localIso(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
