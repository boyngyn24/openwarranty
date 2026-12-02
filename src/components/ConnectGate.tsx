import { LogIn } from 'lucide-react'
import { useT } from '@/i18n'
import { openLogin } from '@/lib/loginModal'

/** Shown instead of a page that needs a signed-in user. The sign-in itself happens in the modal. */
export function ConnectGate() {
  const { t } = useT()
  return (
    <div className="card mx-auto mt-10 max-w-md p-8 text-center">
      <h1 className="font-display text-xl font-semibold tracking-tight text-ink">{t('loginRequired')}</h1>
      <p className="mx-auto mt-2 max-w-sm text-pretty text-sm leading-relaxed text-ink-soft">{t('loginRequiredBody')}</p>
      <button type="button" className="btn-primary mt-5" onClick={openLogin}>
        <LogIn size={16} /> {t('connectWallet')}
      </button>
    </div>
  )
}
