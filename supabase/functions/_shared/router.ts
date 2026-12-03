import { handleAgent } from './agent.ts'
import { handleAi } from './ai.ts'
import { handleBackup } from './backup.ts'
import { handleCircle } from './circle.ts'
import { handleMedia } from './media.ts'
import { clientIp, corsHeaders, json, originRefused, SECURITY_HEADERS } from './http.ts'
import { handleShares } from './shares.ts'
import type { Stores } from './stores.ts'

/** Edge Functions see /api/<route>; the local dev server sees /<route>. */
const normalize = (pathname: string): string => {
  const p = pathname.replace(/^\/functions\/v1/, '').replace(/^\/api(?=\/|$)/, '')
  return p === '' ? '/' : p
}

/** One handler for every route. The Bun dev server and the Supabase Edge Function both wrap it. */
export function createHandler(stores: Stores) {
  return async function handle(incoming: Request): Promise<Response> {
    // HEAD is answered like GET without a body, so health checks and link previews do not see a 404.
    const head = incoming.method === 'HEAD'
    const req = head ? new Request(incoming.url, { method: 'GET', headers: incoming.headers }) : incoming
    const cors = corsHeaders(req)
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...SECURITY_HEADERS, ...cors } })

    const path = normalize(new URL(req.url).pathname)
    let res: Response | null
    if (originRefused(req)) {
      res = json({ error: 'forbidden_origin' }, 403)
    } else {
      const ip = clientIp(req)
      try {
        if (req.method === 'GET' && path === '/health') res = json({ ok: true })
        else res = (await handleShares(stores, ip, req, path)) ?? (await handleCircle(stores, ip, req, path)) ?? (await handleBackup(stores, ip, req, path)) ?? (await handleMedia(stores, ip, req, path)) ?? (await handleAgent(stores, ip, req, path)) ?? (await handleAi(stores, ip, req, path))
      } catch (e) {
        // Log the cause on the server only; the caller gets a fixed message.
        console.error('request failed', path, (e as Error).message)
        res = json({ error: 'server_error' }, 500)
      }
    }
    res ??= json({ error: 'not_found' }, 404)
    for (const [k, v] of Object.entries({ ...SECURITY_HEADERS, ...cors })) res.headers.set(k, v)
    return head ? new Response(null, { status: res.status, headers: res.headers }) : res
  }
}
