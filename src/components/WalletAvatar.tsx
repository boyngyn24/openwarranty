import { Wallet } from 'lucide-react'
import { initialsOf } from '@/lib/format'

/** Two hues taken from the address, so every wallet gets its own recognisable colours. */
function hues(address: string): [number, number] {
  const hex = address.replace(/^0x/, '')
  const a = parseInt(hex.slice(0, 4) || '0', 16)
  const b = parseInt(hex.slice(-4) || '0', 16)
  return [a % 360, (a + 40 + (b % 80)) % 360]
}

interface Props {
  kind: 'evm' | 'circle' | null
  address?: string
  name?: string
  /** The wallet's own icon (MetaMask fox, Rabby, ...), when the wallet announces one. */
  icon?: string
  size?: number
  className?: string
}

/**
 * Identity picture: the wallet's own icon for an EVM wallet, initials for a Google account. A wallet without an
 * icon gets a colour pair derived from its address instead of initials of hex digits.
 */
export default function WalletAvatar({ kind, address, name, icon, size = 32, className = '' }: Props) {
  const box = { width: size, height: size }
  if (kind === 'evm' && icon) {
    return <img src={icon} alt="" aria-hidden="true" style={box} className={`shrink-0 rounded-full bg-surface-2 object-cover ${className}`} />
  }
  if (kind === 'evm' && address) {
    const [h1, h2] = hues(address)
    return (
      <span
        aria-hidden="true"
        style={{ ...box, background: `linear-gradient(135deg, hsl(${h1} 70% 55%), hsl(${h2} 70% 42%))` }}
        className={`flex shrink-0 items-center justify-center rounded-full text-white ${className}`}
      >
        <Wallet size={Math.round(size * 0.48)} />
      </span>
    )
  }
  return (
    <span aria-hidden="true" style={{ ...box, fontSize: Math.max(10, size * 0.34) }} className={`flex shrink-0 items-center justify-center rounded-full bg-navy font-bold text-white ${className}`}>
      {initialsOf(name, address)}
    </span>
  )
}
