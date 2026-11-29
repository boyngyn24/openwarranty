import type { Hex, PublicClient } from 'viem'
import { REGISTRY_ABI, REGISTRY_ADDRESS } from '@/contracts/registry'

export type VerifyState = 'MATCH' | 'MISMATCH' | 'NOT_ANCHORED' | 'ERROR' | 'NO_CONTRACT'

export interface OnchainEvent {
  productKey: Hex
  commitment: Hex
  prevEventKey: Hex
  version: number
  eventType: number
  anchoredAt: number
  controller: Hex
}

export interface VerifyResult {
  state: VerifyState
  onchain?: OnchainEvent
  message?: string
}

export async function readOnchainEvent(client: PublicClient, eventKey: Hex): Promise<OnchainEvent | null> {
  if (!REGISTRY_ADDRESS) return null
  const r = await client.readContract({
    address: REGISTRY_ADDRESS,
    abi: REGISTRY_ABI,
    functionName: 'getEvent',
    args: [eventKey],
  })
  if (r.anchoredAt === 0n) return null
  return {
    productKey: r.productKey,
    commitment: r.commitment,
    prevEventKey: r.prevEventKey,
    version: Number(r.version),
    eventType: Number(r.eventType),
    anchoredAt: Number(r.anchoredAt),
    controller: r.controller,
  }
}

/**
 * Compare an expected commitment (recomputed locally or from a passport) with what the registry holds.
 * Also checks the registry's own metadata (product key, version, previous link, type) against the record.
 */
export async function verifyAgainstChain(
  client: PublicClient | undefined,
  expected: {
    eventKey: Hex
    commitment: Hex
    productKey?: Hex
    prevEventKey?: Hex
    version?: number
    eventType?: number
  },
): Promise<VerifyResult> {
  if (!REGISTRY_ADDRESS) return { state: 'NO_CONTRACT' }
  if (!client) return { state: 'ERROR', message: 'no client' }
  try {
    const onchain = await readOnchainEvent(client, expected.eventKey)
    if (!onchain) return { state: 'NOT_ANCHORED' }
    const same =
      onchain.commitment.toLowerCase() === expected.commitment.toLowerCase() &&
      (expected.productKey === undefined || onchain.productKey.toLowerCase() === expected.productKey.toLowerCase()) &&
      (expected.prevEventKey === undefined || onchain.prevEventKey.toLowerCase() === expected.prevEventKey.toLowerCase()) &&
      (expected.version === undefined || onchain.version === expected.version) &&
      (expected.eventType === undefined || onchain.eventType === expected.eventType)
    return { state: same ? 'MATCH' : 'MISMATCH', onchain }
  } catch (e) {
    return { state: 'ERROR', message: e instanceof Error ? e.message : 'unknown' }
  }
}
