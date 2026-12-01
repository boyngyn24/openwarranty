/**
 * Integration checks for the api (local Bun server or the deployed Supabase Edge Function).
 *   bun run scripts/test-api.ts                       # http://localhost:3001
 *   API_TEST_BASE=supabase bun run scripts/test-api.ts   # the deployed function from .env
 */
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'

const raw = process.env.API_TEST_BASE ?? 'http://localhost:3001'
const BASE = (raw === 'supabase' ? `${process.env.VITE_SUPABASE_URL}/functions/v1/api` : raw).replace(/\/$/, '')
const ORIGIN = process.env.API_TEST_ORIGIN ?? 'http://localhost:5173'
let failed = 0

function check(name: string, ok: boolean, detail?: unknown) {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${JSON.stringify(detail)}`}`)
}

async function call(path: string, init: RequestInit & { session?: string } = {}) {
  const headers: Record<string, string> = { 'content-type': 'application/json', ...(init.headers as Record<string, string>) }
  if (init.session) headers['x-backup-session'] = init.session
  const res = await fetch(`${BASE}${path}`, { ...init, headers })
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
  return { status: res.status, data, res }
}

const b64 = (n: number) => 'A'.repeat(n)

async function session(account: ReturnType<typeof privateKeyToAccount>) {
  const ch = await call('/backup/challenge', { method: 'POST', body: JSON.stringify({ address: account.address }) })
  if (ch.status !== 200) return { ch, s: null }
  const signature = await account.signMessage({ message: ch.data.message as string })
  const s = await call('/backup/session', {
    method: 'POST',
    body: JSON.stringify({ kind: 'evm', address: account.address, nonce: ch.data.nonce, signature }),
  })
  return { ch, s }
}

// health and CORS
const health = await call('/health')
check('health', health.status === 200 && health.data.ok === true, health)
const pre = await fetch(`${BASE}/shares`, { method: 'OPTIONS', headers: { origin: ORIGIN, 'access-control-request-method': 'POST' } })
check('CORS preflight allows the app origin', pre.status === 204 && pre.headers.get('access-control-allow-origin') === ORIGIN, pre.status)
const bad = await fetch(`${BASE}/shares`, { method: 'OPTIONS', headers: { origin: 'https://evil.example', 'access-control-request-method': 'POST' } })
check('CORS preflight rejects a foreign origin', !bad.headers.get('access-control-allow-origin'))

// shares
const ct = `${b64(40)}-_z`
const created = await call('/shares', { method: 'POST', body: JSON.stringify({ ct }) })
const id = created.data.id as string | undefined
check('share create', created.status === 201 && typeof id === 'string', created)
if (id) {
  const got = await call(`/shares/${id}`)
  check('share read returns the same ciphertext', got.status === 200 && got.data.ct === ct, got)
}
check('share unknown id is 404', (await call('/shares/zzzzzzzzzz')).status === 404)
check('share bad payload is 400', (await call('/shares', { method: 'POST', body: JSON.stringify({ ct: 'not base64!!' }) })).status === 400)

// backup
const alice = privateKeyToAccount(generatePrivateKey())
const mallory = privateKeyToAccount(generatePrivateKey())
const { ch, s } = await session(alice)
check('backup challenge', ch.status === 200 && typeof ch.data.nonce === 'string', ch)
check('backup session (EVM signature)', s?.status === 200 && typeof s.data.session === 'string', s)
const token = (s?.data.session as string) ?? ''

// a signature from a different key must not open alice's session
const forged = await call('/backup/session', {
  method: 'POST',
  body: JSON.stringify({
    kind: 'evm',
    address: alice.address,
    nonce: ch.data.nonce,
    signature: await mallory.signMessage({ message: ch.data.message as string }),
  }),
})
check('backup session rejects a signature from another key', forged.status === 401, forged)
check('backup without a session is 401', (await call('/backup')).status === 401)
check('backup with a garbage session is 401', (await call('/backup', { session: 'abc.def' })).status === 401)
check('backup starts empty (404)', (await call('/backup', { session: token })).status === 404)

const blob1 = `${b64(60)}1`
const put1 = await call('/backup', { method: 'PUT', session: token, body: JSON.stringify({ blob: blob1, expectedRev: 0 }) })
check('backup first write is rev 1', put1.status === 200 && put1.data.rev === 1, put1)
const dup = await call('/backup', { method: 'PUT', session: token, body: JSON.stringify({ blob: blob1, expectedRev: 0 }) })
check('backup stale write is 409 conflict', dup.status === 409 && dup.data.rev === 1, dup)
const blob2 = `${b64(60)}2`
const put2 = await call('/backup', { method: 'PUT', session: token, body: JSON.stringify({ blob: blob2, expectedRev: 1 }) })
check('backup second write is rev 2', put2.status === 200 && put2.data.rev === 2, put2)
const read = await call('/backup', { session: token })
check('backup read returns the latest blob', read.status === 200 && read.data.blob === blob2 && read.data.rev === 2, read)
check('backup bad blob is 400', (await call('/backup', { method: 'PUT', session: token, body: JSON.stringify({ blob: 'x y', expectedRev: 2 }) })).status === 400)
check('backup oversize blob is rejected', [400, 413].includes((await call('/backup', { method: 'PUT', session: token, body: JSON.stringify({ blob: b64(1_000_000), expectedRev: 2 }) })).status))

