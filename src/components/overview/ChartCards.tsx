import { useMemo } from 'react'
import { useT } from '@/i18n'
import AreaChart from '@/components/motion/AreaChart'
import CountUp from '@/components/motion/CountUp'
import StackedBars, { type BarSeries } from '@/components/motion/StackedBars'
import { weeklyBuckets } from '@/lib/overview'
import type { Product } from '@/lib/types'

const shortDate = (lang: string) => new Intl.DateTimeFormat(lang === 'vi' ? 'vi-VN' : 'en-US', { day: 'numeric', month: 'short' })

/** How many lifecycle events were recorded each week over the last 12 weeks. */
export function RecordsCard({ products, now }: { products: Product[]; now: number }) {
  const { t, lang } = useT()
  const buckets = useMemo(() => weeklyBuckets(products, 12, now), [products, now])
  const fmt = shortDate(lang)
  const points = buckets.map((b) => ({ label: fmt.format(new Date(b.start)), value: b.total }))
  const total = buckets.reduce((n, b) => n + b.total, 0)
  const recent = buckets.slice(-4).reduce((n, b) => n + b.total, 0)
  const before = buckets.slice(-8, -4).reduce((n, b) => n + b.total, 0)
  const delta = recent - before

  return (
    <section className="card rounded-2xl p-5">
      <h2 className="text-sm text-ink-soft">{t('ovChartTitle')}</h2>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-3">
        <span className="font-display text-4xl font-semibold tracking-tight">
          <CountUp value={total} />
        </span>
        {total > 0 && (
          <span className={`text-sm font-medium ${delta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {delta >= 0 ? '+' : '−'}
            {Math.abs(delta)} <span className="font-normal text-ink-mute">{t('ovChartVs')}</span>
          </span>
        )}
      </div>
      <div className="mt-2">
        <AreaChart points={points} ariaLabel={t('ovChartTitle')} unit={t('ovChartUnit')} />
      </div>
    </section>
  )
}

const SERIES: { key: 'CONFIRMED' | 'PENDING' | 'LOCAL' | 'FAILED'; label: 'anConfirmed' | 'anPending' | 'anLocal' | 'anFailed'; cls: string }[] = [
  { key: 'CONFIRMED', label: 'anConfirmed', cls: 'bg-teal-300' },
  { key: 'PENDING', label: 'anPending', cls: 'bg-amber-300' },
  { key: 'LOCAL', label: 'anLocal', cls: 'bg-indigo-300' },
  { key: 'FAILED', label: 'anFailed', cls: 'bg-rose-400' },
]

/** Events of the last six weeks, stacked by whether they are anchored on Arc. */
export function AnchorBarsCard({ products, now }: { products: Product[]; now: number }) {
  const { t, lang } = useT()
  const buckets = useMemo(() => weeklyBuckets(products, 6, now), [products, now])
  const fmt = shortDate(lang)
  const series: BarSeries[] = SERIES.map((s) => ({ key: s.key, label: t(s.label), cls: s.cls }))
  const columns = buckets.map((b) => ({ label: fmt.format(new Date(b.start)), values: b.counts as Record<string, number> }))
  const total = buckets.reduce((n, b) => n + b.total, 0)
  const sum = (k: string) => buckets.reduce((n, b) => n + (b.counts as Record<string, number>)[k], 0)

  return (
    <section className="card rounded-2xl p-5">
      <h2 className="text-sm text-ink-soft">{t('ovAnchorWeeks')}</h2>
      <div className="mt-3 font-display text-4xl font-semibold tracking-tight">
        <CountUp value={total} />
      </div>
      <div className="mt-4 grid gap-6 sm:grid-cols-[1fr_9.5rem]">
        <StackedBars series={series} columns={columns} ariaLabel={t('ovAnchorWeeks')} />
        <ul className="space-y-4 self-center">
          {SERIES.map((s) => (
            <li key={s.key}>
              <div className="flex items-center gap-2 text-xs text-ink-soft">
                <span className={`h-2 w-2 rounded-sm ${s.cls}`} aria-hidden="true" />
                {t(s.label)}
              </div>
              <div className="font-display text-xl font-semibold tabular-nums">
                <CountUp value={sum(s.key)} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
