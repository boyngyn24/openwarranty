/**
 * Circle user-controlled wallet endpoints for the Google sign-in path.
 *
 * The Circle API key lives only on the server. The server can build ONE kind of transaction challenge:
 * OpenWarrantyRegistry.anchorEvent on the registry address, for a wallet the caller owns.
 * The user still has to approve every challenge with their PIN in Circle's hosted UI.
 */
import { encodeFunctionData } from 'viem'
import { env, registryAddress } from './env.ts'
import { json, readJson, str } from './http.ts'
import type { Stores } from './stores.ts'

const ARC = 'ARC-TESTNET'
const HEX32 = /^0x[0-9a-fA-F]{64}$/

const ANCHOR_ABI = [
  {
    type: 'function',
    name: 'anchorEvent',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'productKey', type: 'bytes32' },
      { name: 'eventKey', type: 'bytes32' },
      { name: 'commitment', type: 'bytes32' },
      { name: 'prevEventKey', type: 'bytes32' },
      { name: 'version', type: 'uint32' },
      { name: 'eventType', type: 'uint8' },
    ],
    outputs: [],
  },
] as const

// The SDK is loaded lazily so the share and backup routes keep working even if it cannot load.
interface Client {
  [method: string]: (input: Record<string, unknown>) => Promise<{ data?: Record<string, unknown> }>
}
let cached: Promise<Client | undefined> | undefined

export function circleClient(): Promise<Client | undefined> {
  const apiKey = env('CIRCLE_API_KEY')
  if (!apiKey) return Promise.resolve(undefined)
  cached ??= import('@circle-fin/user-controlled-wallets').then((m) => m.initiateUserControlledWalletsClient({ apiKey }) as unknown as Client)
  return cached
}

interface CircleError {
  response?: { status?: number; data?: { code?: number; message?: string } }
  message?: string
}

function fail(e: unknown) {
  const err = e as CircleError
  const status = err.response?.status ?? (err.message ? 400 : 502)
  // Never echo request details. Circle's own code is passed on (the app reacts to some of them); its message is
  // short and only shown for client errors. Server-side failures get a fixed text so nothing internal leaks.
  const clientError = status >= 400 && status < 500
  console.error('circle request failed', status, err.response?.data?.code ?? '', (err.response?.data?.message ?? err.message ?? '').slice(0, 200))
  return json(
    { error: 'circle', code: err.response?.data?.code, message: clientError ? (err.response?.data?.message ?? 'Circle request failed').slice(0, 200) : 'Circle request failed' },
    status >= 400 && status < 600 ? status : 502,
  )
}

/** Wallets on Arc Testnet that belong to the holder of this userToken. */
export async function walletsOf(userToken: string): Promise<{ id: string; address: string; accountType?: string; state?: string }[]> {
  const client = await circleClient()
  if (!client) throw new Error('not_configured')
  const r = await client.listWallets({ userToken })
  return ((r.data?.wallets ?? []) as { id: string; address: string; blockchain: string; accountType?: string; state?: string }[])
    .filter((w) => w.blockchain === ARC)
    .map((w) => ({ id: w.id, address: w.address, accountType: w.accountType, state: w.state }))
}

