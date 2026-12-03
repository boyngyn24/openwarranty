# Ask AI insights: everything in one file

This merges the repository folder `ask-ai-insights/` (added in commit f092fc4, removed in ec795dd as a misplaced copy) into a single readable file.
The folder was a mirror of ten files from different directories. The code below is the final version of those files on the branch `hardening-and-speed` (commit ec795dd), where the changes live in `src/` and `docs`.

## What is new

### Insights (from AGENTS.md)

- `src/lib/ask/insights.ts` answers statistics and analysis questions about the signed-in wallet's own records (report, spending, category and brand split, repairs, anchor rate, recent activity, documents, what this wallet anchored on Arc, a device by name). It runs only on the device and never calls a model. `answerLocal` tries it first; it returns null for docs and how-to questions, which keep using the playbook and RAG.
- On-chain numbers for one wallet come from `myChainStats` in `chainStats.ts` (public logs held in memory only). The records summary sent to a model (opt-in) now starts with a totals line and still carries no prices, serials or sellers.
- Answers are markdown: `FormattedText` renders pipe tables (header, separator, rows; numeric cells right-aligned, scrolls sideways in the chat). Insights build tables with `table()` in `insights.ts`; a model that answers with a markdown table renders the same way.
- Comparisons and rankings: `compare` (named devices side by side, better value marked with a check) and `ranking` use `deviceScore` (warranty 40, repairs 20, share anchored 25, receipt/warranty card/price 15). The score describes coverage and record quality from the user's own data, never product quality. `network` compares this wallet with the whole registry from public numbers only.

### How Ask AI works (from README.md)

Ask AI is an OpenWarranty assistant, not a general-purpose chatbot.

- **Local mode:** When no model key is configured, built-in how-to answers, documentation search and supported record queries run in the browser. Questions and record summaries are not sent to an AI provider.
- **Model mode:** When at least one provider is configured on the backend, documentation questions can be sent to the selected provider with relevant Docs passages and up to six recent chat messages for follow-up context.
- **RAG scope gate:** Before a model request, Ask AI retrieves up to three relevant passages from the bilingual OpenWarranty Docs using weighted keyword search (TF-IDF-style scoring). Questions need sufficient evidence from DApp features/workflows; generic mentions of Arc, wallets or products alone are not enough. If retrieval fails, the browser refuses the question without contacting an AI provider, and the backend independently checks question/context overlap.
- This first RAG version uses lexical retrieval rather than embeddings or a vector database. Rephrase a valid question with the exact OpenWarranty action or feature when needed. Weather, Bitcoin/token prices, political news, airdrop farming, general coding and unrelated everyday questions are outside the assistant's scope.
- **Provider selector:** Open Settings → Ask AI provider to switch between configured Groq, Gemini, OpenRouter, Cloudflare Workers AI or a custom OpenAI-compatible endpoint. The selection is saved in the current browser. The selector only lists server-configured providers; API keys never enter the browser. Configure each provider secret once, then switch in Settings without redeploying the function.
- **Record privacy:** Personal-record questions that the app can answer directly are handled locally. The optional “Include a summary of my records” checkbox is off by default. When enabled, the model receives a limited summary containing device names/categories, warranty status/end dates and event/anchor/repair counts—not serials, prices, sellers or attachment contents.
- **No wallet access:** Ask AI cannot sign transactions, access private keys or independently inspect all browser data. The app does not automatically attach wallet keys or backup passphrases. However, text you type into Ask AI is sent in model mode, so never paste secrets into the chat.

OpenWarranty does not persist Ask AI questions or answers in its backend. In model mode, the configured AI provider still processes the request under its own data policy. Do not enter seed phrases, private keys, passwords or other sensitive information.

## Contents

1. `src/lib/ask/insights.ts`: Statistics and analysis of the signed-in wallet's own records: report, spending, category and brand split, repairs, anchor rate, recent activity, documents, one device by name, comparisons, ranking, wallet vs whole registry. Runs on the device, never calls a model.
2. `src/lib/ask/local.ts`: Router for on-device answers. Tries insights first, then records, public Arc numbers, how-tos and the docs.
3. `src/lib/ask/remote.ts`: Client for the optional model route and the records summary.
4. `src/components/AskAI.tsx`: The chat window: floating button, suggestions, answers, action buttons.
5. `src/components/FormattedText.tsx`: Renders an answer as paragraphs, steps, bullets and pipe tables (numbers right-aligned, scrolls sideways).
6. `src/lib/chainStats.ts`: Public registry numbers read from Arc, plus what this wallet anchored (MyChainStats).
7. `src/i18n/en.ts` and `src/i18n/vi.ts`: only the Ask AI keys (the full files are 750 lines each)

---

## `src/lib/ask/insights.ts`

Statistics and analysis of the signed-in wallet's own records: report, spending, category and brand split, repairs, anchor rate, recent activity, documents, one device by name, comparisons, ranking, wallet vs whole registry. Runs on the device, never calls a model.

```ts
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
```

---

## `src/lib/ask/local.ts`

Router for on-device answers. Tries insights first, then records, public Arc numbers, how-tos and the docs.

