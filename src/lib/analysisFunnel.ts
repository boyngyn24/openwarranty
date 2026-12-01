import type { EventType, Product } from '@/lib/types'

export type FunnelId = 'registered' | 'purchase' | 'warranty' | 'anchored' | 'second' | 'shared'
export const FUNNEL_IDS: FunnelId[] = ['registered', 'purchase', 'warranty', 'anchored', 'second', 'shared']

export interface FunnelStage {
  id: FunnelId
  count: number
}

/** A second event that adds to a record's history after it was set up: this is the key metric of the product. */
const MEANINGFUL: EventType[] = ['REPAIR_RECORDED', 'WARRANTY_UPDATED', 'RECORD_CORRECTED', 'DOCUMENT_ADDED']

const checks: Record<FunnelId, (p: Product, shared: Set<string>) => boolean> = {
  registered: () => true,
  purchase: (p) => Boolean(p.purchase && (p.purchase.date || p.purchase.seller || p.purchase.price)),
  warranty: (p) => Boolean(p.warranty?.end),
  anchored: (p) => p.events.some((e) => e.anchor.status === 'CONFIRMED'),
  second: (p) => p.events.some((e) => MEANINGFUL.includes(e.type)),
  shared: (p, shared) => shared.has(p.id),
}

/**
 * How far records get. Each step counts the devices that also passed every step before it,
 * so the shape only ever narrows.
 */
export function recordFunnel(products: Product[], sharedProductIds: Set<string>): FunnelStage[] {
  let pool = products.filter((p) => !p.archived)
  return FUNNEL_IDS.map((id) => {
    pool = pool.filter((p) => checks[id](p, sharedProductIds))
    return { id, count: pool.length }
  })
}
