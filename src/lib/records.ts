import { keccak256, toBytes } from 'viem'
import { computeCommitment, newPassportId, randomKey, randomSalt, ZERO_KEY } from './commitment'
import type {
  Category,
  DocumentMeta,
  EventType,
  EvidenceLevel,
  LifecycleEvent,
  Product,
  ProductCore,
  PurchaseInfo,
  RepairInfo,
  WarrantyInfo,
} from './types'

export function uuid(): string {
  return crypto.randomUUID()
}

export function evidenceFor(docs: DocumentMeta[]): EvidenceLevel {
  return docs.length > 0 ? 'DOCUMENT_SUPPORTED' : 'USER_REPORTED'
}

function makeEvent(
  product: Pick<Product, 'events'>,
  type: EventType,
  snapshot: Record<string, string>,
  supersedes?: string,
): LifecycleEvent {
  const last = product.events[product.events.length - 1]
  const eventKey = randomKey()
  const salt = randomSalt()
  return {
    eventKey,
    prevEventKey: last ? last.eventKey : ZERO_KEY,
    version: product.events.length + 1,
    type,
    snapshot,
    salt,
    commitment: computeCommitment(eventKey, snapshot, salt),
    createdAt: Date.now(),
    supersedes,
    anchor: { status: 'LOCAL' },
  }
}

function append(p: Product, ev: LifecycleEvent): Product {
  return { ...p, events: [...p.events, ev] }
}

const coreSnapshot = (c: ProductCore): Record<string, string> => ({
  name: c.name,
  category: c.category,
  brand: c.brand,
  model: c.model,
  variant: c.variant,
  serialSuffix: c.serialSuffix,
})

const purchaseSnapshot = (x: PurchaseInfo, docHashes: string[]): Record<string, string> => ({
  purchaseDate: x.date,
  seller: x.seller,
  price: x.price,
  currency: x.currency,
  evidence: x.evidence,
  receiptHashes: docHashes.join(','),
})

const warrantySnapshot = (w: WarrantyInfo): Record<string, string> => ({
  warrantyProvider: w.provider,
  warrantyType: w.type,
  warrantyStart: w.start,
  warrantyEnd: w.end,
  warrantyTerms: w.terms,
  evidence: w.evidence,
})

const docSnapshot = (d: DocumentMeta): Record<string, string> => ({
  docName: d.name,
  docKind: d.kind,
  docSha256: d.sha256,
  docSize: String(d.size),
})

export interface NewProductInput {
  core: ProductCore
  purchase?: Omit<PurchaseInfo, 'evidence'>
  warranty?: Omit<WarrantyInfo, 'evidence'>
  documents: DocumentMeta[]
}

export function createProduct(input: NewProductInput, isSample = false): Product {
  const id = uuid()
  const productKey = keccak256(toBytes(`openwarranty:${id}`))
  const receiptDocs = input.documents.filter((d) => d.kind === 'receipt')
  const warrantyDocs = input.documents.filter((d) => d.kind === 'warranty_card')
  let p: Product = {
    id,
    productKey,
    passportId: newPassportId(),
    createdAt: Date.now(),
    archived: false,
    isSample,
    core: input.core,
    repairs: [],
    documents: input.documents,
    events: [],
    reminder: { enabled: true, days: [30, 14, 7] },
  }
  p = append(p, makeEvent(p, 'PRODUCT_REGISTERED', coreSnapshot(input.core)))
  if (input.purchase) {
    const purchase: PurchaseInfo = { ...input.purchase, evidence: evidenceFor(receiptDocs) }
    p = { ...p, purchase }
    p = append(p, makeEvent(p, 'PURCHASE_RECORDED', purchaseSnapshot(purchase, receiptDocs.map((d) => d.sha256))))
  }
  if (input.warranty) {
    const warranty: WarrantyInfo = { ...input.warranty, evidence: evidenceFor([...warrantyDocs, ...receiptDocs]) }
    p = { ...p, warranty }
    p = append(p, makeEvent(p, 'WARRANTY_CREATED', warrantySnapshot(warranty)))
  }
  for (const d of input.documents) p = append(p, makeEvent(p, 'DOCUMENT_ADDED', docSnapshot(d)))
  return p
}

export function lastEventOfType(p: Product, ...types: EventType[]): LifecycleEvent | undefined {
  for (let i = p.events.length - 1; i >= 0; i--) if (types.includes(p.events[i].type)) return p.events[i]
  return undefined
}

