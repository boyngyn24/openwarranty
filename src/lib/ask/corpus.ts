import { docsEn } from '@/docs/en'
import { docsVi } from '@/docs/vi'
import type { DocBlock, DocSection } from '@/docs/types'

export interface Chunk {
  /** id of the docs section, used for the "read more" link */
  section: string
  title: string
  text: string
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

/** Splits every docs section into paragraphs-sized pieces the assistant can quote or send as context. */
function build(sections: DocSection[]): Chunk[] {
  const out: Chunk[] = []
  for (const s of sections) {
    let buffer = ''
    const flush = () => {
      if (buffer.trim()) out.push({ section: s.id, title: s.title, text: buffer.trim() })
      buffer = ''
    }
    for (const b of s.blocks) {
      const text = blockText(b)
      if (!text) continue
      if (b.type === 'h3') flush()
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
  'a an the is are was be to of in on for and or it this that what how do does can i my me you your with about where when why which who va la cua cho toi ban co khong nhu the nao gi nay do duoc se trong tren voi mot cac nhung'.split(' '),
)

/** Lower-case, strip accents (including the Vietnamese d with stroke) so Vietnamese questions match without diacritics. */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
}

export function tokens(s: string): string[] {
  return normalize(s)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
}

const idfCache = new Map<string, Map<string, number>>()

/** Rare words weigh more than words that appear in every section ("data", "the"), so the right passage wins. */
function idfFor(lang: 'en' | 'vi'): Map<string, number> {
  const hit = idfCache.get(lang)
  if (hit) return hit
  const chunks = chunksFor(lang)
  const df = new Map<string, number>()
  for (const c of chunks) for (const w of new Set([...tokens(c.text), ...tokens(c.title)])) df.set(w, (df.get(w) ?? 0) + 1)
  const idf = new Map<string, number>()
  for (const [w, n] of df) idf.set(w, Math.log(1 + chunks.length / n))
  idfCache.set(lang, idf)
  return idf
}

/** Best matching chunks for a question: IDF-weighted keyword overlap, with a bonus when the section title matches. */
export function search(question: string, lang: 'en' | 'vi', limit = 3): Chunk[] {
  const q = [...new Set(tokens(question))]
  if (q.length === 0) return []
  const idf = idfFor(lang)
  const scored = chunksFor(lang).map((c) => {
    const body = new Set(tokens(c.text))
    const title = new Set(tokens(c.title))
    let score = 0
    for (const w of q) {
      const weight = idf.get(w) ?? 0
      if (body.has(w)) score += weight
      if (title.has(w)) score += weight * 1.2
    }
    return { c, score: score / Math.sqrt(1 + body.size / 60) }
  })
  const top = scored.sort((a, b) => b.score - a.score)
  const floor = Math.max(1.2, (top[0]?.score ?? 0) * 0.45)
  return top.filter((x) => x.score >= floor).slice(0, limit).map((x) => x.c)
}
