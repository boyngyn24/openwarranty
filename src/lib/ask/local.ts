import type { Product } from '@/lib/types'
import { warrantyStatus } from '@/lib/warranty'
import en from '@/i18n/en'
import vi from '@/i18n/vi'
import type { ChainStats } from '@/lib/chainStats'
import { normalize, search, type Chunk } from './corpus'
import { nextSteps } from './nextSteps'
import { findHowTo, type Action } from './playbook'

export interface Answer {
  text: string
  /** docs sections to link to */
  sources: { section: string; title: string }[]
  /** the answer came from the user's own records */
  fromRecords?: boolean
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
    scope: 'I only help with OpenWarranty: your devices and warranties, anchoring and verifying events, passports, backups and the public numbers on Arc. Try: "Which warranties expire soon?"',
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
    scope: 'Tôi chỉ hỗ trợ về OpenWarranty: thiết bị và bảo hành của bạn, neo và xác minh sự kiện, passport, sao lưu và số liệu công khai trên Arc. Thử hỏi: "Bảo hành nào sắp hết hạn?"',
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
  const asksData = has(q, ['toi co', 'cua toi', 'my ', 'i have', 'do i', 'how many', 'bao nhieu', 'nao sap', 'which ', 'list'])
  const wExpiring = has(q, ['sap het', 'het han', 'het bao hanh', 'expir', 'due soon', 'running out', 'ending'])
  const wUnanchored = has(q, ['chua neo', 'not anchored', 'unanchored', 'anchored yet', 'cho neo'])
  const wRepairs = has(q, ['sua chua', 'repair'])
  const wSummary = has(q, ['tom tat', 'summary', 'tong quan', 'overview', 'status'])
  const wCount = has(q, ['bao nhieu', 'how many']) && has(q, ['thiet bi', 'san pham', 'device', 'product'])
  const wNext = has(q, ['tiep theo', 'next']) && wExpiring
  if (!(wExpiring || wUnanchored || wRepairs || wSummary || wCount) || !(asksData || wSummary || wNext)) return null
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
  if (onArc && wHow && !has(q, ['cua toi', 'my '])) return { text: chain ? t.chain(chain) : t.chainNone, sources: [] }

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

/** Words that tie a question to this app. Anything without one is outside what the assistant is for. */
const TOPIC = [
  'openwarranty', 'warrant', 'bao hanh', 'thiet bi', 'device', 'san pham', 'product', 'neo', 'anchor', 'arc', 'passport', 'xac minh', 'verif',
  'sao luu', 'backup', 'wallet', 'dang nhap', 'sign in', 'sign-in', 'login', 'google', 'hoa don', 'receipt', 'sua chua', 'repair', 'timeline',
  'dong thoi gian', 'chia se', 'share', 'van tay', 'fingerprint', 'registry', 'contract', 'commitment', 'gas', 'usdc', 'mat khau', 'passphrase',
  'anh ', 'photo', 'ghi nhan', 'record', 'nhac', 'reminder', 'export', 'xuat', 'reset', 'flowchart', 'so do', 'tai lieu', 'docs', 'serial',
  'ownership', 'quyen so huu', 'testnet', 'event', 'su kien', 'tai khoan', 'account', 'ket noi', 'connect',
]
const onTopic = (question: string) => has(normalize(question), TOPIC)

/** The answer without any server: the user's records and the public registry numbers first, then the docs. */
export function answerLocal(question: string, lang: Lang, products: Product[], now: number, chain: ChainStats | null = null): Answer {
  const qn = normalize(question)
  const wantsNext =
    has(qn, ['tiep theo', 'lam gi', 'nen lam', 'goi y', 'bat dau', 'viec can lam', 'what should i do', 'next step', 'what next', 'get started', 'suggest', 'to do', 'todo', 'to-do']) &&
    !has(qn, ['bao hanh', 'warrant', 'expir', 'het han'])
  if (wantsNext) {
    const n = nextSteps(products, lang, now)
    return { text: n.text, sources: [], fromRecords: true, actions: n.actions }
  }
  const mine = recordsAnswer(question, lang, products, now) ?? chainAnswer(question, lang, products, chain)
  if (mine) return mine
  const how = findHowTo(question, lang)
  if (how) return { text: [how.title, ...how.steps.map((s, i) => `${i + 1}. ${s}`)].join('\n'), sources: [], actions: how.actions }
  if (!onTopic(question)) return { text: T[lang].scope, sources: [], offTopic: true }
  const hits = search(question, lang, 2)
  if (hits.length === 0) return { text: T[lang].scope, sources: [], offTopic: true }
  const text = hits
    .map((c) => (c.text.length > 420 ? `${c.text.slice(0, 420).replace(/\s+\S*$/, '')}…` : c.text))
    .join('\n\n')
  return { text: `${T[lang].docs}\n${text}`, sources: hits.map((h) => ({ section: h.section, title: h.title })) }
}

export type { Chunk }
