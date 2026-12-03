import { docsEn } from '@/docs/en'
import { docsVi } from '@/docs/vi'
import type { DocBlock, DocSection } from '@/docs/types'

export interface Chunk {
  /** id of the docs section, used for the "read more" link */
  section: string
  title: string
  text: string
}

export interface Retrieval {
  chunks: Chunk[]
  /** Fraction of weighted query terms found in the documentation corpus. */
  coverage: number
  /** Distinct, meaningful query terms found in the retrieved passages. */
  matchedTerms: string[]
  queryTerms: string[]
  inScope: boolean
}

function blockText(b: DocBlock): string {
  switch (b.type) {
    case 'p':
    case 'h3':
    case 'note':
      return b.text
    case 'ul':
    case 'ol':
      return b.items.join('. ')
    case 'table':
      return b.rows.map((r) => r.join(' - ')).join('. ')
    default:
      return ''
  }
}

/** Splits the app's own Docs into paragraph-sized passages for retrieval. */
function build(sections: DocSection[]): Chunk[] {
  const out: Chunk[] = []
  for (const section of sections) {
    let buffer = ''
    const flush = () => {
      if (buffer.trim()) out.push({ section: section.id, title: section.title, text: buffer.trim() })
      buffer = ''
    }
    for (const block of section.blocks) {
      const text = blockText(block)
      if (!text) continue
      if (block.type === 'h3') flush()
      if (buffer.length + text.length > 700) flush()
      buffer += `${buffer ? ' ' : ''}${text}`
    }
    flush()
  }
  return out
}

const cache = new Map<string, Chunk[]>()

export function chunksFor(lang: 'en' | 'vi'): Chunk[] {
  const hit = cache.get(lang)
  if (hit) return hit
  const built = build(lang === 'vi' ? docsVi : docsEn)
  cache.set(lang, built)
  return built
}

const STOP = new Set(
  ('a an the is are was were be been being to of in on for and or it this that what how do does did can could i my me you your we our with about where when why which who as at by from into than then there their them they have has had will would should may might please tell explain show give use using work works many va la cua cho toi ban co khong nhu the nao gi nay do duoc se trong tren voi mot cac nhung va hay giup minh toi minh cach ve cua den du de dang').split(' '),
)

/** Strong product concepts that can safely identify a one-word DApp question. */
const STRONG_SCOPE_TERMS = new Set([
  'openwarranty', 'passport', 'warranty', 'backup', 'fingerprint', 'registry', 'anchoring', 'anchor',
  'repair', 'lifecycle', 'testnet', 'usdc', 'receipt', 'commitment',
])

/** Explicit non-DApp subjects override accidental keyword overlap with words such as "Arc" or "wallet". */
const EXTERNAL_SUBJECTS = new Set([
  'weather', 'forecast', 'bitcoin', 'btc', 'ethereum', 'ether', 'solana', 'memecoin',
  'trading', 'trade', 'perpetual', 'perp', 'stocks', 'stock', 'politics', 'president',
  'eth', 'sol', 'bnb', 'xrp', 'doge', 'shib', 'market', 'marketcap', 'altcoin', 'crypto', 'coin',
  'airdrop', 'defi', 'yield', 'staking', 'stake', 'swap', 'futures', 'leverage',
  'investment', 'invest', 'profit', 'earn', 'earning', 'farm', 'farming', 'portfolio', 'tokenomics', 'nft',
  'election', 'recipe', 'cooking', 'movie', 'film', 'song', 'lyrics', 'music',
  'football', 'basketball', 'sports', 'joke', 'poem', 'translate', 'translation',
  'python', 'javascript', 'programming', 'coding', 'news', 'fashion', 'medical', 'health',
  'travel', 'restaurant',
])
const EXTERNAL_PHRASES = [
  'thoi tiet', 'du bao thoi tiet', 'chinh tri', 'bau cu', 'bong da', 'bong ro',
  'am nhac', 'bai hat', 'nau an', 'cong thuc', 'du lich', 'tin tuc',
  'arc price', 'price arc', 'price of arc', 'arc token price', 'arc coin price',
  'token price', 'price token', 'coin price', 'market price', 'usdc price', 'price usdc', 'gia arc', 'gia token', 'gia token arc', 'gia usdc',
  'write code', 'write me code', 'generate code', 'source code', 'coding help',
  'help me code', 'write a script', 'debug code', 'write a program',
  'make money', 'passive income', 'yield farming', 'farm points', 'airdrop farming',
  'viet code', 'viet chuong trinh', 'lap trinh', 'ma nguon',
]

/** Lower-case and strip Vietnamese accents so queries without diacritics still retrieve the right passages. */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
}

