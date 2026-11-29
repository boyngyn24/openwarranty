import { Link } from 'react-router-dom'
import { Activity, ArrowRight, CalendarClock, Hexagon, Package, Plus, ShieldAlert, ShieldCheck, Sparkles, type LucideIcon } from 'lucide-react'
import { useT } from '@/i18n'
import { useDescribe } from '@/components/ActivityTimeline'
import { WarrantyBadge } from '@/components/Badges'
import ProductIcon from '@/components/ProductIcon'
import { ARC_CHAIN_ID } from '@/contracts/registry'
import { useActivity } from '@/lib/activity'
import { formatDate, formatDateTime } from '@/lib/format'
import { buildSamples } from '@/lib/samples'
import { useRecords } from '@/lib/useRecords'
import { collectAlerts, warrantyStatus } from '@/lib/warranty'

const pad = (n: number) => String(n).padStart(2, '0')

function Stat({ label, value, icon: Icon, tint }: { label: string; value: number; icon: LucideIcon; tint: string }) {
  return (
    <div className="card relative overflow-hidden p-5">
      <span className={`absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl ${tint}`}>
        <Icon size={17} />
      </span>
      <div className="font-display text-4xl font-semibold tabular-nums tracking-tight">{pad(value)}</div>
      <div className="mt-2 text-xs font-medium text-ink-soft">{label}</div>
    </div>
  )
}

export default function Dashboard() {
  const { t, tx, lang } = useT()
  const { products, addMany, log, address } = useRecords()
  const activity = useActivity(address)
  const describe = useDescribe()

  const live = products.filter((p) => !p.archived)
  const statuses = live.map((p) => warrantyStatus(p))
  const active = statuses.filter((s) => s.kind === 'active' || s.kind === 'expiring').length
  const within30 = statuses.filter((s) => s.kind !== 'none' && s.daysLeft !== null && s.daysLeft >= 0 && s.daysLeft <= 30).length
  const expired = statuses.filter((s) => s.kind === 'expired').length
  const alerts = collectAlerts(products)
  const events = products.flatMap((p) => p.events)
  const anchored = events.filter((e) => e.anchor.status === 'CONFIRMED').length
  const recent = [...live].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5)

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-balance">{t('navOverview')}</h1>
          <p className="mt-1 max-w-xl text-sm text-ink-soft">{t('ovSub')}</p>
        </div>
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
              <Sparkles size={16} /> {t('loadSamples')}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label={t('ovDevices')} value={live.length} icon={Package} tint="bg-navy/10 text-navy" />
            <Stat label={t('ovTracked')} value={active} icon={ShieldCheck} tint="bg-emerald-50 text-emerald-600" />
            <Stat label={t('ovWithin30')} value={within30} icon={CalendarClock} tint="bg-amber-50 text-amber-600" />
            <Stat label={t('ovExpired')} value={expired} icon={ShieldAlert} tint="bg-red-50 text-red-500" />
          </div>

          <Link to="/verify" className="card flex flex-wrap items-center gap-4 border-navy/15 bg-navy/5 p-4 transition hover:border-navy/30">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-navy ring-1 ring-navy/15">
              <Hexagon size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">{t('ovBannerTitle')}</div>
              <div className="text-xs text-ink-soft">
                {anchored}/{events.length} {t('ovAnchored')} · {t('ovBannerDesc')}
              </div>
            </div>
            <span className="rounded-lg bg-navy/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-navy">
              {t('testnetChip')} · {ARC_CHAIN_ID}
            </span>
          </Link>

          <div className="grid gap-4 lg:grid-cols-[1.9fr_1fr]">
            <section className="card p-5">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold">{t('recentProducts')}</h2>
                  <p className="text-xs text-ink-mute">{t('recentProductsSub')}</p>
                </div>
                <Link to="/products" className="inline-flex min-h-[32px] items-center gap-1 text-xs font-bold text-navy hover:underline">
                  {t('viewAll')} <ArrowRight size={13} />
                </Link>
              </div>
              <div className="hidden grid-cols-[2fr_1fr_1fr_1.2fr] gap-3 border-b border-line pb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-ink-mute md:grid">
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
                      <Link to={`/products/${p.id}`} className="grid items-center gap-x-3 gap-y-2 py-3 hover:bg-canvas/60 md:grid-cols-[2fr_1fr_1fr_1.2fr]">
                        <span className="flex min-w-0 items-center gap-3">
                          <ProductIcon category={p.core.category} />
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

            <section className="card p-5">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold">{t('attention')}</h2>
                  <p className="text-xs text-ink-mute">{t('attentionSub')}</p>
                </div>
                <span className="rounded-md bg-canvas px-2 py-1 text-[11px] font-semibold text-ink-soft ring-1 ring-line">
                  {alerts.length} {t('nAlerts')}
                </span>
              </div>
              {alerts.length === 0 ? (
                <p className="py-6 text-center text-sm text-ink-soft">{t('alertsEmpty')}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {alerts.slice(0, 5).map((a) => (
                    <li key={a.product.id}>
                      <Link to={`/products/${a.product.id}`} className="flex items-center gap-3 py-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                          <CalendarClock size={16} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{a.product.core.name}</span>
                          <span className="block text-xs text-ink-mute">
                            {t('expiresOn')} {formatDate(a.product.warranty?.end ?? '', lang)}
                          </span>
                        </span>
                        <span className={`text-xs font-bold ${a.kind === 'expired' ? 'text-red-600' : 'text-amber-600'}`}>
                          {a.kind === 'expired' ? t('wsExpired') : `${a.daysLeft} ${t('daysUnit')}`}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <section className="card p-5">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold">{t('recentActivity')}</h2>
                  <p className="text-xs text-ink-mute">{t('recentActivitySub')}</p>
                </div>
                <Link to="/flow" className="rounded-md bg-canvas px-2 py-1 text-[11px] font-semibold text-ink-soft ring-1 ring-line hover:text-ink">
                  {t('timelineChip')}
                </Link>
              </div>
              {activity.length === 0 ? (
                <p className="py-6 text-center text-sm text-ink-soft">{t('activityEmpty')}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {activity.slice(0, 5).map((e) => (
                    <li key={e.id} className="flex items-center gap-3 py-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-canvas text-ink-soft ring-1 ring-line">
                        <Activity size={15} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">
                          {tx(`act_${e.kind}`)}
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

            <section className="card p-5">
              <h2 className="font-display text-lg font-semibold">{t('distribution')}</h2>
              <p className="mb-4 text-xs text-ink-mute">{t('distributionSub')}</p>
              <ul className="space-y-3">
                {dist.map(([cat, n]) => (
                  <li key={cat} className="grid grid-cols-[88px_1fr_20px] items-center gap-3 text-sm">
                    <span className="truncate text-ink-soft">{tx(`cat_${cat}`)}</span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-canvas">
                      <span className="block h-full rounded-full bg-navy" style={{ width: `${(n / maxDist) * 100}%` }} />
                    </span>
                    <span className="text-right text-xs font-semibold tabular-nums">{n}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  )
}
