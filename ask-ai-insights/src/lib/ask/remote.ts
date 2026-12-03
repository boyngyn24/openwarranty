import { apiUrl } from '@/lib/api'
import type { Product } from '@/lib/types'
import { warrantyStatus } from '@/lib/warranty'

export interface AiProviderOption {
  id: string
  label: string
  model: string
}

export interface AiConfig {
  enabled: boolean
  defaultProvider: string | null
  providers: AiProviderOption[]
}

const PROVIDER_PREF = 'openwarranty:ask-ai-provider:v1'
let configPromise: Promise<AiConfig> | null = null

/** Public provider metadata only; API credentials and endpoints never leave the server. */
export function loadAiConfig(): Promise<AiConfig> {
  configPromise ??= fetch(apiUrl('/ai/config'))
    .then(async (r) => {
      if (!r.ok) throw new Error('ai_config_unavailable')
      const data = (await r.json()) as Partial<AiConfig>
      const providers = Array.isArray(data.providers) ? data.providers.filter((p) =>
        p && typeof p.id === 'string' && typeof p.label === 'string' && typeof p.model === 'string',
      ) : []
      return {
        enabled: providers.length > 0,
        defaultProvider: typeof data.defaultProvider === 'string' ? data.defaultProvider : null,
        providers,
      }
    })
    .catch(() => ({ enabled: false, defaultProvider: null, providers: [] }))
  return configPromise
}

/** Provider choice is a local preference; it is not an API key or an account setting. */
export function getPreferredAiProvider(): string | null {
  try {
    return localStorage.getItem(PROVIDER_PREF)
  } catch {
    return null
  }
}

export function setPreferredAiProvider(provider: string): void {
  try {
    localStorage.setItem(PROVIDER_PREF, provider)
  } catch {
    // Private browsing or storage restrictions should not block Ask AI.
  }
}

export class AskError extends Error {
  constructor(public kind: 'rate' | 'unavailable') {
    super(kind)
  }
}

export async function askServer(input: {
  question: string
  lang: 'en' | 'vi'
  context: string[]
  history?: { role: 'user' | 'assistant'; content: string }[]
  records?: string
}): Promise<string> {
  const config = await loadAiConfig()
  if (!config.enabled) throw new AskError('unavailable')
  const preferred = getPreferredAiProvider()
  const provider = config.providers.some((p) => p.id === preferred) ? preferred : config.defaultProvider
  if (!provider) throw new AskError('unavailable')

  let res: Response
  try {
    res = await fetch(apiUrl('/ai/ask'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...input, provider }),
    })
  } catch {
    throw new AskError('unavailable')
  }
  if (res.status === 429) throw new AskError('rate')
  if (!res.ok) throw new AskError('unavailable')
  const j = (await res.json()) as { answer?: string }
  if (!j.answer) throw new AskError('unavailable')
  return j.answer
}

/** A short, plain summary of the user's records. Sent only when the user switches it on. No serials, prices or sellers. */
export function recordsSummary(products: Product[], now: number): string {
  const live = products.filter((p) => !p.archived)
  const events = live.flatMap((p) => p.events)
  const count = (pick: (s: string) => boolean) => events.filter((e) => pick(e.anchor.status)).length
  const categories = new Map<string, number>()
  for (const p of live) categories.set(p.core.category, (categories.get(p.core.category) ?? 0) + 1)
  const totals = `Totals: ${live.length} devices (${[...categories].map(([k, n]) => `${k} ${n}`).join(', ') || 'none'}); ${events.length} events: ${count((s) => s === 'CONFIRMED')} anchored, ${count((s) => s === 'FAILED')} failed, ${count((s) => s !== 'CONFIRMED' && s !== 'FAILED')} waiting; ${live.reduce((a, p) => a + p.repairs.length, 0)} repairs.`
  const rows = live
    .slice(0, 20)
    .map((p) => {
      const s = warrantyStatus(p, now)
      const warranty = p.warranty?.end ? `${s.kind} until ${p.warranty.end}` : 'no warranty date'
      const anchored = p.events.filter((e) => e.anchor.status === 'CONFIRMED').length
      return `${p.core.name} (${p.core.category}): warranty ${warranty}; ${p.events.length} events, ${anchored} anchored; ${p.repairs.length} repairs`
    })
  return [totals, ...rows].join('\n')
}
