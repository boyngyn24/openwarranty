import { useT } from '@/i18n'
import type { ActivityEntry } from '@/lib/activity'
import { NODES, TYPE_COLORS } from '@/lib/flowDef'
import { FLOW_TEXT } from '@/lib/flowText'
import { formatDateTime } from '@/lib/format'

/** Describes the selected workflow step: what it is and how often you have done it. */
export default function NodeDetail({ entries, selected }: { entries: ActivityEntry[]; selected: string | null }) {
  const { t, lang } = useT()
  const ft = FLOW_TEXT[lang]
  const sel = NODES.find((n) => n.id === selected)
  const txt = sel ? ft.nodes[sel.id] : null
  const hits = sel?.kinds ? entries.filter((e) => sel.kinds?.includes(e.kind)) : []

  return (
    <div className="card p-5" aria-live="polite">
      {sel && txt ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-semibold">{txt.label}</h2>
            <span className="chip border-2 bg-surface" style={{ borderColor: TYPE_COLORS[sel.type].stroke, color: TYPE_COLORS[sel.type].stroke }}>
              {ft.legend[sel.type]}
            </span>
          </div>
          <p className="max-w-3xl text-sm leading-relaxed text-ink-soft">{txt.desc}</p>
          <p className="text-xs text-ink-mute">
            {sel.kinds?.length ? `${hits.length} ${t('flowTimes')}${hits[0] ? ` · ${t('flowLast')}: ${formatDateTime(hits[0].ts, lang)}` : ''}` : ft.ui.noLog}
          </p>
        </div>
      ) : (
        <p className="text-sm text-ink-soft">{ft.ui.selectHint}</p>
      )}
    </div>
  )
}
