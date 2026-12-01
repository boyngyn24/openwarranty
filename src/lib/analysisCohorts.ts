import { lastMonths, monthIndex } from '@/lib/analysisMonths'
import type { Product } from '@/lib/types'

export interface Cohort {
  /** calendar month the devices were registered in */
  month: number
  size: number
  /** index k = k months after registration. Average records per device so far. */
  avg: number[]
  /** index k = share of the cohort that recorded something in month k, 0..1 */
  retention: number[]
}

/** Devices grouped by the month they were registered, followed month by month up to the current one. */
export function cohorts(products: Product[], now: number, n: number): Cohort[] {
  const nowMi = monthIndex(now)
  const live = products.filter((p) => !p.archived)
  const out: Cohort[] = []
  for (const month of lastMonths(now, n)) {
    const group = live.filter((p) => monthIndex(p.createdAt) === month)
    if (group.length === 0) continue
    const span = nowMi - month + 1
    const avg: number[] = []
    const retention: number[] = []
    for (let k = 0; k < span; k++) {
      let cumulative = 0
      let active = 0
      for (const p of group) {
        let any = false
        for (const e of p.events) {
          const off = Math.max(0, monthIndex(e.createdAt) - month)
          if (off <= k) cumulative += 1
          if (off === k) any = true
        }
        if (any) active += 1
      }
      avg.push(Math.round((cumulative / group.length) * 10) / 10)
      retention.push(active / group.length)
    }
    out.push({ month, size: group.length, avg, retention })
  }
  return out
}

export function toCsv(rows: (string | number)[][]): string {
  const cell = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))
  return rows.map((r) => r.map(cell).join(',')).join('\n')
}

export function downloadCsv(name: string, csv: string): void {
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}