```ts
import type { Product } from '@/lib/types'
import { warrantyStatus } from '@/lib/warranty'
import en from '@/i18n/en'
import vi from '@/i18n/vi'
import type { ChainStats, MyChainStats } from '@/lib/chainStats'
import { isClearlyExternal, normalize, retrieve, type Chunk } from './corpus'
import { insightAnswer } from './insights'
import { nextSteps } from './nextSteps'
import { findHowTo, type Action } from './playbook'

export interface Answer {
  text: string
  /** docs sections to link to */
  sources: { section: string; title: string }[]
  /** the answer came from the user's own records */
  fromRecords?: boolean
  /** the answer came from a deterministic in-app how-to entry */
  fromPlaybook?: boolean
  /** the question has nothing to do with the app; no model is asked */
  offTopic?: boolean
  /** buttons that take the user to the page the answer talks about */
  actions?: Action[]
}

type Lang = 'en' | 'vi'

const T = {
  en: {
    none: 'You have no products yet. Add one from Overview and I can answer questions about your warranties.',
    devices: (n: number, active: number) => `You have ${n} device${n === 1 ? '' : 's'}; ${active} ${active === 1 ? 'is' : 'are'} still under warranty.`,
    nothingDue: 'No warranty is expiring or expired right now.',
    due: 'These warranties need attention:',
    expiring: (name: string, d: number) => `${name}: ${d} day${d === 1 ? '' : 's'} left`,
    expired: (name: string, d: number) => `${name}: expired ${Math.abs(d)} day${Math.abs(d) === 1 ? '' : 's'} ago`,
    next: (name: string, d: number, end: string) => `Next to expire: ${name}, ${d} day${d === 1 ? '' : 's'} left (ends ${end}).`,
    noNext: 'No upcoming warranty end date is recorded.',
    unanchoredNone: 'Every event is anchored on Arc.',
    unanchored: (n: number) => `${n} event${n === 1 ? ' is' : 's are'} not anchored on Arc yet:`,
    unanchoredRow: (name: string, n: number) => `${name}: ${n} event${n === 1 ? '' : 's'}`,
    repairs: (n: number, devices: number) => `${n} repair${n === 1 ? '' : 's'} recorded across ${devices} device${devices === 1 ? '' : 's'}.`,
    noRepairs: 'No repairs are recorded yet.',
    summary: (n: number, active: number, due: number, events: number, confirmed: number) =>
      `${n} device${n === 1 ? '' : 's'}, ${active} under warranty, ${due} needing attention. ${confirmed} of ${events} events are anchored on Arc.`,
    unknown: "I could not find that in the docs or your records. Try asking how to anchor an event, what is stored on Arc, or which warranties expire soon.",
    docs: 'From the docs:',
    chain: (s: ChainStats) =>
      `On the registry on Arc Testnet, across every wallet: ${s.total} event${s.total === 1 ? '' : 's'} anchored for ${s.products} product${s.products === 1 ? '' : 's'} by ${s.wallets} wallet${s.wallets === 1 ? '' : 's'}.`,
    chainNone: 'Nothing is anchored on the registry yet, or the public numbers have not loaded. Open Overview and press Refresh.',
    failedNone: 'None of your events has a failed anchor.',
    failed: (n: number) => `${n} anchor${n === 1 ? '' : 's'} failed:`,
    failedRow: (name: string, type: string, why: string) => `${name}, ${type}${why ? `: ${why}` : ''}`,
    failedHelp:
      'Common causes: the wallet is not the one that anchored this product first, an earlier event is not on the chain yet (anchor them in order), an EVM wallet has no test USDC for fees, or the network dropped. Open the product, go to the Timeline tab and press Anchor on Arc again; events already on the chain are recognised automatically.',
    scope: 'I only support the OpenWarranty DApp: device records, warranties, repairs, Arc anchoring and verification, passports, backups and app settings. Unrelated questions are blocked before they reach an AI provider. Try: "How do I restore an encrypted backup?"',
  },
  vi: {
    none: 'Bạn chưa có sản phẩm nào. Hãy thêm một sản phẩm ở trang Tổng quan, rồi tôi sẽ trả lời được về bảo hành của bạn.',
    devices: (n: number, active: number) => `Bạn có ${n} thiết bị, trong đó ${active} thiết bị còn bảo hành.`,
    nothingDue: 'Hiện chưa có bảo hành nào sắp hết hoặc đã hết hạn.',
    due: 'Các bảo hành cần chú ý:',
    expiring: (name: string, d: number) => `${name}: còn ${d} ngày`,
    expired: (name: string, d: number) => `${name}: đã hết hạn ${Math.abs(d)} ngày`,
    next: (name: string, d: number, end: string) => `Sắp hết hạn tiếp theo: ${name}, còn ${d} ngày (kết thúc ${end}).`,
    noNext: 'Chưa có ngày kết thúc bảo hành nào sắp tới.',
    unanchoredNone: 'Mọi sự kiện đều đã được neo lên Arc.',
    unanchored: (n: number) => `Còn ${n} sự kiện chưa neo lên Arc:`,
    unanchoredRow: (name: string, n: number) => `${name}: ${n} sự kiện`,
    repairs: (n: number, devices: number) => `Đã ghi ${n} lần sửa chữa trên ${devices} thiết bị.`,
    noRepairs: 'Chưa ghi lần sửa chữa nào.',
    summary: (n: number, active: number, due: number, events: number, confirmed: number) =>
      `${n} thiết bị, ${active} còn bảo hành, ${due} cần chú ý. ${confirmed}/${events} sự kiện đã neo lên Arc.`,
    unknown: 'Tôi không tìm thấy điều này trong tài liệu hay hồ sơ của bạn. Hãy thử hỏi cách neo một sự kiện, Arc lưu gì về bạn, hoặc bảo hành nào sắp hết hạn.',
    docs: 'Theo tài liệu:',
    chain: (s: ChainStats) => `Trên registry ở Arc Testnet, gộp mọi ví: ${s.total} sự kiện đã neo cho ${s.products} sản phẩm bởi ${s.wallets} ví.`,
    chainNone: 'Registry chưa có gì được neo, hoặc số liệu công khai chưa tải xong. Mở Tổng quan và bấm Làm mới.',
    failedNone: 'Không có sự kiện nào của bạn bị neo thất bại.',
    failed: (n: number) => `${n} lần neo thất bại:`,
    failedRow: (name: string, type: string, why: string) => `${name}, ${type}${why ? `: ${why}` : ''}`,
    failedHelp:
      'Nguyên nhân thường gặp: ví không phải ví đã neo sản phẩm này đầu tiên, sự kiện trước chưa có trên chuỗi (hãy neo theo thứ tự), ví EVM hết USDC testnet để trả phí, hoặc mạng bị gián đoạn. Mở sản phẩm, vào tab Dòng thời gian và bấm Neo lên Arc lại; sự kiện đã có trên chuỗi sẽ được tự nhận.',
    scope: 'Tôi chỉ hỗ trợ DApp OpenWarranty: hồ sơ thiết bị, bảo hành, sửa chữa, neo và xác minh trên Arc, passport, sao lưu và cài đặt ứng dụng. Câu hỏi ngoài phạm vi sẽ bị chặn trước khi gửi tới nhà cung cấp AI. Thử hỏi: "Cách khôi phục backup mã hóa?"',
  },
} as const

const WHY = {
  en: { reverted: 'the registry rejected it', 'no-log': 'no confirmation found', funds: 'not enough USDC for fees', wrongController: 'another wallet controls this product', sequence: 'earlier events are not on the chain', network: 'network problem', expired: 'session expired', unknown: 'no reason given' },
  vi: { reverted: 'registry từ chối', 'no-log': 'không thấy xác nhận', funds: 'không đủ USDC trả phí', wrongController: 'ví khác đang kiểm soát sản phẩm này', sequence: 'sự kiện trước chưa có trên chuỗi', network: 'lỗi mạng', expired: 'phiên hết hạn', unknown: 'không có lý do' },
} as const
const eventLabel = (type: string, lang: Lang) => ((lang === 'vi' ? vi : en) as Record<string, string>)[`ev_${type}`] ?? type
const why = (code: string | undefined, lang: Lang) => (WHY[lang] as Record<string, string>)[code ?? 'unknown'] ?? ''

const has = (q: string, words: string[]) => words.some((w) => q.includes(w))

/** Questions about the user's own records, answered entirely on the device. Returns null when it is not one. */
function recordsAnswer(question: string, lang: Lang, products: Product[], now: number): Answer | null {
  const q = normalize(question)
  const t = T[lang]
  const live = products.filter((p) => !p.archived)
  const asksData = has(q, ['toi co', 'cua toi', 'my ', 'i have', 'do i', 'nao sap', 'which ', 'list'])
  const wExpiring = has(q, ['sap het', 'het han', 'het bao hanh', 'expir', 'due soon', 'running out', 'ending'])
  const wUnanchored = has(q, ['chua neo', 'not anchored', 'unanchored', 'anchored yet', 'cho neo'])
  const wRepairs = has(q, ['sua chua', 'repair'])
  const wSummary = has(q, ['tom tat', 'summary', 'tong quan', 'overview', 'status', 'trang thai'])
  const wCount = has(q, ['bao nhieu', 'how many']) && has(q, ['thiet bi', 'san pham', 'device', 'product']) && asksData
  const wNext = has(q, ['tiep theo', 'next']) && wExpiring
  if (!(wExpiring || wUnanchored || wRepairs || wSummary || wCount) || !asksData) return null
  if (live.length === 0) return { text: t.none, sources: [], fromRecords: true }

  const statuses = live.map((p) => ({ p, s: warrantyStatus(p, now) }))
  const active = statuses.filter((x) => x.s.kind === 'active' || x.s.kind === 'expiring').length
  const due = statuses.filter((x) => x.s.kind === 'expiring' || x.s.kind === 'expired')
  const events = live.flatMap((p) => p.events)
  const confirmed = events.filter((e) => e.anchor.status === 'CONFIRMED').length

  if (wNext) {
    const upcoming = statuses.filter((x) => x.s.daysLeft !== null && x.s.daysLeft >= 0).sort((a, b) => (a.s.daysLeft ?? 0) - (b.s.daysLeft ?? 0))[0]
    return { text: upcoming ? t.next(upcoming.p.core.name, upcoming.s.daysLeft ?? 0, upcoming.p.warranty?.end ?? '') : t.noNext, sources: [], fromRecords: true }
  }
  if (wSummary) return { text: t.summary(live.length, active, due.length, events.length, confirmed), sources: [], fromRecords: true }
  if (wCount) return { text: t.devices(live.length, active), sources: [], fromRecords: true }
  if (wUnanchored) {
    const rows = live
      .map((p) => ({ name: p.core.name, n: p.events.filter((e) => e.anchor.status !== 'CONFIRMED').length }))
      .filter((r) => r.n > 0)
    if (rows.length === 0) return { text: t.unanchoredNone, sources: [], fromRecords: true }
    const total = rows.reduce((a, r) => a + r.n, 0)
    return { text: [t.unanchored(total), ...rows.map((r) => `- ${t.unanchoredRow(r.name, r.n)}`)].join('\n'), sources: [], fromRecords: true }
  }
  if (wRepairs) {
    const withRepairs = live.filter((p) => p.repairs.length > 0)
    const n = withRepairs.reduce((a, p) => a + p.repairs.length, 0)
    return { text: n ? t.repairs(n, withRepairs.length) : t.noRepairs, sources: [], fromRecords: true }
  }
  if (due.length === 0) return { text: t.nothingDue, sources: [], fromRecords: true }
  const lines = due
    .sort((a, b) => (a.s.daysLeft ?? 0) - (b.s.daysLeft ?? 0))
    .map((x) => `- ${x.s.kind === 'expired' ? t.expired(x.p.core.name, x.s.daysLeft ?? 0) : t.expiring(x.p.core.name, x.s.daysLeft ?? 0)}`)
  return { text: [t.due, ...lines].join('\n'), sources: [], fromRecords: true }
}

/** Public numbers from the registry and the user's failed anchors. */
function chainAnswer(question: string, lang: Lang, products: Product[], chain: ChainStats | null): Answer | null {
  const q = normalize(question)
  const t = T[lang]
  const onArc = has(q, ['arc', 'registry', 'tren chuoi', 'on-chain', 'on chain', 'blockchain', 'contract', 'toan mang', 'network'])
  const wHow = has(q, ['bao nhieu', 'how many', 'tong', 'total', 'so luong', 'count', 'cac vi', 'wallets'])
  if (onArc && wHow && !has(q, ['cua toi', 'my '])) return { text: chain ? t.chain(chain) : t.chainNone, sources: [], fromRecords: true }

  const wFail = has(q, ['that bai', 'failed', 'fail', 'khong neo duoc', 'loi neo', 'neo loi', 'sao neo', 'why']) && has(q, ['neo', 'anchor'])
  if (!wFail) return null
  const rows = products
    .filter((p) => !p.archived)
    .flatMap((p) => p.events.filter((e) => e.anchor.status === 'FAILED').map((e) => ({ name: p.core.name, type: eventLabel(e.type, lang), why: why(e.anchor.error ?? e.anchor.detail, lang) })))
  const list = rows.length ? [t.failed(rows.length), ...rows.slice(0, 6).map((r) => `- ${t.failedRow(r.name, r.type, r.why)}`)].join('\n') : t.failedNone
  const actions = products
    .filter((p) => !p.archived && p.events.some((e) => e.anchor.status === 'FAILED'))
    .slice(0, 3)
    .map((p) => ({ to: `/products/${p.id}`, label: lang === 'vi' ? `Mở ${p.core.name}` : `Open ${p.core.name}` }))
  return { text: `${list}\n\n${t.failedHelp}`, sources: [], fromRecords: true, actions }
}

/**
 * Answer in priority order: the user's own records, the app's explicit next-step shortcut,
 * then RAG over the bilingual Docs corpus. No model is called unless retrieval finds relevant DApp evidence.
 */
export function answerLocal(
  question: string,
  lang: Lang,
  products: Product[],
  now: number,
  chain: ChainStats | null = null,
  /** Who is asking: a signed-in wallet gets statistics and analysis of its own records. */
  me: { signedIn: boolean; mine: MyChainStats | null } = { signedIn: products.length > 0, mine: null },
): Answer {
  const qn = normalize(question)

  // Reject clear external topics before local record shortcuts, so an unrelated mixed prompt cannot bypass RAG.
  if (isClearlyExternal(question)) return { text: T[lang].scope, sources: [], offTopic: true }

  // Statistics and analysis of the signed-in wallet's own records: computed on the device, never sent to a model.
  const insight = insightAnswer(question, { lang, signedIn: me.signedIn, products, now, mine: me.mine, chain })
  if (insight) return { text: insight.text, sources: [], fromRecords: true, actions: insight.actions }

  // Structured questions about the user's own records stay local and never go to a model.
  const mine = recordsAnswer(question, lang, products, now)
  if (mine) return mine

  // Registry totals and failed-anchor diagnostics are fixed DApp data, so they do not need an LLM or Docs retrieval.
  const publicAnswer = chainAnswer(question, lang, products, chain)
  if (publicAnswer) return publicAnswer

  // This exact prompt is a built-in OpenWarranty suggestion, not a general-purpose next-step request.
  const wantsNext =
    has(qn, ['what should i do next in openwarranty', 'trong openwarranty toi nen lam gi tiep theo'])
  if (wantsNext) {
    const n = nextSteps(products, lang, now)
    return { text: n.text, sources: [], fromRecords: true, actions: n.actions }
  }

  // Retrieval is the scope gate. Generic keyword mentions such as "Arc", "wallet" or "product"
  // do not pass unless multiple query terms are supported by actual OpenWarranty Docs passages.
  const retrieval = retrieve(question, lang, 3)
  if (!retrieval.inScope) return { text: T[lang].scope, sources: [], offTopic: true }

  // A matched playbook answer is deterministic and remains on-device.
  const how = findHowTo(question, lang)
  if (how) return { text: [how.title, ...how.steps.map((s, i) => `${i + 1}. ${s}`)].join('\n'), sources: [], actions: how.actions, fromPlaybook: true }

  const hits = retrieval.chunks
  if (hits.length === 0) return { text: T[lang].scope, sources: [], offTopic: true }
  const text = hits
    .map((chunk) => (chunk.text.length > 420 ? `${chunk.text.slice(0, 420).replace(/\s+\S*$/, '')}…` : chunk.text))
    .join('\n\n')
  return {
    text: `${T[lang].docs}\n${text}`,
    sources: hits.map((hit) => ({ section: hit.section, title: hit.title })),
  }
}

export type { Chunk }
```

