import type { Product, WarrantyStatusKind } from './types'

const DAY = 24 * 60 * 60 * 1000

export function parseDate(d: string): number | null {
  if (!d) return null
  const t = Date.parse(`${d}T00:00:00`)
  return Number.isNaN(t) ? null : t
}

export function daysUntil(dateStr: string, now = Date.now()): number | null {
  const t = parseDate(dateStr)
  if (t === null) return null
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  return Math.round((t - today.getTime()) / DAY)
}

export interface WarrantyStatus {
  kind: WarrantyStatusKind
  daysLeft: number | null
}

export function warrantyStatus(product: Product, now = Date.now()): WarrantyStatus {
  const w = product.warranty
  if (!w || !w.end) return { kind: 'none', daysLeft: null }
  const left = daysUntil(w.end, now)
  if (left === null) return { kind: 'none', daysLeft: null }
  if (left < 0) return { kind: 'expired', daysLeft: left }
  const threshold = Math.max(...(product.reminder.days.length ? product.reminder.days : [30]))
  if (left <= threshold) return { kind: 'expiring', daysLeft: left }
  return { kind: 'active', daysLeft: left }
}

export interface WarrantyAlert {
  product: Product
  kind: 'expiring' | 'expired'
  daysLeft: number
  /** Smallest configured threshold already crossed, if any. */
  threshold: number | null
}

export function collectAlerts(products: Product[], now = Date.now()): WarrantyAlert[] {
  const out: WarrantyAlert[] = []
  for (const p of products) {
    if (p.archived || !p.warranty) continue
    const left = daysUntil(p.warranty.end, now)
    if (left === null) continue
    if (left < 0) {
      if (left >= -30) out.push({ product: p, kind: 'expired', daysLeft: left, threshold: null })
      continue
    }
    if (!p.reminder.enabled) continue
    const crossed = p.reminder.days.filter((d) => left <= d).sort((a, b) => a - b)
    if (crossed.length) out.push({ product: p, kind: 'expiring', daysLeft: left, threshold: crossed[0] })
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft)
}

export function addMonths(dateStr: string, months: number): string {
  const t = parseDate(dateStr)
  if (t === null) return ''
  const d = new Date(t)
  d.setMonth(d.getMonth() + months)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function toDateInput(ms: number): string {
  const d = new Date(ms)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
