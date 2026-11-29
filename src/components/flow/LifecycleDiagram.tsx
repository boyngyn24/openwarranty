import { useEffect, useMemo } from 'react'
import { useT } from '@/i18n'
import { INITIAL, PANELS, SCRIPT, STATES, SH, SW, TRANSITIONS, type Machine } from '@/lib/lifecycleDef'
import { MONO, VARIANT_STYLE, typeFill, typeStroke, type Variant } from '@/lib/flowTheme'
import { toPath } from '@/lib/flowLayout'
import { followInBox } from '@/lib/flowScroll'

export const LIFECYCLE_STEPS = SCRIPT.length

const byTrans = new Map(TRANSITIONS.map((t) => [t.id, t]))
const byState = new Map(STATES.map((s) => [s.id, s]))
const VARIANTS = Object.keys(VARIANT_STYLE) as Variant[]

export function lifecycleCaption(step: number, lang: 'en' | 'vi'): string {
  const t = byTrans.get(SCRIPT[step])
  if (!t) return ''
  const panel = PANELS.find((p) => p.machine === t.machine)
  return `${panel?.title[lang] ?? ''}: ${byState.get(t.from)?.label[lang]} → ${byState.get(t.to)?.label[lang]} (${t.label[lang]})`
}

export default function LifecycleDiagram({ live, step, fit }: { live: boolean; step: number; fit: boolean }) {
  const { lang } = useT()

  const current = useMemo(() => {
    const cur: Record<Machine, string> = { ...INITIAL }
    if (!live) return null
    for (let k = 0; k <= step; k++) {
      const t = byTrans.get(SCRIPT[k])
      if (t) cur[t.machine] = t.to
    }
    return cur
  }, [live, step])

  const activeId = live ? SCRIPT[step] : null
  const seen = useMemo(() => new Set(live ? SCRIPT.slice(0, step + 1) : []), [live, step])

  useEffect(() => {
    if (live && !fit) followInBox(activeId ? `lc-tr-${activeId}` : null)
  }, [live, fit, activeId])

  return (
    <svg viewBox="0 0 1080 650" className={fit ? 'block h-full w-full' : 'block h-auto w-full'} role="img" aria-label={PANELS.map((p) => p.title[lang]).join(', ')}>
      <defs>
        {VARIANTS.map((v) => (
          <marker key={v} id={`lc-arrow-${v}`} markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
            <polygon points="0 0, 10 3.5, 0 7" style={{ fill: VARIANT_STYLE[v].stroke }} />
          </marker>
        ))}
      </defs>

      {PANELS.map((p, i) => (
        <g key={p.machine}>
          <rect x={48} y={p.y} width={984} height={p.h} rx={14} strokeWidth={1} style={{ fill: 'var(--fs-lane)', stroke: 'var(--fs-line)' }} />
          <text x={64} y={p.y + 24} fontFamily={MONO} fontSize={11} fontWeight={700} letterSpacing={1.2} style={{ fill: 'var(--fs-dim)' }}>
            {String(i + 1).padStart(2, '0')} / {p.title[lang].toUpperCase()}
          </text>
        </g>
      ))}

      {TRANSITIONS.map((t) => {
        const st = VARIANT_STYLE[t.variant]
        const active = activeId === t.id
        const opacity = !live ? 1 : seen.has(t.id) ? 1 : SCRIPT.includes(t.id) ? 0.2 : 0.3
        const label = t.label[lang]
        const w = label.length * 7 + 12
        const d = toPath(t.pts, 14)
        return (
          <g key={t.id} id={`lc-tr-${t.id}`} opacity={opacity} style={{ transition: 'opacity 400ms ease' }}>
            <path d={d} fill="none" strokeWidth={active ? st.width + 1.2 : st.width} strokeDasharray={st.dash} strokeLinecap="round" markerEnd={`url(#lc-arrow-${t.variant})`} style={{ stroke: st.stroke }} />
            <rect x={t.lx - w / 2} y={t.ly - 12} width={w} height={18} rx={6} fillOpacity={0.92} style={{ fill: 'var(--fs-mask)' }} />
            <text x={t.lx} y={t.ly} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={600} style={{ fill: t.variant === 'default' ? 'var(--fs-muted)' : st.stroke }}>
              {label}
            </text>
            {active && (
              <circle r={5.5} style={{ fill: 'var(--t-ui)', filter: 'drop-shadow(0 0 6px var(--t-ui))' }}>
                <animateMotion key={step} dur="0.95s" path={d} fill="freeze" />
              </circle>
            )}
          </g>
        )
      })}

      {STATES.map((s) => {
        const isCurrent = current?.[s.machine] === s.id
        return (
          <g key={s.id} style={{ filter: isCurrent ? `drop-shadow(0 0 12px color-mix(in srgb, ${typeStroke(s.type)} 55%, transparent))` : undefined, transition: 'filter 400ms ease' }}>
            <rect x={s.x - SW / 2} y={s.y - SH / 2} width={SW} height={SH} rx={12} style={{ fill: 'var(--fs-mask)' }} />
            <rect x={s.x - SW / 2} y={s.y - SH / 2} width={SW} height={SH} rx={12} strokeWidth={isCurrent ? 3.2 : 1.8} style={{ fill: typeFill(s.type), stroke: typeStroke(s.type) }} />
            <text x={s.x} y={s.y - 3} textAnchor="middle" fontFamily={MONO} fontSize={13} fontWeight={700} style={{ fill: 'var(--fs-text)' }}>
              {s.label[lang]}
            </text>
            <text x={s.x} y={s.y + 14} textAnchor="middle" fontFamily={MONO} fontSize={8.5} style={{ fill: 'var(--fs-muted)' }}>
              {s.sub[lang]}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
