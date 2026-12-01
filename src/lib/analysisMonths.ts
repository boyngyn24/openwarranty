import type { Product } from '@/lib/types'

/** Calendar month as a single number, so months can be subtracted. */
export const monthIndex = (ms: number): number => {
  const d = new Date(ms)
  return d.getFullYear() * 12 + d.getMonth()
}

export function monthLabel(mi: number, lang: string, withYear = false): string {
  const d = new Date(Math.floor(mi / 12), mi % 12, 1)
  return new Intl.DateTimeFormat(lang === 'vi' ? 'vi-VN' : 'en-US', withYear ? { month: 'short', year: 'numeric' } : { month: 'short' }).format(d)
}

/** The last n calendar months, oldest first. */
export const lastMonths = (now: number, n: number): number[] => {
  const end = monthIndex(now)
  return Array.from({ length: n }, (_, i) => end - n + 1 + i)
}

export interface Summary {
  devices: number
  events: number
  confirmed: number
  perDevice: number
  /** records per month in the range, and in the range before it */
  series: number[]
  prevSeries: number[]
  prevTotal: number
}

export function summarize(products: Product[], now: number, n: number): Summary {
  const live = products.filter((p) => !p.archived)
  const months = lastMonths(now, n)
  const first = months[0]
  const series = months.map(() => 0)
  const prevSeries = months.map(() => 0)
  let confirmed = 0
  for (const e of products.flatMap((p) => p.events)) {
    const mi = monthIndex(e.createdAt)
    if (mi >= first && mi < first + n) {
      series[mi - first] += 1
      if (e.anchor.status === 'CONFIRMED') confirmed += 1
    } else if (mi >= first - n && mi < first) prevSeries[mi - (first - n)] += 1
  }
  const events = series.reduce((a, b) => a + b, 0)
  return {
    devices: live.length,
    events,
    confirmed,
    perDevice: live.length ? Math.round((events / live.length) * 10) / 10 : 0,
    series,
    prevSeries,
    prevTotal: prevSeries.reduce((a, b) => a + b, 0),
  }
}
