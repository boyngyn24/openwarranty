import { fetchCover } from '@/lib/media'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { usePublicClient } from 'wagmi'
import { ExternalLink, EyeOff, Loader2, ShieldAlert, ShieldCheck } from 'lucide-react'
import type { Hex } from 'viem'
import { useT } from '@/i18n'
import type { DictKey } from '@/i18n/en'
import { EvidenceBadge, VerifyBadge } from '@/components/Badges'
import Modal from '@/components/Modal'
import { ARC_CHAIN_ID } from '@/contracts/registry'
import { buildTxExplorerUrl } from '@/onchain-facts'
import { displayValue, formatDateTime, safeText, shortHex } from '@/lib/format'
import { isUnofficialHost, officialOrigin } from '@/lib/host'
import {
  decodePassport,
  ESSENTIAL_FIELDS,
  hiddenCount,
  recomputePassportCommitment,
  revealedValue,
  type PassportEvent,
  type PassportPayload,
} from '@/lib/passport'
import { loadShortShare, ShareError } from '@/lib/shortlink'
import { EVENT_TYPES, type EvidenceLevel } from '@/lib/types'
import { verifyAgainstChain, type VerifyResult } from '@/lib/verify'

interface EventCheck {
  payloadOk: boolean
  recomputed: Hex | null
  result: VerifyResult | 'loading'
}

const LOAD_ERR: Record<string, DictKey> = {
  notFound: 'ppNotFound',
  badKey: 'ppNoKey',
  unreachable: 'ppUnreachable',
  rejected: 'ppUnreachable',
}

/** Remounts the view whenever the link changes, so no state needs resetting by hand. */
/** The shared cover photo. It is fetched encrypted and opened with the key carried inside the passport; a failure just hides it. */
function CoverPhoto({ cv, alt }: { cv: { id: string; k: string }; alt: string }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    let made: string | null = null
    fetchCover(cv)
      .then((blob) => {
        if (!alive) return
        made = URL.createObjectURL(blob)
        setUrl(made)
      })
      .catch(() => undefined)
    return () => {
      alive = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [cv])
  if (!url) return null
  return <img src={url} alt={alt} className="mb-4 h-44 w-full rounded-xl object-cover ring-1 ring-line sm:h-56" />
}

