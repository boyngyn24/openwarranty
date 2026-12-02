import { useEffect, useMemo } from 'react'
import { useT } from '@/i18n'
import { MESSAGES, PARTICIPANTS, SEGMENTS, type MsgVariant } from '@/lib/seqDef'
import { followInBox } from '@/lib/flowScroll'
import { MONO, typeFill, typeStroke } from '@/lib/flowTheme'

export const SEQ_STEPS = MESSAGES.length

const W = 1080
const PART_Y = 56
const PART_H = 60
const PART_W = 113
const GAP = 24
const FIRST = 34
const SEG_GAP = 10
const TOP = 150
const col = (i: number) => 118.5 + 140.5 * i
const idx = (id: string) => PARTICIPANTS.findIndex((p) => p.id === id)

const STYLE: Record<MsgVariant, { stroke: string; width: number; dash?: string; text: string }> = {
  default: { stroke: 'var(--fs-arrow)', width: 1.5, text: 'var(--fs-muted)' },
  emphasis: { stroke: 'var(--t-logic)', width: 2.1, text: 'var(--t-logic)' },
  security: { stroke: 'var(--t-policy)', width: 1.7, dash: '6 5', text: 'var(--t-policy)' },
  dashed: { stroke: 'var(--fs-arrow)', width: 1.4, dash: '3 5', text: 'var(--fs-muted)' },
}

interface Placed {
  i: number
  y: number
  sx: number
  ex: number
}

function build() {
  const segs: { top: number; h: number; first: number; last: number }[] = []
  const placed: Placed[] = []
  let y = TOP
  SEGMENTS.forEach((_, s) => {
    const list = MESSAGES.map((m, i) => ({ m, i })).filter(({ m }) => m.segment === s)
    const h = FIRST + (list.length - 1) * GAP + 22
    segs.push({ top: y, h, first: list[0].i, last: list[list.length - 1].i })
    list.forEach(({ m, i }, k) => {
      const a = idx(m.from)
      const b = idx(m.to)
      const dir = b > a ? 1 : -1
      placed.push({ i, y: y + FIRST + k * GAP, sx: col(a) + dir * 7, ex: col(b) - dir * 7 })
    })
    y += h + SEG_GAP
  })
  return { segs, placed, bottom: y }
}

const LAYOUT = build()
const HEIGHT = LAYOUT.bottom + 24

export function seqCaption(step: number, lang: 'en' | 'vi'): string {
  const m = MESSAGES[step]
  const from = PARTICIPANTS[idx(m.from)].label[lang]
  const to = PARTICIPANTS[idx(m.to)].label[lang]
  return `${SEGMENTS[m.segment][lang]}: ${from} → ${to}: ${m.label[lang]}`
}

