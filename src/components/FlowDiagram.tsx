import { useEffect, useMemo, type KeyboardEvent } from 'react'
import { useT } from '@/i18n'
import type { ActivityEntry } from '@/lib/activity'
import { EDGES, LANES, LIVE_ORDER, NODES, type FlowEdge } from '@/lib/flowDef'
import { HEIGHT, LANE_COUNT, WIDTH, laneBand, nodeBox, ROUTES, toPath } from '@/lib/flowLayout'
import { followInBox } from '@/lib/flowScroll'
import { FLOW_TEXT } from '@/lib/flowText'
import { MONO, VARIANT_STYLE, typeFill, typeStroke, type Variant } from '@/lib/flowTheme'

export { kindsOfNode } from '@/lib/flowDef'

export const WORKFLOW_STEPS = LIVE_ORDER.length

const edgeKey = (e: FlowEdge) => `${e.from}-${e.to}`
const VARIANTS = Object.keys(VARIANT_STYLE) as Variant[]

/** One line describing the step Live mode is on. */
export function workflowCaption(step: number, lang: 'en' | 'vi'): string {
  const ft = FLOW_TEXT[lang]
  const edge = EDGES.find((e) => edgeKey(e) === LIVE_ORDER[step])
  if (!edge) return ''
  const label = ft.edges[edgeKey(edge)]
  return `${ft.nodes[edge.from].label} → ${ft.nodes[edge.to].label}${label ? ` (${label})` : ''}`
}

