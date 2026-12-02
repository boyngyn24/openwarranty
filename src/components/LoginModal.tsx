import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { useT } from '@/i18n'
import { LoginPanel } from '@/components/LoginPanel'
import { closeLogin, useLoginOpen } from '@/lib/loginModal'
import { useSession } from '@/lib/session'

/** The sign-in panel in a modal: Google, then any EVM wallet. Closes itself once someone is signed in. */
export default function LoginModal() {
  const { t } = useT()
  const open = useLoginOpen()
  const { isConnected } = useSession()
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (open && isConnected) closeLogin()
  }, [open, isConnected])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeLogin()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && closeLogin()}>
      <div role="dialog" aria-modal="true" aria-label={t('signInTitle')} className="relative my-auto w-full max-w-sm animate-pop-in">
        <button
          ref={closeRef}
          type="button"
          onClick={closeLogin}
          aria-label={t('askClose')}
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-lg text-ink-mute transition hover:bg-surface-2 hover:text-ink"
        >
          <X size={18} />
        </button>
        <LoginPanel />
      </div>
    </div>
  )
}
