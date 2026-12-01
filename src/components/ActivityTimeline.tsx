import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { useT } from '@/i18n'
import type { DictKey } from '@/i18n/en'
import { ARC_CHAIN_ID } from '@/contracts/registry'
import { buildTxExplorerUrl } from '@/onchain-facts'
import type { ActivityEntry, ActivityTone } from '@/lib/activity'
import { formatDate, formatDateTime } from '@/lib/format'

const ERR_DETAIL: Record<string, DictKey> = {
  rejected: 'errRejected',
  funds: 'errFunds',
  wrongController: 'errWrongController',
  reverted: 'errReverted',
  expired: 'errExpired',
  'no-log': 'errReverted',
  network: 'errNetwork',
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

export default function ActivityTimeline({
  entries,
  limit = 30,
  showProduct = true,
}: {
  entries: ActivityEntry[]
  limit?: number
  showProduct?: boolean
}) {
  const { t, tx, lang } = useT()
  const describe = useDescribe()
  const [shown, setShown] = useState(limit)

  const groups = useMemo(() => {
    const out: { day: string; items: ActivityEntry[] }[] = []
    for (const e of entries.slice(0, shown)) {
      const day = new Intl.DateTimeFormat(lang === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'full' }).format(e.ts)
      const last = out[out.length - 1]
      if (last && last.day === day) last.items.push(e)
      else out.push({ day, items: [e] })
    }
    return out
  }, [entries, shown, lang])

  if (entries.length === 0) return <p className="text-sm text-ink-soft">{t('activityEmpty')}</p>

  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <section key={g.day}>
          <h3 className="mb-2 text-xs font-semibold text-ink-mute">{g.day}</h3>
          <ol className="relative space-y-3 border-l-2 border-line pl-5">
            {g.items.map((e) => {
              const extra = describe(e)
              return (
                <li key={e.id} className="relative">
                  {/* unslop-anything-ignore status-dot */}
                  <span className={`absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-canvas ${DOT[e.tone]}`} />
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="text-[15px] font-semibold text-ink">{tx(`act_${e.kind}`)}</span>
                    <time className="text-xs tabular-nums text-ink-mute">{formatDateTime(e.ts, lang)}</time>
                  </div>
                  <div className="text-sm text-ink-soft">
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
                    <span className="break-words">{extra}</span>
                  </div>
                  {e.txHash && (
                    <a
                      href={buildTxExplorerUrl(ARC_CHAIN_ID, e.txHash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-0.5 inline-flex min-h-[32px] items-center gap-1 text-xs font-semibold text-navy hover:underline"
                    >
                      <ExternalLink size={12} /> {t('viewOnExplorer')}
                    </a>
                  )}
                </li>
              )
            })}
          </ol>
        </section>
      ))}
      {entries.length > shown && (
        <button className="btn-ghost" onClick={() => setShown((n) => n + 30)}>
          {t('activityShowMore')} ({entries.length - shown})
        </button>
      )}
    </div>
  )
}
