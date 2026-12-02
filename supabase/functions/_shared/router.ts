import { handleAi } from './ai.ts'
import { handleBackup } from './backup.ts'
import { handleCircle } from './circle.ts'
import { handleMedia } from './media.ts'
import { clientIp, corsHeaders, json } from './http.ts'
import { handleShares } from './shares.ts'
import type { Stores } from './stores.ts'

/** Edge Functions see /api/<route>; the local dev server sees /<route>. */
const normalize = (pathname: string): string => {
  const p = pathname.replace(/^\/functions\/v1/, '').replace(/^\/api(?=\/|$)/, '')
  return p === '' ? '/' : p
}

/** One handler for every route. The Bun dev server and the Supabase Edge Function both wrap it. */
export function createHandler(stores: Stores) {
  return async function handle(req: Request): Promise<Response> {
    const cors = corsHeaders(req)
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })

    const path = normalize(new URL(req.url).pathname)
    const ip = clientIp(req)
    let res: Response | null
    try {
      if (req.method === 'GET' && path === '/health') res = json({ ok: true })
      else res = (await handleShares(stores, ip, req, path)) ?? (await handleCircle(stores, ip, req, path)) ?? (await handleBackup(stores, ip, req, path)) ?? (await handleMedia(stores, ip, req, path)) ?? (await handleAi(stores, ip, req, path))
    } catch (e) {
      console.error('request failed', path, (e as Error).message)
      res = json({ error: 'server_error' }, 500)
    }
    res ??= json({ error: 'not_found' }, 404)
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v)
    return res
  }
}
