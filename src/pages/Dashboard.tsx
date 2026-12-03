import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ArrowRight, FlaskConical, Plus } from 'lucide-react'
import { useT } from '@/i18n'
import ChainStatsPanel from '@/components/ChainStatsPanel'
import WalletStatsPanel from '@/components/WalletStatsPanel'
import type { DictKey } from '@/i18n/en'
import { useDescribe } from '@/components/ActivityTimeline'
import { WarrantyBadge } from '@/components/Badges'
import { AnchorBarsCard, RecordsCard } from '@/components/overview/ChartCards'
import ExpiryCard from '@/components/overview/ExpiryCard'
import PortfolioCard, { type Period } from '@/components/overview/PortfolioCard'
import ProductPhoto from '@/components/ProductPhoto'
import { useActivity } from '@/lib/activity'
import { formatDate, formatDateTime } from '@/lib/format'
import { nextToExpire } from '@/lib/overview'
import { buildSamples } from '@/lib/samples'
import { useRecords } from '@/lib/useRecords'
import { collectAlerts, warrantyStatus } from '@/lib/warranty'

export default function Dashboard() {
  const { t, tx, lang } = useT()
  const { products, addMany, log, address } = useRecords()
  const activity = useActivity(address)
  const describe = useDescribe()
  const [period, setPeriod] = useState<Period>(30)
  const [now] = useState(() => Date.now())

  const live = products.filter((p) => !p.archived)
  const alerts = collectAlerts(products)
  const recent = [...live].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5)
  const expiry = useMemo(() => nextToExpire(products, now), [products, now])

  const byCategory = new Map<string, number>()
  for (const p of live) byCategory.set(p.core.category, (byCategory.get(p.core.category) ?? 0) + 1)
  const dist = [...byCategory.entries()].sort((a, b) => b[1] - a[1])
  const maxDist = Math.max(1, ...dist.map(([, n]) => n))

  const loadSamples = () => {
    const samples = buildSamples()
    addMany(samples)
    log({ kind: 'samples_loaded', detail: samples.map((s) => s.core.name).join(', ') })
  }

  return (
    <div className="stagger space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-balance">{t('navOverview')}</h1>
        <Link to="/products/new" className="btn-primary">
          <Plus size={18} /> {t('addProduct')}
        </Link>
      </div>

      {live.length === 0 ? (
        <div className="card flex flex-col items-center px-6 py-14 text-center">
          <h2 className="font-display text-xl font-semibold">{t('dashEmptyTitle')}</h2>
          <p className="mt-2 max-w-sm text-sm text-ink-soft">{t('dashEmptyBody')}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link to="/products/new" className="btn-primary">
              <Plus size={18} /> {t('addProduct')}
            </Link>
            <button className="btn-ghost" onClick={loadSamples}>
              <FlaskConical size={16} /> {t('loadSamples')}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
            <PortfolioCard live={live} period={period} onPeriod={setPeriod} now={now} />
            <ExpiryCard pick={expiry} />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
            <RecordsCard products={products} now={now} />
            <AnchorBarsCard products={products} now={now} />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <section className="card rounded-2xl p-5">
              <div className="mb-3 flex items-start justify-between gap-3">
                <h2 className="font-display text-lg font-semibold">{t('recentProducts')}</h2>
                <Link to="/products" className="inline-flex min-h-[32px] items-center gap-1 text-xs font-semibold text-navy hover:underline">
                  {t('viewAll')} <ArrowRight size={13} />
                </Link>
              </div>
              <div className="hidden grid-cols-[2fr_1fr_1fr_1.2fr] gap-3 border-b border-line pb-2 text-xs font-medium text-ink-mute md:grid">
                <span>{t('colProduct')}</span>
                <span>{t('colPurchased')}</span>
                <span>{t('colWarrantyEnd')}</span>
                <span>{t('colStatus')}</span>
              </div>
              <ul className="divide-y divide-line">
                {recent.map((p) => {
                  const ws = warrantyStatus(p)
                  return (
                    <li key={p.id}>
                      <Link to={`/products/${p.id}`} className="grid items-center gap-x-3 gap-y-2 rounded-lg py-3 transition-colors hover:bg-surface-2/60 md:grid-cols-[2fr_1fr_1fr_1.2fr]">
                        <span className="flex min-w-0 items-center gap-3">
                          <ProductPhoto product={p} />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold">{p.core.name}</span>
                            <span className="block truncate text-xs text-ink-mute">{[p.core.brand, p.core.variant].filter(Boolean).join(' · ') || tx(`cat_${p.core.category}`)}</span>
                          </span>
                        </span>
                        <span className="hidden text-sm tabular-nums text-ink-soft md:block">{p.purchase?.date ? formatDate(p.purchase.date, lang) : '—'}</span>
                        <span className="hidden text-sm tabular-nums text-ink-soft md:block">{p.warranty?.end ? formatDate(p.warranty.end, lang) : '—'}</span>
                        <span>
                          <WarrantyBadge kind={ws.kind} daysLeft={ws.daysLeft} />
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>

            <section className="card rounded-2xl p-5">
              <div className="mb-3 flex items-start justify-between gap-3">
                <h2 className="font-display text-lg font-semibold">{t('attention')}</h2>
                <span className="chip bg-surface-2 px-2 py-0.5 text-ink-soft">
                  {alerts.length} {t('nAlerts')}
                </span>
              </div>
              {alerts.length === 0 ? (
                <p className="py-6 text-center text-sm text-ink-soft">{t('alertsEmpty')}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {alerts.slice(0, 5).map((a) => (
                    <li key={a.product.id}>
                      <Link to={`/products/${a.product.id}`} className="flex items-center gap-3 rounded-lg py-3 transition-colors hover:bg-surface-2/60">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{a.product.core.name}</span>
                          <span className="block text-xs text-ink-mute">
                            {t('expiresOn')} {formatDate(a.product.warranty?.end ?? '', lang)}
                          </span>
                        </span>
                        <span className={`text-xs font-bold ${a.kind === 'expired' ? 'text-red-600' : 'text-amber-600'}`}>{a.kind === 'expired' ? t('wsExpired') : `${a.daysLeft} ${t('daysUnit')}`}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <section className="card rounded-2xl p-5">
              <div className="mb-3 flex items-start justify-between gap-3">
                <h2 className="font-display text-lg font-semibold">{t('recentActivity')}</h2>
                <Link to="/flow" className="chip bg-surface-2 px-2 py-0.5 text-ink-soft transition-colors hover:text-ink">
                  {t('timelineChip')}
                </Link>
              </div>
              {activity.length === 0 ? (
                <p className="py-6 text-center text-sm text-ink-soft">{t('activityEmpty')}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {activity.slice(0, 5).map((e) => (
                    <li key={e.id} className="flex items-center gap-3 py-3">
                      <Activity size={15} className="shrink-0 text-ink-mute" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">
                          {tx(`act_${e.kind}` as DictKey)}
                          {e.productName ? ` · ${e.productName}` : ''}
                        </span>
                        <span className="block truncate text-xs text-ink-mute">{describe(e) || '—'}</span>
                      </span>
                      <time className="hidden shrink-0 text-xs tabular-nums text-ink-mute sm:block">{formatDateTime(e.ts, lang)}</time>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card rounded-2xl p-5">
              <h2 className="mb-3 font-display text-lg font-semibold">{t('tabCategory')}</h2>
              <ul className="space-y-3">
                {dist.map(([cat, n]) => (
                  <li key={cat} className="grid grid-cols-[96px_1fr_24px] items-center gap-3 text-sm">
                    <span className="truncate text-ink-soft">{tx(`cat_${cat}` as DictKey)}</span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                      <span className="block h-full rounded-full bg-navy transition-[width] duration-700 ease-out" style={{ width: `${(n / maxDist) * 100}%` }} />
                    </span>
                    <span className="text-right text-xs font-semibold tabular-nums">{n}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <WalletStatsPanel />

          <ChainStatsPanel />
        </>
      )}
    </div>
  )
}