---

## `src/lib/ask/remote.ts`

Client for the optional model route and the records summary.

```ts
import { apiUrl } from '@/lib/api'
import type { Product } from '@/lib/types'
import { warrantyStatus } from '@/lib/warranty'

export interface AiProviderOption {
  id: string
  label: string
  model: string
}

export interface AiConfig {
  enabled: boolean
  defaultProvider: string | null
  providers: AiProviderOption[]
}

const PROVIDER_PREF = 'openwarranty:ask-ai-provider:v1'
let configPromise: Promise<AiConfig> | null = null

/** Public provider metadata only; API credentials and endpoints never leave the server. */
export function loadAiConfig(): Promise<AiConfig> {
  configPromise ??= fetch(apiUrl('/ai/config'))
    .then(async (r) => {
      if (!r.ok) throw new Error('ai_config_unavailable')
      const data = (await r.json()) as Partial<AiConfig>
      const providers = Array.isArray(data.providers) ? data.providers.filter((p) =>
        p && typeof p.id === 'string' && typeof p.label === 'string' && typeof p.model === 'string',
      ) : []
      return {
        enabled: providers.length > 0,
        defaultProvider: typeof data.defaultProvider === 'string' ? data.defaultProvider : null,
        providers,
      }
    })
    .catch(() => ({ enabled: false, defaultProvider: null, providers: [] }))
  return configPromise
}

/** Provider choice is a local preference; it is not an API key or an account setting. */
export function getPreferredAiProvider(): string | null {
  try {
    return localStorage.getItem(PROVIDER_PREF)
  } catch {
    return null
  }
}

export function setPreferredAiProvider(provider: string): void {
  try {
    localStorage.setItem(PROVIDER_PREF, provider)
  } catch {
    // Private browsing or storage restrictions should not block Ask AI.
  }
}

export class AskError extends Error {
  constructor(public kind: 'rate' | 'unavailable') {
    super(kind)
  }
}

export async function askServer(input: {
  question: string
  lang: 'en' | 'vi'
  context: string[]
  history?: { role: 'user' | 'assistant'; content: string }[]
  records?: string
}): Promise<string> {
  const config = await loadAiConfig()
  if (!config.enabled) throw new AskError('unavailable')
  const preferred = getPreferredAiProvider()
  const provider = config.providers.some((p) => p.id === preferred) ? preferred : config.defaultProvider
  if (!provider) throw new AskError('unavailable')

  let res: Response
  try {
    res = await fetch(apiUrl('/ai/ask'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...input, provider }),
    })
  } catch {
    throw new AskError('unavailable')
  }
  if (res.status === 429) throw new AskError('rate')
  if (!res.ok) throw new AskError('unavailable')
  const j = (await res.json()) as { answer?: string }
  if (!j.answer) throw new AskError('unavailable')
  return j.answer
}

/** A short, plain summary of the user's records. Sent only when the user switches it on. No serials, prices or sellers. */
export function recordsSummary(products: Product[], now: number): string {
  const live = products.filter((p) => !p.archived)
  const events = live.flatMap((p) => p.events)
  const count = (pick: (s: string) => boolean) => events.filter((e) => pick(e.anchor.status)).length
  const categories = new Map<string, number>()
  for (const p of live) categories.set(p.core.category, (categories.get(p.core.category) ?? 0) + 1)
  const totals = `Totals: ${live.length} devices (${[...categories].map(([k, n]) => `${k} ${n}`).join(', ') || 'none'}); ${events.length} events: ${count((s) => s === 'CONFIRMED')} anchored, ${count((s) => s === 'FAILED')} failed, ${count((s) => s !== 'CONFIRMED' && s !== 'FAILED')} waiting; ${live.reduce((a, p) => a + p.repairs.length, 0)} repairs.`
  const rows = live
    .slice(0, 20)
    .map((p) => {
      const s = warrantyStatus(p, now)
      const warranty = p.warranty?.end ? `${s.kind} until ${p.warranty.end}` : 'no warranty date'
      const anchored = p.events.filter((e) => e.anchor.status === 'CONFIRMED').length
      return `${p.core.name} (${p.core.category}): warranty ${warranty}; ${p.events.length} events, ${anchored} anchored; ${p.repairs.length} repairs`
    })
  return [totals, ...rows].join('\n')
}
```

