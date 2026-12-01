export type EvidenceLevel = 'USER_REPORTED' | 'DOCUMENT_SUPPORTED' | 'ISSUER_VERIFIED'

/** Index in this array equals the uint8 eventType used by the registry contract. */
export const EVENT_TYPES = [
  'PRODUCT_REGISTERED',
  'PURCHASE_RECORDED',
  'WARRANTY_CREATED',
  'WARRANTY_UPDATED',
  'REPAIR_RECORDED',
  'DOCUMENT_ADDED',
  'RECORD_CORRECTED',
  'PRODUCT_ARCHIVED',
] as const
export type EventType = (typeof EVENT_TYPES)[number]

export type AnchorStatus = 'LOCAL' | 'PENDING' | 'CONFIRMED' | 'FAILED'

export const CATEGORIES = [
  'smartphone',
  'tablet',
  'laptop',
  'camera',
  'smartwatch',
  'wearable',
  'audio',
  'console',
  'accessory',
] as const
export type Category = (typeof CATEGORIES)[number]

export const DOC_KINDS = ['photo', 'receipt', 'warranty_card', 'repair_invoice', 'other'] as const
export type DocKind = (typeof DOC_KINDS)[number]

export interface DocumentMeta {
  id: string
  name: string
  size: number
  mimeType: string
  sha256: string
  kind: DocKind
  addedAt: number
  /** True when a resized copy of this image is kept on this device. */
  hasImage?: boolean
}

export interface PurchaseInfo {
  date: string
  seller: string
  price: string
  currency: string
  evidence: EvidenceLevel
}

export interface WarrantyInfo {
  provider: string
  type: string
  start: string
  end: string
  terms: string
  evidence: EvidenceLevel
}

export interface RepairInfo {
  id: string
  date: string
  provider: string
  issue: string
  result: string
  cost: string
  currency: string
  evidence: EvidenceLevel
  eventKey: string
}

export interface ProductCore {
  name: string
  category: Category
  brand: string
  model: string
  variant: string
  serialSuffix: string
}

export interface AnchorState {
  status: AnchorStatus
  txHash?: string
  blockNumber?: string
  error?: string
  /** Raw reason shown to help diagnose a failed anchor. Never contains secrets. */
  detail?: string
  anchoredAt?: number
}

export interface LifecycleEvent {
  eventKey: string
  prevEventKey: string
  version: number
  type: EventType
  /** Flat, frozen field map that the commitment covers. */
  snapshot: Record<string, string>
  /** Private 16-byte master salt (hex). Never leaves the browser except inside a share link the owner creates. */
  salt: string
  commitment: string
  createdAt: number
  supersedes?: string
  anchor: AnchorState
}

export interface ReminderSettings {
  enabled: boolean
  days: number[]
}

export interface Product {
  id: string
  /** bytes32 opaque key used onchain. */
  productKey: string
  /** Public passport identifier shown to viewers. */
  passportId: string
  createdAt: number
  archived: boolean
  isSample?: boolean
  core: ProductCore
  purchase?: PurchaseInfo
  warranty?: WarrantyInfo
  repairs: RepairInfo[]
  documents: DocumentMeta[]
  events: LifecycleEvent[]
  reminder: ReminderSettings
}

export interface WalletData {
  products: Product[]
}

export type WarrantyStatusKind = 'none' | 'active' | 'expiring' | 'expired'