export default function Passport() {
  const { hash } = useLocation()
  const { id } = useParams()
  return <PassportView key={`${id ?? ''}${hash}`} id={id} raw={hash.replace(/^#/, '')} />
}

function PassportView({ id, raw }: { id?: string; raw: string }) {
  const { t, tx, lang } = useT()
  const client = usePublicClient({ chainId: ARC_CHAIN_ID })
  const [data, setData] = useState<PassportPayload | null>(null)
  const [error, setError] = useState<DictKey | null>(null)
  const [checks, setChecks] = useState<Record<string, EventCheck>>({})
  const [running, setRunning] = useState(false)
  const [detail, setDetail] = useState<string | null>(null)


  const runChecks = useCallback(
    async (p: PassportPayload) => {
      setRunning(true)
      // Recompute every fingerprint first, show all rows as "checking", then ask the registry for all of them at once.
      // Reads issued together travel as one multicall request, so a long passport verifies in about one round trip.
      const prepared = p.ev.map((e) => {
        const recomputed = recomputePassportCommitment(e)
        const payloadOk = recomputed !== null && recomputed.toLowerCase() === e.c.toLowerCase()
        return { e, recomputed, payloadOk }
      })
      setChecks(Object.fromEntries(prepared.map(({ e, recomputed, payloadOk }) => [e.k, { payloadOk, recomputed, result: 'loading' as const }])))
      await Promise.all(
        prepared.map(async ({ e, recomputed, payloadOk }) => {
          const result = recomputed
            ? await verifyAgainstChain(client, {
                eventKey: e.k as Hex,
                commitment: recomputed,
                productKey: p.pk as Hex,
                prevEventKey: e.p as Hex,
                version: e.n,
                eventType: e.t,
              })
            : ({ state: 'MISMATCH' } as VerifyResult)
          setChecks((c) => ({ ...c, [e.k]: { payloadOk, recomputed, result } }))
        }),
      )
      setRunning(false)
    },
    [client],
  )

  useEffect(() => {
    let alive = true
    const load = id ? loadShortShare(id, raw) : raw ? decodePassport(raw) : Promise.reject(new Error('empty'))
    load
      .then((p) => {
        if (!alive) return
        setData(p)
        void runChecks(p)
      })
      .catch((e: unknown) => alive && setError(e instanceof ShareError ? LOAD_ERR[e.kind] : 'ppInvalid'))
    return () => {
      alive = false
    }
  }, [id, raw, runChecks])

  const summary = useMemo(() => {
    if (!data) return null
    const reg = data.ev.find((e) => e.t === 0)
    const get = (f: string) => {
      const v = reg ? revealedValue(reg, f) : undefined
      return v === undefined ? undefined : safeText(v)
    }
    return { name: get('name'), brand: get('brand'), model: get('model'), category: get('category') }
  }, [data])

  const controller = useMemo(() => {
    for (const e of data?.ev ?? []) {
      const c = checks[e.k]?.result
      if (c && c !== 'loading' && c.onchain) return c.onchain.controller
    }
    return null
  }, [data, checks])

  if (error) return <div className="card mx-auto max-w-md p-8 text-center text-ink-soft">{t(error)}</div>
  if (!data)
    return (
      <div className="flex items-center justify-center gap-2 p-8 text-ink-soft">
        <Loader2 size={16} className="animate-spin" /> {t('loading')}
      </div>
    )

  const all = data.ev.map((e) => checks[e.k]).filter(Boolean)
  const done = all.length === data.ev.length && all.every((c) => c.result !== 'loading')
  const allMatch = done && all.every((c) => c.payloadOk && c.result !== 'loading' && c.result.state === 'MATCH')
  const anyPayloadBad = all.some((c) => !c.payloadOk)
  const open = data.ev.find((e) => e.k === detail)

  return (
    <div className="space-y-5">
      {isUnofficialHost() && (
        <div role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          <ShieldAlert size={16} className="mt-0.5 shrink-0" />
          <span>
            {t('ppHostWarn')} <span className="font-mono">{officialOrigin()}</span>
          </span>
        </div>
      )}
      <header className="card p-5">
        {data.cv && <CoverPhoto cv={data.cv} alt={t('ppCoverAlt')} />}
        <div className="flex items-center gap-2 text-xs font-semibold text-ink-mute">
          <ShieldCheck size={14} /> {t('ppTitle')}
        </div>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-balance">{summary?.name ?? t('ppHiddenField')}</h1>
        <p className="mt-1 text-ink-soft">{[summary?.brand, summary?.model, summary?.category ? tx(`cat_${summary.category}`) : undefined].filter(Boolean).join(' · ')}</p>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="label">{t('ppPassportId')}</dt>
            <dd className="font-mono">{data.id}</dd>
          </div>
          <div>
            <dt className="label">{t('ppController')}</dt>
            <dd className="font-mono text-xs">{controller ? shortHex(controller, 8, 6) : '—'}</dd>
          </div>
          <div>
            <dt className="label">{t('ppSharedAt')}</dt>
            <dd>{formatDateTime(data.at, lang)}</dd>
          </div>
        </dl>
        <p className="mt-4 text-xs text-ink-mute">{t('ppReadOnly')}</p>
      </header>

      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="text-sm">
          {running && (
            <span className="flex items-center gap-2 text-ink-soft">
              <Loader2 size={15} className="animate-spin" /> {t('verifying')}
            </span>
          )}
          {allMatch && <span className="font-semibold text-emerald-700">{t('ppChainOk')}</span>}
          {anyPayloadBad && <span className="font-semibold text-red-600">{t('ppPayloadBad')}</span>}
        </div>
        <button className="btn-ghost" disabled={running || !client} onClick={() => void runChecks(data)}>
          <ShieldCheck size={16} /> {t('ppVerifyAll')}
        </button>
      </div>

      {done && !allMatch && (
        <div role="alert" className="flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          <ShieldAlert size={16} className="mt-0.5 shrink-0" />
          <span>{t('ppUnverifiedWarn')}</span>
        </div>
      )}

      <ol className="space-y-3">
        {data.ev.map((e) => {
          const c = checks[e.k]
          const type = EVENT_TYPES[e.t]
          const essential = (ESSENTIAL_FIELDS[type] ?? []).filter((f) => revealedValue(e, f) !== undefined && revealedValue(e, f) !== '')
          const evidence = revealedValue(e, 'evidence') as EvidenceLevel | undefined
          const nothingShown = Object.keys(e.f).length === 0
          return (
            <li key={e.k} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-display font-semibold">{tx(`ev_${type}`)}</span>
                  <span className="text-xs tabular-nums text-ink-mute">#{e.n}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {evidence && <EvidenceBadge level={evidence} />}
                  {c ? c.result === 'loading' ? <Loader2 size={16} className="animate-spin text-ink-mute" /> : <VerifyBadge state={c.payloadOk ? c.result.state : 'MISMATCH'} /> : null}
                </div>
              </div>
              {nothingShown ? (
                <p className="mt-3 flex items-center gap-2 text-sm text-ink-mute">
                  <EyeOff size={14} /> {t('ppHiddenEvent')}
                </p>
              ) : (
                essential.length > 0 && (
                  <dl className="mt-3 grid gap-x-4 gap-y-2 sm:grid-cols-2">
                    {essential.map((f) => (
                      <div key={f} className="min-w-0">
                        <dt className="text-xs font-semibold text-ink-mute">{tx(`fl_${f}`)}</dt>
                        <dd className="break-words text-sm">{displayValue(f, revealedValue(e, f) ?? '', tx, lang)}</dd>
                      </div>
                    ))}
                  </dl>
                )
              )}
              <button className="mt-3 inline-flex min-h-[40px] items-center text-sm font-bold text-navy hover:underline" onClick={() => setDetail(e.k)}>
                {t('ppDetails')}
              </button>
            </li>
          )
        })}
      </ol>
      <p className="text-xs text-ink-mute">{t('ppCaveat')}</p>

      {open && <DetailModal event={open} check={checks[open.k]} onClose={() => setDetail(null)} />}
    </div>
  )
}

function DetailModal({ event: e, check, onClose }: { event: PassportEvent; check?: EventCheck; onClose: () => void }) {
  const { t, tx, lang } = useT()
  const type = EVENT_TYPES[e.t]
  const essential = new Set(ESSENTIAL_FIELDS[type] ?? [])
  const others = Object.keys(e.f).filter((f) => !essential.has(f) && f !== 'evidence')
  const hidden = hiddenCount(e)
  const res = check && check.result !== 'loading' ? check.result : null
  const evidence = revealedValue(e, 'evidence') as EvidenceLevel | undefined

  return (
    <Modal title={`#${e.n} ${tx(`ev_${type}`)}`} onClose={onClose}>
      {evidence && (
        <div className="flex flex-wrap items-center gap-2">
          <EvidenceBadge level={evidence} />
        </div>
      )}

      <section>
        <h3 className="mb-2 text-xs font-semibold text-ink-mute">{t('ppOtherFields')}</h3>
        {others.length === 0 ? (
          <p className="text-sm text-ink-soft">{t('none')}</p>
        ) : (
          <dl className="space-y-2.5">
            {others.map((f) => (
              <div key={f} className="min-w-0">
                <dt className="text-xs font-semibold text-ink-mute">{tx(`fl_${f}`)}</dt>
                <dd className="break-words text-sm">{displayValue(f, revealedValue(e, f) ?? '', tx, lang)}</dd>
              </div>
            ))}
          </dl>
        )}
        {hidden > 0 && (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-mute">
            <EyeOff size={12} /> {hidden} {t('hiddenFields')} · {t('ppHiddenField')}
          </p>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-xs font-semibold text-ink-mute">{t('ppTechnical')}</h3>
        <div className="flex flex-wrap items-center gap-2">
          {check && check.result !== 'loading' && <VerifyBadge state={check.payloadOk ? check.result.state : 'MISMATCH'} />}
          <span className={`text-xs font-semibold ${check?.payloadOk ? 'text-emerald-700' : 'text-red-600'}`}>
            {check ? (check.payloadOk ? t('ppIntegrityOk') : t('ppPayloadBad')) : ''}
          </span>
        </div>
        <div className="space-y-1 rounded-xl bg-canvas p-3 font-mono text-[11px] leading-relaxed text-ink-soft">
          <div>
            {t('tlEventKey')}: {shortHex(e.k, 10, 6)}
          </div>
          <div>
            {t('ppPrevKey')}: {/^0x0+$/.test(e.p) ? '—' : shortHex(e.p, 10, 6)}
          </div>
          <div>
            {t('localCommitment')}: {check?.recomputed ? shortHex(check.recomputed, 10, 6) : '—'}
          </div>
          {res?.onchain && (
            <>
              <div>
                {t('onchainCommitment')}: {shortHex(res.onchain.commitment, 10, 6)}
              </div>
              <div>
                {t('anchoredBy')}: {shortHex(res.onchain.controller, 8, 6)}
              </div>
              <div>
                {t('ppAnchoredAt')}: {formatDateTime(res.onchain.anchoredAt * 1000, lang)}
              </div>
            </>
          )}
        </div>
        {res && (
          <p className="text-xs text-ink-soft">
            {res.state === 'MATCH' ? t('vMatchDesc') : res.state === 'MISMATCH' ? t('vMismatchDesc') : res.state === 'NOT_ANCHORED' ? t('vNotAnchoredDesc') : ''}
          </p>
        )}
        {e.x && (
          <a href={buildTxExplorerUrl(ARC_CHAIN_ID, e.x)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-navy hover:underline">
            <ExternalLink size={14} /> {t('viewOnExplorer')}
          </a>
        )}
      </section>
    </Modal>
  )
}
