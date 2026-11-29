import { ConnectKitButton } from 'connectkit'
import { ExternalLink, Loader2, LogIn, ShieldAlert, Wallet } from 'lucide-react'
import { useT } from '@/i18n'
import { circleConfigured, inIframe, startGoogleLogin, useCircleSession } from '@/lib/circleSession'

/** Public address of the deployed app, where Google sign-in can run outside Arc Studio. */
const PUBLIC_APP_URL = (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined)?.trim() || undefined

function GoogleCard() {
  const { t } = useT()
  const circle = useCircleSession()
  const busy = circle.step === 'redirecting' || circle.step === 'creatingWallet'

  return (
    <div className="card flex flex-col p-6">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-navy text-white">
        <LogIn size={20} />
      </div>
      <h2 className="mt-4 font-display text-xl font-semibold tracking-tight">{t('googleTitle')}</h2>
      <p className="mt-2 text-pretty text-sm leading-relaxed text-ink-soft">{t('googleBody')}</p>
      <ul className="mt-3 space-y-1 text-xs text-ink-soft">
        <li>{t('googleNoUsdc')}</li>
        <li>{t('googlePin')}</li>
      </ul>

      <div className="mt-5 flex-1" />
      {!circleConfigured ? (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">{t('googleNotConfigured')}</p>
      ) : inIframe ? (
        <>
          <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">{t('googleNewTab')}</p>
          {PUBLIC_APP_URL && (
            <a className="btn-primary" href={PUBLIC_APP_URL} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={16} /> {t('googleOpenTab')}
            </a>
          )}
        </>
      ) : (
        <button className="btn-primary" disabled={busy} onClick={() => void startGoogleLogin()}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />}
          {circle.step === 'creatingWallet' ? t('googleCreating') : busy ? t('googleRedirecting') : t('googleButton')}
        </button>
      )}
      {circle.error && <p className="mt-3 text-xs text-red-700">{circle.error === 'expired' ? t('googleExpired') : `${t('googleError')} ${circle.error}`}</p>}
      {circleConfigured && circle.trace.length > 0 && (
        <details className="mt-3 text-[11px] text-ink-mute">
          <summary className="cursor-pointer font-semibold">{t('googleDebug')}</summary>
          <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-canvas p-2 font-mono text-[10px] leading-relaxed text-ink-soft">{circle.trace.join('\n')}</pre>
        </details>
      )}
      <p className="mt-4 flex gap-2 text-[11px] leading-snug text-ink-mute">
        <ShieldAlert size={14} className="mt-0.5 shrink-0" /> {t('googleLossWarning')}
      </p>
    </div>
  )
}

function EvmCard() {
  const { t } = useT()
  return (
    <div className="card flex flex-col p-6">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-white">
        <Wallet size={20} />
      </div>
      <h2 className="mt-4 font-display text-xl font-semibold tracking-tight">{t('evmTitle')}</h2>
      <p className="mt-2 text-pretty text-sm leading-relaxed text-ink-soft">{t('evmBody')}</p>
      <ul className="mt-3 space-y-1 text-xs text-ink-soft">
        <li>{t('evmGas')}</li>
      </ul>
      <div className="mt-5 flex-1" />
      <div className="flex">
        <ConnectKitButton label={t('connectWallet')} />
      </div>
      {typeof window !== 'undefined' && !(window as unknown as { ethereum?: unknown }).ethereum && (
        <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">{t('noWalletHint')}</p>
      )}
    </div>
  )
}

export function ConnectGate() {
  const { t } = useT()
  return (
    <div className="mx-auto mt-6 max-w-3xl text-center">
      <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">{t('signInTitle')}</h1>
      <p className="mx-auto mt-2 max-w-xl text-pretty text-sm leading-relaxed text-ink-soft">{t('signInBody')}</p>
      <div className="mt-6 grid gap-4 text-left md:grid-cols-2">
        <GoogleCard />
        <EvmCard />
      </div>
      <p className="mt-5 text-xs text-ink-mute">{t('controllerNote')}</p>
    </div>
  )
}
