import { lazy, Suspense, useState } from 'react'
import { useConnect, type Connector } from 'wagmi'
import { arcTestnet } from 'viem/chains'
import { Loader2, MoreHorizontal, QrCode, Wallet } from 'lucide-react'
import { useT } from '@/i18n'

const WalletConnectModal = lazy(() => import('./WalletConnectModal'))

interface Row {
  connector: Connector
  detected: boolean
}

function message(e: unknown): string {
  const err = e as { shortMessage?: string; message?: string; code?: number; cause?: { code?: number } }
  return err?.shortMessage ?? err?.message ?? ''
}

/** Every EVM wallet the browser offers, then Coinbase Wallet, then WalletConnect for mobile wallets. */
export default function WalletList() {
  const { t } = useT()
  const { connectors, connectAsync, isPending, variables } = useConnect()
  const [qrOpen, setQrOpen] = useState(false)
  const [more, setMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const hasInjected = typeof window !== 'undefined' && Boolean((window as unknown as { ethereum?: unknown }).ethereum)
  const discovered = connectors.filter((c) => c.type === 'injected' && c.id !== 'injected')
  const generic = connectors.find((c) => c.id === 'injected')
  const rows: Row[] = [
    ...discovered.map((connector) => ({ connector, detected: true })),
    ...(discovered.length === 0 && hasInjected && generic ? [{ connector: generic, detected: true }] : []),
    ...connectors.filter((c) => c.type === 'coinbaseWallet').map((connector) => ({ connector, detected: false })),
  ]
  const walletConnect = connectors.find((c) => c.type === 'walletConnect')
  const visible = more ? rows : rows.slice(0, 3)

  const connect = async (connector: Connector) => {
    setError(null)
    try {
      await connectAsync({ connector, chainId: arcTestnet.id })
    } catch (e) {
      const err = e as { code?: number; cause?: { code?: number } }
      const rejected = err?.code === 4001 || err?.cause?.code === 4001 || /reject|denied|cancel/i.test(message(e))
      setError(rejected ? t('walletRejected') : `${t('walletFailed')} ${message(e)}`.trim())
    }
  }

  const rowClass =
    'flex min-h-[56px] w-full items-center gap-3 rounded-xl border border-line bg-surface px-2.5 text-left text-sm font-semibold text-ink transition hover:border-navy/50 hover:bg-surface-2 active:scale-[0.99] disabled:opacity-60'

  return (
    <div>
      <ul className="space-y-2">
        {visible.map(({ connector, detected }) => {
          const busy = isPending && variables?.connector === connector
          return (
            <li key={connector.uid}>
              <button type="button" className={rowClass} disabled={isPending} onClick={() => void connect(connector)}>
                <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-2 ring-1 ring-line">
                  {connector.icon ? <img src={connector.icon} alt="" aria-hidden="true" className="h-6 w-6 rounded" /> : <Wallet size={18} className="text-ink-soft" aria-hidden="true" />}
                  {detected && (
                    <>
                      {/* unslop-anything-ignore status-dot */}
                      <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-surface" aria-hidden="true" />
                      <span className="sr-only">{t('walletDetected')}</span>
                    </>
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate">{connector.name}</span>
                {busy ? <Loader2 size={16} className="animate-spin text-ink-soft" /> : <span className="rounded-md border border-line px-1.5 py-0.5 text-[11px] font-medium text-ink-mute">EVM</span>}
              </button>
            </li>
          )
        })}
        {walletConnect && (
          <li>
            <button type="button" className={rowClass} onClick={() => setQrOpen(true)}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-2 ring-1 ring-line">
                <QrCode size={18} className="text-ink-soft" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 truncate">WalletConnect</span>
              <span className="text-xs font-medium text-ink-mute">{t('walletQr')}</span>
            </button>
          </li>
        )}
      </ul>

      {rows.length > 3 && (
        <button type="button" className={`${rowClass} mt-2`} onClick={() => setMore((v) => !v)} aria-expanded={more}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-2 ring-1 ring-line">
            <MoreHorizontal size={18} className="text-ink-soft" aria-hidden="true" />
          </span>
          {more ? t('walletLess') : t('walletMore')}
        </button>
      )}
      {qrOpen && (
        <Suspense fallback={null}>
          <WalletConnectModal onClose={() => setQrOpen(false)} />
        </Suspense>
      )}
      {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
      {rows.length === 0 && !walletConnect && <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">{t('noWalletHint')}</p>}
      {rows.length === 0 && walletConnect && <p className="mt-2 text-xs text-ink-mute">{t('noWalletHint')}</p>}
    </div>
  )
}
