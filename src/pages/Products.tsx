import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Plus, Sparkles } from 'lucide-react'
import { useT } from '@/i18n'
import { AnchorBadge, WarrantyBadge } from '@/components/Badges'
import ProductIcon from '@/components/ProductIcon'
import { buildSamples } from '@/lib/samples'
import { useRecords } from '@/lib/useRecords'
import { warrantyStatus } from '@/lib/warranty'

export default function Products() {
  const { t, tx } = useT()
  const { products, addMany, log } = useRecords()
  const [params] = useSearchParams()
  const q = (params.get('q') ?? '').trim().toLowerCase()
  const [showArchived, setShowArchived] = useState(false)

  const visible = products
    .filter((p) => showArchived || !p.archived)
    .filter((p) => !q || [p.core.name, p.core.brand, p.core.model, p.core.variant].join(' ').toLowerCase().includes(q))
  const hasArchived = products.some((p) => p.archived)

  const loadSamples = () => {
    const samples = buildSamples()
    addMany(samples)
    log({ kind: 'samples_loaded', detail: samples.map((s) => s.core.name).join(', ') })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('navMyProducts')}</h1>
          <p className="mt-1 text-sm text-ink-soft">{t('productsSub')}</p>
        </div>
        <Link to="/products/new" className="btn-primary">
          <Plus size={18} /> {t('addProduct')}
        </Link>
      </div>

      {visible.length === 0 ? (
        <div className="card flex flex-col items-center px-6 py-14 text-center">
          <h2 className="font-display text-xl font-semibold">{q ? t('noMatch') : t('dashEmptyTitle')}</h2>
          {!q && <p className="mt-2 max-w-sm text-sm text-ink-soft">{t('dashEmptyBody')}</p>}
          {!q && (
            <button className="btn-ghost mt-6" onClick={loadSamples}>
              <Sparkles size={16} /> {t('loadSamples')}
            </button>
          )}
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {visible.map((p) => {
            const ws = warrantyStatus(p)
            const confirmed = p.events.filter((e) => e.anchor.status === 'CONFIRMED').length
            return (
              <li key={p.id}>
                <Link to={`/products/${p.id}`} className="card group block p-5 transition hover:-translate-y-0.5 hover:border-navy/30">
                  <div className="flex items-start gap-3">
                    <ProductIcon category={p.core.category} size={44} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate font-display text-lg font-semibold tracking-tight">{p.core.name}</h2>
                        {p.isSample && <span className="chip bg-violet-50 text-violet-700">{t('sampleBadge')}</span>}
                        {p.archived && <span className="chip bg-stone-100 text-stone-600">{t('archivedBadge')}</span>}
                      </div>
                      <p className="truncate text-sm text-ink-soft">{[p.core.brand, p.core.model, tx(`cat_${p.core.category}`)].filter(Boolean).join(' · ')}</p>
                    </div>
                    <ArrowRight size={18} className="mt-1 shrink-0 text-ink-mute transition group-hover:translate-x-0.5" />
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <WarrantyBadge kind={ws.kind} daysLeft={ws.daysLeft} />
                    <AnchorBadge status={confirmed === p.events.length ? 'CONFIRMED' : 'LOCAL'} />
                    <span className="text-xs tabular-nums text-ink-mute">
                      {confirmed}/{p.events.length} {t('eventsCount')}
                    </span>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      {hasArchived && (
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-ink-soft">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          {t('showArchived')}
        </label>
      )}
    </div>
  )
}
