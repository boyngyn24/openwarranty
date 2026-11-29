/**
 * Checks the browser-side backup code against a running api server:
 *   VITE_API_BASE=http://localhost:3001 bun run scripts/test-backup.ts
 *   VITE_API_BASE=$VITE_SUPABASE_URL/functions/v1/api bun run scripts/test-backup.ts   (the deployed function)
 */
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'
import {
  BackupError,
  decryptWithKey,
  decryptWithPassphrase,
  deleteRemote,
  encryptPayload,
  getRemote,
  newUnlocked,
  openSession,
  putRemote,
  type BackupPayload,
} from '../src/lib/backup'
import { mergeActivity, mergeProducts } from '../src/lib/merge'
import type { LifecycleEvent, Product } from '../src/lib/types'

let failed = 0
function check(name: string, ok: boolean, detail?: unknown) {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${JSON.stringify(detail)}`}`)
}

const ev = (key: string, status: LifecycleEvent['anchor']['status']): LifecycleEvent =>
  ({ eventKey: key, prevEventKey: '', version: 1, type: 'PRODUCT_REGISTERED', snapshot: {}, salt: '0x', commitment: '0x', createdAt: 1, anchor: { status } })
const product = (id: string, events: LifecycleEvent[], createdAt = 1): Product => ({ id, createdAt, events }) as unknown as Product

// merge: longer chain wins, a confirmed anchor on either side survives, local-only products stay
const local = [product('a', [ev('e1', 'LOCAL')]), product('only-local', [ev('x', 'LOCAL')], 5)]
const remote = [product('a', [ev('e1', 'CONFIRMED'), ev('e2', 'LOCAL')]), product('only-remote', [ev('y', 'LOCAL')], 9)]
const m = mergeProducts(local, remote)
check('merge keeps all three products', m.products.length === 3, m.products.map((p) => p.id))
const a = m.products.find((p) => p.id === 'a')!
check('merge takes the longer event chain', a.events.length === 2)
check('merge keeps CONFIRMED from either side', a.events[0].anchor.status === 'CONFIRMED')
check('merge summary counts', m.summary.addedProducts === 1 && m.summary.updatedProducts === 1, m.summary)
const keepConfirmed = mergeProducts([product('a', [ev('e1', 'CONFIRMED')])], [product('a', [ev('e1', 'LOCAL')])])
check('merge never downgrades a confirmed anchor', keepConfirmed.products[0].events[0].anchor.status === 'CONFIRMED')
const act = mergeActivity([{ id: '1', ts: 2 } as never], [{ id: '1', ts: 2 } as never, { id: '2', ts: 3 } as never])
check('activity merge dedupes by id and sorts newest first', act.added === 1 && (act.activity[0] as { id: string }).id === '2')

// crypto
const payload: BackupPayload = { v: 1, savedAt: 1, products: local, activity: [] }
const u = await newUnlocked('correct horse battery staple')
const blob = await encryptPayload(u, payload)
check('blob is base64url', /^[A-Za-z0-9_-]+$/.test(blob))
const back = await decryptWithPassphrase('correct horse battery staple', blob)
check('round trip with the passphrase', JSON.stringify(back.payload) === JSON.stringify(payload))
check('round trip with the cached key', JSON.stringify(await decryptWithKey(u, blob)) === JSON.stringify(payload))
const wrong = await decryptWithPassphrase('another passphrase!', blob).then(
  () => 'opened',
  (e: unknown) => (e instanceof BackupError ? e.kind : 'other'),
)
check('wrong passphrase is rejected', wrong === 'badPassphrase', wrong)
const tampered = blob.slice(0, -4) + (blob.endsWith('AAAA') ? 'BBBB' : 'AAAA')
const tam = await decryptWithPassphrase('correct horse battery staple', tampered).then(
  () => 'opened',
  (e: unknown) => (e instanceof BackupError ? e.kind : 'other'),
)
check('tampered blob is rejected', tam === 'badPassphrase', tam)
check('two encryptions differ (fresh IV)', (await encryptPayload(u, payload)) !== blob)

// server round trip through the real client code
const wallet = privateKeyToAccount(generatePrivateKey())
const session = await openSession(wallet.address, { kind: 'evm', sign: (message) => wallet.signMessage({ message }) })
check('session opened with a wallet signature', session.token.length > 20)
check('no remote backup yet', (await getRemote(session)) === null)
const rev = await putRemote(session, blob, 0)
check('first upload is rev 1', rev === 1, rev)
const remoteBack = await getRemote(session)
check('download returns the same ciphertext', remoteBack?.blob === blob && remoteBack.rev === 1)
const stale = await putRemote(session, blob, 0).then(
  () => 'accepted',
  (e: unknown) => (e instanceof BackupError ? e.kind : 'other'),
)
check('stale revision is a conflict', stale === 'conflict', stale)
const nobody = await openSession(wallet.address, { kind: 'evm', sign: () => Promise.resolve('0x' + '11'.repeat(65)) }).then(
  () => 'opened',
  (e: unknown) => (e instanceof BackupError ? e.kind : 'other'),
)
check('a bad signature cannot open a session', nobody === 'unauthorized', nobody)
await deleteRemote(session)
check('backup deleted', (await getRemote(session)) === null)

console.log(failed === 0 ? '\nAll checks passed' : `\n${failed} check(s) failed`)
process.exit(failed === 0 ? 0 : 1)
