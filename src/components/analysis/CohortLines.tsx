import type { Cohort } from '@/lib/analysisCohorts'

const W = 560
const H = 260
const PL = 38
const PR = 14
const PT = 12
const PB = 38
/** Purple to peach, oldest cohort first. */
export const COHORT_COLORS = ['#a78bfa', '#c084fc', '#e879f9', '#f472b6', '#fb923c', '#fdba74', '#fde68a', '#bef264', '#6ee7b7', '#67e8f9', '#93c5fd', '#c4b5fd']

function niceTop(v: number): number {
  if (v <= 2) return 2
  const pow = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / pow
  return (n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow
}

/** Average records per device, month by month since the devices were registered, one line per month's cohort. */
export default function CohortLines({ cohorts, labels, axisLabel, ariaLabel }: { cohorts: Cohort[]; labels: string[]; axisLabel: string; ariaLabel: string }) {
  const steps = Math.max(2, ...cohorts.map((c) => c.avg.length))
  const top = niceTop(Math.max(1, ...cohorts.flatMap((c) => c.avg)))
  const x = (k: number) => PL + (k * (W - PL - PR)) / (steps - 1)
  const y = (v: number) => PT + (1 - v / top) * (H - PT - PB)
  const ticks = [0, 1, 2, 3, 4].map((i) => (top * i) / 4)
  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
        {cohorts.map((c, i) => (
          <li key={c.month} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block h-0.5 w-4 rounded-full" style={{ background: COHORT_COLORS[i % COHORT_COLORS.length] }} />
            {labels[i]}
          </li>
        ))}
      </ul>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={ariaLabel}>
        {ticks.map((v, i) => (
          <g key={i}>
            <line x1={PL} x2={W - PR} y1={y(v)} y2={y(v)} stroke="rgb(var(--line))" strokeDasharray={i === 0 ? undefined : '3 5'} />
            <text x={PL - 6} y={y(v) + 3.5} textAnchor="end" fontSize="10" fill="rgb(var(--ink-mute))">
              {Number.isInteger(v) ? v : v.toFixed(1)}
            </text>
          </g>
        ))}
        {Array.from({ length: steps }, (_, k) => (
          <text key={k} x={x(k)} y={H - PB + 16} textAnchor="middle" fontSize="10" fill="rgb(var(--ink-mute))">
            {k}
          </text>
        ))}
        <text x={(PL + W - PR) / 2} y={H - 6} textAnchor="middle" fontSize="10.5" fill="rgb(var(--ink-mute))">
          {axisLabel}
        </text>
        {cohorts.map((c, i) => {
          const color = COHORT_COLORS[i % COHORT_COLORS.length]
          const d = c.avg.map((v, k) => `${k === 0 ? 'M' : 'L'} ${x(k)} ${y(v)}`).join(' ')
          return (
            <g key={c.month}>
              {c.avg.length > 1 && <path d={d} pathLength={1} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" className="chart-draw" style={{ animationDelay: `${i * 90}ms` }} />}
              {c.avg.map((v, k) => (
                <circle key={k} cx={x(k)} cy={y(v)} r="2.6" fill={color} />
              ))}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
