import { Link } from 'react-router-dom'
import { Wrench } from 'lucide-react'
import { useT } from '@/i18n'
import { EvidenceBadge } from '@/components/Badges'
import { formatDate, formatMoney } from '@/lib/format'
import { useRecords } from '@/lib/useRecords'

export default function Repairs() {
  const { t, lang } = useT()
  const { products } = useRecords()
  const rows = products
    .flatMap((p) => p.repairs.map((r) => ({ p, r })))
    .sort((a, b) => b.r.date.localeCompare(a.r.date))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t('navRepairs')}</h1>
        <p className="mt-1 text-sm text-ink-soft">{t('repSub')}</p>
      </div>
      {rows.length === 0 ? (
        <div className="card flex flex-col items-center px-6 py-14 text-center">
          <Wrench size={26} className="text-ink-mute" />
          <p className="mt-3 text-sm text-ink-soft">{t('rpEmpty')}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map(({ p, r }) => (
            <li key={r.id}>
              <Link to={`/products/${p.id}`} className="card block p-4 transition hover:border-navy/30">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-display font-semibold">{r.issue}</div>
                    <div className="text-sm text-ink-soft">
                      {p.core.name} · {formatDate(r.date, lang)}
                      {r.provider ? ` · ${r.provider}` : ''}
                    </div>
                  </div>
                  <EvidenceBadge level={r.evidence} />
                </div>
                {(r.result || r.cost) && (
                  <p className="mt-2 text-sm text-ink-soft">
                    {r.result}
                    {r.result && r.cost ? ' · ' : ''}
                    {r.cost ? formatMoney(r.cost, r.currency, lang) : ''}
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
