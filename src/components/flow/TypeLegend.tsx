import { useT } from '@/i18n'
import type { FlowType } from '@/lib/flowDef'
import { FLOW_TEXT } from '@/lib/flowText'
import { MONO, STAGE_UI, typeFill, typeStroke } from '@/lib/flowTheme'

const ALL: FlowType[] = ['ui', 'logic', 'policy', 'action', 'context', 'external']

/** Colour key for the diagram node types, drawn inside the themed stage. */
export default function TypeLegend({ types = ALL }: { types?: FlowType[] }) {
  const { lang } = useT()
  const ft = FLOW_TEXT[lang]
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1" style={{ fontFamily: MONO }}>
      <span className="text-[11px] font-bold">{STAGE_UI[lang].legend}</span>
      {types.map((k) => (
        <span key={k} className="flex items-center gap-1.5 text-[10px]" style={{ color: 'var(--fs-muted)' }}>
          <span className="h-3 w-4 rounded-[4px] border-[1.5px]" style={{ borderColor: typeStroke(k), background: typeFill(k) }} />
          {ft.legend[k]}
        </span>
      ))}
    </div>
  )
}
