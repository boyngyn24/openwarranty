import type { DictKey } from '@/i18n/en'

type Tx = (key: string) => string

export function shortHex(h: string, head = 6, tail = 4): string {
  if (!h) return ''
  return h.length <= head + tail + 2 ? h : `${h.slice(0, head + 2)}…${h.slice(-tail)}`
}

export function formatDateTime(ms: number, lang: string): string {
  return new Intl.DateTimeFormat(lang === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(ms)
}

export function formatDate(d: string, lang: string): string {
  if (!d) return '—'
  const t = Date.parse(`${d}T00:00:00`)
  if (Number.isNaN(t)) return d
  return new Intl.DateTimeFormat(lang === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'medium' }).format(t)
}

export function formatMoney(amount: string, currency: string, lang: string): string {
  if (!amount) return '—'
  const n = Number(amount)
  if (Number.isNaN(n)) return `${amount} ${currency}`.trim()
  return `${new Intl.NumberFormat(lang === 'vi' ? 'vi-VN' : 'en-US').format(n)} ${currency}`.trim()
}

const EVIDENCE_KEY: Record<string, DictKey> = {
  USER_REPORTED: 'evUser',
  DOCUMENT_SUPPORTED: 'evDoc',
  ISSUER_VERIFIED: 'evIssuer',
}

const DATE_FIELDS = new Set(['purchaseDate', 'warrantyStart', 'warrantyEnd', 'repairDate', 'archivedAt'])
const HASH_FIELDS = new Set(['receiptHashes', 'docHashes', 'docSha256'])

/** Human readable value for a snapshot field. */
/**
 * Text that came from someone else's passport link. Removes the characters used to make fake text look real:
 * control characters, zero-width characters and the bidirectional overrides that reverse or hide what you read.
 * Only for display. Commitments are always computed from the raw value.
 */
export function safeText(value: string): string {
  return value.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g, '').slice(0, 2000)
}

export function displayValue(key: string, value: string, tx: Tx, lang: string): string {
  if (!value) return '—'
  if (key === 'category') return tx(`cat_${value}`)
  if (key === 'evidence') return tx(EVIDENCE_KEY[value] ?? value)
  if (key === 'docKind') return tx(`dk_${value}`)
  if (key === 'field') return tx(`fl_${value}`)
  if (DATE_FIELDS.has(key)) return formatDate(value, lang)
  if (HASH_FIELDS.has(key)) return value.split(',').map((h) => shortHex(`0x${h}`, 6, 4)).join(', ')
  return safeText(value)
}

/** Two letters for an avatar: from a name when there is one, otherwise from the wallet address. */
export function initialsOf(name?: string, address?: string): string {
  const words = name?.trim().split(/\s+/).filter(Boolean) ?? []
  if (words.length > 0) return (words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0].slice(0, 2)).toUpperCase()
  return address ? address.slice(2, 4).toUpperCase() : '··'
}
