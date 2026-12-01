import { useEffect, useState } from 'react'

export interface BarSeries {
  key: string
  label: string
  /** Tailwind background class for this series. */
  cls: string
}

export interface BarColumn {
  label: string
  values: Record<string, number>
}

/** Vertical stacked bars that grow up from the base. Hovering or focusing a bar reads its breakdown. */
export default function StackedBars({ series, columns, ariaLabel }: { series: BarSeries[]; columns: BarColumn[]; ariaLabel: string }) {
  const [ready, setReady] = useState(false)
  const [active, setActive] = useState<number | null>(null)

  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(id)
  }, [])

  const totals = columns.map((c) => series.reduce((n, s) => n + (c.values[s.key] ?? 0), 0))
  const max = Math.max(1, ...totals)
  const col = active === null ? null : columns[active]

  return (
    <div role="group" aria-label={ariaLabel}>
      <div className="mb-2 h-5 text-xs text-ink-soft" aria-live="polite">
        {col ? `${col.label}: ${series.map((s) => `${s.label} ${col.values[s.key] ?? 0}`).join(' · ')}` : ''}
      </div>
      <div className="flex h-44 items-end gap-2" onPointerLeave={() => setActive(null)}>
        {columns.map((c, i) => (
          <button
            key={c.label}
            type="button"
            onPointerEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            aria-label={`${c.label}: ${totals[i]}`}
            className={`flex h-full flex-1 flex-col justify-end overflow-hidden rounded-md bg-surface-2 outline-none transition-opacity duration-150 focus-visible:ring-2 focus-visible:ring-navy ${active !== null && active !== i ? 'opacity-50' : ''}`}
          >
            {series
              .slice()
              .reverse()
              .map((s) => {
                const v = c.values[s.key] ?? 0
                return (
                  <span
                    key={s.key}
                    className={`block w-full transition-[height] duration-700 ease-out ${s.cls}`}
                    style={{ height: ready ? `${(v / max) * 100}%` : '0%', transitionDelay: `${i * 60}ms` }}
                  />
                )
              })}
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-2 text-center text-[11px] text-ink-mute">
        {columns.map((c) => (
          <span key={c.label} className="min-w-0 flex-1 truncate">
            {c.label}
          </span>
        ))}
      </div>
    </div>
  )
}
