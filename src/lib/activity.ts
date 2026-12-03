import { useSyncExternalStore } from 'react'
import type { EventType } from './types'
import { persistSoon } from './persist'

export type ActivityKind =
  | 'wallet_connected'
  | 'samples_loaded'
  | 'product_registered'
  | 'warranty_saved'
  | 'repair_added'
  | 'document_added'
  | 'record_corrected'
  | 'product_archived'
  | 'reminder_changed'
  | 'anchor_submitted'
  | 'anchor_confirmed'
  | 'anchor_failed'
  | 'anchor_cancelled'
  | 'verify_match'
  | 'verify_mismatch'
  | 'verify_not_anchored'
  | 'verify_error'
  | 'share_created'
  | 'data_exported'
  | 'data_reset'
  | 'backup_saved'
  | 'backup_restored'

export type ActivityTone = 'info' | 'success' | 'error'

export interface ActivityEntry {
  id: string
  ts: number
  kind: ActivityKind
  tone: ActivityTone
  productId?: string
  productName?: string
  eventType?: EventType
  detail?: string
  txHash?: string
}

export type ActivityInput = Omit<ActivityEntry, 'id' | 'ts' | 'tone'> & { tone?: ActivityTone }

const TONE: Partial<Record<ActivityKind, ActivityTone>> = {
  anchor_confirmed: 'success',
  verify_match: 'success',
  product_registered: 'success',
  anchor_failed: 'error',
  verify_mismatch: 'error',
  verify_error: 'error',
}

const MAX = 500
const EMPTY: ActivityEntry[] = []
const cache = new Map<string, ActivityEntry[]>()
const listeners = new Set<() => void>()
const storageKey = (a: string) => `openwarranty:v1:activity:${a.toLowerCase()}`

function read(address: string): ActivityEntry[] {
  address = address.toLowerCase()
  const hit = cache.get(address)
  if (hit) return hit
  let data = EMPTY
  try {
    const raw = localStorage.getItem(storageKey(address))
    if (raw) {
      const parsed = JSON.parse(raw) as ActivityEntry[]
      if (Array.isArray(parsed)) data = parsed
    }
  } catch {
    data = EMPTY
  }
  cache.set(address, data)
  return data
}

function write(address: string, data: ActivityEntry[]) {
  address = address.toLowerCase()
  cache.set(address, data)
  persistSoon(storageKey(address), () => JSON.stringify(cache.get(address) ?? data))
  listeners.forEach((l) => l())
}

/** Appends one entry to the wallet's activity log. Safe to call from anywhere. */
export function logActivity(address: string | undefined, input: ActivityInput) {
  if (!address) return
  const entry: ActivityEntry = {
    ...input,
    id: crypto.randomUUID(),
    ts: Date.now(),
    tone: input.tone ?? TONE[input.kind] ?? 'info',
  }
  write(address, [entry, ...read(address)].slice(0, MAX))
}

/** Non-hook access for the backup module. */
export const readActivity = (address: string): ActivityEntry[] => read(address)
export function replaceActivity(address: string, entries: ActivityEntry[]) {
  write(address, entries.slice(0, MAX))
}
export function onActivityChange(cb: () => void): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

export function clearActivity(address: string | undefined) {
  if (address) write(address, EMPTY)
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

/** Newest first. */
export function useActivity(address: string | undefined): ActivityEntry[] {
  return useSyncExternalStore(
    subscribe,
    () => (address ? read(address) : EMPTY),
    () => EMPTY,
  )
}