---

## `src/components/AskAI.tsx`

The chat window: floating button, suggestions, answers, action buttons.

```tsx
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import FormattedText from '@/components/FormattedText'
import { openLogin } from '@/lib/loginModal'
import { ArrowUp, Loader2, RotateCcw, Sparkles, X } from 'lucide-react'
import { useT } from '@/i18n'
import type { DictKey } from '@/i18n/en'
import { findHowTo } from '@/lib/ask/playbook'
import { answerLocal, type Answer } from '@/lib/ask/local'
import { cachedChainStats, loadChainStats, myChainStats, type ChainStats } from '@/lib/chainStats'
import { search } from '@/lib/ask/corpus'
import { loadAiConfig, askServer, AskError, recordsSummary } from '@/lib/ask/remote'
import type { Product } from '@/lib/types'
import { useRecords } from '@/lib/useRecords'
import { warrantyStatus } from '@/lib/warranty'

interface Message {
  id: number
  role: 'user' | 'assistant'
  text: string
  sources?: Answer['sources']
  actions?: Answer['actions']
  /** how the answer was produced */
  via?: 'model' | 'device'
  note?: string
  /** true when this answer was generated with the opt-in record summary */
  sharedRecords?: boolean
}

/** Suggested questions follow what is actually going on in the user's records. */
function suggestionsFor(products: Product[], signedIn: boolean, now: number): DictKey[] {
  if (!signedIn) return ['askQSignIn', 'askQCheck', 'askQChain', 'askQFirst']
  const live = products.filter((p) => !p.archived)
  if (live.length === 0) return ['askQFirst', 'askQMine', 'askQShare', 'askQBackup']
  const failed = live.some((p) => p.events.some((e) => e.anchor.status === 'FAILED'))
  const pending = live.some((p) => p.events.some((e) => e.anchor.status !== 'CONFIRMED' && e.anchor.status !== 'FAILED'))
  const due = live.some((p) => ['expiring', 'expired'].includes(warrantyStatus(p, now).kind))
  const list: DictKey[] = ['askQReport', 'askQBest', 'askQCompare']
  if (failed) list.push('askQFailed')
  if (pending) list.push('askQUnanchored')
  if (due) list.push('askQExpiring')
  for (const k of ['askQSpend', 'askQNetwork', 'askQRecent', 'askQMine', 'askQNext', 'askQShare'] as DictKey[]) if (list.length < 6) list.push(k)
  return list.slice(0, 6)
}

/** Floating assistant. Answers about the user's own records stay on the device; docs questions can use a model. */
export default function AskAI() {
  const { t, lang } = useT()
  const { products, isConnected, address } = useRecords()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [modelOn, setModelOn] = useState(false)
  const [chain, setChain] = useState<ChainStats | null>(() => cachedChainStats())
  const [shareRecords, setShareRecords] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const nextId = useRef(1)
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    void loadAiConfig().then((config) => setModelOn(config.enabled))
    void loadChainStats().then(setChain).catch(() => undefined)
    const id = requestAnimationFrame(() => field.current?.focus())
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(id)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' })
  }, [messages, busy])

  const push = (m: Omit<Message, 'id'>) => setMessages((all) => [...all, { ...m, id: nextId.current++ }])

  const [mountedAt] = useState(() => Date.now())
  const suggestions = suggestionsFor(products, isConnected, mountedAt)

  const ask = async (raw: string) => {
    const question = raw.trim()
    if (!question || busy) return
    setInput('')
    push({ role: 'user', text: question })
    setBusy(true)
    const now = Date.now()
    try {
      const local = answerLocal(question, lang, products, now, chain, { signedIn: isConnected, mine: myChainStats(address) })
      // questions about the user's own records are always answered on the device
      if (local.fromRecords || local.fromPlaybook || local.offTopic || !modelOn) {
        push({ role: 'assistant', text: local.text, sources: local.sources, actions: local.actions, via: 'device' })
        return
      }
      try {
        const chunks = search(question, lang, 3)
        const context = chunks.map((c) => `${c.title}: ${c.text}`)
        const how = findHowTo(question, lang)
        if (how) context.unshift(`Task "${how.title}": ${how.steps.map((s, i) => `${i + 1}. ${s}`).join(' ')}`)
        if (chain) context.unshift(`Public registry numbers on Arc Testnet (all wallets): ${chain.total} events anchored, ${chain.products} products, ${chain.wallets} wallets.`)
        // Never forward local record answers: they can contain device names and warranty dates.
        const history = messages
          .filter((m) => m.role === 'user' || (m.role === 'assistant' && m.via === 'model' && (!m.sharedRecords || shareRecords)))
          .slice(-6)
          .map(({ role, text }) => ({ role, content: text }))
        const text = await askServer({ question, lang, context, history, records: shareRecords ? recordsSummary(products, now) : undefined })
        push({ role: 'assistant', text, sources: chunks.map((c) => ({ section: c.section, title: c.title })), via: 'model', sharedRecords: shareRecords })
      } catch (e) {
        push({
          role: 'assistant',
          text: local.text,
          sources: local.sources,
          actions: local.actions,
          via: 'device',
          note: t(e instanceof AskError && e.kind === 'rate' ? 'askRateLimited' : 'askFailed'),
        })
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-20 right-4 z-40 flex min-h-[48px] items-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 to-fuchsia-500 px-5 text-sm font-semibold text-white shadow-lg transition duration-200 hover:-translate-y-0.5 hover:shadow-xl active:scale-95"
        >
          <Sparkles size={16} /> {t('askAi')}
        </button>
      )}

      {open && (
        <div
          ref={box}
          role="dialog"
          aria-label={t('askAi')}
          className="fixed bottom-20 right-4 z-50 flex h-[min(72vh,34rem)] w-[min(94vw,30rem)] animate-pop-in flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl"
        >
          <header className="flex items-center gap-2 border-b border-line px-4 py-3">
            <Sparkles size={16} className="text-fuchsia-500" />
            <h2 className="flex-1 font-display text-sm font-semibold">{t('askAi')}</h2>
            {messages.length > 0 && (
              <button type="button" onClick={() => setMessages([])} className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition hover:bg-surface-2 hover:text-ink" aria-label={t('askClear')} title={t('askClear')}>
                <RotateCcw size={15} />
              </button>
            )}
            <button type="button" onClick={() => setOpen(false)} className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition hover:bg-surface-2 hover:text-ink" aria-label={t('askClose')}>
              <X size={16} />
            </button>
          </header>

          <div ref={list} className="flex-1 space-y-3 overflow-y-auto px-4 py-3" aria-live="polite">
            {messages.length === 0 && (
              <div>
                <p className="text-sm text-ink-soft">{isConnected && products.length > 0 ? t('askHintMine') : t('askHint')}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {suggestions.map((k) => (
                    <button key={k} type="button" onClick={() => void ask(t(k))} className="rounded-full border border-line px-3 py-1.5 text-left text-xs font-medium text-ink-soft transition hover:border-navy/50 hover:text-ink">
                      {t(k)}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) => (
              <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex'}>
                <div
                  className={`max-w-[94%] animate-page-in rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.role === 'user' ? 'bg-navy text-white' : 'bg-surface-2 text-ink'
                  }`}
                >
                  {m.role === 'user' ? <p className="whitespace-pre-line">{m.text}</p> : <FormattedText text={m.text} />}
                  {m.actions && m.actions.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {m.actions.map((a) =>
                        a.to === 'login' ? (
                          <button key={a.to} type="button" className="rounded-lg bg-navy px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-hover" onClick={() => { setOpen(false); openLogin() }}>
                            {a.label}
                          </button>
                        ) : (
                          <Link key={a.to} to={a.to} onClick={() => setOpen(false)} className="rounded-lg bg-navy px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-hover">
                            {a.label}
                          </Link>
                        ),
                      )}
                    </div>
                  )}
                  {m.note && <p className="mt-2 text-xs text-amber-500">{m.note}</p>}
                  {m.sources && m.sources.length > 0 && (
                    <p className="mt-2 text-xs text-ink-soft">
                      {t('askSource')}:{' '}
                      {m.sources.map((s, i) => (
                        <span key={s.section}>
                          {i > 0 && ', '}
                          <Link to="/docs" onClick={() => setOpen(false)} className="font-medium text-navy hover:underline">
                            {s.title}
                          </Link>
                        </span>
                      ))}
                    </p>
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex items-center gap-2 text-xs text-ink-soft">
                <Loader2 size={14} className="animate-spin" /> {t('askThinking')}
              </div>
            )}
          </div>

          <div className="border-t border-line px-3 pb-3 pt-2">
            {modelOn && (
              <label className="mb-2 flex cursor-pointer items-start gap-2 text-[11px] leading-snug text-ink-soft">
                <input type="checkbox" checked={shareRecords} onChange={(e) => setShareRecords(e.target.checked)} className="mt-0.5" />
                <span>
                  {t('askRecords')} <span className="text-ink-mute">{t('askRecordsHint')}</span>
                </span>
              </label>
            )}
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                void ask(input)
              }}
            >
              <textarea
                ref={field}
                value={input}
                rows={1}
                maxLength={600}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    void ask(input)
                  }
                }}
                placeholder={t('askPlaceholder')}
                aria-label={t('askPlaceholder')}
                className="input max-h-28 min-h-[44px] flex-1 resize-none py-2.5"
              />
              <button type="submit" disabled={busy || !input.trim()} className="btn-primary h-11 w-11 shrink-0 justify-center p-0" aria-label={t('askSend')}>
                <ArrowUp size={18} />
              </button>
            </form>
            <p className="mt-2 text-[11px] leading-snug text-ink-mute">{modelOn ? t('askModeAi') : t('askModeLocal')}</p>
          </div>
        </div>
      )}
    </>
  )
}
```

