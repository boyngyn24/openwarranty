import { coverDoc } from '@/components/ProductPhoto'
import { backupAddress, getBackupState, saveNow } from '@/lib/backupState'
import { buildExport, downloadJson } from '@/lib/export'
import { getImage } from '@/lib/images'
import { uploadCover } from '@/lib/media'
import { allSelection, buildPassport, defaultSelection, encodePassport } from '@/lib/passport'
import { addRepair, archiveProduct, CORRECTABLE_FIELDS, correctRecord, createProduct, newCore, updateWarranty, type CorrectableField } from '@/lib/records'
import { getShareBase } from '@/lib/share'
import { createShortShare } from '@/lib/shortlink'
import { CATEGORIES, type Category } from '@/lib/types'
import { normalize } from '../corpus'
import { counts, digits, isDate, needDate, needText, pick, text, ToolError, t2, type ToolCtx } from './core'

type Args = Record<string, unknown>

/** The model sometimes writes "all" instead of leaving the device out. */
const allDevices = (v: unknown) => /^(all|everything|every device|tat ca|moi thiet bi)$/.test(normalize(text(v, 40)))
const CURRENCIES = ['VND', 'USD', 'EUR']
const currency = (v: unknown) => (typeof v === 'string' && CURRENCIES.includes(v) ? v : 'VND')
const today = () => new Date().toISOString().slice(0, 10)
const PUBLIC_APP_URL = (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined)?.trim().replace(/\/+$/, '') || undefined

export function addProduct(a: Args, ctx: ToolCtx) {
  const category = text(a.category, 20) as Category
  if (!CATEGORIES.includes(category)) throw new ToolError(t2(ctx, `Loại thiết bị phải là một trong: ${CATEGORIES.join(', ')}.`, `Category must be one of: ${CATEGORIES.join(', ')}.`))
  const core = { ...newCore(category), name: needText(ctx, a.name, 'tên thiết bị / the device name', 80), brand: text(a.brand, 60), model: text(a.model, 60) }
  const purchase = a.purchaseDate || a.price || a.seller ? { date: needDate(ctx, a.purchaseDate, t2(ctx, 'Ngày mua', 'Purchase date')), seller: text(a.seller, 80), price: digits(a.price), currency: currency(a.currency) } : undefined
  const warranty = a.warrantyEnd
    ? {
        provider: text(a.warrantyProvider, 80),
        type: 'manufacturer',
        start: isDate(a.warrantyStart) ? a.warrantyStart : (purchase?.date ?? today()),
        end: needDate(ctx, a.warrantyEnd, t2(ctx, 'Ngày hết bảo hành', 'Warranty end')),
        terms: '',
      }
    : undefined
  const p = createProduct({ core, purchase, warranty, documents: [] })
  ctx.upsertProduct(p)
  ctx.log({ kind: 'product_registered', productId: p.id, productName: p.core.name, detail: 'agent' })
  return { ok: true, id: p.id, name: p.core.name, events: p.events.length }
}

export function updateWarrantyTool(a: Args, ctx: ToolCtx) {
  const p = pick(ctx, a.product)
  const prior = p.warranty
  const input = {
    provider: text(a.provider, 80) || prior?.provider || '',
    type: text(a.type, 40) || prior?.type || 'manufacturer',
    start: isDate(a.start) ? a.start : (prior?.start ?? p.purchase?.date ?? today()),
    end: needDate(ctx, a.end, t2(ctx, 'Ngày hết bảo hành', 'Warranty end')),
    terms: text(a.terms, 400) || prior?.terms || '',
  }
  ctx.updateProduct(p.id, (cur) => updateWarranty(cur, input))
  ctx.log({ kind: 'warranty_saved', productId: p.id, productName: p.core.name, detail: input.end })
  return { ok: true, device: p.core.name, warrantyEnd: input.end }
}

export function addRepairTool(a: Args, ctx: ToolCtx) {
  const p = pick(ctx, a.product)
  const input = {
    date: needDate(ctx, a.date, t2(ctx, 'Ngày sửa', 'Repair date')),
    provider: text(a.provider, 80),
    issue: needText(ctx, a.issue, 'sự cố / the issue', 200),
    result: text(a.result, 200),
    cost: digits(a.cost),
    currency: currency(a.currency),
    documents: [],
  }
  ctx.updateProduct(p.id, (cur) => addRepair(cur, input))
  ctx.log({ kind: 'repair_added', productId: p.id, productName: p.core.name, detail: input.issue })
  return { ok: true, device: p.core.name, repairs: p.repairs.length + 1 }
}

