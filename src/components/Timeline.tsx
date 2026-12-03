import { useEffect, useMemo, useState } from 'react'
import { usePublicClient } from 'wagmi'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ExternalLink, Loader2, Link2, ShieldCheck } from 'lucide-react'
import type { Hex } from 'viem'
import { useT } from '@/i18n'
import type { DictKey } from '@/i18n/en'
import { ARC_CHAIN_ID } from '@/contracts/registry'
import { buildTxExplorerUrl } from '@/onchain-facts'
import { classifyError, confirmFromChain, useAnchor, type AnchorErrorKind } from '@/lib/anchor'
import { eventTypeIndex, recomputeLocal } from '@/lib/commitment'
import { displayValue, formatDateTime, shortHex } from '@/lib/format'
import { useRecords } from '@/lib/useRecords'
import { readOnchainEvent, verifyAgainstChain, type VerifyResult } from '@/lib/verify'
import type { LifecycleEvent, Product } from '@/lib/types'
import { AnchorBadge, EvidenceBadge, VerifyBadge } from './Badges'

const ERR_KEY: Record<AnchorErrorKind, DictKey> = {
  rejected: 'errRejected',
  funds: 'errFunds',
  wrongController: 'errWrongController',
  sequence: 'errSequence',
  reverted: 'errReverted',
  network: 'errNetwork',
  noContract: 'errNoContract',
  expired: 'errExpired',
  walletParams: 'errWalletParams',
  unknown: 'errUnknown',
}

