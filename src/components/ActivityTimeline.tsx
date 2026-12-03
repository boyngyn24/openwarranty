import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { useT } from '@/i18n'
import type { DictKey } from '@/i18n/en'
import { ARC_CHAIN_ID } from '@/contracts/registry'
import { buildTxExplorerUrl } from '@/onchain-facts'
import type { ActivityEntry, ActivityTone } from '@/lib/activity'
import { formatDate } from '@/lib/format'

const ERR_DETAIL: Record<string, DictKey> = {
  rejected: 'errRejected',
  funds: 'errFunds',
  wrongController: 'errWrongController',
  sequence: 'errSequence',
  reverted: 'errReverted',
  expired: 'errExpired',
  'no-log': 'errReverted',
  network: 'errNetwork',
  walletParams: 'errWalletParams',
  unknown: 'errUnknown',
  noContract: 'errNoContract',
}

const DOT: Record<ActivityTone, string> = {
  info: 'bg-navy',
  success: 'bg-emerald-500',
  error: 'bg-red-500',
}

export function useDescribe() {
  const { t, tx, lang } = useT()
  return (e: ActivityEntry): string => {
    const parts: string[] = []
    if (e.eventType) parts.push(tx(`ev_${e.eventType}`))
    const d = e.detail
    if (d) {
      if (e.kind === 'anchor_failed') parts.push(t(ERR_DETAIL[d] ?? 'errUnknown'))
      else if (e.kind === 'anchor_confirmed') parts.push(`${t('actBlock')} ${d}`)
      else if (e.kind === 'record_corrected') parts.push(tx(`fl_${d}`))
      else if (e.kind === 'warranty_saved') parts.push(`${t('expiresOn')} ${formatDate(d, lang)}`)
      else if (e.kind === 'share_created') parts.push(`${d} ${t('actShown')}`)
      else if (e.kind === 'reminder_changed' && (d === 'on' || d === 'off')) parts.push(d === 'on' ? t('yes') : t('no'))
      else parts.push(d)
    }
    return parts.join(' · ')
  }
}

const GROUP_WINDOW = 10 * 60 * 1000

interface Row {
  first: ActivityEntry
  items: ActivityEntry[]
}

/** Consecutive entries of the same kind for the same product within ten minutes collapse into one row. */
function collapse(entries: ActivityEntry[]): Row[] {
  const rows: Row[] = []
  for (const e of entries) {
    const last = rows[rows.length - 1]
    const prev = last?.items[last.items.length - 1]
    if (last && prev && prev.kind === e.kind && prev.productId === e.productId && prev.ts - e.ts <= GROUP_WINDOW) last.items.push(e)
    else rows.push({ first: e, items: [e] })
  }
  return rows
}

const TITLE_TONE: Record<ActivityTone, string> = {
  info: 'text-ink',
  success: 'text-ink',
  error: 'text-red-500',
}

export default function ActivityTimeline({
  entries,
  limit = 14,
  showProduct = true,
}: {
  entries: ActivityEntry[]
  limit?: number
  showProduct?: boolean
}) {
  const { t, tx, lang } = useT()
  const describe = useDescribe()
  const [shown, setShown] = useState(limit)
  const rows = useMemo(() => collapse(entries), [entries])

  const groups = useMemo(() => {
    const dayFmt = new Intl.DateTimeFormat(lang === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'medium' })
    const out: { day: string; rows: Row[] }[] = []
    for (const r of rows.slice(0, shown)) {
      const day = dayFmt.format(r.first.ts)
      const last = out[out.length - 1]
      if (last && last.day === day) last.rows.push(r)
      else out.push({ day, rows: [r] })
    }
    return out
  }, [rows, shown, lang])

  if (entries.length === 0) return <p className="text-sm text-ink-soft">{t('activityEmpty')}</p>

  const timeFmt = new Intl.DateTimeFormat(lang === 'vi' ? 'vi-VN' : 'en-GB', { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="space-y-3">
      {groups.map((g) => (
        <section key={g.day}>
          <h3 className="mb-1 text-xs font-medium text-ink-mute">{g.day}</h3>
          <ol className="divide-y divide-line/60 rounded-lg border border-line/70">
            {g.rows.map(({ first: e, items }) => {
              const extras = [...new Set(items.map(describe).filter(Boolean))]
              const extra = extras.join(', ')
              const tx0 = items.find((i) => i.txHash)?.txHash
              return (
                <li key={e.id} className="grid grid-cols-[3rem_1fr_auto] items-center gap-2 px-3 py-1.5 text-sm" title={extra || undefined}>
                  <time className="text-xs tabular-nums text-ink-mute">{timeFmt.format(e.ts)}</time>
                  <div className="flex min-w-0 items-center gap-2">
                    {/* unslop-anything-ignore status-dot */}
                    <span className={`h-2 w-2 shrink-0 rounded-full ${DOT[e.tone]}`} />
                    <span className={`shrink-0 font-semibold ${TITLE_TONE[e.tone]}`}>{tx(`act_${e.kind}`)}</span>
                    <span className="min-w-0 truncate text-ink-soft">
                      {showProduct && e.productName && (
                        <>
                          {e.productId ? (
                            <Link to={`/products/${e.productId}`} className="font-medium text-navy hover:underline">
                              {e.productName}
                            </Link>
                          ) : (
                            e.productName
                          )}
                          {extra ? ' · ' : ''}
                        </>
                      )}
                      {extra}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {items.length > 1 && <span className="rounded-md bg-surface-2 px-1.5 text-xs font-semibold tabular-nums text-ink-soft">×{items.length}</span>}
                    {tx0 && (
                      <a
                        href={buildTxExplorerUrl(ARC_CHAIN_ID, tx0)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-7 w-7 items-center justify-center rounded-md text-ink-mute transition hover:text-navy"
                        aria-label={t('viewOnExplorer')}
                        title={t('viewOnExplorer')}
                      >
                        <ExternalLink size={14} />
                      </a>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
      {rows.length > shown && (
        <button className="btn-ghost" onClick={() => setShown((n) => n + 14)}>
          {t('activityShowMore')} ({rows.length - shown})
        </button>
      )}
    </div>
  )
}
