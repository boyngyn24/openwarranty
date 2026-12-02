import { ExternalLink } from 'lucide-react'
import { useT } from '@/i18n'
import { ARC_CHAIN_ID } from '@/contracts/registry'
import type { AnchorLog, ChainStats } from '@/lib/chainStats'
import { EVENT_TYPES } from '@/lib/types'
import { buildAddressExplorerUrl, buildTxExplorerUrl } from '@/onchain-facts'

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`

function ago(sec: number, lang: string): string {
  const diff = Math.round((sec * 1000 - Date.now()) / 1000)
  const abs = Math.abs(diff)
  const rtf = new Intl.RelativeTimeFormat(lang === 'vi' ? 'vi' : 'en', { numeric: 'auto' })
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86_400) return rtf.format(Math.round(diff / 3600), 'hour')
  return rtf.format(Math.round(diff / 86_400), 'day')
}

export { ago }

/** Share of anchors by event type, as plain bars. */
export function TypeBars({ stats }: { stats: ChainStats }) {
  const { tx } = useT()
  const max = Math.max(1, ...stats.byType)
  return (
    <ul className="space-y-2.5">
      {EVENT_TYPES.map((type, i) => (
        <li key={type} className="grid grid-cols-[minmax(0,9rem)_1fr_2rem] items-center gap-3 text-sm">
          <span className="truncate text-ink-soft">{tx(`ev_${type}`)}</span>
          <span className="h-1.5 overflow-hidden rounded-full bg-surface-2">
            <span className="block h-full rounded-full bg-navy transition-[width] duration-700 ease-out" style={{ width: `${(stats.byType[i] / max) * 100}%` }} />
          </span>
          <span className="text-right font-semibold tabular-nums">{stats.byType[i]}</span>
        </li>
      ))}
    </ul>
  )
}

/** The wallets that anchored the most, with a bar for their share of all anchors. */
export function TopWallets({ stats }: { stats: ChainStats }) {
  const max = Math.max(1, ...stats.topWallets.map((w) => w.count))
  return (
    <ul className="space-y-2.5">
      {stats.topWallets.map((w) => (
        <li key={w.address} className="grid grid-cols-[minmax(0,8.5rem)_1fr_2rem] items-center gap-3 text-sm">
          <a href={buildAddressExplorerUrl(ARC_CHAIN_ID, w.address)} target="_blank" rel="noopener noreferrer" className="truncate font-mono text-xs text-ink-soft hover:text-navy hover:underline">
            {short(w.address)}
          </a>
          <span className="h-1.5 overflow-hidden rounded-full bg-surface-2">
            <span className="block h-full rounded-full bg-emerald-500 transition-[width] duration-700 ease-out" style={{ width: `${(w.count / max) * 100}%` }} />
          </span>
          <span className="text-right font-semibold tabular-nums">{w.count}</span>
        </li>
      ))}
    </ul>
  )
}

/** The newest anchors, each linked to its transaction. */
export function RecentAnchors({ logs }: { logs: AnchorLog[] }) {
  const { t, tx, lang } = useT()
  return (
    <ol className="divide-y divide-line/60 rounded-lg border border-line/70">
      {logs.map((l) => (
        <li key={`${l.txHash}-${l.logIndex}`} className="grid grid-cols-[1fr_auto] items-center gap-3 px-3 py-2 text-sm">
          <div className="min-w-0">
            <span className="font-semibold">{tx(`ev_${EVENT_TYPES[l.eventType] ?? 'PRODUCT_REGISTERED'}`)}</span>
            <span className="ml-2 font-mono text-xs text-ink-mute">#{l.version}</span>
            <div className="truncate text-xs text-ink-soft">
              {short(l.controller)} · {ago(l.timestamp, lang)}
            </div>
          </div>
          <a
            href={buildTxExplorerUrl(ARC_CHAIN_ID, l.txHash)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-8 w-8 items-center justify-center rounded-md text-ink-mute transition hover:text-navy"
            aria-label={t('viewOnExplorer')}
            title={t('viewOnExplorer')}
          >
            <ExternalLink size={14} />
          </a>
        </li>
      ))}
    </ol>
  )
}
