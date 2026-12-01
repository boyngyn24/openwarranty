import { useT } from '@/i18n'
import CountUp from '@/components/motion/CountUp'

const W = 220
const H = 64

function path(values: number[], top: number): { d: string; last: [number, number] } {
  const n = values.length
  const x = (i: number) => 6 + (n <= 1 ? 0 : (i * (W - 12)) / (n - 1))
  const y = (v: number) => 6 + (1 - v / top) * (H - 12)
  let d = ''
  values.forEach((v, i) => {
    if (i === 0) d = `M ${x(0)} ${y(v)}`
    else {
      const mid = (x(i) - x(i - 1)) / 2
      d += ` C ${x(i - 1) + mid} ${y(values[i - 1])} ${x(i) - mid} ${y(v)} ${x(i)} ${y(v)}`
    }
  })
  return { d, last: [x(n - 1), y(values[n - 1] ?? 0)] }
}

/** Total records in the range, with this range drawn against the one before it. */
export default function SparkCard({ title, range, total, prevTotal, series, prevSeries, note }: { title: string; range: string; total: number; prevTotal: number; series: number[]; prevSeries: number[]; note: string }) {
  const { t } = useT()
  const top = Math.max(1, ...series, ...prevSeries)
  const cur = path(series, top)
  const prev = path(prevSeries, top)
  const delta = total - prevTotal
  return (
    <section className="card rounded-2xl p-5">
      <h2 className="text-sm font-medium">{title}</h2>
      <p className="text-xs text-ink-mute">{range}</p>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="font-display text-4xl font-semibold tracking-tight">
            <CountUp value={total} />
          </div>
          <div className={`mt-2 text-xs font-semibold ${delta >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
            {delta >= 0 ? '▲' : '▼'} {Math.abs(delta)} {note}
          </div>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="h-16 w-56 max-w-full" role="img" aria-label={`${title}: ${total}; ${t('anPrevRange')}: ${prevTotal}`}>
          <path d={prev.d} pathLength={1} fill="none" stroke="rgb(var(--ink-mute))" strokeOpacity="0.7" strokeWidth="1.5" className="chart-draw" />
          <path d={cur.d} pathLength={1} fill="none" stroke="#4ade80" strokeWidth="2" strokeLinecap="round" className="chart-draw" />
          <circle cx={prev.last[0]} cy={prev.last[1]} r="3.5" fill="rgb(var(--ink-mute))" />
          <circle cx={cur.last[0]} cy={cur.last[1]} r="4" fill="#4ade80" />
        </svg>
      </div>
    </section>
  )
}
