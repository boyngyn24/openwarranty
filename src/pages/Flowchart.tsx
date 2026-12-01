import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { useT } from '@/i18n'
import { Info } from 'lucide-react'
import { FLOW_TEXT } from '@/lib/flowText'
import { STAGE_UI } from '@/lib/flowTheme'
import { lifecycleDetail, sequenceDetail, workflowDetail } from '@/lib/stepDetails'
import ActivityTimeline from '@/components/ActivityTimeline'
import FlowDiagram, { WORKFLOW_STEPS, kindsOfNode } from '@/components/FlowDiagram'
import FlowStage from '@/components/flow/FlowStage'
import LifecycleDiagram, { LIFECYCLE_STEPS } from '@/components/flow/LifecycleDiagram'
import NodeDetail from '@/components/flow/NodeDetail'
import SequenceDiagram, { SEQ_STEPS } from '@/components/flow/SequenceDiagram'
import TypeLegend from '@/components/flow/TypeLegend'
import { SelectField } from '@/components/Field'
import { useSession } from '@/lib/session'
import { useActivity } from '@/lib/activity'
import type { FlowType } from '@/lib/flowDef'
import { useRecords } from '@/lib/useRecords'

type View = 'workflow' | 'sequence' | 'lifecycle'

const VIEWS: View[] = ['workflow', 'sequence', 'lifecycle']

const VIEW_TEXT = {
  en: {
    workflow: { chip: 'Workflow', title: 'Dapp workflow', sub: 'Every step of the app, from connecting a wallet to sharing a passport.' },
    sequence: { chip: 'Sequence', title: 'Record, anchor, verify and share', sub: 'Who talks to whom, in order, when you use the app.' },
    lifecycle: { chip: 'Lifecycle', title: 'Status lifecycle', sub: 'How the anchor status of an event and the warranty status of a product change.' },
  },
  vi: {
    workflow: { chip: 'Quy trình', title: 'Quy trình của dapp', sub: 'Mọi bước của ứng dụng, từ kết nối ví đến chia sẻ passport.' },
    sequence: { chip: 'Trình tự', title: 'Ghi nhận, neo, xác minh và chia sẻ', sub: 'Ai trao đổi với ai, theo thứ tự, khi bạn dùng ứng dụng.' },
    lifecycle: { chip: 'Vòng đời', title: 'Vòng đời trạng thái', sub: 'Trạng thái neo của một sự kiện và trạng thái bảo hành của một sản phẩm thay đổi thế nào.' },
  },
} as const

const LEGEND_TYPES: Record<View, FlowType[]> = {
  workflow: ['ui', 'logic', 'policy', 'action', 'context', 'external'],
  sequence: ['external', 'ui', 'context', 'policy', 'action', 'logic'],
  lifecycle: ['external', 'action', 'logic', 'policy', 'context'],
}

export default function Flowchart() {
  const { t, lang } = useT()
  const { address } = useSession()
  const { products } = useRecords()
  const all = useActivity(address)
  const [view, setView] = useState<View>('workflow')
  const [node, setNode] = useState<string | null>(null)
  const [productId, setProductId] = useState('')
  const vt = VIEW_TEXT[lang][view]

  const filtered = useMemo(() => {
    const nodeKinds = view === 'workflow' && node ? kindsOfNode(node) : []
    const kinds = nodeKinds.length > 0 ? nodeKinds : null
    return all.filter((e) => (!kinds || kinds.includes(e.kind)) && (!productId || e.productId === productId))
  }, [all, node, productId, view])

  const steps = view === 'workflow' ? WORKFLOW_STEPS : view === 'sequence' ? SEQ_STEPS : LIFECYCLE_STEPS
  const detail = (s: number) => (view === 'workflow' ? workflowDetail(s, lang) : view === 'sequence' ? sequenceDetail(s, lang) : lifecycleDetail(s, lang))
  const ui = STAGE_UI[lang]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-balance">{t('flowTitle')}</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">{t('flowIntro')}</p>
      </div>

      <div role="group" aria-label={t('flowTitle')} className="flex flex-wrap gap-2">
        {VIEWS.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setView(v)}
            className={`min-h-[44px] rounded-full border px-5 text-sm font-semibold transition ${
              view === v ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink-soft hover:text-ink'
            }`}
          >
            {VIEW_TEXT[lang][v].chip}
          </button>
        ))}
      </div>

      <FlowStage key={view} title={vt.title} subtitle={vt.sub} steps={steps} detail={detail} legend={<TypeLegend types={LEGEND_TYPES[view]} />}>
        {({ live, step, fit }) =>
          view === 'workflow' ? (
            <FlowDiagram entries={all} selected={node} onSelect={setNode} live={live} step={step} fit={fit} />
          ) : view === 'sequence' ? (
            <SequenceDiagram live={live} step={step} fit={fit} />
          ) : (
            <LifecycleDiagram live={live} step={step} fit={fit} />
          )
        }
      </FlowStage>

      <div className="flex gap-2.5 rounded-xl border border-lime-300/60 bg-lime-50 p-3 text-xs text-lime-950">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-lime-200/70">
          <Info size={13} />
        </span>
        <div>
          <div className="font-semibold">{ui.principlesTitle}</div>
          <p className="mt-0.5 leading-relaxed">{ui.principlesBody}</p>
        </div>
      </div>

      {view === 'workflow' ? <NodeDetail entries={all} selected={node} /> : <p className="text-xs text-ink-mute">{FLOW_TEXT[lang].ui.liveHint}</p>}

      <section className="card space-y-4 p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-xl font-semibold tracking-tight">{t('activityTitle')}</h2>
          <div className="flex flex-wrap items-end gap-3">
            {view === 'workflow' && node && (
              <button className="btn-ghost min-h-[40px] px-3 text-sm" onClick={() => setNode(null)}>
                {t('flowSelected')}: {FLOW_TEXT[lang].nodes[node]?.label ?? node} <X size={14} />
              </button>
            )}
            {products.length > 0 && (
              <div className="w-56">
                <SelectField
                  label={t('navProducts')}
                  value={productId}
                  onChange={setProductId}
                  options={[{ value: '', label: t('activityAll') }, ...products.map((p) => ({ value: p.id, label: p.core.name }))]}
                />
              </div>
            )}
          </div>
        </div>
        <ActivityTimeline entries={filtered} />
      </section>
    </div>
  )
}
