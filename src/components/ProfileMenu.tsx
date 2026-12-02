import { useEffect, useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useDisconnect, useReadContract } from 'wagmi'
import { erc20Abi } from 'viem'
import { toast } from 'sonner'
import { Check, Copy, ExternalLink, LogOut, Settings } from 'lucide-react'
import { useT } from '@/i18n'
import { ARC_CHAIN_ID } from '@/contracts/registry'
import WalletAvatar from '@/components/WalletAvatar'
import { shortHex } from '@/lib/format'
import { useRecords } from '@/lib/useRecords'
import { buildAddressExplorerUrl, getUsdc, requireChain } from '@/onchain-facts'
import { Amount, usdcDecimalsFor } from '@/onchain-money'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2">
      <dt className="shrink-0 text-xs text-ink-soft">{label}</dt>
      <dd className="min-w-0 text-right text-xs font-semibold text-ink">{children}</dd>
    </div>
  )
}

/** Avatar button in the top bar. Opens the signed-in profile: who you are, which wallet, balance and sign-out. */
export default function ProfileMenu() {
  const { t } = useT()
  const { address, kind, name, email, walletName, walletIcon, logout } = useRecords()
  const { disconnect } = useDisconnect()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const chain = requireChain(ARC_CHAIN_ID)
  const usdc = getUsdc(ARC_CHAIN_ID)

  const { data: raw } = useReadContract({
    address: usdc?.address as `0x${string}`,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    chainId: ARC_CHAIN_ID,
    query: { enabled: Boolean(open && address && usdc) },
  })

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!address || !kind) return null
  const google = kind === 'circle'
  const short = shortHex(address, 6, 4)
  // a Google wallet shows who you are; an EVM wallet shows which wallet it is and its address
  const title = google ? (name ?? t('badgeGoogle')) : (walletName ?? t('badgeEvm'))

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address)
      setCopied(true)
      toast.success(t('pmCopied'))
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error(address)
    }
  }
  const signOut = () => {
    setOpen(false)
    if (google) logout()
    else disconnect()
  }

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t('pmMenu')}
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1.5 pr-3.5 text-xs font-semibold text-ink transition hover:border-navy/50"
      >
        <WalletAvatar kind={kind} address={address} name={name} icon={walletIcon} size={28} />
        {google ? <span className="hidden max-w-[140px] truncate sm:inline">{title}</span> : <span className="font-mono">{short}</span>}
      </button>

      {open && (
        <div role="dialog" aria-label={t('pmMenu')} className="absolute right-0 top-12 z-50 w-[min(92vw,22rem)] animate-pop-in rounded-2xl border border-line bg-surface p-4 shadow-xl">
          <div className="flex items-center gap-3">
            <WalletAvatar kind={kind} address={address} name={name} icon={walletIcon} size={48} />
            <div className="min-w-0">
              <div className="truncate font-display text-base font-semibold text-ink">{title}</div>
              {google ? (
                <div className="truncate text-xs text-ink-soft">{email ?? t('pmSignedIn')}</div>
              ) : (
                <div className="font-mono text-xs text-ink-soft">{short}</div>
              )}
            </div>
          </div>

          <h3 className="mt-4 text-xs font-semibold text-ink-mute">{t('pmWalletTitle')}</h3>
          <dl className="mt-1 divide-y divide-line">
            <Row label={t('pmType')}>{google ? t('pmTypeSca') : t('pmTypeEoa')}</Row>
            <div className="py-2">
              <dt className="mb-1.5 text-xs text-ink-soft">{t('pmAddress')}</dt>
              <dd className="rounded-lg border border-line bg-surface-2 px-2.5 py-2 text-left font-mono text-[11px] leading-relaxed break-all text-ink select-all">{address}</dd>
              <span className="mt-2 flex gap-1.5">
                <button type="button" onClick={() => void copy()} className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-line px-2 text-[11px] font-semibold text-ink-soft hover:text-ink">
                  {copied ? <Check size={12} /> : <Copy size={12} />} {t('pmCopy')}
                </button>
                <a href={buildAddressExplorerUrl(ARC_CHAIN_ID, address)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-line px-2 text-[11px] font-semibold text-ink-soft hover:text-ink">
                  <ExternalLink size={12} /> {t('pmExplorer')}
                </a>
              </span>
            </div>
            <Row label={t('pmNetwork')}>
              {chain.name} · {chain.chainId}
            </Row>
            <Row label={t('pmBalance')}>{raw === undefined ? '…' : `${Amount.fromRaw(raw, usdcDecimalsFor(ARC_CHAIN_ID)).toFixed(2)} USDC`}</Row>
            <Row label={t('pmGas')}>{google ? t('pmGasSponsored') : t('pmGasOwn')}</Row>
          </dl>
          <p className="mt-2 text-[11px] leading-snug text-ink-mute">{t('pmWorkspace')}</p>

          <div className="mt-3 flex gap-2">
            <NavLink to="/settings" onClick={() => setOpen(false)} className="btn-ghost min-h-[40px] flex-1 justify-center px-3 text-sm">
              <Settings size={15} /> {t('navSettings')}
            </NavLink>
            <button type="button" onClick={signOut} className="btn-ghost min-h-[40px] flex-1 justify-center px-3 text-sm text-red-700">
              <LogOut size={15} /> {google ? t('signOut') : t('pmDisconnect')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