---

## `src/components/FormattedText.tsx`

Renders an answer as paragraphs, steps, bullets and pipe tables (numbers right-aligned, scrolls sideways).

```tsx
import type { ReactNode } from 'react'

/** Drops markdown the model may still emit: **bold** becomes plain bold, stray asterisks and backticks disappear. */
function inline(line: string): ReactNode[] {
  return line
    .replace(/\*\*\*([^*]+)\*\*\*/g, '**$1**')
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={i}>{part.slice(2, -2).replace(/[*`]/g, '')}</strong>
      return part.replace(/[*`]/g, '')
    })
}

type Block = { kind: 'p'; lines: string[] } | { kind: 'ol' | 'ul'; items: string[] } | { kind: 'table'; head: string[]; rows: string[][] }

const ROW = /^\s*\|.*\|\s*$/
const SEPARATOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/
const cells = (line: string): string[] => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
/** A cell that is a number, price or percentage lines up on the right. */
const numeric = (s: string) => /^[~≈+-]?[\d.,\s]+(%|[A-Za-z]{0,4})?$/.test(s.trim()) && /\d/.test(s)

function parse(text: string): Block[] {
  const blocks: Block[] = []
  const lines = text.replace(/\r/g, '').split('\n')
  for (let li = 0; li < lines.length; li++) {
    const raw = lines[li]
    // A markdown table: a header row, a separator row, then body rows.
    if (ROW.test(raw) && li + 1 < lines.length && SEPARATOR.test(lines[li + 1])) {
      const head = cells(raw)
      const rows: string[][] = []
      let k = li + 2
      while (k < lines.length && ROW.test(lines[k])) rows.push(cells(lines[k++]))
      blocks.push({ kind: 'table', head, rows })
      li = k - 1
      continue
    }
    const line = raw.replace(/^\s*#{1,6}\s+/, '').trimEnd()
    if (!line.trim()) {
      blocks.push({ kind: 'p', lines: [] })
      continue
    }
    const num = line.match(/^\s*\d+[.)]\s+(.*)$/)
    const dash = line.match(/^\s*[-*•]\s+(.*)$/)
    const kind = num ? 'ol' : dash ? 'ul' : 'p'
    const content = num ? num[1] : dash ? dash[1] : line.trim()
    const last = blocks[blocks.length - 1]
    if (kind === 'p') {
      if (last?.kind === 'p' && last.lines.length > 0) last.lines.push(content)
      else blocks.push({ kind: 'p', lines: [content] })
    } else if (last?.kind === kind) last.items.push(content)
    else blocks.push({ kind, items: [content] })
  }
  return blocks.filter((b) => (b.kind === 'p' ? b.lines.length > 0 : true))
}

/** Renders an answer as short paragraphs, numbered steps and bullet lists. No markdown reaches the screen. */
export default function FormattedText({ text }: { text: string }) {
  const blocks = parse(text)
  return (
    <div className="space-y-2">
      {blocks.map((b, i) => {
        if (b.kind === 'table') {
          return (
            <div key={i} className="-mx-1 overflow-x-auto rounded-lg ring-1 ring-line">
              <table className="w-full min-w-max border-collapse text-left text-xs">
                <thead className="bg-canvas/70 text-ink-mute">
                  <tr>
                    {b.head.map((h, j) => (
                      <th key={j} scope="col" className="whitespace-nowrap px-2.5 py-1.5 font-semibold">
                        {inline(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {b.rows.map((r, j) => (
                    <tr key={j}>
                      {b.head.map((_, k) => {
                        const v = r[k] ?? ''
                        return (
                          <td key={k} className={`px-2.5 py-1.5 align-top ${k === 0 ? 'font-medium text-ink' : 'text-ink-soft'} ${k > 0 && numeric(v) ? 'whitespace-nowrap text-right tabular-nums' : ''}`}>
                            {inline(v)}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
        if (b.kind === 'p') {
          const next = blocks[i + 1]
          const heading = b.lines.length === 1 && b.lines[0].length <= 70 && (next?.kind === 'ol' || next?.kind === 'ul') && /[:：]$|^[^.!?]*$/.test(b.lines[0])
          return (
            <p key={i} className={heading ? 'font-semibold' : undefined}>
              {b.lines.map((l, j) => (
                <span key={j}>
                  {j > 0 && <br />}
                  {inline(l)}
                </span>
              ))}
            </p>
          )
        }
        const Tag = b.kind === 'ol' ? 'ol' : 'ul'
        return (
          <Tag key={i} className={`space-y-1 pl-5 ${b.kind === 'ol' ? 'list-decimal' : 'list-disc'}`}>
            {b.items.map((it, j) => (
              <li key={j}>{inline(it)}</li>
            ))}
          </Tag>
        )
      })}
    </div>
  )
}
```

---

## `src/lib/chainStats.ts`

Public registry numbers read from Arc, plus what this wallet anchored (MyChainStats).

```ts
import { useCallback, useEffect, useState } from 'react'
import { decodeEventLog, type Hex } from 'viem'
import { ARC_CHAIN_ID, REGISTRY_ABI, REGISTRY_ADDRESS, REGISTRY_DEPLOY_BLOCK } from '@/contracts/registry'
import { requireChain } from '@/onchain-facts'
import { EVENT_TYPES } from './types'

/** One anchored event as the registry emitted it. Everything here is already public on Arc. */
export interface AnchorLog {
  txHash: string
  block: number
  logIndex: number
  productKey: string
  eventKey: string
  controller: string
  eventType: number
  version: number
  timestamp: number // seconds
}

export interface ChainStats {
  total: number
  products: number
  wallets: number
  byType: number[]
  perDay: { day: string; count: number }[]
  topWallets: { address: string; count: number }[]
  recent: AnchorLog[]
  firstAt?: number
  lastAt?: number
  /** highest block the answer covers, and when it was read */
  throughBlock: number
  fetchedAt: number
}

const DAYS = 30
const PAGE = 1000 // the explorer returns at most this many logs per call

interface RawLog {
  blockNumber: string
  data: string
  logIndex: string
  topics: string[]
  transactionHash: string
}

async function page(fromBlock: number): Promise<RawLog[]> {
  const base = requireChain(ARC_CHAIN_ID).explorerBase
  const url = `${base}/api?module=logs&action=getLogs&fromBlock=${fromBlock}&toBlock=latest&address=${REGISTRY_ADDRESS}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`explorer ${res.status}`)
  const j = (await res.json()) as { status?: string; message?: string; result?: RawLog[] | string }
  if (Array.isArray(j.result)) return j.result
  if (j.message === 'No logs found') return []
  throw new Error(typeof j.result === 'string' ? j.result : (j.message ?? 'explorer error'))
}

