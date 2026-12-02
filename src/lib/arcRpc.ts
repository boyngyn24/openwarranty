import { requireChain } from '@/onchain-facts'
import { arcTestnet } from 'viem/chains'

/**
 * Circle's endpoint first, then the node providers Arc documents for the testnet (all answer anonymously with
 * open CORS). If the primary is slow, rate-limited or down, requests move on instead of every anchor failing.
 */
export const ARC_RPC_URLS = [requireChain(arcTestnet.id).rpcUrls[0], 'https://rpc.drpc.testnet.arc.io', 'https://rpc.quicknode.testnet.arc.io', 'https://rpc.blockdaemon.testnet.arc.io']
