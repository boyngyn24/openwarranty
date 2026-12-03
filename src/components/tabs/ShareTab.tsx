import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Check, Copy, ExternalLink, Lock, Share2 } from 'lucide-react'
import { useT } from '@/i18n'
import { displayValue } from '@/lib/format'
import { allSelection, buildPassport, defaultSelection, encodePassport, type Selection } from '@/lib/passport'
import { getShareBase } from '@/lib/share'
import { createShortShare } from '@/lib/shortlink'
import { coverDoc } from '@/components/ProductPhoto'
import { getImage } from '@/lib/images'
import { uploadCover } from '@/lib/media'
import { useRecords } from '@/lib/useRecords'
import type { Product } from '@/lib/types'

/**
 * Address of the deployed app (for example https://openwarranty.vercel.app). When set, share links always point
 * there, even while the app is open inside the Arc Studio preview, where getShareBase() would return a studio.arc.io address.
 */
const PUBLIC_APP_URL = (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined)?.trim().replace(/\/+$/, '') || undefined

export default function ShareTab({ product }: { product: Product }) {
  const { t, tx, lang } = useT()
  const { log, address } = useRecords()
  const [sel, setSel] = useState<Selection>(() => defaultSelection(product))
  const [base, setBase] = useState<string | null>(null)
  const [share, setShare] = useState<{ kind: 'short'; id: string; key: string } | { kind: 'long'; hash: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [withCover, setWithCover] = useState(false)
  const hasCover = Boolean(coverDoc(product))

  useEffect(() => {
    let alive = true
    void getShareBase().then((b) => alive && setBase(PUBLIC_APP_URL ?? b))
    return () => {
      alive = false
    }
  }, [])

  const chosen = (ek: string, fields: string[]) => sel[ek] ?? defaultSelection(product)[ek] ?? fields

  const toggle = (ek: string, field: string) => {
    setShare(null)
    setSel((s) => {
      const cur = new Set(s[ek] ?? defaultSelection(product)[ek] ?? [])
      if (cur.has(field)) cur.delete(field)
      else cur.add(field)
      return { ...s, [ek]: Array.from(cur) }
    })
  }

  const create = async () => {
    setBusy(true)
    try {
      const full: Selection = {}
      for (const ev of product.events) full[ev.eventKey] = chosen(ev.eventKey, Object.keys(ev.snapshot))
      const payload = buildPassport(product, full)
      const cover = coverDoc(product)
      let coverFailed = false
      if (withCover && cover && address) {
        try {
          const thumb = (await getImage(address, cover.id))?.thumb
          if (thumb) payload.cv = await uploadCover(thumb)
        } catch {
          coverFailed = true
        }
      }
      try {
        const { id, key } = await createShortShare(payload)
        setShare({ kind: 'short', id, key })
      } catch {
        // the long link cannot carry a cover: it would not fit
        delete payload.cv
        setShare({ kind: 'long', hash: await encodePassport(payload) })
      }
      if (coverFailed) toast.error(t('shCoverFailed'))
      const shown = Object.values(full).reduce((n, f) => n + f.length, 0)
      log({ kind: 'share_created', productId: product.id, productName: product.core.name, detail: `${shown}` })
    } finally {
      setBusy(false)
    }
  }

  const link = !base || !share ? '' : share.kind === 'short' ? `${base}/p/${share.id}#${share.key}` : `${base}/passport#${share.hash}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      toast.success(t('copied'))
      setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error(t('errUnknown'))
    }
  }

  return (
    <div className="space-y-5">
      <section className="card space-y-4 p-5">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Share2 size={18} /> {t('shTitle')}
          </h2>
          <p className="mt-1 text-sm text-ink-soft">{t('shHelp')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={() => { setShare(null); setSel(defaultSelection(product)) }}>
            {t('shPublic')}
          </button>
          <button className="btn-ghost" onClick={() => { setShare(null); setSel(allSelection(product)) }}>
            {t('shAll')}
          </button>
        </div>

        {product.events.length === 0 ? (
          <p className="text-sm text-ink-soft">{t('shNoEvents')}</p>
        ) : (
          <ul className="space-y-3">
            {product.events.map((ev) => {
              const fields = Object.keys(ev.snapshot)
              const on = chosen(ev.eventKey, fields)
              return (
                <li key={ev.eventKey} className="rounded-xl bg-canvas p-3">
                  <div className="mb-1 flex items-center justify-between text-sm font-semibold">
                    <span>
                      #{ev.version} {tx(`ev_${ev.type}`)}
                    </span>
                    <span className="text-xs font-medium text-ink-mute">
                      {fields.length - on.length} {t('hiddenFields')}
                    </span>
                  </div>
                  <ul className="grid gap-x-4 sm:grid-cols-2">
                    {fields.map((f) => (
                      <li key={f}>
                        <label className="flex min-h-[40px] cursor-pointer items-start gap-2 py-1.5 text-sm">
                          <input type="checkbox" className="mt-1" checked={on.includes(f)} onChange={() => toggle(ev.eventKey, f)} />
                          <span className="min-w-0">
                            <span className="block text-xs font-semibold text-ink-mute">{tx(`fl_${f}`)}</span>
                            <span className="block truncate text-ink">{displayValue(f, ev.snapshot[f], tx, lang)}</span>
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </li>
              )
            })}
          </ul>
        )}
        <p className="text-xs text-ink-mute">{t('shUnanchoredNote')}</p>
        <label className={`flex items-start gap-2 text-sm ${hasCover ? '' : 'opacity-60'}`}>
          <input type="checkbox" className="mt-1" checked={withCover && hasCover} disabled={!hasCover} onChange={(e) => setWithCover(e.target.checked)} />
          <span>
            <span className="block font-semibold">{t('shCover')}</span>
            <span className="block text-xs text-ink-mute">{hasCover ? t('shCoverWarn') : t('shCoverNone')}</span>
          </span>
        </label>
        <button className="btn-primary" onClick={() => void create()} disabled={busy || !base || product.events.length === 0} aria-busy={busy}>
          {busy ? t('loading') : t('shCreate')}
        </button>
      </section>

      {link && share && (
        <section className="card space-y-3 p-5">
          <h3 className="font-display text-base font-semibold">{t('shLink')}</h3>
          <textarea readOnly className="input min-h-[88px] break-all py-2 font-mono text-xs" value={link} onFocus={(e) => e.currentTarget.select()} />
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => void copy()}>
              {copied ? <Check size={16} /> : <Copy size={16} />} {t('copy')}
            </button>
            <a className="btn-ghost" href={link} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={16} /> {t('shOpen')}
            </a>
          </div>
          {share?.kind === 'short' && <p className="text-xs text-ink-soft">{t('shShortOk')}</p>}
          {share?.kind === 'long' && <p className="text-sm text-amber-700">{t('shFallback')}</p>}
          {share?.kind === 'long' && share.hash.length > 1000 && <p className="text-sm text-amber-700">{t('shLengthWarn')}</p>}
          <p className="flex items-start gap-2 text-xs text-ink-soft">
            <Lock size={14} className="mt-0.5 shrink-0" /> {t('shSecretNote')}
          </p>
        </section>
      )}
    </div>
  )
}
