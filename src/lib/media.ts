import { apiUrl } from '@/lib/api'
import { aesDecrypt, aesEncrypt, type BackupSession, type Unlocked } from '@/lib/backup'
import { fromB64Url, toB64Url } from '@/lib/passport'
import { listLocalIds, readFullImage, storeFull } from '@/lib/images'

/** What the server accepts for one encrypted photo. */
export const MEDIA_MAX_BYTES = 700_000
export const COVER_MAX_BYTES = 150_000

export type MediaErrorKind = 'quota' | 'tooLarge' | 'unauthorized' | 'network' | 'server'

export class MediaError extends Error {
  constructor(public kind: MediaErrorKind) {
    super(`media: ${kind}`)
  }
}

function kindOf(status: number): MediaErrorKind {
  if (status === 401) return 'unauthorized'
  if (status === 413) return 'tooLarge'
  if (status === 429) return 'quota'
  return 'server'
}

async function request(path: string, method: string, session: BackupSession | null, body?: Uint8Array): Promise<Response> {
  const headers: Record<string, string> = {}
  if (session) headers['x-backup-session'] = session.token
  if (body) headers['content-type'] = 'application/octet-stream'
  try {
    return await fetch(apiUrl(path), { method, headers, body: body as unknown as BodyInit })
  } catch {
    throw new MediaError('network')
  }
}

export async function listRemote(session: BackupSession): Promise<Set<string>> {
  const res = await request('/media', 'GET', session)
  if (!res.ok) throw new MediaError(kindOf(res.status))
  const data = (await res.json()) as { items?: { docId: string }[] }
  return new Set((data.items ?? []).map((i) => i.docId))
}

export async function deleteAllRemote(session: BackupSession): Promise<void> {
  const res = await request('/media', 'DELETE', session)
  if (!res.ok) throw new MediaError(kindOf(res.status))
}

async function uploadOne(session: BackupSession, u: Unlocked, address: string, docId: string): Promise<void> {
  const full = await readFullImage(address, docId)
  if (!full) return
  const sealed = await aesEncrypt(u.key, new Uint8Array(await full.arrayBuffer()))
  if (sealed.length > MEDIA_MAX_BYTES) throw new MediaError('tooLarge')
  const res = await request(`/media/${docId}`, 'PUT', session, sealed)
  if (!res.ok) throw new MediaError(kindOf(res.status))
}

async function downloadOne(session: BackupSession, u: Unlocked, address: string, docId: string): Promise<void> {
  const res = await request(`/media/${docId}`, 'GET', session)
  if (!res.ok) throw new MediaError(kindOf(res.status))
  const plain = await aesDecrypt(u.key, new Uint8Array(await res.arrayBuffer()))
  await storeFull(address, docId, new Blob([plain as BlobPart], { type: 'image/jpeg' }))
}

export interface SyncResult {
  uploaded: number
  downloaded: number
  failed: number
  /** the first problem met, so the UI can say why */
  problem?: MediaErrorKind
  /** photos the records mention that exist neither here nor on the server */
  missing: number
}

/** Runs `work` over `items` with at most `limit` in flight and counts what failed. */
async function pool<T>(items: T[], limit: number, work: (item: T) => Promise<void>, onStep: () => void, fail: (e: unknown) => void): Promise<void> {
  let next = 0
  const lane = async () => {
    while (next < items.length) {
      const item = items[next++]
      try {
        await work(item)
      } catch (e) {
        fail(e)
      }
      onStep()
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane))
}

/**
 * Makes this device and the server agree about the photos the records mention:
 * photos only here go up, photos only on the server come down. Photos never change after they are saved,
 * so nothing is ever overwritten and there is nothing to conflict.
 */
export async function syncPhotos(
  session: BackupSession,
  u: Unlocked,
  address: string,
  wanted: string[],
  onProgress: (done: number, total: number) => void,
): Promise<SyncResult> {
  const local = new Set(await listLocalIds(address))
  const remote = await listRemote(session)
  const up = wanted.filter((id) => local.has(id) && !remote.has(id))
  const down = wanted.filter((id) => !local.has(id) && remote.has(id))
  const result: SyncResult = { uploaded: 0, downloaded: 0, failed: 0, missing: wanted.filter((id) => !local.has(id) && !remote.has(id)).length }
  const total = up.length + down.length
  let done = 0
  const step = () => onProgress(++done, total)
  const fail = (e: unknown) => {
    result.failed += 1
    result.problem ??= e instanceof MediaError ? e.kind : 'server'
  }
  onProgress(0, total)
  await pool(up, 2, async (id) => (await uploadOne(session, u, address, id), void (result.uploaded += 1)), step, fail)
  await pool(down, 2, async (id) => (await downloadOne(session, u, address, id), void (result.downloaded += 1)), step, fail)
  return result
}

/* ---------- cover photo for a shared passport ---------- */

export interface CoverRef {
  /** where the encrypted cover is stored */
  id: string
  /** the AES-128 key, base64url; only ever inside the encrypted passport */
  k: string
}

/** Encrypts a thumbnail with a fresh one-off key and stores it where anyone holding the passport can fetch it. */
export async function uploadCover(thumb: Blob): Promise<CoverRef> {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 128 }, true, ['encrypt', 'decrypt'])
  const sealed = await aesEncrypt(key, new Uint8Array(await thumb.arrayBuffer()))
  if (sealed.length > COVER_MAX_BYTES) throw new MediaError('tooLarge')
  const res = await request('/media/public', 'POST', null, sealed)
  if (!res.ok) throw new MediaError(kindOf(res.status))
  const { id } = (await res.json()) as { id: string }
  return { id, k: toB64Url(new Uint8Array(await crypto.subtle.exportKey('raw', key))) }
}

export async function fetchCover(ref: CoverRef): Promise<Blob> {
  if (!/^[A-Za-z0-9]{8,32}$/.test(ref.id) || !/^[A-Za-z0-9_-]{22}$/.test(ref.k)) throw new MediaError('server')
  const res = await request(`/media/public/${ref.id}`, 'GET', null)
  if (!res.ok) throw new MediaError(kindOf(res.status))
  const key = await crypto.subtle.importKey('raw', fromB64Url(ref.k) as BufferSource, 'AES-GCM', false, ['decrypt'])
  const plain = await aesDecrypt(key, new Uint8Array(await res.arrayBuffer()))
  return new Blob([plain as BlobPart], { type: 'image/jpeg' })
}
