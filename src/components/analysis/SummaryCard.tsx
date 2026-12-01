import CountUp from '@/components/motion/CountUp'

export interface Metric {
  label: string
  value: number
  /** shown after the number, such as a percent sign */
  suffix?: string
  decimals?: boolean
}

/** Four headline numbers. The first one carries the accent underline. */
export default function SummaryCard({ title, range, metrics }: { title: string; range: string; metrics: Metric[] }) {
  return (
    <section className="card rounded-2xl p-5">
      <h2 className="text-sm font-medium">{title}</h2>
      <p className="text-xs text-ink-mute">{range}</p>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        {metrics.map((m, i) => (
          <div key={m.label} className={i === 0 ? 'border-b-2 border-emerald-400 pb-2' : 'pb-2'}>
            <dd className="font-display text-3xl font-semibold tracking-tight">
              {m.decimals ? m.value.toFixed(1) : <CountUp value={m.value} />}
              {m.suffix}
            </dd>
            <dt className="mt-1 text-xs text-ink-mute">{m.label}</dt>
          </div>
        ))}
      </dl>
    </section>
  )
}
