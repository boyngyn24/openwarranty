import CountUp from '@/components/motion/CountUp'
import type { FunnelStage } from '@/lib/analysisFunnel'

/** Lime to teal, left to right. */
const FROM = [217, 242, 107]
const TO = [20, 120, 118]
const mix = (k: number) => `rgb(${FROM.map((f, i) => Math.round(f + (TO[i] - f) * k)).join(' ')})`

interface Props {
  stages: FunnelStage[]
  names: Record<string, string>
  dropLabels: Record<string, string>
  ariaLabel: string
}

/** A funnel drawn as one area that narrows from step to step, with the loss under each step. */
export default function FunnelChart({ stages, names, dropLabels, ariaLabel }: Props) {
  const n = stages.length
  const max = Math.max(1, stages[0]?.count ?? 1)
  const h = (c: number) => 4 + (c / max) * 92
  const bottom = 100
  return (
    <div role="img" aria-label={ariaLabel}>
      <div className="grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {stages.map((s, i) => {
          const prev = i === 0 ? s.count : stages[i - 1].count
          const lost = prev - s.count
          const pct = prev > 0 ? Math.round((lost / prev) * 100) : 0
          return (
            <div key={s.id} className={`px-3 pb-3 ${i > 0 ? 'border-l border-line' : ''}`}>
              <div className="text-xs text-ink-soft">{names[s.id]}</div>
              <div className="font-display text-2xl font-semibold tracking-tight">
                <CountUp value={s.count} />
              </div>
              <div className="mt-3 min-h-[44px] text-xs text-ink-mute">
                {i > 0 && (
                  <>
                    <div>{dropLabels[s.id]}</div>
                    <div className="mt-0.5 flex justify-between gap-2 tabular-nums">
                      <span className="font-semibold text-ink-soft">{lost}</span>
                      <span>{pct}%</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          )
        })}
      </div>
      <svg viewBox={`0 0 ${n * 100} 100`} preserveAspectRatio="none" className="funnel-grow block h-28 w-full" aria-hidden="true">
        {stages.map((s, i) => {
          const x0 = i * 100
          const x1 = x0 + 100
          const y0 = bottom - h(s.count)
          const next = i < n - 1 ? stages[i + 1].count : s.count * 0.7
          const y1 = bottom - h(next)
          return <path key={s.id} d={`M ${x0} ${bottom} L ${x0} ${y0} C ${x0 + 50} ${y0} ${x1 - 50} ${y1} ${x1} ${y1} L ${x1} ${bottom} Z`} fill={mix(n <= 1 ? 0 : i / (n - 1))} />
        })}
        {stages.slice(1).map((s, i) => (
          <line key={s.id} x1={(i + 1) * 100} x2={(i + 1) * 100} y1="0" y2="100" stroke="rgb(var(--canvas))" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
    </div>
  )
}