// another wallet never sees alice's data
const other = await session(mallory)
const otherRead = await call('/backup', { session: (other.s?.data.session as string) ?? '' })
check("another wallet's backup is separate", otherRead.status === 404, otherRead)

check('backup delete', (await call('/backup', { method: 'DELETE', session: token })).status === 200)
check('backup is gone after delete', (await call('/backup', { session: token })).status === 404)

// media (encrypted photos)
const mediaUrl = (path: string) => `${BASE}${path}`
const bin = (n: number, fill = 7) => new Uint8Array(n).fill(fill)
const docA = crypto.randomUUID()
const docB = crypto.randomUUID()
const mtoken = token
const mtoken2 = (other.s?.data.session as string) ?? ''
const rawCall = (path: string, method: string, sess: string | null, body?: Uint8Array) =>
  fetch(mediaUrl(path), { method, headers: { ...(sess ? { 'x-backup-session': sess } : {}), ...(body ? { 'content-type': 'application/octet-stream' } : {}) }, body: body as unknown as BodyInit })
check('media list without a session is 401', (await rawCall('/media', 'GET', null)).status === 401)
check('media upload without a session is 401', (await rawCall(`/media/${docA}`, 'PUT', null, bin(100))).status === 401)
check('media upload is ok', (await rawCall(`/media/${docA}`, 'PUT', mtoken, bin(5000, 9))).status === 200)
const got = await rawCall(`/media/${docA}`, 'GET', mtoken)
const gotBytes = new Uint8Array(await got.arrayBuffer())
check('media download returns the same bytes', got.status === 200 && gotBytes.length === 5000 && gotBytes[0] === 9 && gotBytes[4999] === 9, { status: got.status, len: gotBytes.length })
check("another wallet cannot read this wallet's photo", (await rawCall(`/media/${docA}`, 'GET', mtoken2)).status === 404)
check('media bad id is 404', (await rawCall('/media/not-a-uuid', 'GET', mtoken)).status === 404)
check('media replace is ok', (await rawCall(`/media/${docA}`, 'PUT', mtoken, bin(6000, 3))).status === 200)
check('media oversize is rejected', [413, 400].includes((await rawCall(`/media/${docB}`, 'PUT', mtoken, bin(760_000))).status))
check('media empty body is rejected', [413, 400].includes((await rawCall(`/media/${docB}`, 'PUT', mtoken, new Uint8Array(0))).status))
await rawCall(`/media/${docB}`, 'PUT', mtoken, bin(1200))
const listed = (await (await rawCall('/media', 'GET', mtoken)).json()) as { items: { docId: string; size: number }[] }
check('media list shows both photos', listed.items.length === 2 && listed.items.some((i) => i.docId === docA && i.size === 6000), listed)
check("another wallet's list is empty", ((await (await rawCall('/media', 'GET', mtoken2)).json()) as { items: unknown[] }).items.length === 0)
check('media delete one', (await rawCall(`/media/${docB}`, 'DELETE', mtoken)).status === 200)
check('media deleted photo is 404', (await rawCall(`/media/${docB}`, 'GET', mtoken)).status === 404)
// public cover photos
const pubCreate = await rawCall('/media/public', 'POST', null, bin(4000, 5))
const pubJson = (await pubCreate.json()) as { id?: string }
check('public cover upload is ok', pubCreate.status === 200 && typeof pubJson.id === 'string', pubJson)
const pubGet = await rawCall(`/media/public/${pubJson.id}`, 'GET', null)
check('public cover downloads without a session', pubGet.status === 200 && (await pubGet.arrayBuffer()).byteLength === 4000)
check('public cover unknown id is 404', (await rawCall('/media/public/AAAAAAAAAA', 'GET', null)).status === 404)
check('public cover oversize is rejected', [413, 400].includes((await rawCall('/media/public', 'POST', null, bin(160_000))).status))
check('media delete all', (await rawCall('/media', 'DELETE', mtoken)).status === 200)
check('media is empty after delete all', ((await (await rawCall('/media', 'GET', mtoken)).json()) as { items: unknown[] }).items.length === 0)

// circle (never needs a real Google login here)
const cfg = await call('/circle/config')
check('circle config reports the key and registry', cfg.status === 200 && cfg.data.configured === true && cfg.data.registry === true, cfg)
check('circle anchor-challenge with no token is 400', (await call('/circle/anchor-challenge', { method: 'POST', body: JSON.stringify({ args: {} }) })).status === 400)
check(
  'circle anchor-challenge with bad hex is 400',
  (await call('/circle/anchor-challenge', { method: 'POST', body: JSON.stringify({ userToken: 'x', walletId: 'w', args: { productKey: '0x1' } }) })).status === 400,
)
check('circle unknown route is 404', (await call('/circle/execute-anything', { method: 'POST', body: JSON.stringify({ userToken: 'x' }) })).status === 404)

console.log(failed === 0 ? '\nAll checks passed' : `\n${failed} check(s) failed`)
process.exit(failed === 0 ? 0 : 1)
