import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { LucideIcon } from 'lucide-react'
import './stairs.css'

export interface StairItem {
  id: string
  icon: LucideIcon
  title: string
  sub?: string
  time?: string
  /** colour of the step: green only for success, red for a failure */
  tone: 'success' | 'error' | 'info' | 'warn'
}

/**
 * A staircase of steps, oldest at the bottom left. Each step rises into place, its stem grows and its badge
 * pops, one after another, the first time the staircase scrolls into view. Hover or focus lifts a step.
 */
export default function StairsTimeline({ items, label }: { items: StairItem[]; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [play, setPlay] = useState(false)
  const n = items.length

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (!('IntersectionObserver' in window)) {
      const id = requestAnimationFrame(() => setPlay(true))
      return () => cancelAnimationFrame(id)
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setPlay(true)
          io.disconnect()
        }
      },
      { threshold: 0.3 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  if (n === 0) return null
  return (
    <div className="overflow-x-auto overflow-y-hidden pb-2 pt-1">
      <div
        key={n}
        ref={ref}
        role="list"
        aria-label={label}
        className={`stairs ${play ? 'play' : ''}`}
        style={{ width: (n - 1) * 112 + 118, height: (n - 1) * 40 + 190 }}
      >
        {items.map((it, i) => (
          <div key={it.id} role="listitem" tabIndex={0} className="it" data-tone={it.tone} style={{ '--i': i } as CSSProperties}>
            <div className="lab">
              <div className="t">{it.title}</div>
              {it.sub && <div className="s">{it.sub}</div>}
              {it.time && <div className="tm">{it.time}</div>}
            </div>
            <div className="bw">
              <div className="badge">
                <it.icon size={14} strokeWidth={1.8} aria-hidden="true" />
              </div>
            </div>
            <div className="stem" />
            <div className="sw">
              <div className="stage">
                <div className="plate">
                  <div className="top" />
                  <div className="slab" />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
