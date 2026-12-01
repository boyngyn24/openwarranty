import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Plus } from 'lucide-react'
import { useT } from '@/i18n'
import type { DictKey } from '@/i18n/en'
import CohortLines from '@/components/analysis/CohortLines'
import FunnelChart from '@/components/analysis/FunnelChart'
import RetentionHeatmap from '@/components/analysis/RetentionHeatmap'
import SparkCard from '@/components/analysis/SparkCard'
import SummaryCard from '@/components/analysis/SummaryCard'
import { useActivity } from '@/lib/activity'
import { cohorts as buildCohorts, downloadCsv, toCsv } from '@/lib/analysisCohorts'
import { FUNNEL_IDS, recordFunnel } from '@/lib/analysisFunnel'
import { lastMonths, monthLabel, summarize } from '@/lib/analysisMonths'
import { useRecords } from '@/lib/useRecords'

const RANGES = [3, 6, 12] as const
type Range = (typeof RANGES)[number]

export default function Analysis() {
  const { t, tx, lang } = useT()
  const { products, address } = useRecords()
  const activity = useActivity(address)
  const [months, setMonths] = useState<Range>(6)
  const [now] = useState(() => Date.now())

  const live = products.filter((p) => !p.archived)
  const sharedIds = useMemo(() => new Set(activity.filter((a) => a.kind === 'share_created' && a.productId).map((a) => a.productId as string)), [activity])
  const summary = useMemo(() => summarize(products, now, months), [products, now, months])
  const stages = useMemo(() => recordFunnel(products, sharedIds), [products, sharedIds])
  const cohorts = useMemo(() => buildCohorts(products, now, months), [products, now, months])

  const range = lastMonths(now, months)
  const rangeText = `${monthLabel(range[0], lang, true)} - ${monthLabel(range[range.length - 1], lang, true)}`
  const cohortLabels = cohorts.map((c) => monthLabel(c.month, lang, true))
  const names = Object.fromEntries(FUNNEL_IDS.map((id) => [id, tx(`fn_${id}` as DictKey)]))
  const dropLabels = Object.fromEntries(FUNNEL_IDS.map((id) => [id, tx(`fd_${id}` as DictKey)]))
  const anchoredShare = summary.events > 0 ? Math.round((summary.confirmed / summary.events) * 100) : 0

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      [t('anSummary'), rangeText],
      [t('mDevices'), summary.devices],
      [t('mRecords'), summary.events],
      [t('mAnchored'), summary.confirmed],
      [t('mPerDevice'), summary.perDevice],
      [],
      [t('anFunnelTitle'), t('cmdProducts')],
      ...stages.map((s) => [names[s.id], s.count]),
      [],
      [t('anRetTitle'), ...Array.from({ length: Math.max(0, ...cohorts.map((c) => c.retention.length)) }, (_, k) => k)],
      ...cohorts.map((c, i) => [cohortLabels[i], ...c.retention.map((p) => `${Math.round(p * 100)}%`)]),
    ]
    downloadCsv(`openwarranty-analysis-${new Date(now).toISOString().slice(0, 10)}.csv`, toCsv(rows))
  }

  return (
    <div className="stagger space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-balance">{t('navAnalysis')}</h1>
        <div className="flex items-center gap-2">
          <select className="input h-10 min-h-0 w-auto pr-8 text-sm" aria-label={t('periodLabel')} value={months} onChange={(e) => setMonths(Number(e.target.value) as Range)}>
            {RANGES.map((r) => (
              <option key={r} value={r}>
                {t(`anRange${r}` as DictKey)}
              </option>
            ))}
          </select>
          <button className="btn-ghost min-h-[40px] px-3 text-sm" onClick={exportCsv} disabled={live.length === 0}>
            <Download size={15} /> {t('anExport')}
          </button>
        </div>
      </div>

      {live.length === 0 ? (
        <div className="card flex flex-col items-center px-6 py-14 text-center">
          <h2 className="font-display text-xl font-semibold">{t('anEmptyTitle')}</h2>
          <p className="mt-2 max-w-sm text-sm text-ink-soft">{t('anEmptyBody')}</p>
          <Link to="/products/new" className="btn-primary mt-6">
            <Plus size={18} /> {t('addProduct')}
          </Link>
        </div>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr]">
            <SparkCard title={t('mRecords')} range={rangeText} total={summary.events} prevTotal={summary.prevTotal} series={summary.series} prevSeries={summary.prevSeries} note={t('anPrevNote')} />
            <SummaryCard
              title={t('anSummary')}
              range={rangeText}
              metrics={[
                { label: t('mDevices'), value: summary.devices },
                { label: t('mRecords'), value: summary.events },
                { label: t('mAnchored'), value: anchoredShare, suffix: '%' },
                { label: t('mPerDevice'), value: summary.perDevice, decimals: true },
              ]}
            />
          </div>

          <section className="card rounded-2xl p-5">
            <h2 className="font-display text-lg font-semibold">{t('anFunnelTitle')}</h2>
            <p className="mb-4 text-xs text-ink-mute">{t('anFunnelSub')}</p>
            <FunnelChart stages={stages} names={names} dropLabels={dropLabels} ariaLabel={`${t('anFunnelTitle')}: ${stages.map((s) => `${names[s.id]} ${s.count}`).join(', ')}`} />
          </section>

          <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
            <section className="card rounded-2xl p-5">
              <h2 className="font-display text-lg font-semibold">{t('anLinesTitle')}</h2>
              <p className="mb-4 text-xs text-ink-mute">{t('anLinesSub')}</p>
              <CohortLines cohorts={cohorts} labels={cohortLabels} axisLabel={t('anLinesAxis')} ariaLabel={t('anLinesTitle')} />
            </section>
            <section className="card rounded-2xl p-5">
              <h2 className="font-display text-lg font-semibold">{t('anRetTitle')}</h2>
              <p className="mb-4 text-xs text-ink-mute">{t('anRetSub')}</p>
              <RetentionHeatmap cohorts={cohorts} labels={cohortLabels} columnLabel={t('anRetCol')} sizeLabel={t('anRetSize')} ariaLabel={t('anRetTitle')} />
            </section>
          </div>
        </>
      )}
    </div>
  )
}
