import { useEffect, useRef } from 'react'
import { ConnectKitProvider, useModal } from 'connectkit'
import { useTheme } from '@/lib/theme'

/** Opens ConnectKit's QR modal as soon as it mounts and tells the parent when it closes. */
function Opener({ onClose }: { onClose: () => void }) {
  const { open, setOpen } = useModal()
  const wasOpen = useRef(false)
  useEffect(() => {
    setOpen(true)
  }, [setOpen])
  useEffect(() => {
    if (open) wasOpen.current = true
    else if (wasOpen.current) onClose()
  }, [open, onClose])
  return null
}

/**
 * ConnectKit is only needed for the WalletConnect QR code, and it is a large dependency. It lives in its own chunk,
 * loaded the first time someone chooses WalletConnect, so it no longer slows down the first page load.
 */
export default function WalletConnectModal({ onClose }: { onClose: () => void }) {
  const { theme } = useTheme()
  return (
    <ConnectKitProvider
      mode={theme}
      customTheme={{
        '--ck-font-family': "'DM Sans', sans-serif",
        '--ck-primary-button-background': '#3B6EF6',
        '--ck-primary-button-hover-background': '#5582FA',
        '--ck-primary-button-color': '#ffffff',
        '--ck-primary-button-border-radius': '10px',
      }}
    >
      <Opener onClose={onClose} />
    </ConnectKitProvider>
  )
}
