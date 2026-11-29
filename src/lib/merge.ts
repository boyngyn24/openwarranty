import type { ActivityEntry } from './activity'
import type { AnchorState, Product } from './types'

export interface MergeSummary {
  addedProducts: number
  updatedProducts: number
  addedActivity: number
}

const RANK: Record<AnchorState['status'], number> = { CONFIRMED: 3, PENDING: 2, FAILED: 1, LOCAL: 0 }

/**
 * Combines two copies of the same wallet's records. Events are append-only and keyed by eventKey, so the
 * copy with the longer chain wins and a confirmed anchor on either side is never lost.
 */
export function mergeProducts(local: Product[], remote: Product[]): { products: Product[]; summary: MergeSummary } {
  const byId = new Map(local.map((p) => [p.id, p]))
  const out: Product[] = []
  let added = 0
  let updated = 0

  for (const r of remote) {
    const l = byId.get(r.id)
    if (!l) {
      out.push(r)
      added++
      continue
    }
    byId.delete(r.id)
    const [base, other] = r.events.length > l.events.length ? [r, l] : [l, r]
    const otherEvents = new Map(other.events.map((e) => [e.eventKey, e]))
    const events = base.events.map((e) => {
      const twin = otherEvents.get(e.eventKey)
      return twin && RANK[twin.anchor.status] > RANK[e.anchor.status] ? { ...e, anchor: twin.anchor } : e
    })
    const merged: Product = { ...base, events }
    if (JSON.stringify(merged) !== JSON.stringify(l)) updated++
    out.push(merged)
  }
  // products that exist only on this device stay
  for (const l of byId.values()) out.push(l)

  out.sort((a, b) => b.createdAt - a.createdAt)
  return { products: out, summary: { addedProducts: added, updatedProducts: updated, addedActivity: 0 } }
}

export function mergeActivity(local: ActivityEntry[], remote: ActivityEntry[]): { activity: ActivityEntry[]; added: number } {
  const seen = new Set(local.map((e) => e.id))
  const extra = remote.filter((e) => !seen.has(e.id))
  const activity = [...local, ...extra].sort((a, b) => b.ts - a.ts).slice(0, 500)
  return { activity, added: extra.length }
}
