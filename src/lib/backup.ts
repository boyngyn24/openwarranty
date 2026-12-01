/**
 * Encrypted profile backup.
 *
 * Everything is encrypted in the browser with a key derived from the user's passphrase (PBKDF2-SHA256, AES-GCM).
 * The server stores only the ciphertext next to the wallet address. It never sees the passphrase or the key.
 */
import { apiUrl } from './api'
import type { ActivityEntry } from './activity'
import { fromB64Url, toB64Url } from './passport'
import type { Product } from './types'

export interface BackupPayload {
  v: 1
  savedAt: number
  products: Product[]
  activity: ActivityEntry[]
}

export type BackupErrorKind =
  | 'badPassphrase'
  | 'conflict'
  | 'unauthorized'
  | 'tooLarge'
  | 'network'
  | 'rateLimited'
  | 'notConfigured'
  | 'server'
  | 'cancelled'

export class BackupError extends Error {
  kind: BackupErrorKind
  rev?: number
  constructor(kind: BackupErrorKind, rev?: number) {
    super(kind)
    this.kind = kind
    this.rev = rev
  }
}

const ITERATIONS = 600_000
const FORMAT = 1
export const MIN_PASSPHRASE = 12
/** Mirrors the server limit on the base64url ciphertext. */
export const MAX_BLOB_CHARS = 900_000

export interface Unlocked {
  key: CryptoKey
  salt: Uint8Array
}

export async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase.normalize('NFKC')), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: ITERATIONS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function newUnlocked(passphrase: string): Promise<Unlocked> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return { key: await deriveKey(passphrase, salt), salt }
}

async function deflate(text: string): Promise<Uint8Array> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

async function inflate(bytes: Uint8Array): Promise<string> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Response(stream).text()
}

/** Blob layout: [format 1 byte][salt 16][iv 12][AES-GCM ciphertext of the deflated JSON]. */
export async function encryptPayload(u: Unlocked, payload: BackupPayload): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plain = await deflate(JSON.stringify(payload))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, u.key, plain as BufferSource))
  const out = new Uint8Array(1 + 16 + 12 + ct.length)
  out[0] = FORMAT
  out.set(u.salt, 1)
  out.set(iv, 17)
  out.set(ct, 29)
  return toB64Url(out)
}

/** Opens a blob with a passphrase and returns the payload together with the reusable key. */
export async function decryptWithPassphrase(passphrase: string, blob: string): Promise<{ payload: BackupPayload; unlocked: Unlocked }> {
  const bytes = fromB64Url(blob)
  if (bytes.length < 30 || bytes[0] !== FORMAT) throw new BackupError('server')
  const salt = bytes.slice(1, 17)
  const key = await deriveKey(passphrase, salt)
  return { payload: await decryptWithKey({ key, salt }, blob), unlocked: { key, salt } }
}

export async function decryptWithKey(u: Unlocked, blob: string): Promise<BackupPayload> {
  const bytes = fromB64Url(blob)
  try {
    const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(17, 29) }, u.key, bytes.slice(29)))
    const payload = JSON.parse(await inflate(plain)) as BackupPayload
    if (payload?.v !== 1 || !Array.isArray(payload.products)) throw new Error('shape')
    return payload
  } catch {
    throw new BackupError('badPassphrase')
  }
}

/* ---------- photos: raw bytes under an AES-GCM key ---------- */

const BYTES_FORMAT = 2

/** Layout: [format 1 byte][iv 12][AES-GCM ciphertext]. Used for photos, with the backup key or a one-off share key. */
export async function aesEncrypt(key: CryptoKey, bytes: Uint8Array): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes as BufferSource))
  const out = new Uint8Array(1 + 12 + ct.length)
  out[0] = BYTES_FORMAT
  out.set(iv, 1)
  out.set(ct, 13)
  return out
}

export async function aesDecrypt(key: CryptoKey, data: Uint8Array): Promise<Uint8Array> {
  if (data.length < 30 || data[0] !== BYTES_FORMAT) throw new BackupError('server')
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(1, 13) }, key, data.slice(13)))
  } catch {
    throw new BackupError('badPassphrase')
  }
}

/* ---------- wallet ownership session ---------- */

export interface BackupSession {
  token: string
  expires: number
}

async function call<T>(path: string, init: RequestInit & { session?: string } = {}): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (init.session) headers['x-backup-session'] = init.session
  let res: Response
  try {
    res = await fetch(apiUrl(path), { ...init, headers })
  } catch {
    throw new BackupError('network')
  }
  if (res.status === 503 && !res.headers.get('content-type')?.includes('json')) throw new BackupError('tooLarge')
  const data = (await res.json().catch(() => ({}))) as T
  return { status: res.status, data }
}

function failure(status: number, data: { error?: string; rev?: number }): BackupError {
  if (status === 409) return new BackupError('conflict', data.rev)
  if (status === 401) return new BackupError('unauthorized')
  if (status === 429) return new BackupError('rateLimited')
  if (status === 413 || (status === 400 && (data.error === 'bad_json' || data.error === 'bad_payload'))) return new BackupError('tooLarge')
  if (status === 503) return new BackupError('notConfigured')
  return new BackupError('server')
}

/** EVM wallets sign a server-built message; Google wallets present their Circle userToken. */
export async function openSession(
  address: string,
  how: { kind: 'evm'; sign: (message: string) => Promise<string> } | { kind: 'circle'; userToken: string },
): Promise<BackupSession> {
  const a = address.toLowerCase()
  const body: Record<string, unknown> = { kind: how.kind, address: a }
  if (how.kind === 'evm') {
    const ch = await call<{ nonce?: string; message?: string; error?: string }>('/backup/challenge', { method: 'POST', body: JSON.stringify({ address: a }) })
    if (ch.status !== 200 || !ch.data.nonce || !ch.data.message) throw failure(ch.status, ch.data)
    let signature: string
    try {
      signature = await how.sign(ch.data.message)
    } catch {
      throw new BackupError('cancelled')
    }
    body.nonce = ch.data.nonce
    body.signature = signature
  } else {
    body.userToken = how.userToken
  }
  const r = await call<{ session?: string; expires?: number; error?: string }>('/backup/session', { method: 'POST', body: JSON.stringify(body) })
  if (r.status !== 200 || !r.data.session) throw failure(r.status, r.data)
  return { token: r.data.session, expires: r.data.expires ?? Date.now() + 10 * 60_000 }
}

export interface RemoteBackup {
  blob: string
  rev: number
  updatedAt: string
}

export async function getRemote(session: BackupSession): Promise<RemoteBackup | null> {
  const r = await call<RemoteBackup & { error?: string }>('/backup', { session: session.token })
  if (r.status === 404) return null
  if (r.status !== 200) throw failure(r.status, r.data)
  return r.data
}

export async function putRemote(session: BackupSession, blob: string, expectedRev: number): Promise<number> {
  if (blob.length > MAX_BLOB_CHARS) throw new BackupError('tooLarge')
  const r = await call<{ rev?: number; error?: string }>('/backup', { method: 'PUT', session: session.token, body: JSON.stringify({ blob, expectedRev }) })
  if (r.status !== 200 || typeof r.data.rev !== 'number') throw failure(r.status, r.data)
  return r.data.rev
}

export async function deleteRemote(session: BackupSession): Promise<void> {
  const r = await call<{ error?: string }>('/backup', { method: 'DELETE', session: session.token })
  if (r.status !== 200) throw failure(r.status, r.data)
}