/** Reads every EventAnchored log since the deployment block, a page at a time. */
export async function fetchAnchorLogs(): Promise<AnchorLog[]> {
  if (!REGISTRY_ADDRESS) return []
  const seen = new Set<string>()
  const out: AnchorLog[] = []
  let from = REGISTRY_DEPLOY_BLOCK
  for (let guard = 0; guard < 200; guard++) {
    const logs = await page(from)
    let lastBlock = from
    for (const l of logs) {
      const block = Number(BigInt(l.blockNumber))
      lastBlock = Math.max(lastBlock, block)
      const key = `${l.transactionHash}:${l.logIndex}`
      if (seen.has(key)) continue
      seen.add(key)
      try {
        const d = decodeEventLog({ abi: REGISTRY_ABI, data: l.data as Hex, topics: l.topics as [Hex, ...Hex[]] })
        if (d.eventName !== 'EventAnchored') continue
        out.push({
          txHash: l.transactionHash,
          block,
          logIndex: Number(BigInt(l.logIndex)),
          productKey: d.args.productKey,
          eventKey: d.args.eventKey,
          controller: d.args.controller,
          eventType: Number(d.args.eventType),
          version: Number(d.args.version),
          timestamp: Number(d.args.timestamp),
        })
      } catch {
        // not an event of this registry: skip
      }
    }
    if (logs.length < PAGE) break
    from = lastBlock // the next page starts in the same block: the dedupe set drops the overlap
  }
  return out.sort((a, b) => a.block - b.block || a.logIndex - b.logIndex)
}

