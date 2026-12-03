import type { Product } from '@/lib/types'
import type { ActivityInput } from '@/lib/activity'
import type { Theme } from '@/lib/theme'
import { warrantyStatus } from '@/lib/warranty'
import { normalize } from '../corpus'

export type Lang = 'vi' | 'en'

/** What the tools may touch. The chat builds it from the live app, so a tool always sees current data. */
export interface ToolCtx {
  lang: Lang
  address?: string
  kind: 'evm' | 'circle' | null
  walletName?: string
  now: () => number
  getProducts: () => Product[]
  upsertProduct: (p: Product) => void
  updateProduct: (id: string, fn: (p: Product) => Product) => void
  anchorAll: (p: Product) => Promise<{ ok: boolean; kind?: string; done: number }>
  navigate: (path: string) => void
  setLang: (l: Lang) => void
  setTheme: (t: Theme) => void
  log: (input: ActivityInput) => void
}

/** A failure the model can read and explain. Anything else thrown is reported as a generic error. */
export class ToolError extends Error {}

export const t2 = (ctx: ToolCtx, vi: string, en: string) => (ctx.lang === 'vi' ? vi : en)

export function text(v: unknown, max = 200): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''
}

export function needText(ctx: ToolCtx, v: unknown, what: string, max = 200): string {
  const s = text(v, max)
  if (!s) throw new ToolError(t2(ctx, `Thiếu ${what}.`, `Missing ${what}.`))
  return s
}

export const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))

export function needDate(ctx: ToolCtx, v: unknown, what: string): string {
  if (!isDate(v)) throw new ToolError(t2(ctx, `${what} phải có dạng YYYY-MM-DD.`, `${what} must be a date like 2026-12-31.`))
  return v
}

export const digits = (v: unknown): string => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[^\d]/g, '').slice(0, 15) : '')

/** The device a tool call means: by id, exact name or a unique partial name. */
export function pick(ctx: ToolCtx, ref: unknown, includeArchived = false): Product {
  const q = normalize(text(ref, 120))
  const all = ctx.getProducts().filter((p) => includeArchived || !p.archived)
  if (!q) throw new ToolError(t2(ctx, 'Chưa nói rõ thiết bị nào.', 'No device was named.'))
  const byId = all.find((p) => p.id === ref)
  if (byId) return byId
  const exact = all.filter((p) => normalize(p.core.name) === q)
  if (exact.length === 1) return exact[0]
  const partial = all.filter((p) => normalize(p.core.name).includes(q) || normalize(`${p.core.brand} ${p.core.model}`).includes(q))
  if (partial.length === 1) return partial[0]
  const options = (exact.length > 1 ? exact : partial).map((p) => p.core.name).slice(0, 6)
  if (options.length > 1) throw new ToolError(t2(ctx, `Có nhiều thiết bị khớp: ${options.join(', ')}. Hỏi người dùng chọn một.`, `Several devices match: ${options.join(', ')}. Ask the user which one.`))
  throw new ToolError(t2(ctx, `Không tìm thấy thiết bị "${text(ref, 60)}".`, `No device found for "${text(ref, 60)}".`))
}

export function counts(p: Product) {
  const total = p.events.length
  const anchored = p.events.filter((e) => e.anchor.status === 'CONFIRMED').length
  const failed = p.events.filter((e) => e.anchor.status === 'FAILED').length
  return { total, anchored, failed, waiting: total - anchored - failed }
}

/** A short, model-friendly summary of one device. No serial number, seller, documents or hashes. */
export function brief(p: Product, now: number) {
  const w = warrantyStatus(p, now)
  return {
    id: p.id,
    name: p.core.name,
    category: p.core.category,
    brand: p.core.brand || undefined,
    model: p.core.model || undefined,
    archived: p.archived || undefined,
    warranty: { status: w.kind, end: p.warranty?.end ?? null, daysLeft: w.daysLeft },
    events: counts(p),
    repairs: p.repairs.length,
  }
}
