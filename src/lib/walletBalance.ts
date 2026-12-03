import { createPublicClient, erc20Abi, fallback, http, type PublicClient } from 'viem'
import { arcTestnet } from 'viem/chains'
import { ARC_RPC_URLS } from '@/lib/arcRpc'
import { getUsdc } from '@/onchain-facts'
import { Amount, usdcDecimalsFor } from '@/onchain-money'

let client: PublicClient | undefined

/** A read-only client for Arc Testnet that moves on to the next RPC provider when one is slow or down. */
export function arcClient(): PublicClient {
  client ??= createPublicClient({
    chain: arcTestnet,
    transport: fallback(ARC_RPC_URLS.map((u) => http(u, { timeout: 8000 })), { retryCount: 1 }),
  }) as PublicClient
  return client
}

/** USDC balance of an address on Arc Testnet, read from the ERC-20 view (6 decimals), the same figure the profile menu shows. */
export async function readUsdc(address: string): Promise<{ raw: bigint; text: string } | null> {
  const usdc = getUsdc(arcTestnet.id)
  if (!usdc || !/^0x[0-9a-fA-F]{40}$/.test(address)) return null
  try {
    const raw = await arcClient().readContract({ address: usdc.address as `0x${string}`, abi: erc20Abi, functionName: 'balanceOf', args: [address as `0x${string}`] })
    return { raw, text: Amount.fromRaw(raw, usdcDecimalsFor(arcTestnet.id)).toFixed(2) }
  } catch {
    return null
  }
}