/** Returns a Response for /circle/* routes, or null when the path is not ours. */
export async function handleCircle(stores: Stores, ip: string, req: Request, path: string): Promise<Response | null> {
  if (!path.startsWith('/circle/')) return null
  if (await stores.limiter.limited(`circle:${ip}`, 60, 90)) return json({ error: 'rate_limited' }, 429)

  const registry = registryAddress()
  const client = await circleClient().catch(() => undefined)

  if (req.method === 'GET' && path === '/circle/config') {
    return json({ configured: Boolean(client), registry: Boolean(registry) })
  }
  if (req.method !== 'POST') return json({ error: 'not_found' }, 404)
  if (!client) return json({ error: 'not_configured', message: 'CIRCLE_API_KEY is not set on the server' }, 503)

  const b = await readJson(req, 8 * 1024)
  if (!b) return json({ error: 'bad_json' }, 400)

  try {
    if (path === '/circle/device-token') {
      const deviceId = str(b.deviceId, 256)
      if (!deviceId) return json({ error: 'bad_input' }, 400)
      // Each call mints a Circle device token (a billable, rate-limited upstream call): keep it per-address tight.
      if (await stores.limiter.limited(`circle-device:${ip}`, 3600, 40)) return json({ error: 'rate_limited' }, 429)
      const r = await client.createDeviceTokenForSocialLogin({ deviceId })
      return json({ deviceToken: r.data?.deviceToken, deviceEncryptionKey: r.data?.deviceEncryptionKey })
    }

    const userToken = str(b.userToken, 4096)
    if (!userToken) return json({ error: 'bad_input' }, 400)

    if (path === '/circle/initialize') {
      try {
        const r = await client.createUserPinWithWallets({ userToken, blockchains: [ARC], accountType: 'SCA' })
        return json({ challengeId: r.data?.challengeId })
      } catch (e) {
        // 155106: this user already has a wallet, so there is nothing to create.
        if ((e as CircleError).response?.data?.code === 155106) return json({ code: 155106 })
        throw e
      }
    }

    if (path === '/circle/wallets') return json({ wallets: await walletsOf(userToken) })

    if (path === '/circle/anchor-challenge') {
      if (!registry) return json({ error: 'not_configured', message: 'REGISTRY_ADDRESS is not set' }, 503)
      const walletId = str(b.walletId, 128)
      const a = b.args as Record<string, unknown> | undefined
      if (!walletId || !a) return json({ error: 'bad_input' }, 400)
      const { productKey, eventKey, commitment, prevEventKey, version, eventType } = a
      const version32 = Number(version)
      const type8 = Number(eventType)
      if (
        typeof productKey !== 'string' || !HEX32.test(productKey) ||
        typeof eventKey !== 'string' || !HEX32.test(eventKey) ||
        typeof commitment !== 'string' || !HEX32.test(commitment) ||
        typeof prevEventKey !== 'string' || !HEX32.test(prevEventKey) ||
        !Number.isInteger(version32) || version32 < 1 || version32 > 0xffffffff ||
        !Number.isInteger(type8) || type8 < 0 || type8 > 7
      ) {
        return json({ error: 'bad_input' }, 400)
      }
      // The wallet must belong to the caller and live on Arc Testnet.
      const wallet = (await walletsOf(userToken)).find((w) => w.id === walletId)
      if (!wallet) return json({ error: 'wallet_not_found' }, 404)

      const callData = encodeFunctionData({
        abi: ANCHOR_ABI,
        functionName: 'anchorEvent',
        args: [productKey as `0x${string}`, eventKey as `0x${string}`, commitment as `0x${string}`, prevEventKey as `0x${string}`, version32, type8],
      })
      const refId = `ow-${eventKey.slice(2, 18)}-${Date.now().toString(36)}`
      const r = await client.createUserTransactionContractExecutionChallenge({
        userToken,
        walletId,
        contractAddress: registry,
        callData,
        refId,
        fee: { type: 'level', config: { feeLevel: 'MEDIUM' } },
      })
      return json({ challengeId: r.data?.challengeId, refId })
    }

    if (path === '/circle/transaction') {
      const walletId = str(b.walletId, 128)
      const refId = str(b.refId, 128)
      if (!walletId || !refId) return json({ error: 'bad_input' }, 400)
      // walletIds already scopes the list: Circle rejects walletIds together with blockchain ("API parameter invalid")
      const r = await client.listTransactions({ userToken, walletIds: [walletId], pageSize: 25 })
      const tx = ((r.data?.transactions ?? []) as { id: string; state: string; txHash?: string; refId?: string; errorReason?: string; errorDetails?: string }[]).find((t) => t.refId === refId)
      if (!tx) return json({ found: false })
      return json({ found: true, id: tx.id, state: tx.state, txHash: tx.txHash, errorReason: tx.errorReason, errorDetails: tx.errorDetails })
    }

    return json({ error: 'not_found' }, 404)
  } catch (e) {
    return fail(e)
  }
}
