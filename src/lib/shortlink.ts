import { apiUrl } from './api'
import { decodePassport, encodePassport, fromB64Url, toB64Url, type PassportPayload } from './passport'

export type ShareErrorKind = 'unreachable' | 'notFound' | 'badKey' | 'rejected'

export class ShareError extends Error {
  kind: ShareErrorKind
  constructor(kind: ShareErrorKind) {
    super(kind)
    this.kind = kind
  }
}

const API = apiUrl('/shares')

/**
 * Encrypts the passport in the browser (AES-GCM), uploads only the ciphertext and returns the short id
 * plus the key. The key belongs in the link's #fragment and is never sent to the server.
 */
export async function createShortShare(payload: PassportPayload): Promise<{ id: string; key: string }> {
  const plain = new TextEncoder().encode(await encodePassport(payload))
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 128 }, true, ['encrypt', 'decrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain))
  const blob = new Uint8Array(iv.length + ct.length)
  blob.set(iv, 0)
  blob.set(ct, iv.length)

  let res: Response
  try {
    res = await fetch(API, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ct: toB64Url(blob) }),
    })
  } catch {
    throw new ShareError('unreachable')
  }
  const ok = res.ok && res.headers.get('content-type')?.includes('application/json')
  if (!ok) throw new ShareError(res.status === 429 || res.status === 413 ? 'rejected' : 'unreachable')
  const data = (await res.json()) as { id?: string }
  if (!data.id) throw new ShareError('unreachable')
  return { id: data.id, key: toB64Url(new Uint8Array(await crypto.subtle.exportKey('raw', key))) }
}

const SHARE_ID = /^[A-Za-z0-9]{6,32}$/
const KEY_B64 = /^[A-Za-z0-9_-]{22}$/
const MAX_CT_CHARS = 140_000

export async function loadShortShare(id: string, keyB64: string): Promise<PassportPayload> {
  if (!SHARE_ID.test(id)) throw new ShareError('notFound')
  if (!keyB64 || !KEY_B64.test(keyB64)) throw new ShareError('badKey')
  let res: Response
  try {
    res = await fetch(`${API}/${encodeURIComponent(id)}`)
  } catch {
    throw new ShareError('unreachable')
  }
  if (res.status === 404 && res.headers.get('content-type')?.includes('application/json')) throw new ShareError('notFound')
  if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) throw new ShareError('unreachable')
  const { ct } = (await res.json()) as { ct?: string }
  if (!ct || typeof ct !== 'string' || ct.length > MAX_CT_CHARS) throw new ShareError('notFound')
  try {
    const blob = fromB64Url(ct)
    const key = await crypto.subtle.importKey('raw', fromB64Url(keyB64) as BufferSource, 'AES-GCM', false, ['decrypt'])
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: blob.slice(0, 12) }, key, blob.slice(12))
    return await decodePassport(new TextDecoder().decode(plain))
  } catch {
    throw new ShareError('badKey')
  }
}