const localDay = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Pure aggregation, so it can be tested without a network. */
export function summarize(logs: AnchorLog[], now: number, throughBlock = 0): ChainStats {
  const products = new Set<string>()
  const wallets = new Map<string, number>()
  const byType = EVENT_TYPES.map(() => 0)
  const days = new Map<string, number>()
  for (let i = DAYS - 1; i >= 0; i--) days.set(localDay(now - i * 86_400_000), 0)
  for (const l of logs) {
    products.add(l.productKey)
    const w = l.controller.toLowerCase()
    wallets.set(w, (wallets.get(w) ?? 0) + 1)
    if (byType[l.eventType] !== undefined) byType[l.eventType]++
    const k = localDay(l.timestamp * 1000)
    if (days.has(k)) days.set(k, (days.get(k) ?? 0) + 1)
  }
  return {
    total: logs.length,
    products: products.size,
    wallets: wallets.size,
    byType,
    perDay: [...days].map(([day, count]) => ({ day, count })),
    topWallets: [...wallets].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([address, count]) => ({ address, count })),
    recent: [...logs].reverse().slice(0, 8),
    firstAt: logs[0]?.timestamp,
    lastAt: logs[logs.length - 1]?.timestamp,
    throughBlock: throughBlock || (logs[logs.length - 1]?.block ?? REGISTRY_DEPLOY_BLOCK),
    fetchedAt: now,
  }
}

const TTL = 60_000
let cache: { at: number; stats: ChainStats } | null = null
/** The public logs behind the numbers, kept in memory only (never stored), so one wallet's share can be answered. */
let loadedLogs: AnchorLog[] | null = null
let inflight: Promise<ChainStats> | null = null
const listeners = new Set<() => void>()

/** Shared by every panel on the page, cached for a minute. */
export function loadChainStats(force = false): Promise<ChainStats> {
  if (!force && cache && Date.now() - cache.at < TTL) return Promise.resolve(cache.stats)
  inflight ??= fetchAnchorLogs()
    .then((logs) => {
      const now = Date.now()
      loadedLogs = logs
      const stats = summarize(logs, now)
      cache = { at: now, stats }
      persist(stats)
      listeners.forEach((l) => l())
      return stats
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}

export interface MyChainStats {
  count: number
  products: number
  /** events per event type index */
  byType: number[]
  firstAt?: number
  lastAt?: number
}

/** What one wallet has anchored on the registry. Null until the public logs have loaded. */
export function myChainStats(address: string | undefined): MyChainStats | null {
  if (!address || !loadedLogs) return null
  const a = address.toLowerCase()
  const mine = loadedLogs.filter((l) => l.controller.toLowerCase() === a)
  const byType = EVENT_TYPES.map(() => 0)
  for (const l of mine) if (byType[l.eventType] !== undefined) byType[l.eventType]++
  return {
    count: mine.length,
    products: new Set(mine.map((l) => l.productKey)).size,
    byType,
    firstAt: mine[0]?.timestamp,
    lastAt: mine[mine.length - 1]?.timestamp,
  }
}

const STORE_KEY = 'openwarranty:chainstats:v1'
let stored: ChainStats | null | undefined

/** The last result of an earlier visit: shown at once while the fresh numbers load, never treated as current. */
function storedStats(): ChainStats | null {
  if (stored !== undefined) return stored
  stored = null
  try {
    const v = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null') as ChainStats | null
    if (v && typeof v.total === 'number' && Array.isArray(v.byType) && Array.isArray(v.perDay) && Array.isArray(v.recent)) stored = v
  } catch {
    stored = null
  }
  return stored
}

function persist(stats: ChainStats) {
  stored = stats
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(stats))
  } catch {
    // storage full or unavailable: the in-memory copy still serves this visit
  }
}

