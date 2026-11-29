import { json, readJson } from './http.ts'
import type { Stores } from './stores.ts'

const MAX_CT = 96 * 1024
const B64URL = /^[A-Za-z0-9_-]+$/

/**
 * Short-link store. The browser encrypts a passport with a random AES-GCM key and uploads only the ciphertext.
 * The key stays in the link's #fragment and never reaches this server, so the server cannot read passports.
 */
export async function handleShares(stores: Stores, ip: string, req: Request, path: string): Promise<Response | null> {
  if (req.method === 'POST' && path === '/shares') {
    if (await stores.limiter.limited(`share:${ip}`, 60, 30)) return json({ error: 'rate_limited' }, 429)
    const b = await readJson(req, MAX_CT + 1024)
    if (!b) return json({ error: 'bad_json' }, 400)
    const ct = b.ct
    if (typeof ct !== 'string' || ct.length < 24 || ct.length > MAX_CT || !B64URL.test(ct)) return json({ error: 'bad_payload' }, 400)
    return json({ id: await stores.shares.create(ct) }, 201)
  }

  const m = /^\/shares\/([A-Za-z0-9]{6,32})$/.exec(path)
  if (req.method === 'GET' && m) {
    if (await stores.limiter.limited(`share-read:${ip}`, 60, 240)) return json({ error: 'rate_limited' }, 429)
    const ct = await stores.shares.get(m[1])
    return ct ? json({ ct }) : json({ error: 'not_found' }, 404)
  }
  return null
}