const ALIASES: Record<string, string> = {
  anchors: 'anchor',
  anchored: 'anchor',
  anchoring: 'anchor',
  devices: 'device',
  products: 'product',
  warranties: 'warranty',
  repairs: 'repair',
  receipts: 'receipt',
  documents: 'document',
  events: 'event',
  wallets: 'wallet',
  login: 'sign',
  signin: 'sign',
  connect: 'sign',
  log: 'sign',
  dang: 'sign',
  nhap: 'sign',
  ket: 'sign',
  noi: 'sign',
  register: 'add',
  registering: 'add',
  change: 'update',
  changes: 'update',
  changed: 'update',
  changing: 'update',
  update: 'update',
  updates: 'update',
  updated: 'update',
  updating: 'update',
  modify: 'correct',
  modified: 'correct',
  khoi: 'restore',
  phuc: 'restore',
  edit: 'correct',
  editing: 'correct',
  corrected: 'correct',
  switch: 'choose',
  switching: 'choose',
  select: 'choose',
  selected: 'choose',
  syncing: 'sync',
  synced: 'sync',
  verification: 'verify',
  verified: 'verify',
  photos: 'photo',
  pictures: 'photo',
  images: 'photo',
  expired: 'expire',
  expiring: 'expire',
  expires: 'expire',
  expiry: 'expire',
  image: 'photo',
  upload: 'add',
  uploading: 'add',
  dapp: 'openwarranty',
  restoring: 'restore',
  restored: 'restore',
  exporting: 'export',
  exported: 'export',
}

/** Basic English aliases plus accent folding keep UI terminology aligned with the Docs corpus. */
export function tokens(s: string): string[] {
  const normalized = normalize(s)
  const vietnameseWalletPhrase = /(?:ket noi vi|vi (?:google|evm|metamask)|vi cua ban)/.test(normalized)
  const vietnameseEncryptionPhrase = normalized.includes('ma hoa')
  return normalized
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 1 && !STOP.has(word))
    .map((word) => vietnameseEncryptionPhrase && (word === 'ma' || word === 'hoa') ? 'encrypted' : word === 'vi' && vietnameseWalletPhrase ? 'wallet' : ALIASES[word] ?? word)
}

const idfCache = new Map<string, Map<string, number>>()

/** Rare terms weigh more than words that appear in every section. */
function idfFor(lang: 'en' | 'vi'): Map<string, number> {
  const hit = idfCache.get(lang)
  if (hit) return hit
  const chunks = chunksFor(lang)
  const df = new Map<string, number>()
  for (const chunk of chunks) {
    for (const word of new Set([...tokens(chunk.text), ...tokens(chunk.title)])) df.set(word, (df.get(word) ?? 0) + 1)
  }
  const idf = new Map<string, number>()
  for (const [word, count] of df) idf.set(word, Math.log(1 + chunks.length / count))
  idfCache.set(lang, idf)
  return idf
}

/** Topics that are explicitly outside the OpenWarranty DApp, including mixed prompts that mention DApp keywords. */
export function isClearlyExternal(question: string): boolean {
  const queryTerms = [...new Set(tokens(question))]
  const normalizedQuestion = normalize(question)
  const normalizedTerms = queryTerms.join(' ')
  return queryTerms.some((word) => EXTERNAL_SUBJECTS.has(word)) ||
    EXTERNAL_PHRASES.some((phrase) => normalizedQuestion.includes(phrase) || normalizedTerms.includes(phrase))
}

/**
 * Retrieve app-Docs passages and apply a scope gate. A generic mention of Arc, wallet or product alone is not enough:
 * multi-term questions need multiple matches and adequate weighted coverage. This runs before any model request.
 */
export function retrieve(question: string, lang: 'en' | 'vi', limit = 3): Retrieval {
  const queryTerms = [...new Set(tokens(question))]
  const clearlyExternal = isClearlyExternal(question)
  if (queryTerms.length === 0 || clearlyExternal) {
    return { chunks: [], coverage: 0, matchedTerms: [], queryTerms, inScope: false }
  }

  const chunks = chunksFor(lang)
  const idf = idfFor(lang)
  const queryWeight = queryTerms.reduce((sum, word) => sum + (idf.get(word) ?? 1), 0)
  const scored = chunks.map((chunk) => {
    const body = new Set(tokens(chunk.text))
    const title = new Set(tokens(chunk.title))
    const matched = queryTerms.filter((word) => body.has(word) || title.has(word))
    const score = matched.reduce((sum, word) => sum + (idf.get(word) ?? 1) * (title.has(word) ? 1.5 : 1), 0)
      / Math.sqrt(1 + body.size / 60)
    return { chunk, score, matched }
  }).sort((a, b) => b.score - a.score)

  const floor = Math.max(0.4, (scored[0]?.score ?? 0) * 0.42)
  const selected = scored.filter((item) => item.score >= floor).slice(0, Math.max(1, limit))
  const matchedTerms = [...new Set(selected.flatMap((item) => item.matched))]
  const coverage = matchedTerms.reduce((sum, word) => sum + (idf.get(word) ?? 1), 0) / Math.max(queryWeight, 1)
  const singleTermIsSpecific = queryTerms.length === 1 && STRONG_SCOPE_TERMS.has(queryTerms[0])
  const hasEnoughEvidence = matchedTerms.length >= 2 && coverage >= 0.38 && (selected[0]?.score ?? 0) >= 0.4
  const inScope = Boolean(selected.length && (singleTermIsSpecific || hasEnoughEvidence))

  return {
    chunks: inScope ? selected.map((item) => item.chunk) : [],
    coverage,
    matchedTerms,
    queryTerms,
    inScope,
  }
}

/** Compatibility helper: return only evidence-backed passages. */
export function search(question: string, lang: 'en' | 'vi', limit = 3): Chunk[] {
  return retrieve(question, lang, limit).chunks
}
