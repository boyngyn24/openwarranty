import { apiUrl } from '@/lib/api'
import type { Product } from '@/lib/types'
import { warrantyStatus } from '@/lib/warranty'

let enabled: Promise<boolean> | null = null

/** Whether the server has an AI model configured. Cached for the session. */
export function aiEnabled(): Promise<boolean> {
  enabled ??= fetch(apiUrl('/ai/config'))
    .then((r) => (r.ok ? (r.json() as Promise<{ enabled?: boolean }>) : { enabled: false }))
    .then((j) => Boolean(j.enabled))
    .catch(() => false)
  return enabled
}

export class AskError extends Error {
  constructor(public kind: 'rate' | 'unavailable') {
    super(kind)
  }
}

export async function askServer(input: { question: string; lang: 'en' | 'vi'; context: string[]; records?: string }): Promise<string> {
  let res: Response
  try {
    res = await fetch(apiUrl('/ai/ask'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) })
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
  return products
    .filter((p) => !p.archived)
    .slice(0, 20)
    .map((p) => {
      const s = warrantyStatus(p, now)
      const warranty = p.warranty?.end ? `${s.kind} until ${p.warranty.end}` : 'no warranty date'
      const anchored = p.events.filter((e) => e.anchor.status === 'CONFIRMED').length
      return `${p.core.name} (${p.core.category}): warranty ${warranty}; ${p.events.length} events, ${anchored} anchored; ${p.repairs.length} repairs`
    })
    .join('\n')
}