export default function FlowDiagram({
  entries,
  selected,
  onSelect,
  live,
  step,
  fit,
}: {
  entries: ActivityEntry[]
  selected: string | null
  onSelect: (id: string | null) => void
  live: boolean
  step: number
  fit: boolean
}) {
  const { t, lang } = useT()
  const ft = FLOW_TEXT[lang]

  const hits = useMemo(() => {
    const m = new Map<string, number>()
    for (const n of NODES) m.set(n.id, n.kinds ? entries.filter((e) => n.kinds?.includes(e.kind)).length : 0)
    return m
  }, [entries])

  const litEdges = useMemo(() => new Set(live ? LIVE_ORDER.slice(0, step + 1) : []), [live, step])
  const activeKey = live ? LIVE_ORDER[step] : null
  const litNodes = useMemo(() => {
    const s = new Set<string>(['user'])
    for (const e of EDGES) {
      if (!litEdges.has(edgeKey(e))) continue
      s.add(e.from)
      s.add(e.to)
    }
    return s
  }, [litEdges])

  useEffect(() => {
    if (live && !fit) followInBox(activeKey ? `wf-edge-${activeKey}` : null)
  }, [live, fit, activeKey])

  const pick = (id: string) => onSelect(selected === id ? null : id)
  const onKey = (e: KeyboardEvent, id: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      pick(id)
    }
  }

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className={fit ? 'block h-full w-full' : 'block h-auto w-full'} role="group" aria-label={t('flowTitle')}>
      <defs>
        {VARIANTS.map((v) => (
          <marker key={v} id={`wf-arrow-${v}`} viewBox="0 0 12 12" refX="10" refY="6" markerWidth="12" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto">
            <path d="M1 1 L11 6 L1 11 z" style={{ fill: VARIANT_STYLE[v].stroke }} />
          </marker>
        ))}
      </defs>

      {Array.from({ length: LANE_COUNT }, (_, i) => {
        const lane = LANES[i]
        const b = laneBand(i)
        const ex = lane.variant === 'exception'
        return (
          <g key={lane.id}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={20} strokeWidth={ex ? 1.4 : 1.1} strokeDasharray="8 7" style={{ fill: ex ? 'color-mix(in srgb, var(--t-policy) 7%, transparent)' : 'var(--fs-lane)', stroke: ex ? 'var(--t-policy)' : 'var(--fs-line)' }} />
            <text x={b.x + 22} y={b.y + 27} fontFamily={MONO} fontSize={12} fontWeight={700} style={{ fill: ex ? 'var(--t-policy)' : 'var(--fs-dim)' }}>
              {lane.num} / {ft.lanes[lane.id]}
            </text>
          </g>
        )
      })}

      {ROUTES.map((r) => {
        const st = VARIANT_STYLE[r.edge.variant]
        const key = edgeKey(r.edge)
        const inOrder = LIVE_ORDER.includes(key)
        const related = !selected || r.edge.from === selected || r.edge.to === selected
        const liveOpacity = !live ? 1 : litEdges.has(key) ? 1 : inOrder ? 0.14 : 0.3
        const active = activeKey === key
        const label = r.edge.label ? ft.edges[key] : undefined
        const w = label ? label.length * 6.2 + 10 : 0
        const d = toPath(r.pts)
        return (
          <g key={key} id={`wf-edge-${key}`} opacity={(related ? 1 : 0.2) * liveOpacity} style={{ transition: 'opacity 400ms ease' }}>
            <path d={d} fill="none" strokeWidth={active ? st.width + 1.2 : st.width} strokeDasharray={st.dash} strokeLinecap="round" markerEnd={`url(#wf-arrow-${r.edge.variant})`} style={{ stroke: st.stroke }} />
            {label && (
              <g>
                <rect x={r.label.anchor === 'middle' ? r.label.x - w / 2 : r.label.x - 4} y={r.label.y - 10} width={w} height={14} rx={5} fillOpacity={0.92} style={{ fill: 'var(--fs-mask)' }} />
                <text x={r.label.anchor === 'middle' ? r.label.x : r.label.x + 3} y={r.label.y} textAnchor={r.label.anchor} fontFamily={MONO} fontSize={10} fontWeight={600} style={{ fill: r.edge.variant === 'default' ? 'var(--fs-muted)' : st.stroke }}>
                  {label}
                </text>
              </g>
            )}
            {active && (
              <circle r={4.5} style={{ fill: 'var(--t-ui)', filter: 'drop-shadow(0 0 6px var(--t-ui))' }}>
                <animateMotion key={step} dur="0.95s" path={d} fill="freeze" />
              </circle>
            )}
          </g>
        )
      })}

      {NODES.map((n) => {
        const b = nodeBox(n)
        const txt = ft.nodes[n.id]
        const count = hits.get(n.id) ?? 0
        const isSel = selected === n.id
        const nearSel = !selected || isSel || ROUTES.some((r) => (r.edge.from === selected && r.edge.to === n.id) || (r.edge.to === selected && r.edge.from === n.id))
        const liveOpacity = !live ? 1 : litNodes.has(n.id) ? 1 : 0.3
        return (
          <g
            key={n.id}
            role="button"
            tabIndex={0}
            aria-pressed={isSel}
            aria-label={`${txt.label}. ${txt.sub}`}
            onClick={() => pick(n.id)}
            onKeyDown={(e) => onKey(e, n.id)}
            opacity={(nearSel ? 1 : 0.4) * liveOpacity}
            style={{ cursor: 'pointer', transition: 'opacity 400ms ease', filter: count > 0 ? `drop-shadow(0 4px 10px color-mix(in srgb, ${typeStroke(n.type)} 35%, transparent))` : undefined }}
          >
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={11} strokeWidth={isSel ? 3 : 1.6} style={{ fill: typeFill(n.type), stroke: typeStroke(n.type) }} />
            <foreignObject x={b.x + 4} y={b.y + 3} width={b.w - 8} height={b.h - 6}>
              <div style={{ fontFamily: MONO, color: 'var(--fs-text)' }} className="flex h-full flex-col items-center justify-center text-center leading-tight">
                <div className="line-clamp-2 max-w-full break-words text-[11px] font-bold">{txt.label}</div>
                <div className="mt-0.5 max-w-full truncate text-[9.5px]" style={{ color: 'var(--fs-muted)' }}>
                  {txt.sub}
                </div>
                {txt.tag && (
                  <div className="max-w-full truncate text-[8.5px] font-semibold" style={{ color: typeStroke(n.type) }}>
                    {txt.tag}
                  </div>
                )}
              </div>
            </foreignObject>
            {count > 0 && (
              <g>
                <circle cx={b.x + b.w - 3} cy={b.y + 3} r={9} strokeWidth={1.6} style={{ fill: 'var(--t-ui)', stroke: 'var(--fs-mask)' }} />
                <text x={b.x + b.w - 3} y={b.y + 6.5} textAnchor="middle" fontFamily={MONO} fontSize={9.5} fontWeight={700} style={{ fill: '#04141a' }}>
                  {count > 99 ? '99+' : count}
                </text>
              </g>
            )}
          </g>
        )
      })}
    </svg>
  )
}
