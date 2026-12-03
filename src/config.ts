/**
 * wagmi configuration. OpenWarranty runs on Arc Testnet only; mainnet is intentionally not configured.
 * Built with Arc Studio — https://studio.arc.io
 */

import { fallback, http, createConfig } from 'wagmi'
import { arcTestnet } from 'viem/chains'
import { coinbaseWallet, injected, walletConnect } from 'wagmi/connectors'
import { requireChain } from '@/onchain-facts'
import { ARC_RPC_URLS } from '@/lib/arcRpc'
import { registerChain } from './tracing'

const ARC_RPC = requireChain(arcTestnet.id).rpcUrls[0]

// Pre-register chain RPC URLs so trace events show correct chain names immediately
registerChain(arcTestnet.id, ARC_RPC)


/**
 * Any EVM wallet can connect:
 * - injected: every browser wallet (MetaMask, Rabby, Brave, OKX, Phantom...). wagmi lists each one it discovers
 *   through EIP-6963 and keeps a generic fallback for older extensions.
 * - Coinbase Wallet: extension, mobile app and smart wallet.
 * - WalletConnect: hundreds of mobile and hardware wallets by QR code. It needs a free project id from
 *   cloud.reown.com in VITE_WALLETCONNECT_PROJECT_ID; without it this option is simply not offered.
 */
const WC_PROJECT_ID = (import.meta.env.VITE_WALLETCONNECT_PROJECT_ID as string | undefined)?.trim()

export const walletConnectEnabled = Boolean(WC_PROJECT_ID)

export const config = createConfig({
  chains: [arcTestnet],
  // Arc produces a block about every half second. viem's default of 4 s makes every confirmation wait up to 4 s too long.
  pollingInterval: 1_000,
  // Reads made in the same instant (verifying many events) travel as ONE multicall request instead of one each.
  batch: { multicall: { wait: 16 } },
  connectors: [
    injected(),
    coinbaseWallet({ appName: 'OpenWarranty' }),
    ...(WC_PROJECT_ID
      ? [
          walletConnect({
            projectId: WC_PROJECT_ID,
            showQrModal: false,
            metadata: {
              name: 'OpenWarranty',
              description: 'Personal warranty records with proof on Arc',
              url: typeof window === 'undefined' ? 'https://openwarranty.vercel.app' : window.location.origin,
              icons: [],
            },
          }),
        ]
      : []),
  ],
  transports: {
    [arcTestnet.id]: fallback(ARC_RPC_URLS.map((url) => http(url, { timeout: 12_000, retryCount: 1 })), { retryCount: 1 }),
  },
})
