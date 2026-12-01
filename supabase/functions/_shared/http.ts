import { env } from './env.ts'

export const HEADERS_JSON = { 'content-type': 'application/json', 'cache-control': 'no-store' }

/** Wildcard host patterns such as https://*.example.com are allowed in ALLOWED_ORIGINS. */
function originAllowed(origin: string): boolean {
  const list = (env('ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (list.length === 0) return false
  return list.some((rule) => {
    if (rule === '*') return true
    if (!rule.includes('*')) return rule === origin
    const re = new RegExp('^' + rule.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]+') + '$')
    return re.test(origin)
  })
}

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin')
  if (!origin || !originAllowed(origin)) return {}
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'access-control-allow-headers': 'content-type,authorization,apikey,x-client-info,x-backup-session',
    'access-control-max-age': '600',
    vary: 'origin',
  }
}

export const json = (data: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { ...HEADERS_JSON, ...extra } })

export function clientIp(req: Request): string {
  return (
    req.headers.get('cf-connecting-ip') ??
    req.headers.get('x-real-ip') ??
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'local'
  )
}

export async function readJson(req: Request, maxBytes: number): Promise<Record<string, unknown> | null> {
  const declared = Number(req.headers.get('content-length') ?? 0)
  if (declared > maxBytes) {
    // Drain a moderately large body first: answering while it is unread makes the Edge gateway reply 503.
    if (declared <= 4 * 1024 * 1024) await req.arrayBuffer().catch(() => undefined)
    return null
  }
  try {
    const text = await req.text()
    if (text.length > maxBytes) return null
    const v = JSON.parse(text) as unknown
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** Reads a raw body of at most `maxBytes`, or returns null. */
export async function readBytes(req: Request, maxBytes: number): Promise<Uint8Array | null> {
  const declared = Number(req.headers.get('content-length') ?? 0)
  if (declared > maxBytes) {
    // Drain first: answering while the body is unread makes the Edge gateway reply 503.
    if (declared <= 4 * 1024 * 1024) await req.arrayBuffer().catch(() => undefined)
    return null
  }
  try {
    const buf = new Uint8Array(await req.arrayBuffer())
    return buf.length > 0 && buf.length <= maxBytes ? buf : null
  } catch {
    return null
  }
}

export const bytesResponse = (bytes: Uint8Array) =>
  new Response(bytes as unknown as BodyInit, { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'private, no-store' } })

export const str = (v: unknown, max = 4096): string | null => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : null)
