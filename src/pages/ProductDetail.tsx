import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useT } from '@/i18n'
import { WarrantyBadge } from '@/components/Badges'
import DocsTab from '@/components/tabs/DocsTab'
import OverviewTab from '@/components/tabs/OverviewTab'
import RepairsTab from '@/components/tabs/RepairsTab'
import ShareTab from '@/components/tabs/ShareTab'
import WarrantyTab from '@/components/tabs/WarrantyTab'
import Timeline from '@/components/Timeline'
import ActivityTimeline from '@/components/ActivityTimeline'
import { useActivity } from '@/lib/activity'
import { useRecords } from '@/lib/useRecords'
import { warrantyStatus } from '@/lib/warranty'

type Tab = 'overview' | 'warranty' | 'repairs' | 'docs' | 'timeline' | 'share'
const TABS: { id: Tab; key: 'tabOverview' | 'tabWarranty' | 'tabRepairs' | 'tabDocs' | 'tabTimeline' | 'tabShare' }[] = [
  { id: 'overview', key: 'tabOverview' },
  { id: 'warranty', key: 'tabWarranty' },
  { id: 'repairs', key: 'tabRepairs' },
  { id: 'docs', key: 'tabDocs' },
  { id: 'timeline', key: 'tabTimeline' },
  { id: 'share', key: 'tabShare' },
]

export default function ProductDetail() {
  const { t, tx } = useT()
  const { id } = useParams()
  const { products, address } = useRecords()
  const activity = useActivity(address)
  const [params] = useSearchParams()
  const initial = params.get('tab')
  const [tab, setTab] = useState<Tab>(TABS.some((x) => x.id === initial) ? (initial as Tab) : 'overview')
  const product = products.find((p) => p.id === id)

  if (!product) {
    return (
      <div className="space-y-4">
        <p className="text-ink-soft">{t('notFound')}</p>
        <Link to="/" className="btn-ghost">
          <ArrowLeft size={16} /> {t('back')}
        </Link>
      </div>
    )
  }

  const ws = warrantyStatus(product)
  return (
    <div className="space-y-5">
      <Link to="/products" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
        <ArrowLeft size={16} /> {t('back')}
      </Link>

      <header className="card p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-balance">{product.core.name}</h1>
          {product.isSample && <span className="chip bg-violet-50 text-violet-700">{t('sampleBadge')}</span>}
          {product.archived && <span className="chip bg-stone-100 text-stone-600">{t('archivedBadge')}</span>}
        </div>
        <p className="mt-1 text-ink-soft">{[product.core.brand, product.core.model, tx(`cat_${product.core.category}`)].filter(Boolean).join(' · ')}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <WarrantyBadge kind={ws.kind} daysLeft={ws.daysLeft} />
          <span className="font-mono text-xs text-ink-mute">
            {t('ppPassportId')}: {product.passportId}
          </span>
        </div>
        <p className="mt-3 text-xs text-ink-mute">{t('controllerNote')}</p>
      </header>

      <div className="-mx-4 overflow-x-auto px-4">
        <div role="tablist" className="flex w-max gap-1 rounded-2xl bg-white p-1 ring-1 ring-line">
          {TABS.map((x) => (
            <button
              key={x.id}
              role="tab"
              aria-selected={tab === x.id}
              onClick={() => setTab(x.id)}
              className={`min-h-[40px] rounded-xl px-3.5 text-sm font-semibold transition ${tab === x.id ? 'bg-navy text-white' : 'text-ink-soft hover:bg-canvas'}`}
            >
              {t(x.key)}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && <OverviewTab product={product} />}
      {tab === 'warranty' && <WarrantyTab product={product} />}
      {tab === 'repairs' && <RepairsTab product={product} />}
      {tab === 'docs' && <DocsTab product={product} />}
      {tab === 'timeline' && <Timeline product={product} />}
      {tab === 'share' && <ShareTab product={product} />}

      <section className="card space-y-4 p-5">
        <h2 className="font-display text-lg font-semibold tracking-tight">{t('activityFor')}</h2>
        <ActivityTimeline entries={activity.filter((e) => e.productId === product.id)} limit={10} showProduct={false} />
      </section>
    </div>
  )
}
