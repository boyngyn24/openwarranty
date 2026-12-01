import { isHex, type Hex } from 'viem'
import { ARC_CHAIN_ID, REGISTRY_ADDRESS } from '@/contracts/registry'
import {
  commitmentFromLeaves,
  eventTypeIndex,
  fieldSalt,
  leafHash,
} from './commitment'
import { EVENT_TYPES, type LifecycleEvent, type Product } from './types'

/** Fields hidden by default when a passport is created. The owner can reveal them one by one. */
export const SENSITIVE_FIELDS = new Set([
  'serialSuffix',
  'seller',
  'price',
  'currency',
  'receiptHashes',
  'docName',
  'docSha256',
  'docSize',
  'repairProvider',
  'repairCost',
  'repairCurrency',
  'docHashes',
  'previousValue',
  'reason',
  'warrantyTerms',
])

export interface PassportEvent {
  k: string
  p: string
  n: number
  t: number
  c: string
  s?: string
  f: Record<string, string | [string, string]>
  h?: Record<string, string>
  x?: string
}

export interface PassportPayload {
  v: 1
  chain: number
  reg: string
  pk: string
  id: string
  at: number
  ev: PassportEvent[]
  /** Optional cover photo: where the encrypted copy is stored and its one-off key. */
  cv?: { id: string; k: string }
}

export type Selection = Record<string, string[]>

export function defaultSelection(product: Product): Selection {
  const sel: Selection = {}
  for (const ev of product.events) {
    sel[ev.eventKey] = Object.keys(ev.snapshot).filter((f) => !SENSITIVE_FIELDS.has(f))
  }
  return sel
}

export function allSelection(product: Product): Selection {
  const sel: Selection = {}
  for (const ev of product.events) sel[ev.eventKey] = Object.keys(ev.snapshot)
  return sel
}

function buildEvent(ev: LifecycleEvent, chosen: string[]): PassportEvent {
  const fields = Object.keys(ev.snapshot).sort()
  const shown = fields.filter((f) => chosen.includes(f))
  const base = {
    k: ev.eventKey,
    p: ev.prevEventKey,
    n: ev.version,
    t: eventTypeIndex(ev.type),
    c: ev.commitment,
    x: ev.anchor.txHash,
  }
  if (shown.length === fields.length) {
    const f: Record<string, string> = {}
    for (const k of fields) f[k] = ev.snapshot[k]
    return { ...base, s: ev.salt, f }
  }
  const f: Record<string, [string, string]> = {}
  const h: Record<string, string> = {}
  for (const k of fields) {
    const salt = fieldSalt(ev.salt as Hex, k)
    if (shown.includes(k)) f[k] = [ev.snapshot[k], salt]
    else h[k] = leafHash(ev.eventKey as Hex, k, ev.snapshot[k], salt)
  }
  return { ...base, f, h }
}

export function buildPassport(product: Product, selection: Selection): PassportPayload {
  return {
    v: 1,
    chain: ARC_CHAIN_ID,
    reg: REGISTRY_ADDRESS ?? '',
    pk: product.productKey,
    id: product.passportId,
    at: Date.now(),
    ev: product.events.map((e) => buildEvent(e, selection[e.eventKey] ?? [])),
  }
}

export function toB64Url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function fromB64Url(str: string): Uint8Array {
  const pad = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)
  const bin = atob(pad)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const writer = stream.writable.getWriter()
  void writer.write(data as BufferSource)
  void writer.close()
  const buf = await new Response(stream.readable).arrayBuffer()
  return new Uint8Array(buf)
}

export async function encodePassport(payload: PassportPayload): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(payload))
  return toB64Url(await pipe(json, new CompressionStream('deflate-raw')))
}

const HEX32 = /^0x[0-9a-fA-F]{64}$/

