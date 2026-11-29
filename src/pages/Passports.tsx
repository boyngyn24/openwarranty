import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ExternalLink, Share2 } from 'lucide-react'
import { useT } from '@/i18n'
import ProductIcon from '@/components/ProductIcon'
import { decodePassport } from '@/lib/passport'
import { loadShortShare } from '@/lib/shortlink'
import { useRecords } from '@/lib/useRecords'

/** Works out where a pasted passport link points: a short link (/p/id#key) or a full one (/passport#data). */
function parseLink(input: string): { kind: 'short'; id: string; key: string } | { kind: 'long'; data: string } | null {
  const v = input.trim()
  if (!v) return null
  let path = ''
  let hash = ''
  try {
    const u = new URL(v, 'https://openwarranty.invalid')
    path = u.pathname
    hash = u.hash.replace(/^#/, '')
  } catch {
    hash = v.replace(/^#/, '')
  }
  const m = path.match(/^\/p\/([A-Za-z0-9]{4,32})\/?$/)
  if (m && hash) return { kind: 'short', id: m[1], key: hash }
  if (hash) return { kind: 'long', data: hash }
  return null
}

export default function Passports() {
  const { t } = useT()
  const navigate = useNavigate()
  const { products } = useRecords()
  const [link, setLink] = useState('')
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)

  const open = async (e: FormEvent) => {
    e.preventDefault()
    const target = parseLink(link)
    if (!target) {
      setError(true)
      return
    }
    setBusy(true)
    setError(false)
    try {
      if (target.kind === 'short') {
        await loadShortShare(target.id, target.key)
        void navigate(`/p/${target.id}#${target.key}`)
      } else {
        await decodePassport(target.data)
        void navigate(`/passport#${target.data}`)
      }
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t('navPassports')}</h1>
        <p className="mt-1 text-sm text-ink-soft">{t('pasSub')}</p>
      </div>

      <form onSubmit={(e) => void open(e)} className="card space-y-3 p-5">
        <div>
          <h2 className="font-display text-lg font-semibold">{t('pasOpenTitle')}</h2>
          <p className="text-xs text-ink-mute">{t('pasOpenHint')}</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input className="input flex-1" value={link} onChange={(e) => setLink(e.target.value)} placeholder={t('pasPaste')} aria-label={t('pasPaste')} />
          <button className="btn-primary" disabled={busy || !link.trim()}>
            <ExternalLink size={16} /> {t('shOpen')}
          </button>
        </div>
        {error && <p className="text-sm font-medium text-red-600">{t('pasInvalid')}</p>}
      </form>

      <section className="card p-5">
        {products.filter((p) => !p.archived).length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-soft">{t('dashEmptyTitle')}</p>
        ) : (
          <ul className="divide-y divide-line">
            {products
              .filter((p) => !p.archived)
              .map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
                  <ProductIcon category={p.core.category} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{p.core.name}</div>
                    <div className="font-mono text-xs text-ink-mute">
                      {t('colPassportId')}: {p.passportId}
                    </div>
                  </div>
                  <Link to={`/products/${p.id}?tab=share`} className="btn-ghost min-h-[40px] px-3 text-sm">
                    <Share2 size={15} /> {t('pasShare')}
                  </Link>
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  )
}
