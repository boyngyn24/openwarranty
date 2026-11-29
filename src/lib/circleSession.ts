/**
 * Google sign-in with a Circle user-controlled wallet (SCA on Arc Testnet).
 *
 * Browser side of the flow: device token (server), Google OAuth (Circle web SDK), wallet and PIN (Circle hosted UI).
 * The Circle API key never reaches the browser. userToken and encryptionKey live in short-lived cookies because the
 * OAuth redirect reloads the page.
 */
import { apiUrl } from './api'
import { useSyncExternalStore } from 'react'
import type { W3SSdk } from '@circle-fin/w3s-pw-web-sdk'
import { waitForSuccessfulTransaction } from '@/onchain-wait'

export const CIRCLE_APP_ID = import.meta.env.VITE_CIRCLE_APP_ID as string | undefined
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
export const circleConfigured = Boolean(CIRCLE_APP_ID && GOOGLE_CLIENT_ID)

/** Google refuses to run OAuth inside an iframe, so sign-in has to start from a top-level tab. */
export const inIframe = typeof window !== 'undefined' && window.self !== window.top

export type CircleStep = 'signedOut' | 'redirecting' | 'creatingWallet' | 'ready'
export interface CircleWallet {
  id: string
  address: string
}
interface CircleState {
  step: CircleStep
  wallet?: CircleWallet
  error?: string
}

/* ---------- cookies (session scoped, SameSite=Strict) ---------- */
const TTL_SECONDS = 55 * 60
const cookieBase = () => `; Path=/; SameSite=Strict${location.protocol === 'https:' ? '; Secure' : ''}`
function getCookie(name: string): string {
  const hit = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`))
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : ''
}
function setCookie(name: string, value: string, seconds = TTL_SECONDS) {
  document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=${seconds}${cookieBase()}`
}
function delCookie(name: string) {
  document.cookie = `${name}=; Max-Age=0${cookieBase()}`
}
const SESSION_COOKIES = ['ow_userToken', 'ow_encKey', 'ow_wallet']
const DEVICE_COOKIES = ['ow_deviceId', 'ow_deviceToken', 'ow_deviceEncKey']

/* ---------- tiny external store ---------- */
let state: CircleState = { step: 'signedOut' }
const listeners = new Set<() => void>()
function setState(next: Partial<CircleState>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}
const subscribe = (cb: () => void) => {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
export function useCircleSession(): CircleState {
  return useSyncExternalStore(subscribe, () => state, () => state)
}

/* ---------- API helpers ---------- */
class CircleApiError extends Error {
  code?: number
  constructor(message: string, code?: number) {
    super(message)
    this.code = code
  }
}
async function api<T>(path: string, body: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(apiUrl(`/circle/${path}`), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  } catch {
    throw new CircleApiError('network')
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string; message?: string; code?: number }
  if (!res.ok) throw new CircleApiError(data.message ?? data.error ?? 'request failed', data.code)
  return data
}

/* ---------- SDK ---------- */
let sdk: W3SSdk | undefined
let booted = false

async function buildSdk(): Promise<W3SSdk> {
  const { W3SSdk } = await import('@circle-fin/w3s-pw-web-sdk')
  const deviceToken = getCookie('ow_deviceToken')
  const deviceEncryptionKey = getCookie('ow_deviceEncKey')
  const onLoginComplete = (error: unknown, result: unknown) => {
    if (error) {
      setState({ step: 'signedOut', error: (error as Error).message || 'login failed' })
      return
    }
    const r = result as { userToken: string; encryptionKey: string }
    setCookie('ow_userToken', r.userToken)
    setCookie('ow_encKey', r.encryptionKey)
    void ensureWallet()
  }
  const instance = new W3SSdk(
    {
      appSettings: { appId: CIRCLE_APP_ID ?? '' },
      ...(deviceToken && deviceEncryptionKey
        ? {
            loginConfigs: {
              deviceToken,
              deviceEncryptionKey,
              google: { clientId: GOOGLE_CLIENT_ID ?? '', redirectUri: window.location.origin, selectAccountPrompt: true },
            },
          }
        : {}),
    },
    onLoginComplete,
  )
  // Establishes the iframe session with Circle; execute() fails silently without it.
  const id = await instance.getDeviceId()
  if (id) setCookie('ow_deviceId', id, 30 * 24 * 3600)
  return instance
}

/** Call once on app start. Restores a session or finishes a Google redirect. */
export async function bootCircle(): Promise<void> {
  if (booted || !circleConfigured) return
  booted = true
  try {
    sdk = await buildSdk()
    const wallet = readWallet()
    if (getCookie('ow_userToken') && wallet) setState({ step: 'ready', wallet })
    else if (getCookie('ow_userToken')) void ensureWallet()
  } catch (e) {
    setState({ error: (e as Error).message || 'sdk failed' })
  }
}

function readWallet(): CircleWallet | undefined {
  try {
    const w = JSON.parse(getCookie('ow_wallet') || 'null') as CircleWallet | null
    return w && /^0x[0-9a-fA-F]{40}$/.test(w.address) ? w : undefined
  } catch {
    return undefined
  }
}

export async function startGoogleLogin(): Promise<void> {
  if (!circleConfigured) return
  if (inIframe) throw new CircleApiError('iframe')
  setState({ error: undefined, step: 'redirecting' })
  try {
    if (!sdk) sdk = await buildSdk()
    const deviceId = getCookie('ow_deviceId') || (await sdk.getDeviceId())
    const t = await api<{ deviceToken: string; deviceEncryptionKey: string }>('device-token', { deviceId })
    setCookie('ow_deviceToken', t.deviceToken, 30 * 60)
    setCookie('ow_deviceEncKey', t.deviceEncryptionKey, 30 * 60)
    const { SocialLoginProvider } = await import('@circle-fin/w3s-pw-web-sdk/dist/src/types')
    sdk.updateConfigs({
      appSettings: { appId: CIRCLE_APP_ID ?? '' },
      loginConfigs: {
        deviceToken: t.deviceToken,
        deviceEncryptionKey: t.deviceEncryptionKey,
        google: { clientId: GOOGLE_CLIENT_ID ?? '', redirectUri: window.location.origin, selectAccountPrompt: true },
      },
    })
    await sdk.performLogin(SocialLoginProvider.GOOGLE)
  } catch (e) {
    setState({ step: 'signedOut', error: (e as Error).message || 'login failed' })
  }
}

function runChallenge(challengeId: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!sdk) return reject(new Error('sdk not ready'))
    sdk.setAuthentication({ userToken: getCookie('ow_userToken'), encryptionKey: getCookie('ow_encKey') })
    sdk.execute(challengeId, (error) => {
      if (error) reject(error instanceof Error ? error : new Error(String((error as { message?: string }).message ?? 'cancelled')))
      else resolve()
    })
  })
}

