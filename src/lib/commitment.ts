import { concatHex, encodeAbiParameters, keccak256, toBytes, toHex, type Hex } from 'viem'
import { EVENT_TYPES, type EventType, type LifecycleEvent } from './types'

export const ZERO_KEY: Hex = `0x${'0'.repeat(64)}`

export function randomHex(bytes: number): Hex {
  const arr = new Uint8Array(bytes)
  crypto.getRandomValues(arr)
  return toHex(arr)
}

export function randomKey(): Hex {
  return randomHex(32)
}

export function randomSalt(): Hex {
  return randomHex(16)
}

export function eventTypeIndex(type: EventType): number {
  return EVENT_TYPES.indexOf(type)
}

/** Per-field salt derived from the private master salt (bytes16). */
export function fieldSalt(master: Hex, field: string): Hex {
  const h = keccak256(concatHex([master, toHex(toBytes(field))]))
  return `0x${h.slice(2, 34)}`
}

export function leafHash(eventKey: Hex, field: string, value: string, salt: Hex): Hex {
  return keccak256(
    encodeAbiParameters(
      [{ type: 'bytes32' }, { type: 'string' }, { type: 'string' }, { type: 'bytes16' }],
      [eventKey, field, value, salt],
    ),
  )
}

export function sortedFields(snapshot: Record<string, string>): string[] {
  return Object.keys(snapshot).sort()
}

export function commitmentFromLeaves(leaves: Hex[]): Hex {
  return keccak256(concatHex(leaves))
}

/** Commitment = keccak256(concat(leaf_i)) over fields sorted by name. */
export function computeCommitment(eventKey: Hex, snapshot: Record<string, string>, master: Hex): Hex {
  const leaves = sortedFields(snapshot).map((f) => leafHash(eventKey, f, snapshot[f], fieldSalt(master, f)))
  return commitmentFromLeaves(leaves)
}

export function recomputeLocal(ev: LifecycleEvent): Hex {
  return computeCommitment(ev.eventKey as Hex, ev.snapshot, ev.salt as Hex)
}

export async function sha256File(file: File): Promise<string> {
  const buf = await file.arrayBuffer()
  const digest = await crypto.subtle.digest('SHA-256', buf)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export function newPassportId(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const arr = new Uint8Array(8)
  crypto.getRandomValues(arr)
  return Array.from(arr, (b) => alphabet[b % alphabet.length]).join('')
}
