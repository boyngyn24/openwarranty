import { ExternalLink, Loader2, ShieldAlert } from 'lucide-react'
import { useT } from '@/i18n'
import WalletList from '@/components/WalletList'
import { circleConfigured, inIframe, startGoogleLogin, useCircleSession } from '@/lib/circleSession'

/** Public address of the deployed app, where Google sign-in can run outside Arc Studio. */
const PUBLIC_APP_URL = (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined)?.trim() || undefined

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

function GoogleSection() {
  const { t } = useT()
  const circle = useCircleSession()
  const busy = circle.step === 'redirecting' || circle.step === 'creatingWallet'

  if (!circleConfigured) return <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">{t('googleNotConfigured')}</p>
  if (inIframe) {
    return (
      <div>
        <p className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">{t('googleNewTab')}</p>
        {PUBLIC_APP_URL && (
          <a className="btn-primary w-full" href={PUBLIC_APP_URL} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={16} /> {t('googleOpenTab')}
          </a>
        )}
      </div>
    )
  }
  const label = circle.step === 'creatingWallet' ? t('googleCreating') : busy ? t('googleRedirecting') : t('googleButton')
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={() => void startGoogleLogin()}
        className="btn-primary min-h-[56px] w-full justify-start gap-3 rounded-xl px-2.5 text-[15px]"
        style={{ background: 'linear-gradient(90deg, rgb(var(--navy)), #38a9e0)' }}
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white">{busy ? <Loader2 size={18} className="animate-spin text-ink" /> : <GoogleMark />}</span>
        <span className="flex-1 text-center pr-9">{label}</span>
      </button>
      <p className="mt-2 text-center text-xs text-ink-mute">{t('googleNoUsdc')}</p>
      {circle.error && <p className="mt-2 text-xs text-red-500">{circle.error === 'expired' ? t('googleExpired') : `${t('googleError')} ${circle.error}`}</p>}
      {circle.trace.length > 0 && (
        <details className="mt-2 text-[11px] text-ink-mute">
          <summary className="cursor-pointer font-semibold">{t('googleDebug')}</summary>
          <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-canvas p-2 font-mono text-[10px] leading-relaxed text-ink-soft">{circle.trace.join('\n')}</pre>
        </details>
      )}
    </div>
  )
}

/** The sign-in panel: logo, Google first, then every EVM wallet. Shown inside the login modal. */
export function LoginPanel() {
  const { t } = useT()
  return (
    <div className="w-full">
      <div className="card p-6 pt-8">
        <div className="text-center">
          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-navy/10 ring-1 ring-navy/30">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy font-display text-base font-bold text-white">OW</span>
          </span>
          <h2 className="mt-4 font-display text-xl font-semibold tracking-tight text-ink">{t('signInTitle')}</h2>
          <p className="mx-auto mt-1.5 text-pretty text-sm leading-relaxed text-ink-soft">{t('signInBody')}</p>
        </div>

        <div className="mt-6">
          <GoogleSection />
        </div>

        <div className="my-5 flex items-center gap-3 text-xs font-medium text-ink-mute" role="separator" aria-label={t('signInOr')}>
          <span className="h-px flex-1 bg-line" />
          {t('signInOr')}
          <span className="h-px flex-1 bg-line" />
        </div>

        <WalletList />
        <p className="mt-4 text-center text-xs text-ink-mute">{t('evmGas')}</p>
      </div>
      <p className="mt-3 flex gap-2 px-1 text-xs leading-snug text-ink-mute">
        <ShieldAlert size={14} className="mt-0.5 shrink-0" /> {t('googleLossWarning')}
      </p>
    </div>
  )
}
