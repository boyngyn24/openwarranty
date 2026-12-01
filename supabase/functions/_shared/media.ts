import { bytesResponse, json, readBytes } from './http.ts'
import { sessionConfigured, verifyToken } from './session.ts'
import { MEDIA_MAX_FILE, PUBLIC_MEDIA_MAX, type Stores } from './stores.ts'

const DOC_ID = /^[0-9a-f-]{32,40}$/
const PUBLIC_ID = /^[A-Za-z0-9]{8,32}$/

/**
 * Encrypted photos. The server stores and returns opaque bytes: the browser encrypts every photo
 * with the owner's backup key before upload, so nothing here can read an image.
 *  - /media/*        needs a wallet session (the same one the backup uses) and only touches that wallet's photos.
 *  - /media/public/* holds passport cover photos: unguessable id, no login, ciphertext only, expires.
 */
export async function handleMedia(stores: Stores, ip: string, req: Request, path: string): Promise<Response | null> {
  if (!path.startsWith('/media')) return null
  if (await stores.limiter.limited(`media:${ip}`, 60, 120)) return json({ error: 'rate_limited' }, 429)

  if (req.method === 'POST' && path === '/media/public') {
    if (await stores.limiter.limited(`media-public:${ip}`, 3600, 30)) return json({ error: 'rate_limited' }, 429)
    const bytes = await readBytes(req, PUBLIC_MEDIA_MAX)
    if (!bytes) return json({ error: 'bad_payload' }, 400)
    return json({ id: await stores.media.publicCreate(bytes) })
  }
  const pub = path.match(/^\/media\/public\/([^/]+)$/)
  if (req.method === 'GET' && pub) {
    if (!PUBLIC_ID.test(pub[1])) return json({ error: 'not_found' }, 404)
    const bytes = await stores.media.publicGet(pub[1])
    return bytes ? bytesResponse(bytes) : json({ error: 'not_found' }, 404)
  }

  if (!(await sessionConfigured())) return json({ error: 'not_configured' }, 503)
  const token = req.headers.get('x-backup-session') ?? ''
  const s = token ? await verifyToken(token, 'session') : null
  if (!s) return json({ error: 'unauthorized' }, 401)

  if (path === '/media') {
    if (req.method === 'GET') return json({ items: await stores.media.list(s.a) })
    if (req.method === 'DELETE') {
      await stores.media.delAll(s.a)
      return json({ ok: true })
    }
    return json({ error: 'not_found' }, 404)
  }

  const m = path.match(/^\/media\/([^/]+)$/)
  if (!m || !DOC_ID.test(m[1])) return json({ error: 'not_found' }, 404)
  const docId = m[1]

  if (req.method === 'GET') {
    const bytes = await stores.media.get(s.a, docId)
    return bytes ? bytesResponse(bytes) : json({ error: 'not_found' }, 404)
  }
  if (req.method === 'PUT') {
    if (await stores.limiter.limited(`media-put:${s.a}`, 3600, 600)) return json({ error: 'rate_limited' }, 429)
    const bytes = await readBytes(req, MEDIA_MAX_FILE)
    if (!bytes) return json({ error: 'too_large' }, 413)
    const r = await stores.media.put(s.a, docId, bytes)
    return r === 'ok' ? json({ ok: true, size: bytes.length }) : json({ error: 'quota' }, 429)
  }
  if (req.method === 'DELETE') {
    await stores.media.del(s.a, docId)
    return json({ ok: true })
  }
  return json({ error: 'not_found' }, 404)
}