export default function SequenceDiagram({ live, step, fit }: { live: boolean; step: number; fit: boolean }) {
  useEffect(() => {
    if (live && !fit) followInBox(`sq-msg-${step}`)
  }, [live, fit, step])
  const { lang } = useT()
  const { segs, placed, bottom } = LAYOUT

  // First step at which each participant takes part, and the activation range per participant and segment.
  const firstUse = useMemo(() => PARTICIPANTS.map((p) => MESSAGES.findIndex((m) => m.from === p.id || m.to === p.id)), [])
  const bars = useMemo(() => {
    const out: { p: number; y1: number; y2: number; start: number }[] = []
    SEGMENTS.forEach((_, s) => {
      PARTICIPANTS.forEach((p, pi) => {
        if (p.id === 'user' || p.id === 'viewer') return
        const mine = placed.filter(({ i }) => MESSAGES[i].segment === s && (MESSAGES[i].from === p.id || MESSAGES[i].to === p.id))
        if (mine.length === 0) return
        out.push({ p: pi, y1: Math.min(...mine.map((x) => x.y)) - 8, y2: Math.max(...mine.map((x) => x.y)) + 8, start: Math.min(...mine.map((x) => x.i)) })
      })
    })
    return out
  }, [placed])

  const markerIds: MsgVariant[] = ['default', 'emphasis', 'security', 'dashed']

  return (
    <svg viewBox={`0 0 ${W} ${HEIGHT}`} className={fit ? 'block h-full w-full' : 'block h-auto w-full'} role="img" aria-label={SEGMENTS.map((s) => s[lang]).join(', ')}>
      <defs>
        {markerIds.map((v) => (
          <marker key={v} id={`sq-arrow-${v}`} markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
            <polygon points="0 0, 10 3.5, 0 7" style={{ fill: STYLE[v].stroke }} />
          </marker>
        ))}
      </defs>

      {segs.map((s, k) => (
        <g key={k}>
          <rect x={48} y={s.top} width={984} height={s.h} rx={10} strokeWidth={1} style={{ fill: 'var(--fs-lane)', stroke: 'var(--fs-line)' }} />
          <text x={62} y={s.top + 17} fontFamily={MONO} fontSize={10} fontWeight={700} letterSpacing={1.2} style={{ fill: 'var(--fs-dim)' }}>
            {String(k + 1).padStart(2, '0')} / {SEGMENTS[k][lang].toUpperCase()}
          </text>
        </g>
      ))}

      {PARTICIPANTS.map((p, i) => (
        <path key={p.id} d={`M ${col(i)} ${PART_Y + PART_H} L ${col(i)} ${bottom}`} strokeWidth={0.9} strokeDasharray="3 7" style={{ stroke: 'var(--fs-arrow)' }} />
      ))}

      {bars.map((b, k) => {
        const on = !live || b.start <= step
        const p = PARTICIPANTS[b.p]
        return (
          <g key={k} opacity={on ? 1 : 0.15} style={{ transition: 'opacity 400ms ease' }}>
            <rect x={col(b.p) - 5} y={b.y1} width={10} height={b.y2 - b.y1} rx={3} style={{ fill: 'var(--fs-mask)' }} />
            <rect x={col(b.p) - 5} y={b.y1} width={10} height={b.y2 - b.y1} rx={3} strokeWidth={1} style={{ fill: typeFill(p.type), stroke: typeStroke(p.type) }} />
          </g>
        )
      })}

      {placed.map(({ i, y, sx, ex }) => {
        const m = MESSAGES[i]
        const st = STYLE[m.variant]
        const label = m.label[lang]
        const w = label.length * 6.4 + 16
        const mid = (sx + ex) / 2
        const active = live && i === step
        const opacity = !live || i <= step ? 1 : 0.14
        const d = `M ${sx} ${y} L ${ex} ${y}`
        return (
          <g key={i} id={`sq-msg-${i}`} opacity={opacity} style={{ transition: 'opacity 400ms ease' }}>
            <path d={d} fill="none" strokeWidth={active ? st.width + 1 : st.width} strokeDasharray={st.dash} markerEnd={`url(#sq-arrow-${m.variant})`} style={{ stroke: st.stroke }} />
            <rect x={mid - w / 2} y={y - 21} width={w} height={17} rx={4} style={{ fill: 'var(--fs-mask)' }} />
            <text x={mid} y={y - 9} textAnchor="middle" fontSize={11} fontWeight={m.variant === 'emphasis' ? 600 : 500} style={{ fill: st.text }}>
              {label}
            </text>
            {active && (
              <circle r={5} style={{ fill: 'var(--t-ui)', filter: 'drop-shadow(0 0 6px var(--t-ui))' }}>
                <animateMotion key={step} dur="0.9s" path={d} fill="freeze" />
              </circle>
            )}
          </g>
        )
      })}

      {PARTICIPANTS.map((p, i) => {
        const x = col(i) - PART_W / 2
        const on = !live || firstUse[i] <= step
        return (
          <g key={p.id} opacity={on ? 1 : 0.3} style={{ transition: 'opacity 400ms ease' }}>
            <rect x={x} y={PART_Y} width={PART_W} height={PART_H} rx={8} style={{ fill: 'var(--fs-mask)' }} />
            <rect x={x} y={PART_Y} width={PART_W} height={PART_H} rx={8} strokeWidth={1.6} style={{ fill: typeFill(p.type), stroke: typeStroke(p.type) }} />
            <text x={col(i)} y={PART_Y + 28} textAnchor="middle" fontSize={11.5} fontWeight={700} style={{ fill: 'var(--fs-text)' }}>
              {p.label[lang]}
            </text>
            <text x={col(i)} y={PART_Y + 44} textAnchor="middle" fontFamily={MONO} fontSize={8} style={{ fill: 'var(--fs-muted)' }}>
              {p.sub[lang]}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