function validEvent(e: unknown): e is PassportEvent {
  if (!e || typeof e !== 'object') return false
  const x = e as PassportEvent
  if (!HEX32.test(x.k) || !HEX32.test(x.p) || !HEX32.test(x.c)) return false
  if (!Number.isInteger(x.n) || !Number.isInteger(x.t) || x.t < 0 || x.t >= EVENT_TYPES.length) return false
  if (x.s !== undefined && !/^0x[0-9a-fA-F]{32}$/.test(x.s)) return false
  if (x.x !== undefined && !HEX32.test(x.x)) return false
  if (!x.f || typeof x.f !== 'object') return false
  for (const [k, v] of Object.entries(x.f)) {
    if (!/^[A-Za-z][A-Za-z0-9]{0,40}$/.test(k)) return false
    if (typeof v === 'string') {
      if (x.s === undefined) return false
    } else if (!Array.isArray(v) || typeof v[0] !== 'string' || !/^0x[0-9a-fA-F]{32}$/.test(String(v[1]))) return false
  }
  if (x.h) {
    for (const [k, v] of Object.entries(x.h)) {
      if (!/^[A-Za-z][A-Za-z0-9]{0,40}$/.test(k) || !HEX32.test(v)) return false
    }
  }
  return true
}

export async function decodePassport(str: string): Promise<PassportPayload> {
  const bytes = await pipe(fromB64Url(str.trim()), new DecompressionStream('deflate-raw'))
  const p = JSON.parse(new TextDecoder().decode(bytes)) as PassportPayload
  if (p?.v !== 1 || !HEX32.test(p.pk) || !Array.isArray(p.ev) || p.ev.length > 500) throw new Error('invalid passport')
  if (typeof p.id !== 'string' || p.id.length > 32) throw new Error('invalid passport')
  if (!p.ev.every(validEvent)) throw new Error('invalid passport')
  if (p.cv !== undefined && !(typeof p.cv?.id === 'string' && /^[A-Za-z0-9]{8,32}$/.test(p.cv.id) && typeof p.cv.k === 'string' && /^[A-Za-z0-9_-]{22}$/.test(p.cv.k))) delete p.cv
  return p
}

/** Recomputes the commitment of a passport event from the revealed values and the hidden leaf hashes. */
export function recomputePassportCommitment(e: PassportEvent): Hex | null {
  const names = Array.from(new Set([...Object.keys(e.f), ...Object.keys(e.h ?? {})])).sort()
  const leaves: Hex[] = []
  for (const name of names) {
    const shown = e.f[name]
    if (shown !== undefined) {
      if (typeof shown === 'string') {
        if (!e.s || !isHex(e.s)) return null
        leaves.push(leafHash(e.k as Hex, name, shown, fieldSalt(e.s, name)))
      } else {
        leaves.push(leafHash(e.k as Hex, name, shown[0], shown[1] as Hex))
      }
    } else {
      leaves.push((e.h as Record<string, Hex>)[name])
    }
  }
  return commitmentFromLeaves(leaves)
}

export function revealedValue(e: PassportEvent, field: string): string | undefined {
  const v = e.f[field]
  if (v === undefined) return undefined
  return typeof v === 'string' ? v : v[0]
}

export function hiddenCount(e: PassportEvent): number {
  return Object.keys(e.h ?? {}).length
}

/** Fields shown directly on a shared passport. Everything else opens in the details modal. */
export const ESSENTIAL_FIELDS: Record<string, string[]> = {
  PRODUCT_REGISTERED: ['name', 'brand', 'model', 'variant', 'category'],
  PURCHASE_RECORDED: ['purchaseDate'],
  WARRANTY_CREATED: ['warrantyProvider', 'warrantyEnd'],
  WARRANTY_UPDATED: ['warrantyProvider', 'warrantyEnd'],
  REPAIR_RECORDED: ['repairDate', 'repairIssue', 'repairResult'],
  DOCUMENT_ADDED: ['docKind'],
  RECORD_CORRECTED: ['field', 'newValue'],
  PRODUCT_ARCHIVED: ['archivedAt'],
}