export function cachedChainStats(): ChainStats | null {
  return cache?.stats ?? storedStats()
}

export interface ChainStatsState {
  stats: ChainStats | null
  loading: boolean
  error: boolean
  refresh: () => void
}

export function useChainStats(): ChainStatsState {
  const [stats, setStats] = useState<ChainStats | null>(() => cachedChainStats())
  const [loading, setLoading] = useState(() => !cachedChainStats())
  const [error, setError] = useState(false)

  useEffect(() => {
    let alive = true
    loadChainStats(false)
      .then((s) => alive && setStats(s))
      .catch(() => alive && setError(true))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [])

  const refresh = useCallback(() => {
    setLoading(true)
    setError(false)
    loadChainStats(true)
      .then(setStats)
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [])

  return { stats, loading, error, refresh }
}
```

---

## `src/i18n/en.ts` and `src/i18n/vi.ts`: Ask AI keys only

### en

```ts
  askAi: 'Ask AI',
  askHint: 'Ask what to do next, what is failing, or how to do a task in the app.',
  askHintMine: 'Ask about your own wallet: statistics, spending, repairs, anchors on Arc, or any device by name. These answers are worked out on your device.',
  askQBest: 'Which of my devices is in the best shape?',
  askQCompare: 'Compare my devices in a table',
  askQNetwork: 'How does my wallet compare with everyone on Arc?',
  askQReport: 'Analyse my wallet and give me statistics',
  askQSpend: 'How much have I spent on my devices?',
  askQRecent: 'What happened in my records recently?',
  askQMine: 'What has my wallet anchored on Arc?',
  askQNext: 'What should I do next in OpenWarranty?',
  askQExpiring: 'Which warranties expire soon?',
  askQUnanchored: 'Which events are not anchored yet?',
  askQFailed: 'Why did my anchor fail?',
  askQFirst: 'How do I add my first device?',
  askQShare: 'How do I share a passport?',
  askQBackup: 'How do I back up my records?',
  askQChain: 'How many anchors are on Arc now?',
  askQSignIn: 'How do I sign in?',
  askQCheck: 'How do I check a passport link?',
  askQVerify: 'How do I verify an event?',
  askPlaceholder: 'Ask a question…',
  askSend: 'Send',
  askClose: 'Close',
  askClear: 'New chat',
  askThinking: 'Thinking…',
  askS1: 'Which warranties expire soon?',
  askS2: 'Which of my events are not anchored yet?',
  askS3: 'Why did my anchor fail?',
  askS4: 'How many anchors are on Arc now?',
  askSource: 'Source',
  askModeAi: 'AI mode. OpenWarranty Docs are searched first; only in-scope questions with relevant passages reach the model. It receives your question, relevant docs and recent chat. A record summary is sent only when you opt in. Never type secrets into chat.',
  askModeLocal: 'No AI model is configured. Documentation and supported record answers run in your browser; no chat or record summary is sent to an AI provider.',
  askRecords: 'Include a summary of my records when asking the model.',
  askRecordsHint: 'Names, categories, warranty dates and counts. Off by default.',
  askRateLimited: 'Too many questions in a short time. This answer comes from the docs on your device.',
  askFailed: 'The AI model is unavailable right now. This answer comes from the docs on your device.',
```

### vi

```ts
  askAi: 'Hỏi AI',
  askHint: 'Hỏi nên làm gì tiếp theo, cái gì đang lỗi, hoặc cách làm một việc trong ứng dụng.',
  askHintMine: 'Hãy hỏi về chính ví của bạn: thống kê, chi tiêu, sửa chữa, các lần neo trên Arc, hoặc một thiết bị theo tên. Các câu trả lời này được tính ngay trên thiết bị của bạn.',
  askQBest: 'Thiết bị nào của tôi đang ở tình trạng tốt nhất?',
  askQCompare: 'So sánh các thiết bị của tôi trong một bảng',
  askQNetwork: 'Ví của tôi so với mọi người trên Arc thế nào?',
  askQReport: 'Phân tích và thống kê ví của tôi',
  askQSpend: 'Tôi đã chi bao nhiêu cho các thiết bị?',
  askQRecent: 'Gần đây hồ sơ của tôi có gì mới?',
  askQMine: 'Ví của tôi đã neo gì trên Arc?',
  askQNext: 'Trong OpenWarranty, tôi nên làm gì tiếp theo?',
  askQExpiring: 'Bảo hành nào sắp hết hạn?',
  askQUnanchored: 'Sự kiện nào của tôi chưa neo?',
  askQFailed: 'Vì sao lần neo của tôi thất bại?',
  askQFirst: 'Làm sao thêm thiết bị đầu tiên?',
  askQShare: 'Làm sao chia sẻ passport?',
  askQBackup: 'Làm sao sao lưu hồ sơ của tôi?',
  askQChain: 'Hiện có bao nhiêu lần neo trên Arc?',
  askQSignIn: 'Làm sao đăng nhập?',
  askQCheck: 'Làm sao kiểm tra liên kết passport?',
  askQVerify: 'Làm sao xác minh một sự kiện?',
  askPlaceholder: 'Nhập câu hỏi…',
  askSend: 'Gửi',
  askClose: 'Đóng',
  askClear: 'Cuộc trò chuyện mới',
  askThinking: 'Đang suy nghĩ…',
  askS1: 'Bảo hành nào sắp hết hạn?',
  askS2: 'Sự kiện nào của tôi chưa neo?',
  askS3: 'Vì sao lần neo của tôi thất bại?',
  askS4: 'Hiện có bao nhiêu lần neo trên Arc?',
  askSource: 'Nguồn',
  askModeAi: 'Chế độ AI. Docs OpenWarranty được truy xuất trước; chỉ câu hỏi đúng phạm vi có đoạn liên quan mới gửi tới model. Mô hình nhận câu hỏi, tài liệu liên quan và hội thoại gần đây. Chỉ gửi tóm tắt hồ sơ khi bạn đồng ý; không nhập bí mật vào khung chat.',
  askModeLocal: 'Chưa cấu hình mô hình AI. Tài liệu và các câu hỏi hồ sơ được hỗ trợ xử lý ngay trong trình duyệt; không gửi hội thoại hay tóm tắt hồ sơ tới nhà cung cấp AI.',
  askRecords: 'Kèm tóm tắt hồ sơ của tôi khi hỏi mô hình.',
  askRecordsHint: 'Gồm tên, loại, ngày bảo hành và số lượng. Mặc định tắt.',
  askRateLimited: 'Bạn hỏi quá nhiều trong thời gian ngắn. Câu trả lời này lấy từ tài liệu trên thiết bị của bạn.',
  askFailed: 'Mô hình AI tạm thời không dùng được. Câu trả lời này lấy từ tài liệu trên thiết bị của bạn.',
```
