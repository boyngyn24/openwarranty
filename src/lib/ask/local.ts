import type { Product } from '@/lib/types'
import { warrantyStatus } from '@/lib/warranty'
import en from '@/i18n/en'
import vi from '@/i18n/vi'
import type { ChainStats, MyChainStats } from '@/lib/chainStats'
import { isClearlyExternal, normalize, retrieve, type Chunk } from './corpus'
import { findFaq } from './faq'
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
  /** something the app does right after showing this answer (the user asked for it) */
  autoAction?: 'login'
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

  const wFail = has(q, ['that bai', 'failed', 'fail', 'khong neo duoc', 'loi neo', 'neo loi', 'bi loi', 'error']) && has(q, ['neo', 'anchor'])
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
  me: { signedIn: boolean; mine: MyChainStats | null; wallet?: { address: string; kind: 'evm' | 'circle' | null; label?: string; balance?: string | null } } = { signedIn: products.length > 0, mine: null },
): Answer {
  const qn = normalize(question)

  // Reject clear external topics before local record shortcuts, so an unrelated mixed prompt cannot bypass RAG.
  if (isClearlyExternal(question)) return { text: T[lang].scope, sources: [], offTopic: true }

  // Questions about how the app works have fixed, always-correct answers.
  // Commands, not questions: "connect my wallet", "đăng nhập" open the sign-in window from the chat.
  const asksHow = has(qn, ['how do i', 'how to', 'how can i', 'lam sao', 'lam the nao', 'cach ', 'huong dan', 'where do i'])
  const notACommand = has(qn, ['la gi', 'what is', 'khac', 'difference', 'why', 'tai sao', 'vi sao', 'cannot', 'khong the', 'loi', 'error', 'fail', 'that bai'])
  if (!asksHow && !notACommand && qn.length <= 90 && (/\b(connect|log ?in|sign ?in)\b/.test(qn) || has(qn, ['ket noi vi', 'ket noi giup', 'dang nhap']))) {
    const vn = lang === 'vi'
    if (me.signedIn) {
      const who = me.wallet?.kind === 'circle' ? 'Google' : (me.wallet?.label ?? (vn ? 'ví EVM' : 'an EVM wallet'))
      return { text: vn ? `Bạn đã đăng nhập bằng ${who} rồi. Muốn đổi ví, mở menu hồ sơ ở góc trên bên phải rồi chọn ngắt kết nối.` : `You are already signed in with ${who}. To switch wallets, open the profile menu at the top right and disconnect.`, sources: [], fromPlaybook: true }
    }
    return {
      text: vn ? 'Đang mở cửa sổ đăng nhập. Chọn Google (không cần USDC) hoặc một ví EVM như MetaMask, Coinbase Wallet, WalletConnect.' : 'Opening the sign-in window. Choose Google (no USDC needed) or an EVM wallet such as MetaMask, Coinbase Wallet or WalletConnect.',
      sources: [],
      fromPlaybook: true,
      autoAction: 'login',
    }
  }

  const faq = findFaq(question, lang)
  if (faq) return { text: faq.text, sources: [], actions: faq.actions, fromPlaybook: true }

  // "Which wallet am I signed in with?" answers from the session, in a small table.
  const asksBalance = has(qn, ['balance', 'so du', 'bao nhieu usdc', 'how much usdc', 'my usdc', 'usdc cua toi', 'usdc do i have', 'usdc toi'])
  if (me.signedIn && me.wallet && !asksHow && (asksBalance || has(qn, ['which wallet', 'my wallet address', 'my address', 'signed in with', 'logged in with', 'which account', 'what account', 'dia chi vi', 'vi nao', 'tai khoan nao', 'dang nhap bang', 'dang dung vi', 'toi dang o vi']))) {
    const w = me.wallet
    const vn = lang === 'vi'
    const method = w.kind === 'circle' ? (vn ? 'Google (ví do Circle quản lý)' : 'Google (wallet managed by Circle)') : `${w.label ?? 'EVM'} (${vn ? 'ví EVM' : 'EVM wallet'})`
    const live = products.filter((p) => !p.archived)
    const bal = w.balance ? `${w.balance} USDC` : null
    const lead = asksBalance ? (bal ? (vn ? `Ví của bạn đang có **${bal}** trên Arc Testnet.\n\n` : `Your wallet holds **${bal}** on Arc Testnet.\n\n`) : (vn ? 'Chưa đọc được số dư lúc này, thử lại sau.\n\n' : 'The balance could not be read right now. Try again in a moment.\n\n')) : ''
    const rows = vn
      ? [['Đăng nhập bằng', method], ['Địa chỉ ví', w.address], ['Số dư USDC', bal ?? 'không đọc được lúc này'], ['Mạng', 'Arc Testnet · 5042002'], ['Thiết bị trong trình duyệt này', String(live.length)], ['Sự kiện ví này đã neo trên Arc', me.mine ? String(me.mine.count) : 'đang đọc registry…']]
      : [['Signed in with', method], ['Wallet address', w.address], ['USDC balance', bal ?? 'could not be read right now'], ['Network', 'Arc Testnet · 5042002'], ['Devices in this browser', String(live.length)], ['Events this wallet anchored on Arc', me.mine ? String(me.mine.count) : 'reading the registry…']]
    const head = vn ? '| Mục | Giá trị |' : '| Item | Value |'
    const note = vn ? 'Hồ sơ được lưu riêng theo ví: đổi ví thì bạn thấy bộ hồ sơ khác.' : 'Records are kept per wallet: switch wallet and you see a different set.'
    return { text: `${lead}**${vn ? 'Ví bạn đang dùng' : 'The wallet you are using'}**\n\n${head}\n| --- | --- |\n${rows.map((r) => `| ${r[0]} | ${r[1]} |`).join('\n')}\n\n${note}`, sources: [], fromRecords: true }
  }

  // Statistics and analysis of the signed-in wallet's own records: computed on the device, never sent to a model.
  const insight = insightAnswer(question, { lang, signedIn: me.signedIn, products, now, mine: me.mine, chain })
  if (insight) return { text: insight.text, sources: [], fromRecords: true, actions: insight.actions }

  // "How do I add a repair?" is a how-to, not a request for the number of repairs.
  const howCue =
    has(qn, ['how do i', 'how to', 'how can i', 'how should i', 'where do i', 'lam sao', 'lam the nao', 'cach ', 'huong dan', 'o dau de']) && !has(qn, ['how many', 'bao nhieu'])

  // Structured questions about the user's own records stay local and never go to a model.
  const mine = howCue ? null : recordsAnswer(question, lang, products, now)
  if (mine) return mine

  // Registry totals and failed-anchor diagnostics are fixed DApp data, so they do not need an LLM or Docs retrieval.
  const publicAnswer = howCue ? null : chainAnswer(question, lang, products, chain)
  if (publicAnswer) return publicAnswer

  // "What should I do next?" in any of its natural phrasings. A question about the next warranty to end is not this.
  const wantsNext =
    has(qn, [
      'what should i do next', 'what do i do next', 'what to do next', 'what next', 'next step', 'get started', 'where do i start',
      'nen lam gi', 'lam gi tiep', 'buoc tiep theo', 'viec can lam', 'bat dau tu dau', 'goi y viec',
    ]) && !has(qn, ['bao hanh', 'warrant', 'expir', 'het han'])
  if (wantsNext) {
    const n = nextSteps(products, lang, now)
    return { text: n.text, sources: [], fromRecords: true, actions: n.actions }
  }

  // Retrieval is the scope gate. Generic keyword mentions such as "Arc", "wallet" or "product"
  // do not pass unless multiple query terms are supported by actual OpenWarranty Docs passages.
  const retrieval = retrieve(question, lang, 3)
  // A matched playbook answer is deterministic and remains on-device. An explicit "how do I ..." about a known task
  // is in scope even when the generic keywords alone would not pass retrieval ("How do I sign in?").
  const how = findHowTo(question, lang)
  if (!retrieval.inScope && !(how && asksHow)) return { text: T[lang].scope, sources: [], offTopic: true }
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

export type Intent = 'request' | 'question' | 'unknown'

const HOW = ['how do i', 'how to', 'how can i', 'how does', 'how is', 'lam sao', 'lam the nao', 'cach ', 'huong dan', 'where do i', 'o dau de']
const POLITE = [
  /\b(can|could|would|will) you\b/, /\bplease\b/, /\bi (want|need|would like|d like|wanna|have) to\b/, /\blet s\b/, /\bhelp me\b/, /\b(go ahead|do it|do that)\b/,
  /\bgiup\b/, /\bho tro toi\b/, /\btoi (muon|can|dinh|hay)\b/, /\bcho toi (them|tao|neo|xuat|doi|mo|sua|xac minh)\b/, /\bban co the\b/, /\blam on\b/, /\bnho ban\b/, /\btien hanh\b/, /\bthuc hien\b/, /\bhay (them|tao|neo|xuat|doi|mo|sua|xac minh|chia se|sao luu)\b/,
]
const IMPERATIVE = /^(add|create|register|record|log|anchor|verify|export|download|back ?up|archive|set|turn|change|switch|open|go to|share|correct|update|edit|remind|them|tao|dang ky|ghi|neo|xac minh|xuat|tai ve|sao luu|luu tru|dat|bat|tat|doi|chuyen|mo|chia se|sua|cap nhat|nhac)\b/
const QUESTION = [
  /\?\s*$/, /^(what|which|who|where|when|why|is|are|do|does|did|how)\b/, /\b(bao nhieu|la gi|la ai|o dau|khi nao|tai sao|vi sao|nhu the nao|the nao|co phai|dung khong|co khong|chua|duoc khong)\b/,
]

/**
 * Is the user asking something or asking the assistant to do something? Used when Agent mode is on.
 * A polite request wins over a question mark ("Can you add a device?"); "how do I ..." is always a question.
 */
export function classifyIntent(question: string): Intent {
  const qn = normalize(question).replace(/[^a-z0-9?\s]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!qn) return 'unknown'
  if (has(qn, HOW) || /^(what|why|which|who|when)\b/.test(qn) || has(qn, ['la gi', 'tai sao', 'vi sao'])) return 'question'
  if (POLITE.some((r) => r.test(qn))) return 'request'
  if (IMPERATIVE.test(qn.replace(/^(please |hay |xin |giup |giup toi |ban )/, ''))) return /\?\s*$/.test(qn) ? 'question' : 'request'
  if (QUESTION.some((r) => r.test(qn))) return 'question'
  return 'unknown'
}

/** "Add a device...", "anchor everything": a request to do something, not a question. */
export const isCommand = (question: string): boolean => classifyIntent(question) === 'request'
