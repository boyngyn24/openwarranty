import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '@/i18n'
import type { DictKey } from '@/i18n/en'
import { myChainStats, useChainStats } from '@/lib/chainStats'
import { EVENT_TYPES } from '@/lib/types'
import { useRecords } from '@/lib/useRecords'
import { warrantyStatus } from '@/lib/warranty'

const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 1000) / 10}%` : '-')

function Table({ head, rows, numeric = [] }: { head: string[]; rows: (string | JSX.Element)[][]; numeric?: number[] }) {
  return (
    <div className="overflow-x-auto rounded-lg ring-1 ring-line">
      <table className="w-full min-w-max border-collapse text-left text-sm">
        <thead className="bg-surface-2 text-xs text-ink-mute">
          <tr>
            {head.map((h, i) => (
              <th key={h} scope="col" className={`whitespace-nowrap px-3 py-2 font-medium ${numeric.includes(i) ? 'text-right' : ''}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r, i) => (
            <tr key={i} className="transition-colors hover:bg-surface-2/60">
              {r.map((c, j) => (
                <td key={j} className={`px-3 py-2 ${j === 0 ? 'font-medium text-ink' : 'text-ink-soft'} ${numeric.includes(j) ? 'text-right tabular-nums' : ''}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** The signed-in wallet's own numbers, as tables: this wallet against the whole registry, and its devices. */
export default function WalletStatsPanel() {
  const { t, tx } = useT()
  const { address, products } = useRecords()
  const { stats } = useChainStats()
  const live = products.filter((p) => !p.archived)
  const mine = myChainStats(address)
  const [now] = useState(() => Date.now())

  const devices = live.map((p) => {
    const w = warrantyStatus(p, now)
    const anchored = p.events.filter((e) => e.anchor.status === 'CONFIRMED').length
    const status = w.kind === 'none' ? t('wsNone') : `${t(`ws${w.kind[0].toUpperCase()}${w.kind.slice(1)}` as DictKey)}${w.daysLeft !== null ? ` (${w.daysLeft} ${t('daysUnit')})` : ''}`
    return [
      <Link key={p.id} to={`/products/${p.id}`} className="text-navy hover:underline">
        {p.core.name}
      </Link>,
      tx(`cat_${p.core.category}`),
      status,
      String(p.repairs.length),
      String(p.documents.length),
      `${anchored}/${p.events.length}`,
    ]
  })

  return (
    <section className="card space-y-5 p-5" aria-labelledby="wallet-stats">
      <div>
        <h2 id="wallet-stats" className="font-display text-lg font-semibold">
          {t('wsTitle')}
        </h2>
        <p className="text-xs text-ink-mute">{t('wsSub')}</p>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">{t('wsDevices')}</h3>
        <Table head={[t('colProduct'), t('wsColCategory'), t('colWarrantyEnd'), t('wsColRepairs'), t('wsColDocs'), t('wsColAnchored')]} rows={devices} numeric={[3, 4, 5]} />
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">{t('wsVsRegistry')}</h3>
        {mine && stats ? (
          <Table
            head={[t('wsColMeasure'), t('wsColMine'), t('wsColNetwork'), t('wsColShare')]}
            numeric={[1, 2, 3]}
            rows={[
              [t('chainEvents'), String(mine.count), String(stats.total), pct(mine.count, stats.total)],
              [t('chainProducts'), String(mine.products), String(stats.products), pct(mine.products, stats.products)],
              [t('chainWallets'), '1', String(stats.wallets), pct(1, stats.wallets)],
            ]}
          />
        ) : (
          <p className="text-sm text-ink-soft">{stats ? t('wsNoneOnChain') : t('wsLoading')}</p>
        )}
      </div>

      {mine && stats && mine.count > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">{t('chainByType')}</h3>
          <Table
            head={[t('wsColType'), t('wsColMine'), t('wsColNetwork'), t('wsColShare')]}
            numeric={[1, 2, 3]}
            rows={EVENT_TYPES.map((type, i) => [tx(`ev_${type}`), String(mine.byType[i] ?? 0), String(stats.byType[i] ?? 0), pct(mine.byType[i] ?? 0, stats.byType[i] ?? 0)])}
          />
        </div>
      )}
    </section>
  )
}
