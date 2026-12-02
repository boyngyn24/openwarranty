import { useEffect } from 'react'
import { useAccount } from 'wagmi'
import type { Address } from 'viem'
import { backupAddress, lockBackup } from './backupState'
import { bootCircle, circleLogout, useCircleSession } from './circleSession'

export type SessionKind = 'evm' | 'circle'

export interface Session {
  kind: SessionKind | null
  /** The record controller: the Google (SCA) wallet or the connected EVM wallet. */
  address: Address | undefined
  /** Google name (or the part of the email before @) for a Google wallet. */
  name?: string
  email?: string
  /** Name and icon the connected EVM wallet announces (for example MetaMask). */
  walletName?: string
  walletIcon?: string
  isConnected: boolean
  logout: () => void
}

/**
 * One account for the whole app. A Google wallet wins when signed in; otherwise the connected EVM wallet is used.
 * The two have different addresses, so they hold separate workspaces.
 */
export function useSession(): Session {
  const { address: evmAddress, connector } = useAccount()
  const circle = useCircleSession()
  if (circle.step === 'ready' && circle.wallet) {
    const email = circle.profile?.email
    const name = circle.profile?.name || email?.split('@')[0]
    return { kind: 'circle', address: circle.wallet.address as Address, name, email, isConnected: true, logout: circleLogout }
  }
  return {
    kind: evmAddress ? 'evm' : null,
    address: evmAddress,
    walletName: evmAddress ? connector?.name : undefined,
    walletIcon: evmAddress ? connector?.icon : undefined,
    isConnected: Boolean(evmAddress),
    logout: () => undefined,
  }
}

/** Mount once near the app root: restores a Google session or finishes the OAuth redirect. */
export function useBootSession() {
  const { address } = useSession()
  useEffect(() => {
    void bootCircle()
  }, [])
  // the backup key belongs to one wallet: drop it on sign-out or when the wallet changes
  useEffect(() => {
    const open = backupAddress()
    if (open && open.toLowerCase() !== address?.toLowerCase()) lockBackup()
  }, [address])
}
