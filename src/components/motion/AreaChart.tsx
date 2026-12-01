import { useId, useMemo, useRef, useState } from 'react'

export interface ChartPoint {
  label: string
  value: number
}

const W = 640
const H = 230
const PL = 34
const PR = 12
const PT = 14
const PB = 30

function niceMax(v: number): number {
  if (v <= 4) return 4
  const pow = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / pow
  const step = n <= 2 ? 2 : n <= 5 ? 5 : 10
  return step * pow
}

/** A smooth area chart that draws itself in. Hover, touch or the arrow keys read a single point. */
export default function AreaChart({ points, ariaLabel, unit }: { points: ChartPoint[]; ariaLabel: string; unit: string }) {
  const gid = useId().replace(/:/g, '')
  const svgRef = useRef<SVGSVGElement>(null)
  const [hover, setHover] = useState<number | null>(null)

  const geo = useMemo(() => {
    const n = points.length
    const top = niceMax(Math.max(0, ...points.map((p) => p.value)))
    const x = (i: number) => PL + (n <= 1 ? 0 : (i * (W - PL - PR)) / (n - 1))
    const y = (v: number) => PT + (1 - v / top) * (H - PT - PB)
    let line = ''
    points.forEach((p, i) => {
      if (i === 0) line = `M ${x(0)} ${y(p.value)}`
      else {
        const mid = (x(i) - x(i - 1)) / 2
        line += ` C ${x(i - 1) + mid} ${y(points[i - 1].value)} ${x(i) - mid} ${y(p.value)} ${x(i)} ${y(p.value)}`
      }
    })
    const base = H - PB
    const area = n > 0 ? `${line} L ${x(n - 1)} ${base} L ${x(0)} ${base} Z` : ''
    const ticks = Array.from({ length: 5 }, (_, k) => Math.round((top * k) / 4))
    const every = Math.max(1, Math.ceil(n / 6))
    return { n, top, x, y, line, area, ticks, every }
  }, [points])

  const at = (clientX: number) => {
    const el = svgRef.current
    if (!el || geo.n === 0) return
    const rect = el.getBoundingClientRect()
    const px = ((clientX - rect.left) / rect.width) * W
    const i = Math.round(((px - PL) / (W - PL - PR)) * (geo.n - 1))
    setHover(Math.max(0, Math.min(geo.n - 1, i)))
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') setHover((h) => Math.min(geo.n - 1, (h ?? -1) + 1))
    else if (e.key === 'ArrowLeft') setHover((h) => Math.max(0, (h ?? geo.n) - 1))
    else if (e.key === 'Escape') setHover(null)
  }

  const h = hover !== null ? points[hover] : null
  const hx = hover !== null ? geo.x(hover) : 0
  const hy = h ? geo.y(h.value) : 0

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={ariaLabel}
        tabIndex={0}
        className="block h-auto w-full touch-pan-y select-none outline-none focus-visible:ring-2 focus-visible:ring-navy/40"
        onPointerMove={(e) => at(e.clientX)}
        onPointerDown={(e) => at(e.clientX)}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKey}
        onBlur={() => setHover(null)}
      >
        <defs>
          <linearGradient id={`g-${gid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgb(var(--navy-fg))" stopOpacity="0.32" />
            <stop offset="100%" stopColor="rgb(var(--navy-fg))" stopOpacity="0" />
          </linearGradient>
        </defs>
        {geo.ticks.map((tv, k) => {
          const yy = geo.y(tv)
          return (
            <g key={k}>
              <line x1={PL} x2={W - PR} y1={yy} y2={yy} stroke="rgb(var(--line))" strokeDasharray={k === 0 ? undefined : '3 5'} />
              <text x={PL - 8} y={yy + 4} textAnchor="end" fontSize="11" fill="rgb(var(--ink-mute))">
                {tv}
              </text>
            </g>
          )
        })}
        {points.map((p, i) =>
          i % geo.every === 0 ? (
            <text key={i} x={geo.x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="rgb(var(--ink-mute))">
              {p.label}
            </text>
          ) : null,
        )}
        {geo.area && <path d={geo.area} fill={`url(#g-${gid})`} className="chart-fade" />}
        {geo.line && (
          <path
            d={geo.line}
            pathLength={1}
            fill="none"
            stroke="rgb(var(--navy-fg))"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="chart-draw"
          />
        )}
        {h && (
          <g pointerEvents="none">
            <line x1={hx} x2={hx} y1={PT} y2={H - PB} stroke="rgb(var(--ink-mute))" strokeOpacity="0.6" />
            <circle cx={hx} cy={hy} r="9" fill="rgb(var(--navy-fg))" fillOpacity="0.2" />
            <circle cx={hx} cy={hy} r="4" fill="rgb(var(--surface))" stroke="rgb(var(--navy-fg))" strokeWidth="2" />
            <rect x={hx - 30} y={H - PB + 4} width="60" height="20" rx="10" fill="rgb(var(--ink))" />
            <text x={hx} y={H - PB + 18} textAnchor="middle" fontSize="11" fontWeight="600" fill="rgb(var(--canvas))">
              {h.label}
            </text>
          </g>
        )}
      </svg>
      {h && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs shadow-lg"
          style={{ left: `${(hx / W) * 100}%`, top: `calc(${(hy / H) * 100}% - 12px)` }}
        >
          <span className="text-ink-mute">{h.label}</span>
          <span className="ml-2 font-semibold text-ink">
            {h.value} {unit}
          </span>
        </div>
      )}
    </div>
  )
}
