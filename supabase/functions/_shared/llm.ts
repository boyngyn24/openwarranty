/**
 * Model failover. A deployment can list several providers, and each provider several models. Quotas are
 * metered per model (and per key), so when one is rate limited, unavailable or wrong the next one is tried
 * instead of the user seeing an error. A model that just failed is skipped for a while.
 */
export interface Provider {
  id: string
  label: string
  key: string
  base: string
  /** tried in this order */
  models: string[]
}
export interface Candidate {
  provider: Provider
  model: string
}

const cooldown = new Map<string, number>()
const keyOf = (c: Candidate) => `${c.provider.id}:${c.model}`

/** The chosen provider first, then every other configured provider, each with all of its models. */
export function candidatesFor(providers: Provider[], preferred?: string | null): Candidate[] {
  const ordered = [...providers.filter((p) => p.id === preferred), ...providers.filter((p) => p.id !== preferred)]
  return ordered.flatMap((provider) => provider.models.map((model) => ({ provider, model })))
}

export type ChatResult =
  | { ok: true; data: unknown; provider: string; model: string; attempts: number }
  | { ok: false; reason: 'rate' | 'upstream' | 'unreachable'; retryAfter?: number; attempts: number }

interface Options {
  /** the whole request gives up after this long */
  totalMs?: number
  perCallMs?: number
  maxAttempts?: number
  /** a reply that comes back 200 but is unusable (empty) also moves on to the next model */
  usable?: (data: unknown) => boolean
}

export async function chat(cands: Candidate[], build: (c: Candidate) => Record<string, unknown>, opts: Options = {}): Promise<ChatResult> {
  const { totalMs = 38_000, perCallMs = 22_000, maxAttempts = 6, usable = () => true } = opts
  const started = Date.now()
  const now = () => Date.now()
  // models that are cooling down go to the back, in the order they will recover
  const ready = cands.filter((c) => (cooldown.get(keyOf(c)) ?? 0) <= now())
  const waiting = cands.filter((c) => (cooldown.get(keyOf(c)) ?? 0) > now()).sort((a, b) => (cooldown.get(keyOf(a)) ?? 0) - (cooldown.get(keyOf(b)) ?? 0))
  const queue = [...ready, ...waiting].slice(0, maxAttempts)
  let attempts = 0
  let rate = false
  let retryAfter: number | undefined
  const cool = (c: Candidate, seconds: number) => cooldown.set(keyOf(c), now() + seconds * 1000)

  for (const c of queue) {
    if (now() - started > totalMs) break
    attempts++
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), perCallMs)
    try {
      const r = await fetch(`${c.provider.base}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${c.provider.key}` },
        body: JSON.stringify({ model: c.model, ...build(c) }),
        signal: ctrl.signal,
      })
      if (r.ok) {
        const data: unknown = await r.json()
        if (usable(data)) return { ok: true, data, provider: c.provider.id, model: c.model, attempts }
        cool(c, 20)
        continue
      }
      const body = (await r.text().catch(() => '')).slice(0, 160)
      console.error('llm', c.provider.id, c.model, r.status, body)
      if (r.status === 429) {
        const wait = Math.min(120, Math.max(5, Number(r.headers.get('retry-after')) || 30))
        cool(c, wait)
        rate = true
        retryAfter = Math.min(retryAfter ?? wait, wait)
      } else if (r.status === 401 || r.status === 403) cool(c, 900)
      else if (r.status >= 500) cool(c, 20)
      else cool(c, 600) // 400/404/422: the model is gone or cannot do what was asked
    } catch {
      cool(c, 15)
    } finally {
      clearTimeout(timer)
    }
  }
  return { ok: false, reason: rate ? 'rate' : attempts > 0 ? 'upstream' : 'unreachable', retryAfter, attempts }
}
