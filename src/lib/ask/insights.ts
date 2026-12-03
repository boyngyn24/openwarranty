import en from '@/i18n/en'
import vi from '@/i18n/vi'
import type { ChainStats, MyChainStats } from '@/lib/chainStats'
import { warrantyStatus } from '@/lib/warranty'
import { EVENT_TYPES, type Product } from '@/lib/types'
import { normalize } from './corpus'
import { findHowTo, type Action, type Lang } from './playbook'

/**
 * Statistics and analysis of the signed-in wallet's own records. Everything here is computed on the device from
 * data already in the browser: nothing is sent anywhere, no model is asked.
 */
export interface Insight {
  text: string
  actions?: Action[]
}

export interface InsightContext {
  lang: Lang
  signedIn: boolean
  products: Product[]
  now: number
  /** What this wallet has anchored on the registry, once the public logs have loaded. */
  mine: MyChainStats | null
  /** Public numbers for the whole registry, when loaded. */
  chain?: ChainStats | null
}

const DAY = 24 * 3600 * 1000
const dict = (lang: Lang) => (lang === 'vi' ? vi : en) as Record<string, string>
const has = (q: string, words: string[]) => words.some((w) => q.includes(w))

/** Reads "15.990.000", "1,200.50" or "999,99" the way a person means it. */
export function parseAmount(raw: string): number | null {
  let v = raw.replace(/[^\d.,]/g, '')
  if (!v) return null
  if (v.includes(',') && v.includes('.')) v = v.replace(/,/g, '')
  else if (/^\d{1,3}(,\d{3})+$/.test(v)) v = v.replace(/,/g, '')
  else if (/^\d{1,3}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, '')
  else v = v.replace(',', '.')
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : null
}

function money(n: number, currency: string, lang: Lang): string {
  const f = new Intl.NumberFormat(lang === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 2 }).format(n)
  return currency ? `${f} ${currency}` : f
}

const day = (ts: number, lang: Lang) => new Date(ts).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-GB')
const top = <T,>(m: Map<string, T>, by: (v: T) => number, n: number) => [...m].sort((a, b) => by(b[1]) - by(a[1])).slice(0, n)

function sumByCurrency(rows: { amount: string; currency: string }[], skipZero = false): { total: Map<string, number>; counted: number } {
  const total = new Map<string, number>()
  let counted = 0
  for (const r of rows) {
    const n = parseAmount(r.amount)
    if (n === null || (skipZero && n === 0)) continue
    counted++
    total.set(r.currency.trim().toUpperCase(), (total.get(r.currency.trim().toUpperCase()) ?? 0) + n)
  }
  return { total, counted }
}

const moneyList = (m: Map<string, number>, lang: Lang) => [...m].map(([c, n]) => money(n, c, lang)).join(', ')

/** Every number below is derived from the live (not archived) products. */
function facts(products: Product[], now: number, lang: Lang) {
  const live = products.filter((p) => !p.archived)
  const d = dict(lang)
  const status = { active: 0, expiring: 0, expired: 0, none: 0 }
  for (const p of live) status[warrantyStatus(p, now).kind] += 1
  const category = new Map<string, number>()
  const brand = new Map<string, number>()
  for (const p of live) {
    const c = d[`cat_${p.core.category}`] ?? p.core.category
    category.set(c, (category.get(c) ?? 0) + 1)
    const b = p.core.brand.trim()
    if (b) brand.set(b, (brand.get(b) ?? 0) + 1)
  }
  const purchases = sumByCurrency(live.flatMap((p) => (p.purchase?.price ? [{ amount: p.purchase.price, currency: p.purchase.currency }] : [])))
  const repairRows = live.flatMap((p) => p.repairs.map((r) => ({ amount: r.cost, currency: r.currency })))
  const repairCost = sumByCurrency(repairRows.filter((r) => r.amount), true)
  const events = live.flatMap((p) => p.events.map((e) => ({ e, p })))
  const anchors = { confirmed: 0, waiting: 0, failed: 0 }
  for (const { e } of events) {
    if (e.anchor.status === 'CONFIRMED') anchors.confirmed += 1
    else if (e.anchor.status === 'FAILED') anchors.failed += 1
    else anchors.waiting += 1
  }
  const since = (days: number) => events.filter(({ e }) => e.createdAt >= now - days * DAY)
  const docs = new Map<string, number>()
  for (const p of live) for (const x of p.documents) docs.set(x.kind, (docs.get(x.kind) ?? 0) + 1)
  const last = events.reduce<number>((a, { e }) => Math.max(a, e.createdAt), 0)
  return { live, status, category, brand, purchases, repairCost, repairs: repairRows.length, events, anchors, since, docs, last }
}

type Facts = ReturnType<typeof facts>

const pct = (a: number, b: number) => (b === 0 ? 0 : Math.round((a / b) * 100))

const cell = (s: string | number) => String(s).replace(/\|/g, '/').replace(/\s+/g, ' ').trim()

