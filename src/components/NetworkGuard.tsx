import { useAccount, useReadContract, useSwitchChain } from 'wagmi'
import { erc20Abi } from 'viem'
import { Link2Off } from 'lucide-react'
import { useT } from '@/i18n'
import { useSession } from '@/lib/session'
import { ARC_CHAIN_ID } from '@/contracts/registry'
import { getUsdc } from '@/onchain-facts'
import { Amount, usdcDecimalsFor } from '@/onchain-money'

export function NetworkGuard() {
  const { t } = useT()
  const { isConnected, chainId } = useAccount()
  const { kind } = useSession()
  const { switchChain, isPending } = useSwitchChain()
  if (kind !== 'evm' || !isConnected || chainId === ARC_CHAIN_ID) return null
  return (
    <div className="border-b border-amber-200 bg-amber-50">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm text-amber-900">
        <span className="flex items-center gap-2">
          <Link2Off size={16} /> {t('wrongNetwork')}
        </span>
        <button className="btn-primary min-h-[36px] px-3 text-sm" disabled={isPending} onClick={() => switchChain({ chainId: ARC_CHAIN_ID })}>
          {t('switchNetwork')}
        </button>
      </div>
    </div>
  )
}

export function UsdcBalance() {
  const { t } = useT()
  const { address, kind } = useSession()
  const usdc = getUsdc(ARC_CHAIN_ID)
  const { data } = useReadContract({
    address: usdc?.address as `0x${string}`,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    chainId: ARC_CHAIN_ID,
    query: { enabled: Boolean(address && usdc && kind === 'evm'), refetchInterval: 15000 },
  })
  if (kind !== 'evm' || !address || data === undefined) return null
  return (
    <span className="hidden items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-xs font-semibold tabular-nums text-ink-soft ring-1 ring-line sm:inline-flex" title={t('gasBalance')}>
      {Amount.fromRaw(data, usdcDecimalsFor(ARC_CHAIN_ID)).toFixed(2)} USDC
    </span>
  )
}
