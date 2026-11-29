import { env } from './env.ts'

/**
 * Stateless signed tokens (HMAC-SHA256) for the backup flow:
 *  - "nonce": handed out before a wallet signs, valid for 5 minutes
 *  - "session": handed out after the wallet proved itself, valid for 15 minutes
 * Both are bound to one wallet address.
 */
export interface TokenPayload {
  t: 'nonce' | 'session'
  a: string
  exp: number
  /** random value, so a signature cannot be replayed for a second session */
  n?: string
}

const enc = new TextEncoder()

const b64 = (bytes: Uint8Array): string => {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const unb64 = (s: string): Uint8Array => {
  const pad = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)
  const bin = atob(pad)
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

async function hmacKey(): Promise<CryptoKey | null> {
  const secret = env('BACKUP_HMAC_SECRET')
  if (!secret || secret.length < 32) return null
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
}

export const sessionConfigured = async (): Promise<boolean> => (await hmacKey()) !== null

export async function signToken(payload: TokenPayload): Promise<string | null> {
  const key = await hmacKey()
  if (!key) return null
  const body = b64(enc.encode(JSON.stringify(payload)))
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(body)))
  return `${body}.${b64(sig)}`
}

export async function verifyToken(token: string, type: TokenPayload['t']): Promise<TokenPayload | null> {
  const key = await hmacKey()
  if (!key || token.length > 1024) return null
  const [body, sig] = token.split('.')
  if (!body || !sig) return null
  try {
    const ok = await crypto.subtle.verify('HMAC', key, unb64(sig) as BufferSource, enc.encode(body))
    if (!ok) return null
    const payload = JSON.parse(new TextDecoder().decode(unb64(body))) as TokenPayload
    if (payload.t !== type || typeof payload.a !== 'string' || typeof payload.exp !== 'number') return null
    return payload.exp > Date.now() ? payload : null
  } catch {
    return null
  }
}

export const NONCE_TTL_MS = 5 * 60_000
export const SESSION_TTL_MS = 15 * 60_000

/** The text the wallet signs. It is rebuilt on the server from the nonce, so the client cannot alter it. */
export const backupMessage = (address: string, exp: number, n: string): string =>
  `OpenWarranty backup\nAddress: ${address}\nNonce: ${n}\nExpires: ${new Date(exp).toISOString()}\nOnly sign this on the OpenWarranty app.`
