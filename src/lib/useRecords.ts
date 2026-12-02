import { useCallback } from 'react'
import { logActivity, type ActivityInput } from './activity'
import { useSession } from './session'
import { useWallet } from './store'

/** Records for the connected wallet address (the record controller), plus a bound activity logger. */
export function useRecords() {
  const { address, isConnected, kind, logout, name, email, walletName, walletIcon } = useSession()
  const wallet = useWallet(address)
  const log = useCallback((entry: ActivityInput) => logActivity(address, entry), [address])
  return { address, isConnected, kind, logout, name, email, walletName, walletIcon, log, ...wallet }
}
