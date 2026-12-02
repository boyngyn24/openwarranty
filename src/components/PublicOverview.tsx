import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ExternalLink, LogIn } from 'lucide-react'
import { useT } from '@/i18n'
import ChainStatsPanel from '@/components/ChainStatsPanel'
import { ARC_CHAIN_ID, REGISTRY_ADDRESS } from '@/contracts/registry'
import { openLogin } from '@/lib/loginModal'
import { resolvePassportLink } from '@/lib/passportLink'
import { buildAddressExplorerUrl, requireChain } from '@/onchain-facts'

function Step({ n, title, body }: { n: number; title: string; body: string }) {
  return (
    <li className="card card-hover p-5">
      <div className="font-mono text-xs font-semibold text-navy">0{n}</div>
      <h2 className="mt-2 font-display text-lg font-semibold">{title}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{body}</p>
    </li>
  )
}

function CheckPassport() {
  const { t } = useT()
  const navigate = useNavigate()
  const [link, setLink] = useState('')
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)

  const open = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(false)
    try {
      void navigate(await resolvePassportLink(link))
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(e) => void open(e)} className="card space-y-3 p-5">
      <div>
        <h2 className="font-display text-lg font-semibold">{t('pubCheckTitle')}</h2>
        <p className="mt-1 text-sm text-ink-soft">{t('pubCheckBody')}</p>
      </div>
      <input className="input" value={link} onChange={(e) => setLink(e.target.value)} placeholder={t('pasPaste')} aria-label={t('pasPaste')} />
      <button className="btn-primary" disabled={busy || !link.trim()}>
        <ExternalLink size={16} /> {t('shOpen')}
      </button>
      {error && <p className="text-sm font-medium text-red-500">{t('pasInvalid')}</p>}
    </form>
  )
}

function OnChain() {
  const { t } = useT()
  const chain = requireChain(ARC_CHAIN_ID)
  return (
    <section className="card p-5">
      <h2 className="font-display text-lg font-semibold">{t('pubRegistryTitle')}</h2>
      <p className="mt-1 text-sm text-ink-soft">
        {chain.name} · {t('pmNetwork')} {chain.chainId}. {t('pubRegistryBody')}
      </p>
      {REGISTRY_ADDRESS && (
        <a href={buildAddressExplorerUrl(ARC_CHAIN_ID, REGISTRY_ADDRESS)} target="_blank" rel="noopener noreferrer" className="mt-3 flex items-center gap-2 rounded-lg border border-line bg-surface-2 px-3 py-2 font-mono text-xs break-all text-ink hover:border-navy/50">
          <span className="min-w-0 flex-1">{REGISTRY_ADDRESS}</span>
          <ExternalLink size={14} className="shrink-0 text-ink-mute" aria-label={t('pmExplorer')} />
        </a>
      )}
      <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <h3 className="font-semibold text-emerald-500">{t('pubOnChain')}</h3>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-ink-soft">
            <li>{t('pubOn1')}</li>
            <li>{t('pubOn2')}</li>
            <li>{t('pubOn3')}</li>
          </ul>
        </div>
        <div>
          <h3 className="font-semibold text-ink">{t('pubOffChain')}</h3>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-ink-soft">
            <li>{t('pubOff1')}</li>
            <li>{t('pubOff2')}</li>
            <li>{t('pubOff3')}</li>
          </ul>
        </div>
      </div>
    </section>
  )
}

/** The Overview for someone who has not signed in: what the app is and everything that is public. */
export default function PublicOverview() {
  const { t } = useT()
  return (
    <div className="stagger space-y-4">
      <section className="card p-6 sm:p-8">
        <h1 className="max-w-2xl text-balance font-display text-3xl font-semibold tracking-tight sm:text-4xl">{t('pubTitle')}</h1>
        <p className="mt-3 max-w-2xl text-pretty leading-relaxed text-ink-soft">{t('pubBody')}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={openLogin}>
            <LogIn size={16} /> {t('connectWallet')}
          </button>
          <Link to="/docs" className="btn-ghost">
            {t('pubDocs')}
          </Link>
          <Link to="/flow" className="btn-ghost">
            {t('navFlow')}
          </Link>
        </div>
      </section>

      <ChainStatsPanel />

      <ol className="grid gap-4 md:grid-cols-3">
        <Step n={1} title={t('pubStep1T')} body={t('pubStep1B')} />
        <Step n={2} title={t('pubStep2T')} body={t('pubStep2B')} />
        <Step n={3} title={t('pubStep3T')} body={t('pubStep3B')} />
      </ol>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <CheckPassport />
        <OnChain />
      </div>
    </div>
  )
}
