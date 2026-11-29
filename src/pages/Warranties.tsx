import { Link } from 'react-router-dom'
import { BellRing, ShieldAlert, TriangleAlert } from 'lucide-react'
import { useT } from '@/i18n'
import { WarrantyBadge } from '@/components/Badges'
import ProductIcon from '@/components/ProductIcon'
import { formatDate } from '@/lib/format'
import { useRecords } from '@/lib/useRecords'
import { collectAlerts, warrantyStatus } from '@/lib/warranty'

export default function Warranties() {
  const { t, lang } = useT()
  const { products } = useRecords()
  const alerts = collectAlerts(products)
  const rows = products
    .filter((p) => !p.archived && p.warranty?.end)
    .map((p) => ({ p, ws: warrantyStatus(p) }))
    .sort((a, b) => (a.ws.daysLeft ?? 0) - (b.ws.daysLeft ?? 0))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t('navWarranties')}</h1>
        <p className="mt-1 text-sm text-ink-soft">{t('whSub')}</p>
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold">{t('alertsTitle')}</h2>
        {alerts.length === 0 ? (
          <div className="card flex items-center gap-3 p-5 text-sm text-ink-soft">
            <BellRing size={20} className="text-ink-mute" /> {t('alertsEmpty')}
          </div>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {alerts.map((a) => {
              const expired = a.kind === 'expired'
              const Icon = expired ? ShieldAlert : TriangleAlert
              return (
                <li key={a.product.id}>
                  <Link to={`/products/${a.product.id}`} className="card flex items-center gap-4 p-4 transition hover:border-navy/30">
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${expired ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'}`}>
                      <Icon size={20} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-display font-semibold">{a.product.core.name}</div>
                      <div className="text-sm text-ink-soft">
                        {expired ? t('alertsExpired') : t('alertsExpiring')} · {formatDate(a.product.warranty?.end ?? '', lang)}
                      </div>
                    </div>
                    <div className={`text-right font-display text-xl font-semibold tabular-nums ${expired ? 'text-red-600' : 'text-amber-600'}`}>
                      {Math.abs(a.daysLeft)}
                      <div className="text-[11px] font-medium text-ink-mute">{expired ? t('daysAgo') : t('daysLeft')}</div>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="card p-5">
        {rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-soft">{t('whNone')}</p>
        ) : (
          <>
            <div className="hidden grid-cols-[2fr_1fr_1.2fr] gap-3 border-b border-line pb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-ink-mute md:grid">
              <span>{t('colProduct')}</span>
              <span>{t('colWarrantyEnd')}</span>
              <span>{t('colStatus')}</span>
            </div>
            <ul className="divide-y divide-line">
              {rows.map(({ p, ws }) => (
                <li key={p.id}>
                  <Link to={`/products/${p.id}`} className="grid items-center gap-x-3 gap-y-2 py-3 hover:bg-canvas/60 md:grid-cols-[2fr_1fr_1.2fr]">
                    <span className="flex min-w-0 items-center gap-3">
                      <ProductIcon category={p.core.category} />
                      <span className="truncate text-sm font-semibold">{p.core.name}</span>
                    </span>
                    <span className="text-sm tabular-nums text-ink-soft">{formatDate(p.warranty?.end ?? '', lang)}</span>
                    <span>
                      <WarrantyBadge kind={ws.kind} daysLeft={ws.daysLeft} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  )
}
