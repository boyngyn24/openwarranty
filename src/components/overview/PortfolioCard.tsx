import { useT } from '@/i18n'
import type { DictKey } from '@/i18n/en'
import CountUp from '@/components/motion/CountUp'
import { DAY } from '@/lib/overview'
import type { Product } from '@/lib/types'
import { warrantyStatus } from '@/lib/warranty'

export type Period = 7 | 30 | 90
export const PERIODS: Period[] = [7, 30, 90]
const PERIOD_LABEL: Record<Period, DictKey> = { 7: 'last7', 30: 'last30', 90: 'last90' }

const SEGMENTS = [
  { key: 'active', label: 'wsActive', cls: 'bg-emerald-400' },
  { key: 'expiring', label: 'wsExpiring', cls: 'bg-amber-400' },
  { key: 'expired', label: 'wsExpired', cls: 'bg-rose-400' },
  { key: 'none', label: 'wsNone', cls: 'bg-slate-500' },
] as const satisfies readonly { key: string; label: DictKey; cls: string }[]

export function PeriodSelect({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const { t } = useT()
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{t('periodLabel')}</span>
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value) as Period)}
        className="min-h-[32px] cursor-pointer appearance-none rounded-full border border-line bg-surface-2 py-1 pl-3 pr-8 text-xs font-medium text-ink outline-none transition hover:border-ink-mute/60 focus-visible:ring-2 focus-visible:ring-navy"
      >
        {PERIODS.map((p) => (
          <option key={p} value={p}>
            {t(PERIOD_LABEL[p])}
          </option>
        ))}
      </select>
      <svg aria-hidden="true" viewBox="0 0 12 12" className="pointer-events-none absolute right-3 h-3 w-3 text-ink-mute">
        <path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </label>
  )
}

/** The whole collection at a glance: how many devices, and how their warranties split. */
export default function PortfolioCard({ live, period, onPeriod, now }: { live: Product[]; period: Period; onPeriod: (p: Period) => void; now: number }) {
  const { t } = useT()
  const counts = { active: 0, expiring: 0, expired: 0, none: 0 }
  for (const p of live) counts[warrantyStatus(p, now).kind] += 1
  const total = live.length
  const added = live.filter((p) => now - p.createdAt < period * DAY).length

  return (
    <section className="card rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-sm text-ink-soft">{t('pfTitle')}</h2>
        <PeriodSelect value={period} onChange={onPeriod} />
      </div>
      <div className="mt-3 flex items-baseline gap-3">
        <span className="font-display text-5xl font-semibold tracking-tight">
          <CountUp value={total} />
        </span>
        {added > 0 && <span className="text-sm font-medium text-emerald-400">{`+${added} ${t('pfNew')}`}</span>}
      </div>

      <div className="mt-5 flex h-1.5 gap-1" role="img" aria-label={SEGMENTS.map((s) => `${t(s.label)} ${counts[s.key]}`).join(', ')}>
        {SEGMENTS.map((s) => (
          <span
            key={s.key}
            className={`rounded-full transition-[flex-grow] duration-700 ease-out ${total === 0 ? 'bg-line' : s.cls}`}
            style={{ flexGrow: total === 0 ? 1 : counts[s.key], flexBasis: 0 }}
          />
        ))}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        {SEGMENTS.map((s) => {
          const share = total === 0 ? 0 : Math.round((counts[s.key] / total) * 100)
          return (
            <div key={s.key} className="rounded-xl bg-surface-2 p-4 transition-colors duration-150 hover:bg-line/60">
              <div className="flex items-center gap-2 text-xs text-ink-soft">
                <span className={`h-2 w-2 rounded-sm ${s.cls}`} aria-hidden="true" />
                {t(s.label)}
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-2xl font-semibold tabular-nums">
                  <CountUp value={counts[s.key]} />
                </span>
                <span className="text-xs tabular-nums text-ink-mute">{share}%</span>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