export function correctRecordTool(a: Args, ctx: ToolCtx) {
  const p = pick(ctx, a.product)
  const field = text(a.field, 30) as CorrectableField
  if (!CORRECTABLE_FIELDS.includes(field) || field === 'serialSuffix') throw new ToolError(t2(ctx, 'Trường này không sửa được.', 'That field cannot be corrected.'))
  let value = needText(ctx, a.value, 'giá trị mới / the new value', 120)
  if (field === 'purchaseDate') value = needDate(ctx, value, t2(ctx, 'Ngày mua', 'Purchase date'))
  if (field === 'price') value = digits(value)
  if (field === 'currency') value = currency(value)
  const reason = needText(ctx, a.reason, 'lý do / the reason', 200)
  ctx.updateProduct(p.id, (cur) => correctRecord(cur, field, value, reason))
  ctx.log({ kind: 'record_corrected', productId: p.id, productName: p.core.name, detail: field })
  return { ok: true, device: p.core.name, field, value }
}

export function archiveProductTool(a: Args, ctx: ToolCtx) {
  const p = pick(ctx, a.product)
  ctx.updateProduct(p.id, (cur) => archiveProduct(cur, text(a.reason, 200) || 'archived from the chat'))
  ctx.log({ kind: 'product_archived', productId: p.id, productName: p.core.name })
  return { ok: true, archived: p.core.name }
}

export function setReminder(a: Args, ctx: ToolCtx) {
  const p = pick(ctx, a.product)
  const days = Array.isArray(a.days) ? [...new Set(a.days.map((d) => Math.round(Number(d))).filter((d) => d >= 1 && d <= 365))].sort((x, y) => y - x).slice(0, 6) : undefined
  const enabled = typeof a.enabled === 'boolean' ? a.enabled : undefined
  if (enabled === undefined && !days?.length) throw new ToolError(t2(ctx, 'Cần bật/tắt hoặc danh sách ngày.', 'Provide enabled or a list of days.'))
  ctx.updateProduct(p.id, (cur) => ({ ...cur, reminder: { enabled: enabled ?? cur.reminder.enabled, days: days?.length ? days : cur.reminder.days } }))
  ctx.log({ kind: 'reminder_changed', productId: p.id, productName: p.core.name, detail: enabled === false ? 'off' : (days ?? []).join(', ') })
  return { ok: true, device: p.core.name, enabled: enabled ?? p.reminder.enabled, days: days?.length ? days : p.reminder.days }
}

export async function createShareLink(a: Args, ctx: ToolCtx) {
  const p = pick(ctx, a.product)
  const selection = a.preset === 'all' ? allSelection(p) : defaultSelection(p)
  const payload = buildPassport(p, selection)
  const cover = coverDoc(p)
  let coverIncluded = false
  if (a.includeCover === true && cover && ctx.address) {
    try {
      const thumb = (await getImage(ctx.address, cover.id))?.thumb
      if (thumb) {
        payload.cv = await uploadCover(thumb)
        coverIncluded = true
      }
    } catch {
      /* the link is still created without the photo */
    }
  }
  const base = PUBLIC_APP_URL ?? (await getShareBase())
  let link: string
  try {
    const { id, key } = await createShortShare(payload)
    link = `${base}/p/${id}#${key}`
  } catch {
    delete payload.cv
    coverIncluded = false
    link = `${base}/passport#${await encodePassport(payload)}`
  }
  ctx.log({ kind: 'share_created', productId: p.id, productName: p.core.name, detail: a.preset === 'all' ? 'all' : 'public' })
  return { ok: true, device: p.core.name, link, fields: a.preset === 'all' ? 'all' : 'public only', coverIncluded }
}

export function exportData(_a: Args, ctx: ToolCtx) {
  if (!ctx.address) throw new ToolError(t2(ctx, 'Chưa đăng nhập.', 'Not signed in.'))
  downloadJson(`openwarranty-${ctx.address.slice(2, 10)}.json`, buildExport(ctx.address, ctx.getProducts(), false))
  ctx.log({ kind: 'data_exported' })
  return { ok: true, note: 'JSON downloaded. Photos and private salts are not included.' }
}

export async function backupNow(_a: Args, ctx: ToolCtx) {
  if (!ctx.address || backupAddress() !== ctx.address) throw new ToolError(t2(ctx, 'Bản sao lưu đang khóa. Mở Cài đặt, Sao lưu mã hóa, nhập mật khẩu để mở khóa trước.', 'The backup is locked. Open Settings, Encrypted backup and enter the passphrase first.'))
  await saveNow(false)
  const s = getBackupState()
  if (s.status === 'conflict') throw new ToolError(t2(ctx, 'Có bản sao lưu mới hơn từ thiết bị khác. Vào Cài đặt để khôi phục hoặc ghi đè.', 'A newer backup from another device exists. Open Settings to restore or overwrite.'))
  if (s.status === 'error' || s.status === 'needsSign') throw new ToolError(t2(ctx, 'Không lưu được. Mở Cài đặt để xem lý do.', 'The backup could not be saved. Open Settings to see why.'))
  return { ok: true, status: s.status, savedAt: s.lastSavedAt ? new Date(s.lastSavedAt).toISOString().slice(0, 16) : undefined }
}