export default function Timeline({ product }: { product: Product }) {
  const { t, tx, lang } = useT()
  const { updateProduct, log } = useRecords()
  const anchor = useAnchor(updateProduct)
  const client = usePublicClient({ chainId: ARC_CHAIN_ID })
  const [busy, setBusy] = useState<string | null>(null)
  const [results, setResults] = useState<Record<string, VerifyResult | 'loading'>>({})
  const [open, setOpen] = useState<string | null>(null)

  // A row can say FAILED or not anchored while the registry already holds it (for example a receipt that
  // came back too late). Quietly adopt what the chain says.
  const unconfirmedKey = product.events.filter((e) => e.anchor.status !== 'CONFIRMED').map((e) => e.eventKey).join(',')
  useEffect(() => {
    if (!client || !unconfirmedKey) return
    let alive = true
    void (async () => {
      for (const ev of product.events.filter((e) => e.anchor.status !== 'CONFIRMED').slice(0, 20)) {
        try {
          const stored = await readOnchainEvent(client, ev.eventKey as Hex)
          if (!alive) return
          if (stored && stored.commitment.toLowerCase() === ev.commitment.toLowerCase()) confirmFromChain(updateProduct, product.id, ev, stored.anchoredAt * 1000)
        } catch {
          return
        }
      }
    })()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, unconfirmedKey, product.id])

  const pendingKey = product.events.filter((e) => e.anchor.status === 'PENDING').map((e) => e.eventKey).join(',')
  useEffect(() => {
    if (pendingKey) void anchor.reconcile(product)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingKey, product.id])

  const firstOpenIdx = product.events.findIndex((e) => e.anchor.status !== 'CONFIRMED')
  const pendingCount = product.events.filter((e) => e.anchor.status !== 'CONFIRMED').length
  const canAnchor = anchor.ready && anchor.connected

  const report = (kind: AnchorErrorKind | undefined) => {
    if (!kind || kind === 'rejected') return
    toast.error(t(ERR_KEY[kind]))
  }

  const anchorOne = async (ev: LifecycleEvent) => {
    setBusy(ev.eventKey)
    const r = await anchor.anchorOne(product, ev)
    setBusy(null)
    if (r.ok) toast.success(t('anchoredOk'))
    else report(r.kind)
  }

  const anchorAll = async () => {
    setBusy('all')
    const r = await anchor.anchorAll(product)
    setBusy(null)
    if (r.ok) toast.success(t('anchoredOk'))
    else report(r.kind)
  }

  const verify = async (ev: LifecycleEvent) => {
    setResults((r) => ({ ...r, [ev.eventKey]: 'loading' }))
    try {
      const res = await verifyAgainstChain(client, {
        eventKey: ev.eventKey as Hex,
        commitment: recomputeLocal(ev),
        productKey: product.productKey as Hex,
        prevEventKey: ev.prevEventKey as Hex,
        version: ev.version,
        eventType: eventTypeIndex(ev.type),
      })
      setResults((r) => ({ ...r, [ev.eventKey]: res }))
      if (res.state === 'MATCH') confirmFromChain(updateProduct, product.id, ev, res.onchain ? res.onchain.anchoredAt * 1000 : undefined)
      const kind = res.state === 'MATCH' ? 'verify_match' : res.state === 'MISMATCH' ? 'verify_mismatch' : res.state === 'NOT_ANCHORED' ? 'verify_not_anchored' : 'verify_error'
      log({ kind, productId: product.id, productName: product.core.name, eventType: ev.type })
    } catch (e) {
      log({ kind: 'verify_error', productId: product.id, productName: product.core.name, eventType: ev.type })
      setResults((r) => ({ ...r, [ev.eventKey]: { state: 'ERROR', message: String(classifyError(e)) } }))
    }
  }

  const verifyAll = async () => {
    // One round trip for the whole product: the reads are batched into a single multicall.
    await Promise.all(product.events.map((ev) => verify(ev)))
  }

  const ordered = useMemo(() => product.events.map((e, i) => ({ e, i })).reverse(), [product.events])

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="max-w-md text-sm text-ink-soft">{t('anchorHelp')}</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={() => void verifyAll()} disabled={!anchor.ready}>
            <ShieldCheck size={16} /> {t('verifyAll')}
          </button>
          <button className="btn-primary" onClick={() => void anchorAll()} disabled={!canAnchor || pendingCount === 0 || busy !== null} aria-busy={busy === 'all'}>
            {busy === 'all' ? <Loader2 size={16} className="animate-spin" /> : <Link2 size={16} />}
            {busy === 'all' ? t('anchoring') : `${t('anchorAllBtn')} (${pendingCount})`}
          </button>
        </div>
      </div>
      {anchor.stage && <p className="text-sm font-medium text-navy">{anchor.stage === 'pin' ? t('circlePinPrompt') : t('circleSending')}</p>}
      {!anchor.ready && <p className="text-sm text-red-600">{t('noContract')}</p>}
      {anchor.ready && !anchor.connected && <p className="text-sm text-ink-soft">{t('connectToAnchor')}</p>}
      <p className="text-xs text-ink-mute">{t('tlAppendOnly')}</p>

      <ol className="relative space-y-3 border-l-2 border-line pl-5">
        {ordered.map(({ e, i }) => {
          const res = results[e.eventKey]
          const eligible = i === firstOpenIdx && e.anchor.status !== 'PENDING'
          const isOpen = open === e.eventKey
          return (
            <li key={e.eventKey} className="card relative p-4">
              {/* unslop-anything-ignore status-dot */}
              <span className="absolute -left-[27px] top-5 h-3 w-3 rounded-full border-2 border-canvas bg-navy" />
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base font-semibold">{tx(`ev_${e.type}`)}</span>
                    <span className="text-xs tabular-nums text-ink-mute">#{e.version}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-ink-mute">{formatDateTime(e.createdAt, lang)}</div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {e.snapshot.evidence && <EvidenceBadge level={e.snapshot.evidence as never} />}
                  <AnchorBadge status={e.anchor.status} />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {e.anchor.status !== 'CONFIRMED' && (
                  <button className="btn-primary min-h-[40px] px-3 text-sm" disabled={!canAnchor || !eligible || busy !== null} aria-busy={busy === e.eventKey} onClick={() => void anchorOne(e)}>
                    {busy === e.eventKey ? <Loader2 size={15} className="animate-spin" /> : <Link2 size={15} />}
                    {busy === e.eventKey ? t('anchoring') : t('anchorBtn')}
                  </button>
                )}
                <button className="btn-ghost min-h-[40px] px-3 text-sm" onClick={() => void verify(e)} disabled={!anchor.ready || res === 'loading'} aria-busy={res === 'loading'}>
                  {res === 'loading' ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} />}
                  {res === 'loading' ? t('verifying') : t('verifyBtn')}
                </button>
                {res && res !== 'loading' && <VerifyBadge state={res.state} />}
                <button className="ml-auto min-h-[40px] text-sm font-semibold text-ink-soft hover:text-ink" onClick={() => setOpen(isOpen ? null : e.eventKey)}>
                  {t('tlDetails')}
                </button>
              </div>

              {e.anchor.status === 'FAILED' && e.anchor.detail && <p className="mt-1 break-words font-mono text-[11px] text-ink-mute">{e.anchor.detail}</p>}
              {e.anchor.status === 'FAILED' && e.anchor.error && (
                <p className="mt-2 text-sm text-red-600">
                  {t(ERR_KEY[(e.anchor.error as AnchorErrorKind) in ERR_KEY ? (e.anchor.error as AnchorErrorKind) : 'unknown'])}{' '}
                  <Link to="/settings#diagnostics" className="font-semibold underline">
                    {t('diagRun')}
                  </Link>
                </p>
              )}

              {isOpen && (
                <div className="mt-4 space-y-3 border-t border-line pt-3 text-sm">
                  <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
                    {Object.entries(e.snapshot).map(([k, v]) => (
                      <div key={k} className="min-w-0">
                        <dt className="text-xs font-semibold text-ink-mute">{tx(`fl_${k}`)}</dt>
                        <dd className="break-words text-ink">{displayValue(k, v, tx, lang)}</dd>
                      </div>
                    ))}
                  </dl>
                  {e.supersedes && (
                    <p className="text-xs text-ink-soft">
                      {t('tlSupersedes')}: <span className="font-mono">{shortHex(e.supersedes)}</span>
                    </p>
                  )}
                  <div className="space-y-1 rounded-xl bg-canvas p-3 font-mono text-[11px] leading-relaxed text-ink-soft">
                    <div>
                      {t('tlEventKey')}: {shortHex(e.eventKey, 10, 6)}
                    </div>
                    <div>
                      {t('localCommitment')}: {shortHex(recomputeLocal(e), 10, 6)}
                    </div>
                    {res && res !== 'loading' && res.onchain && (
                      <>
                        <div>
                          {t('onchainCommitment')}: {shortHex(res.onchain.commitment, 10, 6)}
                        </div>
                        <div>
                          {t('anchoredBy')}: {shortHex(res.onchain.controller, 8, 6)}
                        </div>
                      </>
                    )}
                  </div>
                  {res && res !== 'loading' && (
                    <p className="text-xs text-ink-soft">
                      {res.state === 'MATCH' ? t('vMatchDesc') : res.state === 'MISMATCH' ? t('vMismatchDesc') : res.state === 'NOT_ANCHORED' ? t('vNotAnchoredDesc') : ''}
                    </p>
                  )}
                  {e.anchor.txHash && (
                    <a
                      href={buildTxExplorerUrl(ARC_CHAIN_ID, e.anchor.txHash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-1.5 font-semibold text-navy hover:underline"
                    >
                      <ExternalLink size={14} /> {t('viewOnExplorer')}
                      {e.anchor.blockNumber ? ` · ${t('tlBlock')} ${e.anchor.blockNumber}` : ''}
                    </a>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
