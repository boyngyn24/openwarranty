import { useState } from 'react'
import { Link } from 'react-router-dom'
import { usePublicClient } from 'wagmi'
import { Loader2, ShieldCheck } from 'lucide-react'
import type { Hex } from 'viem'
import { useT } from '@/i18n'
import { AnchorBadge, VerifyBadge } from '@/components/Badges'
import { ARC_CHAIN_ID } from '@/contracts/registry'
import { eventTypeIndex, recomputeLocal } from '@/lib/commitment'
import { formatDateTime } from '@/lib/format'
import { confirmFromChain } from '@/lib/anchor'
import { useRecords } from '@/lib/useRecords'
import { verifyAgainstChain, type VerifyResult } from '@/lib/verify'
import type { LifecycleEvent, Product } from '@/lib/types'

export default function VerifyCenter() {
  const { t, tx, lang } = useT()
  const { products, log, updateProduct } = useRecords()
  const client = usePublicClient({ chainId: ARC_CHAIN_ID })
  const [results, setResults] = useState<Record<string, VerifyResult | 'loading'>>({})
  const [running, setRunning] = useState(false)

  const rows = products
    .filter((p) => !p.archived)
    .flatMap((p) => p.events.map((e) => ({ p, e })))
    .sort((a, b) => b.e.createdAt - a.e.createdAt)
  const anchored = rows.filter((r) => r.e.anchor.status === 'CONFIRMED').length

  const verify = async (p: Product, e: LifecycleEvent) => {
    setResults((r) => ({ ...r, [e.eventKey]: 'loading' }))
    const res = await verifyAgainstChain(client, {
      eventKey: e.eventKey as Hex,
      commitment: recomputeLocal(e),
      productKey: p.productKey as Hex,
      prevEventKey: e.prevEventKey as Hex,
      version: e.version,
      eventType: eventTypeIndex(e.type),
    })
    setResults((r) => ({ ...r, [e.eventKey]: res }))
    if (res.state === 'MATCH') confirmFromChain(updateProduct, p.id, e, res.onchain ? res.onchain.anchoredAt * 1000 : undefined)
    const kind = res.state === 'MATCH' ? 'verify_match' : res.state === 'MISMATCH' ? 'verify_mismatch' : res.state === 'NOT_ANCHORED' ? 'verify_not_anchored' : 'verify_error'
    log({ kind, productId: p.id, productName: p.core.name, eventType: e.type })
  }

  const verifyAll = async () => {
    setRunning(true)
    for (const { p, e } of rows) await verify(p, e)
    setRunning(false)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('navVerify')}</h1>
          <p className="mt-1 text-xs tabular-nums text-ink-mute">
            {anchored}/{rows.length} {t('ovAnchored')} · {rows.length - anchored} {t('vcPending')}
          </p>
        </div>
        <button className="btn-primary" disabled={running || rows.length === 0 || !client} onClick={() => void verifyAll()}>
          {running ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
          {running ? t('verifying') : t('verifyAll')}
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="card p-10 text-center text-sm text-ink-soft">{t('dashEmptyTitle')}</div>
      ) : (
        <ul className="space-y-3">
          {rows.map(({ p, e }) => {
            const res = results[e.eventKey]
            return (
              <li key={e.eventKey} className="card flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">
                    #{e.version} {tx(`ev_${e.type}`)}
                  </div>
                  <div className="text-xs text-ink-mute">
                    <Link to={`/products/${p.id}`} className="font-medium text-navy hover:underline">
                      {p.core.name}
                    </Link>{' '}
                    · {formatDateTime(e.createdAt, lang)}
                  </div>
                </div>
                <AnchorBadge status={e.anchor.status} />
                {res === 'loading' ? <Loader2 size={16} className="animate-spin text-ink-mute" /> : res ? <VerifyBadge state={res.state} /> : null}
                <button className="btn-ghost min-h-[40px] px-3 text-sm" disabled={res === 'loading'} onClick={() => void verify(p, e)}>
                  <ShieldCheck size={15} /> {t('verifyBtn')}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
