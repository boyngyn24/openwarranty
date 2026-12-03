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

/** True when ALLOWED_ORIGINS is configured (the origin guard and the CORS allow-list both depend on it). */
export const originsConfigured = (): boolean => (env('ALLOWED_ORIGINS') ?? '').split(',').some((s) => s.trim())

/**
 * CORS only stops a browser from READING a response. A hostile page can still make the browser SEND a POST, so
 * state-changing requests that carry an Origin outside the allow-list are refused before any handler runs.
 * Requests without an Origin (curl, server to server) are unaffected: they hold no ambient browser credentials.
 * With ALLOWED_ORIGINS unset (local dev) the guard is off.
 */
export function originRefused(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return false
  const origin = req.headers.get('origin')
  if (!origin || !originsConfigured()) return false
  return !originAllowed(origin)
}

/** Headers every API response carries: the API serves JSON and opaque bytes only, never a page. */
export const SECURITY_HEADERS: Record<string, string> = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
  'cross-origin-resource-policy': 'cross-origin',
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

/**
 * The caller's address, used as the rate-limit key. cf-connecting-ip is set by the edge and cannot be forged by
 * the client. x-forwarded-for is client-controlled, so it is only read when the operator says a trusted proxy
 * sits in front (TRUST_FORWARDED_FOR=1); the LAST entry is the one that proxy appended.
 */
export function clientIp(req: Request): string {
  const edge = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-real-ip')
  if (edge) return edge.trim().slice(0, 64)
  if (env('TRUST_FORWARDED_FOR') === '1') {
    const parts = req.headers.get('x-forwarded-for')?.split(',').map((s) => s.trim()).filter(Boolean)
    if (parts?.length) return parts[parts.length - 1].slice(0, 64)
  }
  return 'local'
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
