import { createPublicClient, http, isAddress } from 'viem'
import { arcTestnet } from 'viem/chains'
import { walletsOf } from './circle.ts'
import { json, readJson, str } from './http.ts'
import { backupMessage, NONCE_TTL_MS, SESSION_TTL_MS, sessionConfigured, signToken, verifyToken } from './session.ts'
import type { Stores } from './stores.ts'

const MAX_BLOB = 900_000 // characters of base64url ciphertext (the Edge gateway rejects bodies close to 1 MB)
const B64URL = /^[A-Za-z0-9_-]+$/

const client = createPublicClient({ chain: arcTestnet, transport: http() })

const randomNonce = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Encrypted profile backups, one per wallet address.
 * The server only ever sees ciphertext. It still checks that the caller controls the address:
 * an EVM wallet signs a server-built message, a Google wallet proves itself with its Circle userToken.
 */
export async function handleBackup(stores: Stores, ip: string, req: Request, path: string): Promise<Response | null> {
  if (!path.startsWith('/backup')) return null
  if (!(await sessionConfigured())) return json({ error: 'not_configured', message: 'BACKUP_HMAC_SECRET is not set on the server' }, 503)
  if (await stores.limiter.limited(`backup:${ip}`, 60, 60)) return json({ error: 'rate_limited' }, 429)

  if (req.method === 'POST' && path === '/backup/challenge') {
    const b = await readJson(req, 1024)
    const address = str(b?.address, 64)
    if (!address || !isAddress(address)) return json({ error: 'bad_input' }, 400)
    const a = address.toLowerCase()
    const exp = Date.now() + NONCE_TTL_MS
    const n = randomNonce()
    const nonce = await signToken({ t: 'nonce', a, exp, n })
    return json({ nonce, message: backupMessage(a, exp, n), expires: exp })
  }

  if (req.method === 'POST' && path === '/backup/session') {
    const b = await readJson(req, 8 * 1024)
    const address = str(b?.address, 64)
    const kind = b?.kind
    if (!b || !address || !isAddress(address) || (kind !== 'evm' && kind !== 'circle')) return json({ error: 'bad_input' }, 400)
    const a = address.toLowerCase()

    if (kind === 'evm') {
      const nonce = str(b.nonce, 1024)
      const signature = str(b.signature, 4096)
      if (!nonce || !signature || !/^0x[0-9a-fA-F]+$/.test(signature)) return json({ error: 'bad_input' }, 400)
      const t = await verifyToken(nonce, 'nonce')
      if (!t || t.a !== a || !t.n) return json({ error: 'bad_nonce' }, 401)
      let ok = false
      try {
        ok = await client.verifyMessage({ address: a as `0x${string}`, message: backupMessage(a, t.exp, t.n), signature: signature as `0x${string}` })
      } catch {
        ok = false
      }
      if (!ok) return json({ error: 'bad_signature' }, 401)
    } else {
      const userToken = str(b.userToken, 4096)
      if (!userToken) return json({ error: 'bad_input' }, 400)
      try {
        const wallets = await walletsOf(userToken)
        if (!wallets.some((w) => w.address.toLowerCase() === a)) return json({ error: 'wallet_mismatch' }, 401)
      } catch {
        return json({ error: 'bad_token' }, 401)
      }
    }
    const exp = Date.now() + SESSION_TTL_MS
    return json({ session: await signToken({ t: 'session', a, exp }), expires: exp })
  }

  // Everything below needs a session token for one address.
  const token = req.headers.get('x-backup-session') ?? ''
  const s = token ? await verifyToken(token, 'session') : null
  if (!s) return json({ error: 'unauthorized' }, 401)
  if (path !== '/backup') return json({ error: 'not_found' }, 404)

  if (req.method === 'GET') {
    const rec = await stores.backups.get(s.a)
    return rec ? json(rec) : json({ error: 'not_found' }, 404)
  }

  if (req.method === 'PUT') {
    if (await stores.limiter.limited(`backup-put:${s.a}`, 3600, 120)) return json({ error: 'rate_limited' }, 429)
    const b = await readJson(req, MAX_BLOB + 1024)
    if (!b) return json({ error: 'bad_json' }, 400)
    const blob = b.blob
    const expected = Number(b.expectedRev)
    if (typeof blob !== 'string' || blob.length < 24 || blob.length > MAX_BLOB || !B64URL.test(blob)) return json({ error: 'bad_payload' }, 400)
    if (!Number.isInteger(expected) || expected < 0) return json({ error: 'bad_input' }, 400)
    const r = await stores.backups.put(s.a, blob, expected)
    return r.ok ? json({ ok: true, rev: r.rev }) : json({ error: 'conflict', rev: r.rev }, 409)
  }

  if (req.method === 'DELETE') {
    await stores.backups.del(s.a)
    return json({ ok: true })
  }

  return json({ error: 'not_found' }, 404)
}