export async function anchorEvents(a: Args, ctx: ToolCtx) {
  if (!ctx.address) throw new ToolError(t2(ctx, 'Chưa đăng nhập.', 'Not signed in.'))
  const targets = a.product && !allDevices(a.product) ? [pick(ctx, a.product)] : ctx.getProducts().filter((p) => !p.archived)
  const report: { device: string; anchored: number; failed: number; waiting: number; reason?: string }[] = []
  for (const t of targets) {
    if (counts(t).anchored === counts(t).total) continue
    const out = await ctx.anchorAll(t)
    const fresh = ctx.getProducts().find((p) => p.id === t.id) ?? t
    const c = counts(fresh)
    const bad = fresh.events.find((e) => e.anchor.status === 'FAILED')
    report.push({ device: t.core.name, anchored: c.anchored, failed: c.failed, waiting: c.waiting, reason: bad ? (bad.anchor.error ?? bad.anchor.detail) : out.ok ? undefined : out.kind })
    if (!out.ok) break
  }
  return report.length ? { results: report } : { note: 'Everything is already anchored.' }
}

/** Plain-language preview shown to the user before a write or transaction runs. Never throws. */
export function describeCall(name: string, a: Args, ctx: ToolCtx): { title: string; lines: string[]; error?: string } {
  const L = (vi: string, en: string) => t2(ctx, vi, en)
  try {
    const device = a.product && !allDevices(a.product) ? pick(ctx, a.product).core.name : ''
    switch (name) {
      case 'add_product':
        return {
          title: L(`Thêm thiết bị: ${text(a.name, 80)}`, `Add device: ${text(a.name, 80)}`),
          lines: [text(a.category, 20), [text(a.brand, 40), text(a.model, 40)].filter(Boolean).join(' '), a.purchaseDate ? `${L('Mua', 'Bought')} ${text(a.purchaseDate, 10)}${a.price ? `, ${digits(a.price)} ${currency(a.currency)}` : ''}` : '', a.warrantyEnd ? `${L('Bảo hành đến', 'Warranty until')} ${text(a.warrantyEnd, 10)}` : ''].filter(Boolean),
        }
      case 'update_warranty':
        return { title: L(`Cập nhật bảo hành: ${device}`, `Update warranty: ${device}`), lines: [`${L('Đến', 'Until')} ${text(a.end, 10)}`] }
      case 'add_repair':
        return { title: L(`Ghi sửa chữa: ${device}`, `Record repair: ${device}`), lines: [text(a.issue, 120), text(a.date, 10)] }
      case 'correct_record':
        return { title: L(`Sửa thông tin của ${device}`, `Correct a detail of ${device}`), lines: [`${text(a.field, 30)} → ${text(a.value, 80)}`, text(a.reason, 120)] }
      case 'archive_product':
        return { title: L(`Lưu trữ: ${device}`, `Archive: ${device}`), lines: [L('Thiết bị sẽ ẩn khỏi danh sách, lịch sử vẫn được giữ.', 'The device is hidden from the list; its history is kept.')] }
      case 'set_reminder':
        return { title: L(`Nhắc hạn: ${device}`, `Reminders: ${device}`), lines: [typeof a.enabled === 'boolean' ? (a.enabled ? L('Bật', 'On') : L('Tắt', 'Off')) : '', Array.isArray(a.days) ? `${(a.days as unknown[]).join(', ')} ${L('ngày trước', 'days before')}` : ''].filter(Boolean) }
      case 'create_share_link':
        return { title: L(`Tạo liên kết passport: ${device}`, `Create a passport link: ${device}`), lines: [a.preset === 'all' ? L('Hiện mọi trường, kể cả nhạy cảm.', 'Shows every field, including sensitive ones.') : L('Ẩn các trường nhạy cảm.', 'Sensitive fields stay hidden.'), L('Ai có liên kết đều xem được.', 'Anyone with the link can open it.')] }
      case 'export_data':
        return { title: L('Tải toàn bộ hồ sơ về (JSON)', 'Download all records (JSON)'), lines: [] }
      case 'backup_now':
        return { title: L('Lưu bản sao lưu mã hóa ngay', 'Save the encrypted backup now'), lines: [] }
      case 'anchor_events': {
        const list = a.product && !allDevices(a.product) ? [pick(ctx, a.product)] : ctx.getProducts().filter((p) => !p.archived)
        const n = list.reduce((s, p) => s + counts(p).total - counts(p).anchored, 0)
        return {
          title: L(`Neo ${n} sự kiện lên Arc${device ? `: ${device}` : ''}`, `Anchor ${n} event${n === 1 ? '' : 's'} on Arc${device ? `: ${device}` : ''}`),
          lines: [ctx.kind === 'circle' ? L('Nhập mã PIN để duyệt. Phí do Circle trả.', 'Enter your PIN to approve. Fees are sponsored.') : L('Ví sẽ hỏi bạn duyệt từng giao dịch; phí trả bằng USDC thử nghiệm.', 'Your wallet will ask you to approve each transaction; fees are paid in test USDC.')],
        }
      }
      default:
        return { title: name, lines: [] }
    }
  } catch (e) {
    return { title: name, lines: [], error: e instanceof ToolError ? e.message : 'Invalid request.' }
  }
}
