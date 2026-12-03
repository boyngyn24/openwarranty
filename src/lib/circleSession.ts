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
export interface CircleProfile {
  name?: string
  email?: string
}
export interface CircleWallet {
  id: string
  address: string
}
interface CircleState {
  step: CircleStep
  wallet?: CircleWallet
  /** Name and email Google shared at sign-in. */
  profile?: CircleProfile
  error?: string
  /** Short, token-free log of the sign-in steps. It survives the Google redirect and is shown to help support. */
  trace: string[]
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
const SESSION_COOKIES = ['ow_userToken', 'ow_encKey', 'ow_wallet', 'ow_profile']
const DEVICE_COOKIES = ['ow_deviceId', 'ow_deviceToken', 'ow_deviceEncKey']

/* ---------- tiny external store ---------- */
const TRACE_KEY = 'ow_circle_trace'
const loadTrace = (): string[] => {
  try {
    const v = JSON.parse(sessionStorage.getItem(TRACE_KEY) ?? '[]') as unknown
    return Array.isArray(v) ? (v as string[]).slice(-40) : []
  } catch {
    return []
  }
}
let state: CircleState = { step: 'signedOut', trace: loadTrace() }
/** Never pass tokens or keys here. */
function trace(msg: string) {
  const line = `${new Date().toISOString().slice(11, 19)} ${msg}`
  state = { ...state, trace: [...state.trace, line].slice(-40) }
  try {
    sessionStorage.setItem(TRACE_KEY, JSON.stringify(state.trace))
  } catch {
    // storage unavailable
  }
  listeners.forEach((l) => l())
}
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
      const e = error as { message?: string; code?: number }
      trace(`login callback error ${e.code ?? ''} ${e.message ?? ''}`)
      setState({ step: 'signedOut', error: e.message || 'login failed' })
      return
    }
    const r = result as { userToken?: string; encryptionKey?: string; oAuthInfo?: { socialUserInfo?: CircleProfile } }
    const info = r?.oAuthInfo?.socialUserInfo
    if (info?.name || info?.email) {
      const profile: CircleProfile = { name: info.name, email: info.email }
      setCookie('ow_profile', JSON.stringify(profile))
      setState({ profile })
    }
    trace(`login callback ok userToken=${r?.userToken ? 'yes' : 'no'} encryptionKey=${r?.encryptionKey ? 'yes' : 'no'}`)
    if (!r?.userToken || !r?.encryptionKey) {
      setState({ step: 'signedOut', error: 'login returned no token' })
      return
    }
    setCookie('ow_userToken', r.userToken)
    setCookie('ow_encKey', r.encryptionKey)
    void ensureWallet()
  }
  trace(`sdk init: url hash ${window.location.hash ? `present (${window.location.hash.length} chars)` : 'none'}, search ${window.location.search ? 'present' : 'none'}, device cookies ${deviceToken && deviceEncryptionKey ? 'yes' : 'no'}`)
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
  // The SDK shares ONE hidden iframe. Asking for a device id re-points it, which would cancel the token
  // verification that starts by itself when we come back from Google. So only ask when we truly have none.
  let id = getCookie('ow_deviceId')
  if (!id && !window.location.hash) {
    id = await instance.getDeviceId()
    if (id) setCookie('ow_deviceId', id, 30 * 24 * 3600)
  }
  trace(`sdk ready, deviceId ${id ? 'yes' : 'no'}`)
  return instance
}

/** Call once on app start. Restores a session or finishes a Google redirect. */
export async function bootCircle(): Promise<void> {
  if (booted || !circleConfigured) return
  // The Circle SDK (with its crypto and Google auth code) is the heaviest part of the app. Load it at start-up only
  // when there is something to restore: a live session, or a Google redirect on its way back (it leaves a device token).
  // Everyone else gets it on the first click of "Sign in with Google", which builds the SDK itself.
  if (!getCookie('ow_userToken') && !getCookie('ow_deviceToken')) return
  booted = true
  trace(`boot: userToken cookie ${getCookie('ow_userToken') ? 'yes' : 'no'}, wallet cookie ${readWallet() ? 'yes' : 'no'}`)
  try {
    sdk = await buildSdk()
    const wallet = readWallet()
    const profile = readProfile()
    if (profile) setState({ profile })
    if (getCookie('ow_userToken') && wallet) setState({ step: 'ready', wallet })
    else if (getCookie('ow_userToken')) void ensureWallet()
  } catch (e) {
    trace(`sdk failed: ${(e as Error).message}`)
    setState({ error: (e as Error).message || 'sdk failed' })
  }
}

function readProfile(): CircleProfile | undefined {
  try {
    const p = JSON.parse(getCookie('ow_profile') || 'null') as CircleProfile | null
    return p && (p.name || p.email) ? { name: p.name, email: p.email } : undefined
  } catch {
    return undefined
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
    trace('start google login: requesting device token')
    const t = await api<{ deviceToken: string; deviceEncryptionKey: string }>('device-token', { deviceId })
    trace('device token ok, redirecting to Google')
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
    trace(`start login failed: ${(e as Error).message}`)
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
  trace('ensure wallet: listing wallets')
  try {
    let wallets = await listWallets()
    trace(`wallets found: ${wallets.length}`)
    if (wallets.length === 0) {
      const init = await api<{ challengeId?: string; code?: number }>('initialize', { userToken })
      trace(`initialize: ${init.challengeId ? 'challenge' : `code ${init.code}`}`)
      if (init.challengeId) {
        await runChallenge(init.challengeId)
        trace('PIN challenge done')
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
    trace(`wallet setup failed: ${(e as Error).message}`)
    setState({ step: 'signedOut', error: (e as Error).message || 'wallet failed' })
  }
}

export function circleLogout() {
  SESSION_COOKIES.forEach(delCookie)
  DEVICE_COOKIES.filter((c) => c !== 'ow_deviceId').forEach(delCookie)
  setState({ step: 'signedOut', wallet: undefined, profile: undefined, error: undefined })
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
      const r = await api<{ found: boolean; state?: string; txHash?: string; errorReason?: string; errorDetails?: string }>('transaction', {
        userToken,
        walletId: wallet.id,
        refId,
      })
      if (r.found && (r.state === 'FAILED' || r.state === 'DENIED' || r.state === 'CANCELLED')) {
        throw new CircleApiError(`Circle transaction ${r.state}${r.errorReason ? `: ${r.errorReason}` : ''}${r.errorDetails ? ` (${r.errorDetails})` : ''}`)
      }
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