async function listWallets(): Promise<CircleWallet[]> {
  const r = await api<{ wallets: { id: string; address: string }[] }>('wallets', { userToken: getCookie('ow_userToken') })
  return r.wallets
}

/** After login: reuse the user's Arc wallet or create one (the user sets a PIN in Circle's hosted UI). */
export async function ensureWallet(): Promise<void> {
  const userToken = getCookie('ow_userToken')
  if (!userToken) return
  setState({ step: 'creatingWallet', error: undefined })
  try {
    let wallets = await listWallets()
    if (wallets.length === 0) {
      const init = await api<{ challengeId?: string; code?: number }>('initialize', { userToken })
      if (init.challengeId) {
        await runChallenge(init.challengeId)
        for (let i = 0; i < 15 && wallets.length === 0; i++) {
          await new Promise((r) => setTimeout(r, 2000))
          wallets = await listWallets()
        }
      } else {
        wallets = await listWallets()
      }
    }
    if (wallets.length === 0) throw new CircleApiError('wallet not ready')
    const w = wallets[0]
    setCookie('ow_wallet', JSON.stringify({ id: w.id, address: w.address }))
    setState({ step: 'ready', wallet: { id: w.id, address: w.address } })
  } catch (e) {
    if ((e as CircleApiError).code === 155104) {
      circleLogout()
      setState({ error: 'expired' })
      return
    }
    setState({ step: 'signedOut', error: (e as Error).message || 'wallet failed' })
  }
}

export function circleLogout() {
  SESSION_COOKIES.forEach(delCookie)
  DEVICE_COOKIES.filter((c) => c !== 'ow_deviceId').forEach(delCookie)
  setState({ step: 'signedOut', wallet: undefined, error: undefined })
}

export interface AnchorArgs {
  productKey: string
  eventKey: string
  commitment: string
  prevEventKey: string
  version: number
  eventType: number
}

/**
 * Sends anchorEvent from the Google wallet. The server builds the challenge, the user approves with their PIN,
 * then this waits for Circle to finish the transaction and returns its hash. The caller must still check the receipt.
 */
export async function circleAnchor(args: AnchorArgs, onStage?: (s: 'pin' | 'sending') => void): Promise<string> {
  const wallet = state.wallet
  const userToken = getCookie('ow_userToken')
  if (!wallet || !userToken) throw new CircleApiError('expired', 155104)
  const { challengeId, refId } = await api<{ challengeId: string; refId: string }>('anchor-challenge', {
    userToken,
    walletId: wallet.id,
    args,
  })
  onStage?.('pin')
  await runChallenge(challengeId)
  onStage?.('sending')
  const tx = await waitForSuccessfulTransaction(
    async () => {
      const r = await api<{ found: boolean; state?: string; txHash?: string }>('transaction', {
        userToken,
        walletId: wallet.id,
        refId,
      })
      return r
    },
    (r) => (r.found ? r.state : undefined),
    { label: 'anchorEvent' },
  )
  if (!tx.txHash) throw new CircleApiError('missing tx hash')
  return tx.txHash
}

/** The current Circle userToken, used to prove wallet ownership to the backup service. */
export const getCircleUserToken = (): string => getCookie('ow_userToken')