export function updateWarranty(p: Product, input: Omit<WarrantyInfo, 'evidence'>): Product {
  const hasDocs = p.documents.some((d) => d.kind === 'warranty_card' || d.kind === 'receipt')
  const warranty: WarrantyInfo = { ...input, evidence: hasDocs ? 'DOCUMENT_SUPPORTED' : 'USER_REPORTED' }
  const prev = lastEventOfType(p, 'WARRANTY_CREATED', 'WARRANTY_UPDATED')
  const type: EventType = prev ? 'WARRANTY_UPDATED' : 'WARRANTY_CREATED'
  const next = { ...p, warranty }
  return append(next, makeEvent(next, type, warrantySnapshot(warranty), prev?.eventKey))
}

export interface NewRepairInput {
  date: string
  provider: string
  issue: string
  result: string
  cost: string
  currency: string
  documents: DocumentMeta[]
}

export function addRepair(p: Product, input: NewRepairInput): Product {
  const evidence = evidenceFor(input.documents)
  const ev = makeEvent(
    p,
    'REPAIR_RECORDED',
    {
      repairDate: input.date,
      repairProvider: input.provider,
      repairIssue: input.issue,
      repairResult: input.result,
      repairCost: input.cost,
      repairCurrency: input.currency,
      evidence,
      docHashes: input.documents.map((d) => d.sha256).join(','),
    },
  )
  const repair: RepairInfo = {
    id: uuid(),
    date: input.date,
    provider: input.provider,
    issue: input.issue,
    result: input.result,
    cost: input.cost,
    currency: input.currency,
    evidence,
    eventKey: ev.eventKey,
  }
  let next: Product = { ...p, repairs: [...p.repairs, repair], documents: [...p.documents, ...input.documents] }
  next = append(next, ev)
  for (const d of input.documents) next = append(next, makeEvent(next, 'DOCUMENT_ADDED', docSnapshot(d)))
  return next
}

export function addDocuments(p: Product, docs: DocumentMeta[]): Product {
  let next: Product = { ...p, documents: [...p.documents, ...docs] }
  for (const d of docs) next = append(next, makeEvent(next, 'DOCUMENT_ADDED', docSnapshot(d)))
  return next
}

export const CORRECTABLE_FIELDS = [
  'name',
  'brand',
  'model',
  'variant',
  'serialSuffix',
  'purchaseDate',
  'seller',
  'price',
  'currency',
] as const
export type CorrectableField = (typeof CORRECTABLE_FIELDS)[number]

export function getFieldValue(p: Product, f: CorrectableField): string {
  switch (f) {
    case 'purchaseDate':
      return p.purchase?.date ?? ''
    case 'seller':
      return p.purchase?.seller ?? ''
    case 'price':
      return p.purchase?.price ?? ''
    case 'currency':
      return p.purchase?.currency ?? ''
    default:
      return p.core[f]
  }
}

export function correctRecord(p: Product, field: CorrectableField, value: string, reason: string): Product {
  const previous = getFieldValue(p, field)
  let next: Product = p
  if (field === 'purchaseDate' || field === 'seller' || field === 'price' || field === 'currency') {
    const base: PurchaseInfo = p.purchase ?? { date: '', seller: '', price: '', currency: 'VND', evidence: 'USER_REPORTED' }
    const key = field === 'purchaseDate' ? 'date' : field
    next = { ...p, purchase: { ...base, [key]: value } }
  } else {
    next = { ...p, core: { ...p.core, [field]: value } }
  }
  const target = lastEventOfType(
    p,
    ...((field === 'purchaseDate' || field === 'seller' || field === 'price' || field === 'currency'
      ? ['PURCHASE_RECORDED']
      : ['PRODUCT_REGISTERED']) as EventType[]),
  )
  return append(
    next,
    makeEvent(next, 'RECORD_CORRECTED', { field, previousValue: previous, newValue: value, reason }, target?.eventKey),
  )
}

export function archiveProduct(p: Product, reason: string): Product {
  const next = { ...p, archived: true }
  return append(next, makeEvent(next, 'PRODUCT_ARCHIVED', { reason, archivedAt: new Date().toISOString().slice(0, 10) }))
}

export function newCore(category: Category): ProductCore {
  return { name: '', category, brand: '', model: '', variant: '', serialSuffix: '' }
}