/** A markdown table. The chat renders it as a real table; a model that answers in markdown renders the same way. */
function table(head: string[], rows: (string | number)[][]): string {
  return [`| ${head.map(cell).join(' | ')} |`, `|${head.map(() => ' --- ').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n')
}

interface Score {
  total: number
  warranty: number
  repairs: number
  anchored: number
  docs: number
}

/**
 * How well one device is covered and documented, 0 to 100, from the user's own records only:
 * warranty 40, few repairs 20, share of events anchored on Arc 25, receipt / warranty card / price recorded 15.
 * It says nothing about the device's quality or market value.
 */
export function deviceScore(p: Product, now: number): Score {
  const kind = warrantyStatus(p, now).kind
  const warranty = kind === 'active' ? 40 : kind === 'expiring' ? 25 : kind === 'none' ? 10 : 0
  const n = p.repairs.length
  const repairs = n === 0 ? 20 : n === 1 ? 14 : n === 2 ? 8 : 2
  const confirmed = p.events.filter((e) => e.anchor.status === 'CONFIRMED').length
  const anchored = p.events.length ? Math.round((25 * confirmed) / p.events.length) : 0
  const docs = (p.documents.some((d) => d.kind === 'receipt') ? 8 : 0) + (p.documents.some((d) => d.kind === 'warranty_card') ? 4 : 0) + (p.purchase?.price ? 3 : 0)
  return { total: warranty + repairs + anchored + docs, warranty, repairs, anchored, docs }
}

const scoreNote = (lang: Lang) =>
  lang === 'vi'
    ? 'Điểm 0-100 tính từ hồ sơ của chính bạn: bảo hành 40, ít sửa chữa 20, tỉ lệ neo lên Arc 25, có hóa đơn, thẻ bảo hành và giá 15. Điểm cho biết thiết bị được bảo hành và ghi chép tốt đến đâu, không đánh giá chất lượng hay giá trị thị trường.'
    : 'Score 0-100 from your own records: warranty 40, few repairs 20, share anchored on Arc 25, receipt, warranty card and price recorded 15. It shows how well a device is covered and documented, not its quality or market value.'

function warrantyText(p: Product, c: InsightContext): string {
  const s = warrantyStatus(p, c.now)
  const L = (e: string, v: string) => (c.lang === 'vi' ? v : e)
  if (!p.warranty?.end || s.daysLeft === null) return L('no end date', 'chưa có ngày')
  return s.kind === 'expired' ? L(`expired ${Math.abs(s.daysLeft)} d ago`, `hết ${Math.abs(s.daysLeft)} ngày trước`) : L(`${s.daysLeft} d left`, `còn ${s.daysLeft} ngày`)
}

const anchoredOf = (p: Product) => `${p.events.filter((e) => e.anchor.status === 'CONFIRMED').length}/${p.events.length}`

function report(f: Facts, c: InsightContext): Insight {
  const { lang, mine } = c
  const L = (e: string, v: string) => (lang === 'vi' ? v : e)
  const total = f.events.length
  const docCount = [...f.docs.values()].reduce((a, n) => a + n, 0)
  const rows: (string | number)[][] = [
    [L('Devices', 'Thiết bị'), f.live.length],
    [L('Under warranty', 'Còn bảo hành'), `${f.status.active} (${pct(f.status.active, f.live.length)}%)`],
    [L('Expiring soon', 'Sắp hết'), f.status.expiring],
    [L('Expired', 'Đã hết'), f.status.expired],
  ]
  if (f.status.none) rows.push([L('No end date', 'Chưa có ngày hết hạn'), f.status.none])
  if (f.purchases.counted) rows.push([L('Purchases recorded', 'Tổng giá mua đã ghi'), `${moneyList(f.purchases.total, lang)} (${f.purchases.counted}/${f.live.length})`])
  rows.push([L('Repairs', 'Sửa chữa'), f.repairs ? `${f.repairs}${f.repairCost.counted ? ` · ${moneyList(f.repairCost.total, lang)}` : ''}` : L('none', 'chưa có')])
  rows.push([L('Anchored on Arc', 'Đã neo lên Arc'), `${f.anchors.confirmed}/${total} (${pct(f.anchors.confirmed, total)}%)`])
  rows.push([L('Waiting / failed', 'Đang chờ / thất bại'), `${f.anchors.waiting} / ${f.anchors.failed}`])
  rows.push([L('Activity 7 d / 30 d', 'Hoạt động 7 / 30 ngày'), `${f.since(7).length} / ${f.since(30).length}`])
  if (docCount) rows.push([L('Documents', 'Tài liệu'), docCount])
  if (mine && mine.count > 0) rows.push([L('On Arc from this wallet', 'Trên Arc từ ví này'), `${mine.count} ${L('events', 'sự kiện')} · ${mine.products} ${L('products', 'sản phẩm')}`])

  const parts: string[] = [`**${L('Your wallet at a glance', 'Tổng quan ví của bạn')}**`, table([L('Metric', 'Chỉ số'), L('Value', 'Giá trị')], rows)]
  if (f.category.size) parts.push(`**${L('By category', 'Theo danh mục')}**`, table([L('Category', 'Danh mục'), L('Devices', 'Thiết bị'), L('Share', 'Tỉ lệ')], top(f.category, (n) => n, 6).map(([k, n]) => [k, n, `${pct(n, f.live.length)}%`])))
  const ranked = f.live.map((p) => ({ p, s: deviceScore(p, c.now) })).sort((a, b) => b.s.total - a.s.total)
  if (ranked.length) parts.push(`**${L('Devices ranked', 'Xếp hạng thiết bị')}**`, table(['#', L('Device', 'Thiết bị'), L('Score', 'Điểm'), L('Warranty', 'Bảo hành'), L('Repairs', 'Sửa'), L('Anchored', 'Đã neo')], ranked.slice(0, 6).map(({ p, s }, i) => [i + 1, p.core.name, s.total, warrantyText(p, c), p.repairs.length, anchoredOf(p)])), scoreNote(lang))

  const tip =
    f.anchors.failed > 0
      ? L('Some anchors failed. Ask "Why did my anchor fail?".', 'Có lần neo thất bại. Hãy hỏi "Vì sao neo của tôi thất bại?".')
      : f.anchors.waiting > 0
        ? L('Open a product, go to the Timeline tab and press Anchor on Arc for the waiting events.', 'Mở một sản phẩm, vào tab Dòng thời gian và bấm Neo lên Arc cho các sự kiện đang chờ.')
        : f.status.expiring + f.status.expired > 0
          ? L('Some warranties need attention. Ask "Which warranties expire soon?".', 'Có bảo hành cần chú ý. Hãy hỏi "Bảo hành nào sắp hết hạn?".')
          : L('Everything is anchored and no warranty needs attention.', 'Mọi thứ đã neo và chưa có bảo hành nào cần chú ý.')
  parts.push(tip)
  return { text: parts.join('\n\n'), actions: [{ to: '/analysis', label: L('Open Analysis', 'Mở trang Phân tích') }, { to: '/products', label: L('My products', 'Sản phẩm của tôi') }] }
}

function spend(f: Facts, c: InsightContext): Insight {
  const L = (e: string, v: string) => (c.lang === 'vi' ? v : e)
  if (!f.purchases.counted) return { text: L('None of your devices has a purchase price yet. Add it in the product, Purchase and warranty tab.', 'Chưa thiết bị nào có giá mua. Hãy thêm ở sản phẩm, tab Mua hàng và bảo hành.') }
  const priced = f.live
    .map((p) => ({ p, n: p.purchase?.price ? parseAmount(p.purchase.price) : null, cur: (p.purchase?.currency ?? '').trim().toUpperCase() }))
    .filter((x): x is { p: Product; n: number; cur: string } => x.n !== null)
    .sort((a, b) => b.n - a.n)
  const rows = priced.slice(0, 8).map((x) => [x.p.core.name, money(x.n, x.cur, c.lang), `${pct(x.n, f.purchases.total.get(x.cur) ?? 0)}%`])
  const parts = [`**${L('Spending on your devices', 'Chi tiêu cho thiết bị')}**`, table([L('Device', 'Thiết bị'), L('Price', 'Giá mua'), L('Share of total', 'Tỉ lệ tổng')], rows)]
  const avg = new Map([...f.purchases.total].map(([k, v]) => [k, v / priced.filter((x) => x.cur === k).length]))
  const summary: (string | number)[][] = [
    [L('Total recorded', 'Tổng đã ghi'), moneyList(f.purchases.total, c.lang)],
    [L('Average per device', 'Trung bình mỗi thiết bị'), moneyList(avg, c.lang)],
    [L('Devices with a price', 'Thiết bị có giá'), `${f.purchases.counted}/${f.live.length}`],
  ]
  if (f.repairCost.counted) summary.push([L('Repair costs', 'Chi phí sửa chữa'), moneyList(f.repairCost.total, c.lang)])
  parts.push(table([L('Summary', 'Tóm tắt'), L('Value', 'Giá trị')], summary))
  return { text: parts.join('\n\n') }
}

function breakdown(f: Facts, c: InsightContext, what: 'category' | 'brand'): Insight {
  const L = (e: string, v: string) => (c.lang === 'vi' ? v : e)
  const m = what === 'category' ? f.category : f.brand
  if (!m.size) return { text: L('No data yet.', 'Chưa có dữ liệu.') }
  const title = what === 'category' ? L('Devices by category', 'Thiết bị theo danh mục') : L('Devices by brand', 'Thiết bị theo thương hiệu')
  return { text: [`**${title}**`, table([what === 'category' ? L('Category', 'Danh mục') : L('Brand', 'Thương hiệu'), L('Devices', 'Thiết bị'), L('Share', 'Tỉ lệ')], top(m, (n) => n, 8).map(([k, n]) => [k, n, `${pct(n, f.live.length)}%`]))].join('\n\n') }
}

function repairs(f: Facts, c: InsightContext): Insight {
  const L = (e: string, v: string) => (c.lang === 'vi' ? v : e)
  if (!f.repairs) return { text: L('No repairs are recorded yet.', 'Chưa ghi lần sửa chữa nào.') }
  const per = f.live.filter((p) => p.repairs.length).sort((a, b) => b.repairs.length - a.repairs.length)
  const rows = per.slice(0, 8).map((p) => {
    const cost = sumByCurrency(p.repairs.filter((r) => r.cost).map((r) => ({ amount: r.cost, currency: r.currency })), true)
    return [p.core.name, p.repairs.length, cost.counted ? moneyList(cost.total, c.lang) : '-']
  })
  const parts = [`**${L('Repairs', 'Sửa chữa')}**`, table([L('Device', 'Thiết bị'), L('Repairs', 'Lần sửa'), L('Cost', 'Chi phí')], rows)]
  parts.push(`${L('Total', 'Tổng')}: ${f.repairs} ${L('across', 'trên')} ${per.length} ${L('devices', 'thiết bị')}${f.repairCost.counted ? `; ${L('cost recorded', 'chi phí đã ghi')} ${moneyList(f.repairCost.total, c.lang)}` : ''}`)
  return { text: parts.join('\n\n') }
}

function anchorRate(f: Facts, c: InsightContext): Insight {
  const L = (e: string, v: string) => (c.lang === 'vi' ? v : e)
  const total = f.events.length
  if (!total) return { text: L('You have no events yet.', 'Bạn chưa có sự kiện nào.') }
  const parts = [
    `**${L('Anchoring on Arc', 'Neo lên Arc')}**`,
    table([L('Status', 'Trạng thái'), L('Events', 'Sự kiện'), L('Share', 'Tỉ lệ')], [
      [L('Confirmed', 'Đã xác nhận'), f.anchors.confirmed, `${pct(f.anchors.confirmed, total)}%`],
      [L('Waiting', 'Đang chờ'), f.anchors.waiting, `${pct(f.anchors.waiting, total)}%`],
      [L('Failed', 'Thất bại'), f.anchors.failed, `${pct(f.anchors.failed, total)}%`],
    ]),
  ]
  const perProduct = f.live.filter((p) => p.events.length).map((p) => [p.core.name, anchoredOf(p), `${pct(p.events.filter((e) => e.anchor.status === 'CONFIRMED').length, p.events.length)}%`])
  if (perProduct.length > 1) parts.push(table([L('Device', 'Thiết bị'), L('Anchored', 'Đã neo'), L('Share', 'Tỉ lệ')], perProduct.slice(0, 8)))
  if (c.mine && c.mine.count > 0) parts.push(`${L('On the registry from this wallet', 'Trên registry từ ví này')}: ${c.mine.count}`)
  return { text: parts.join('\n\n') }
}

function recent(f: Facts, c: InsightContext): Insight {
  const L = (e: string, v: string) => (c.lang === 'vi' ? v : e)
  const rows = [...f.events].sort((a, b) => b.e.createdAt - a.e.createdAt).slice(0, 8)
  if (!rows.length) return { text: L('You have no events yet.', 'Bạn chưa có sự kiện nào.') }
  const d = dict(c.lang)
  return {
    text: [
      `**${L('Recent activity', 'Hoạt động gần đây')}**`,
      `${L('Last 7 days', '7 ngày qua')}: ${f.since(7).length} ${L('events', 'sự kiện')} · ${L('last 30 days', '30 ngày qua')}: ${f.since(30).length}`,
      table([L('Date', 'Ngày'), L('Event', 'Sự kiện'), L('Device', 'Thiết bị'), L('Arc', 'Arc')], rows.map(({ e, p }) => [day(e.createdAt, c.lang), d[`ev_${e.type}`] ?? e.type, p.core.name, e.anchor.status === 'CONFIRMED' ? L('anchored', 'đã neo') : e.anchor.status === 'FAILED' ? L('failed', 'lỗi') : L('waiting', 'chờ')])),
    ].join('\n\n'),
  }
}

function documents(f: Facts, c: InsightContext): Insight {
  const L = (e: string, v: string) => (c.lang === 'vi' ? v : e)
  const n = [...f.docs.values()].reduce((a, x) => a + x, 0)
  if (!n) return { text: L('No documents are recorded yet. Only the name, size and SHA-256 fingerprint of a file are kept.', 'Chưa ghi tài liệu nào. Ứng dụng chỉ giữ tên, kích thước và dấu vân tay SHA-256 của tệp.') }
  const d = dict(c.lang)
  const withoutReceipt = f.live.filter((p) => !p.documents.some((x) => x.kind === 'receipt')).length
  return {
    text: [`**${L('Documents', 'Tài liệu')}**`, table([L('Type', 'Loại'), L('Files', 'Tệp')], [...f.docs].map(([k, v]) => [d[`dk_${k}`] ?? k, v])), `${L('Total', 'Tổng')}: ${n} · ${L('devices without a receipt', 'thiết bị chưa có hóa đơn')}: ${withoutReceipt}`].join('\n\n'),
  }
}

/** Every live device as one table row: the plain "show me my products in a table" answer. */
function inventory(f: Facts, c: InsightContext): Insight {
  const L = (e: string, v: string) => (c.lang === 'vi' ? v : e)
  const d = dict(c.lang)
  const rows = [...f.live]
    .sort((a, b) => deviceScore(b, c.now).total - deviceScore(a, c.now).total)
    .slice(0, 15)
    .map((p) => {
      const s = warrantyStatus(p, c.now)
      const n = p.purchase?.price ? parseAmount(p.purchase.price) : null
      const price = p.purchase?.price ? (n !== null ? money(n, p.purchase.currency.trim().toUpperCase(), c.lang) : p.purchase.price) : '-'
      const warranty = !p.warranty?.end ? '-' : s.kind === 'expired' ? L('expired', 'đã hết') : L(`${s.daysLeft} d left`, `còn ${s.daysLeft} ngày`)
      const anchored = p.events.filter((e) => e.anchor.status === 'CONFIRMED').length
      return [p.core.name, d[`cat_${p.core.category}`] ?? p.core.category, warranty, price, p.repairs.length, `${anchored}/${p.events.length}`, deviceScore(p, c.now).total]
    })
  const more = f.live.length > rows.length ? `\n\n${L(`Showing the first ${rows.length} of ${f.live.length} devices.`, `Hiển thị ${rows.length} trên ${f.live.length} thiết bị.`)}` : ''
  return {
    text: [`**${L('Your devices', 'Thiết bị của bạn')}**`, '', table([L('Device', 'Thiết bị'), L('Type', 'Loại'), L('Warranty', 'Bảo hành'), L('Price', 'Giá mua'), L('Repairs', 'Sửa'), L('Anchored', 'Đã neo'), L('Score', 'Điểm')], rows)].join('\n') + more,
    actions: [{ to: '/products', label: L('My products', 'Sản phẩm của tôi') }],
  }
}

function mineOnChain(f: Facts, c: InsightContext): Insight {
  const L = (e: string, v: string) => (c.lang === 'vi' ? v : e)
  const m = c.mine
  if (!m) return { text: L('The public registry numbers have not loaded yet. Open Overview and press Refresh, then ask again.', 'Số liệu công khai của registry chưa tải xong. Mở Tổng quan, bấm Làm mới rồi hỏi lại.'), actions: [{ to: '/', label: L('Open Overview', 'Mở Tổng quan') }] }
  if (m.count === 0) return { text: L('This wallet has not anchored anything on the Arc registry yet.', 'Ví này chưa neo gì lên registry Arc.') }
  const d = dict(c.lang)
  const types = m.byType.map((n, i) => [d[`ev_${EVENT_TYPES[i]}`] ?? EVENT_TYPES[i], n] as const).filter(([, n]) => n > 0)
  return {
    text: [
      `**${L('This wallet on the Arc registry', 'Ví này trên registry Arc')}**`,
      table([L('Event type', 'Loại sự kiện'), L('Events', 'Sự kiện')], types.map(([k, n]) => [k, n])),
      `${L('Total', 'Tổng')}: ${m.count} ${L('for', 'cho')} ${m.products} ${L('products', 'sản phẩm')} · ${L('first', 'đầu tiên')} ${m.firstAt ? day(m.firstAt * 1000, c.lang) : '-'} · ${L('latest', 'gần nhất')} ${m.lastAt ? day(m.lastAt * 1000, c.lang) : '-'} · ${L('confirmed in the app', 'đã xác nhận trong ứng dụng')}: ${f.anchors.confirmed}`,
      L('This is public data: anyone can see it on the explorer.', 'Đây là dữ liệu công khai: ai cũng xem được trên explorer.'),
    ].join('\n\n'),
  }
}

function device(p: Product, c: InsightContext): Insight {
  const L = (e: string, v: string) => (c.lang === 'vi' ? v : e)
  const d = dict(c.lang)
  const s = deviceScore(p, c.now)
  const last = p.events.reduce((a, e) => Math.max(a, e.createdAt), 0)
  const cost = sumByCurrency(p.repairs.filter((r) => r.cost).map((r) => ({ amount: r.cost, currency: r.currency })), true)
  const price = p.purchase?.price ? (parseAmount(p.purchase.price) !== null ? money(parseAmount(p.purchase.price) ?? 0, (p.purchase.currency ?? '').trim().toUpperCase(), c.lang) : p.purchase.price) : ''
  const rows: (string | number)[][] = [
    [L('Type', 'Loại'), [d[`cat_${p.core.category}`], p.core.brand, p.core.model].filter(Boolean).join(' · ')],
    [L('Warranty', 'Bảo hành'), p.warranty?.end ? `${warrantyText(p, c)} (${p.warranty.end})` : L('no end date recorded', 'chưa ghi ngày kết thúc')],
  ]
  if (p.purchase?.date || price) rows.push([L('Purchase', 'Mua'), [p.purchase?.date, price].filter(Boolean).join(', ')])
  rows.push([L('Repairs', 'Sửa chữa'), `${p.repairs.length}${cost.counted ? ` (${moneyList(cost.total, c.lang)})` : ''}`])
  rows.push([L('Anchored on Arc', 'Đã neo lên Arc'), anchoredOf(p)])
  rows.push([L('Documents', 'Tài liệu'), `${p.documents.length}${last ? ` · ${L('last event', 'sự kiện gần nhất')} ${day(last, c.lang)}` : ''}`])
  rows.push([L('Score (0-100)', 'Điểm (0-100)'), `${s.total} (${L('warranty', 'bảo hành')} ${s.warranty}/40, ${L('repairs', 'sửa chữa')} ${s.repairs}/20, ${L('anchored', 'neo')} ${s.anchored}/25, ${L('records', 'hồ sơ')} ${s.docs}/15)`])
  if (p.archived) rows.push([L('Status', 'Trạng thái'), L('Archived', 'Đã lưu trữ')])
  return { text: [`**${p.core.name}**`, table([L('Item', 'Mục'), L('Detail', 'Chi tiết')], rows)].join('\n\n'), actions: [{ to: `/products/${p.id}`, label: L('Open this product', 'Mở sản phẩm này') }] }
}

/** Side by side: one column per device, one row per measure. The better value of each row is marked with a star. */
function compare(list: Product[], c: InsightContext): Insight {
  const L = (e: string, v: string) => (c.lang === 'vi' ? v : e)
  const d = dict(c.lang)
  const picks = list.slice(0, 4)
  const sc = picks.map((p) => deviceScore(p, c.now))
  const priceOf = (p: Product) => (p.purchase?.price ? parseAmount(p.purchase.price) : null)
  const left = picks.map((p) => warrantyStatus(p, c.now).daysLeft)
  const star = (vals: (number | null)[], best: 'max' | 'min') => {
    const nums = vals.filter((v): v is number => v !== null)
    if (nums.length < 2) return vals.map(() => false)
    const target = best === 'max' ? Math.max(...nums) : Math.min(...nums)
    return vals.map((v) => v !== null && v === target && nums.filter((n) => n === target).length < nums.length)
  }
  const mark = (flags: boolean[], texts: string[]) => texts.map((t, i) => (flags[i] ? `${t} ✓` : t))
  const repairCounts = picks.map((p) => p.repairs.length)
  const anchoredShare = picks.map((p) => (p.events.length ? pct(p.events.filter((e) => e.anchor.status === 'CONFIRMED').length, p.events.length) : null))
  const rows: (string | number)[][] = [
    [L('Category', 'Danh mục'), ...picks.map((p) => d[`cat_${p.core.category}`] ?? p.core.category)],
    [L('Bought', 'Ngày mua'), ...picks.map((p) => p.purchase?.date || '-')],
    [L('Price', 'Giá mua'), ...picks.map((p) => (priceOf(p) !== null ? money(priceOf(p) ?? 0, (p.purchase?.currency ?? '').trim().toUpperCase(), c.lang) : '-'))],
    [L('Warranty', 'Bảo hành'), ...mark(star(left, 'max'), picks.map((p) => warrantyText(p, c)))],
    [L('Repairs', 'Sửa chữa'), ...mark(star(repairCounts, 'min'), repairCounts.map(String))],
    [L('Anchored on Arc', 'Đã neo lên Arc'), ...mark(star(anchoredShare, 'max'), picks.map((p, i) => `${anchoredOf(p)}${anchoredShare[i] !== null ? ` (${anchoredShare[i]}%)` : ''}`))],
    [L('Documents', 'Tài liệu'), ...picks.map((p) => p.documents.length)],
    [L('Score (0-100)', 'Điểm (0-100)'), ...mark(star(sc.map((s) => s.total), 'max'), sc.map((s) => String(s.total)))],
  ]
  const best = [...picks.keys()].sort((a, b) => sc[b].total - sc[a].total)[0]
  return {
    text: [
      `**${L('Comparison', 'So sánh thiết bị')}**`,
      table([L('Measure', 'Chỉ tiêu'), ...picks.map((p) => p.core.name)], rows),
      `✓ = ${L('the better value in that row', 'giá trị tốt hơn trong hàng đó')}`,
      L(`Best covered and documented: ${picks[best].core.name} (${sc[best].total}/100).`, `Được bảo hành và ghi chép tốt nhất: ${picks[best].core.name} (${sc[best].total}/100).`),
      scoreNote(c.lang),
    ].join('\n\n'),
    actions: picks.slice(0, 2).map((p) => ({ to: `/products/${p.id}`, label: L(`Open ${p.core.name}`, `Mở ${p.core.name}`) })),
  }
}

/** Devices ordered by how well they are covered and documented, best or weakest first. */
function ranking(f: Facts, c: InsightContext, weakest: boolean): Insight {
  const L = (e: string, v: string) => (c.lang === 'vi' ? v : e)
  const ranked = f.live.map((p) => ({ p, s: deviceScore(p, c.now) })).sort((a, b) => (weakest ? a.s.total - b.s.total : b.s.total - a.s.total))
  const rows = ranked.slice(0, 8).map(({ p, s }, i) => [i + 1, p.core.name, s.total, warrantyText(p, c), p.repairs.length, anchoredOf(p)])
  const pick = ranked[0]
  return {
    text: [
      `**${weakest ? L('Devices that need the most attention', 'Thiết bị cần chú ý nhất') : L('Devices in the best shape', 'Thiết bị ở tình trạng tốt nhất')}**`,
      table(['#', L('Device', 'Thiết bị'), L('Score', 'Điểm'), L('Warranty', 'Bảo hành'), L('Repairs', 'Sửa'), L('Anchored', 'Đã neo')], rows),
      weakest
        ? L(`Start with ${pick.p.core.name}: ${pick.s.warranty < 25 ? 'its warranty is the weak point. ' : ''}${pick.s.anchored < 15 ? 'Anchor its events on Arc. ' : ''}${pick.s.docs < 8 ? 'Add the receipt.' : ''}`.trim(), `Hãy bắt đầu với ${pick.p.core.name}: ${pick.s.warranty < 25 ? 'bảo hành là điểm yếu. ' : ''}${pick.s.anchored < 15 ? 'Hãy neo các sự kiện của nó lên Arc. ' : ''}${pick.s.docs < 8 ? 'Hãy thêm hóa đơn.' : ''}`.trim())
        : L(`${pick.p.core.name} leads with ${pick.s.total}/100.`, `${pick.p.core.name} dẫn đầu với ${pick.s.total}/100.`),
      scoreNote(c.lang),
    ].join('\n\n'),
    actions: [{ to: `/products/${pick.p.id}`, label: L(`Open ${pick.p.core.name}`, `Mở ${pick.p.core.name}`) }],
  }
}

/** This wallet next to everyone on the registry. Uses the public numbers only. */
function network(f: Facts, c: InsightContext): Insight {
  const L = (e: string, v: string) => (c.lang === 'vi' ? v : e)
  const net = c.chain
  const m = c.mine
  if (!net || !m) return { text: L('The public registry numbers have not loaded yet. Open Overview and press Refresh, then ask again.', 'Số liệu công khai của registry chưa tải xong. Mở Tổng quan, bấm Làm mới rồi hỏi lại.'), actions: [{ to: '/', label: L('Open Overview', 'Mở Tổng quan') }] }
  const avgEvents = net.wallets ? net.total / net.wallets : 0
  const avgProducts = net.wallets ? net.products / net.wallets : 0
  const topCount = net.topWallets[0]?.count ?? 0
  const fmt = (n: number) => new Intl.NumberFormat(c.lang === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 1 }).format(n)
  const rows: (string | number)[][] = [
    [L('Events anchored', 'Sự kiện đã neo'), m.count, fmt(avgEvents), topCount],
    [L('Products', 'Sản phẩm'), m.products, fmt(avgProducts), '-'],
    [L('Share of all events', 'Tỉ lệ trên toàn mạng'), `${fmt(net.total ? (m.count / net.total) * 100 : 0)}%`, `${fmt(net.wallets ? 100 / net.wallets : 0)}%`, `${fmt(net.total ? (topCount / net.total) * 100 : 0)}%`],
  ]
  const d = dict(c.lang)
  const typeRows = net.byType.map((n, i) => [d[`ev_${EVENT_TYPES[i]}`] ?? EVENT_TYPES[i], m.byType[i] ?? 0, n, `${pct(m.byType[i] ?? 0, m.count)}%`, `${pct(n, net.total)}%`]).filter((r) => Number(r[1]) > 0 || Number(r[2]) > 0)
  const inTop = net.topWallets.findIndex((w) => w.count === m.count && m.count > 0)
  return {
    text: [
      `**${L('Your wallet compared with the Arc registry', 'Ví của bạn so với toàn registry Arc')}**`,
      table([L('Measure', 'Chỉ tiêu'), L('This wallet', 'Ví này'), L('Average wallet', 'Ví trung bình'), L('Top wallet', 'Ví đứng đầu')], rows),
      table([L('Event type', 'Loại sự kiện'), L('Mine', 'Của tôi'), L('Network', 'Toàn mạng'), L('My mix', 'Cơ cấu của tôi'), L('Network mix', 'Cơ cấu toàn mạng')], typeRows),
      `${L('Network', 'Toàn mạng')}: ${net.total} ${L('events', 'sự kiện')} · ${net.products} ${L('products', 'sản phẩm')} · ${net.wallets} ${L('wallets', 'ví')}. ${inTop >= 0 ? L(`This wallet is among the top ${net.topWallets.length}.`, `Ví này nằm trong ${net.topWallets.length} ví đứng đầu.`) : ''}`.trim(),
      L('Public data only: every wallet on the registry is visible to anyone on the explorer.', 'Chỉ dùng dữ liệu công khai: mọi ví trên registry ai cũng xem được trên explorer.'),
      L(`Locally you track ${f.live.length} devices and ${f.events.length} events.`, `Trên thiết bị bạn đang theo dõi ${f.live.length} thiết bị và ${f.events.length} sự kiện.`),
    ].join('\n\n'),
  }
}

/** Every device the question names, longest names first so "Phone X1 Pro" wins over "Phone X1". */
function namedProducts(q: string, products: Product[]): Product[] {
  const found: { p: Product; len: number }[] = []
  for (const p of products) {
    let len = 0
    for (const name of [p.core.name, `${p.core.brand} ${p.core.model}`]) {
      const n = normalize(name).trim()
      if (n.length >= 3 && q.includes(n)) len = Math.max(len, n.length)
    }
    if (len) found.push({ p, len })
  }
  return found.sort((a, b) => b.len - a.len).map((x) => x.p)
}

/**
 * Answers statistics, analysis, ranking and comparison questions about the signed-in wallet's own records.
 * Returns null for anything else so docs questions, how-tos and the model path keep working.
 */
export function insightAnswer(question: string, c: InsightContext): Insight | null {
  const q = ` ${normalize(question).replace(/\s+/g, ' ').trim()} `
  const words = q.trim().split(' ').filter(Boolean).length

  const wReport = has(q, ['thong ke', 'phan tich', 'analysis', 'analytics', 'analyse', 'analyze', 'statistic', 'stats', 'insight', 'bao cao', 'report', 'tong quan vi'])
  const wSpend = has(q, ['chi tieu', 'chi bao nhieu', 'bao nhieu tien', 'mua het', 'tong tien', 'gia tri', 'spend', 'spent', 'worth', 'how much', 'het bao nhieu', 'total price', 'tong gia', 'dat nhat', 'expensive', 'trung binh'])
  const wCategory = has(q, ['danh muc', 'category', 'categories', 'phan loai', 'theo loai'])
  const wBrand = has(q, ['thuong hieu', 'brand', 'hang nao', 'hang gi'])
  const wRepair = has(q, ['sua chua', 'repair']) && has(q, ['chi phi', 'cost', 'bao nhieu', 'how many', 'nhieu nhat', 'most', 'tong', 'total', 'thong ke'])
  const wRate = has(q, ['ti le', 'rate', 'phan tram', 'percent', '%']) && has(q, ['neo', 'anchor'])
  const wRecent = has(q, ['gan day', 'recent', 'latest', '7 ngay', '30 ngay', 'tuan nay', 'this week', 'last week', 'this month', 'thang nay', 'hom nay', 'today', 'moi nhat', 'hoat dong', 'activity'])
  const wDocs = has(q, ['tai lieu', 'giay to', 'hoa don', 'receipt', 'document', 'invoice', 'the bao hanh', 'warranty card']) && has(q, ['bao nhieu', 'how many', ' co ', 'toi', ' my ', 'thieu', 'missing', 'chua co', 'without', 'thong ke'])
  const wMine = has(q, ['cua toi', 'toi da', ' my ', 'vi nay', 'vi cua', 'this wallet']) && has(q, ['arc', 'registry', 'tren chuoi', 'on-chain', 'onchain', 'on chain', 'blockchain', 'chain']) && has(q, ['neo', 'anchor', 'bao nhieu', 'how many', 'thong ke', 'stat', 'gi '])
  const wCompare = has(q, ['so sanh', 'so voi', 'compare', 'comparison', ' vs ', 'versus', 'doi chieu', 'khac nhau', 'hon kem', 'nao hon', 'difference', 'which is better', 'better than'])
  const wNetwork = has(q, ['toan mang', 'toan registry', 'network', 'everyone', 'all wallets', 'other wallets', 'cac vi khac', 'vi khac', 'vi trung binh', 'average wallet', 'moi nguoi', 'nguoi dung khac', 'other users'])
  const wBest = has(q, ['tot nhat', 'tot hon', 'tot khong', ' tot ', 'nen giu', 'good ', 'better', 'dang tin', 'best', 'healthiest', 'xep hang', 'ranking', 'rank ', 'top thiet bi', 'top device', 'in the best shape', 'tinh trang tot'])
  const wWorst = has(q, ['kem nhat', 'te nhat', 'yeu nhat', 'worst', 'weakest', 'can chu y nhat', 'needs attention', 'most attention', 'can xu ly'])

  const wTable = has(q, ['dang bang', 'tao bang', 'lap bang', 've bang', 'bang so sanh', 'bang thong ke', 'bang phan tich', 'bang tong hop', ' table', 'tabular'])
  const wList = has(q, ['liet ke', 'danh sach', ' list ', ' show ', 'cho xem', 'hien thi', 'tat ca san pham', 'all my', 'all devices', 'all products'])
  const person = has(q, [' toi ', 'cua toi', 'cua minh', ' my ', ' mine', ' i ', ' minh ', 'of mine'])
  // Questions about how the app works go to the docs and the playbook, not to a personal report.
  const docsLike = has(q, ['la gi', 'what is', 'giai thich', 'explain', ' how do', ' how to', ' cach ', 'lam sao', 'lam the nao', 'huong dan', ' nut ', 'button', ' page', ' tab ']) || /(?<!tinh) trang /.test(q)
  const personStrong = has(q, [' toi ', 'cua toi', 'cua minh', ' my ', ' mine', 'of mine'])
  if (docsLike && !personStrong) return null
  if (docsLike && findHowTo(question, c.lang)) return null

  const live = c.products.filter((p) => !p.archived)
  const named = namedProducts(q, live)
  // A signed-in user asking about "products", "devices" or "warranties" means their own, even without saying "my".
  const ownData = c.signedIn && live.length > 0 && has(q, ['san pham', 'thiet bi', 'bao hanh', ' device', ' product', 'warrant', 'repair', 'sua chua', 'hoa don', 'receipt'])
  const wNet = (wCompare || wBest) && wNetwork
  const wanted = wTable || (wList && ownData) || wReport || wSpend || wCategory || wBrand || wRepair || wRate || wRecent || wDocs || wMine || wCompare || wBest || wWorst || wNet || named.length > 0
  if (!wanted) return null
  // A bare keyword in an impersonal sentence ("how much does it cost to anchor?") is not a request about the user's records.
  if (named.length === 0 && !wMine && !wNet && !person && !ownData && words > (wReport || wCompare || wBest || wWorst ? 6 : 4)) return null

  const L = (e: string, v: string) => (c.lang === 'vi' ? v : e)
  if (!c.signedIn) return { text: L('Sign in first and I can analyse your own devices, warranties, repairs and anchors. Everything stays on your device.', 'Hãy đăng nhập trước, rồi tôi phân tích được thiết bị, bảo hành, sửa chữa và các lần neo của chính bạn. Mọi thứ vẫn nằm trên thiết bị của bạn.'), actions: [{ to: 'login', label: L('Connect wallet', 'Kết nối ví') }] }
  const f = facts(c.products, c.now, c.lang)
  if (f.live.length === 0 && !wMine && !wNet) return { text: L('You have no products yet. Add one from Overview and I can analyse your records.', 'Bạn chưa có sản phẩm nào. Hãy thêm một sản phẩm ở Tổng quan, rồi tôi sẽ phân tích hồ sơ của bạn.'), actions: [{ to: '/products/new', label: L('Add product', 'Thêm sản phẩm') }] }

  if (wNet) return network(f, c)
  if (wCompare) {
    if (named.length >= 2) return compare(named, c)
    if (f.live.length < 2) return { text: L('You need at least two devices to compare. Add another one first.', 'Bạn cần ít nhất hai thiết bị để so sánh. Hãy thêm thiết bị khác trước.') }
    // No two names given: compare the best-covered devices, with a hint on how to pick.
    const top4 = f.live.map((p) => ({ p, s: deviceScore(p, c.now).total })).sort((a, b) => b.s - a.s).slice(0, 4).map((x) => x.p)
    const out = compare(top4, c)
    return { ...out, text: `${out.text}\n\n${L('To compare specific devices, name them: "Compare A and B".', 'Muốn so sánh thiết bị cụ thể, hãy nêu tên: "So sánh A và B".')}` }
  }
  if ((wBest || wWorst) && named.length >= 2) return compare(named, c)
  if ((wBest || wWorst) && named.length === 0) return ranking(f, c, wWorst && !wBest)
  if (named.length > 0) return device(named[0], c)
  if (wMine) return mineOnChain(f, c)
  if (wRate) return anchorRate(f, c)
  if (wRepair) return repairs(f, c)
  if (wSpend) return spend(f, c)
  if (wCategory) return breakdown(f, c, 'category')
  if (wBrand) return breakdown(f, c, 'brand')
  if (wDocs) return documents(f, c)
  if (wRecent) return recent(f, c)
  if (wReport) return report(f, c)
  return inventory(f, c)
}
