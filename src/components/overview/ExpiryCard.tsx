import { Link } from 'react-router-dom'
import { useT } from '@/i18n'
import { WarrantyBadge } from '@/components/Badges'
import CountUp from '@/components/motion/CountUp'
import ProductPhoto from '@/components/ProductPhoto'
import { formatDate } from '@/lib/format'
import { localIso, type ExpiryPick } from '@/lib/overview'

/** The warranty that ends next, with how far through its term it is. */
export default function ExpiryCard({ pick }: { pick: ExpiryPick | null }) {
  const { t, lang } = useT()
  if (!pick) {
    return (
      <section className="card flex flex-col justify-center rounded-2xl p-5">
        <h2 className="text-sm text-ink-soft">{t('ovNextTitle')}</h2>
        <p className="mt-3 text-sm text-ink-soft">{t('ovNextNone')}</p>
      </section>
    )
  }
  const { product, status } = pick
  const days = Math.abs(status.daysLeft ?? 0)
  const expired = status.kind === 'expired'
  const pct = Math.round(pick.progress * 100)

  return (
    <Link to={`/products/${product.id}`} className="card card-hover block rounded-2xl p-5">
      <div className="flex items-start gap-3">
        <ProductPhoto product={product} size={56} />
        <div className="min-w-0 flex-1">
          <div className="text-sm text-ink-soft">{t('ovNextTitle')}</div>
          <div className="truncate font-display text-lg font-semibold">{product.core.name}</div>
          <div className="mt-1">
            <WarrantyBadge kind={status.kind} daysLeft={status.daysLeft} />
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-xl bg-surface-2 p-4">
        <div className="flex items-baseline gap-2">
          <span className="font-display text-4xl font-semibold tracking-tight">
            <CountUp value={days} />
          </span>
          <span className="text-sm text-ink-soft">{expired ? t('ovDaysAgo') : t('ovDaysLeft')}</span>
        </div>

        <div className="relative mt-5 h-1 rounded-full bg-line" role="img" aria-label={`${pct}%`}>
          <span className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-navy to-amber-400 transition-[width] duration-1000 ease-out" style={{ width: `${pct}%` }} />
          <span
            className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-canvas bg-ink transition-[left] duration-1000 ease-out"
            style={{ left: `${pct}%` }}
          />
        </div>
        <div className="mt-3 flex justify-between text-xs">
          <span>
            <span className="block text-ink-mute">{t('ovStart')}</span>
            <span className="tabular-nums text-ink-soft">{formatDate(localIso(pick.start), lang)}</span>
          </span>
          <span className="text-right">
            <span className="block text-ink-mute">{t('ovEnd')}</span>
            <span className="tabular-nums text-ink-soft">{formatDate(localIso(pick.end), lang)}</span>
          </span>
        </div>
      </div>
    </Link>
  )
}
