import { decodePassport } from './passport'
import { loadShortShare } from './shortlink'

/** Works out where a pasted passport link points: a short link (/p/id#key) or a full one (/passport#data). */
function parseLink(input: string): { kind: 'short'; id: string; key: string } | { kind: 'long'; data: string } | null {
  const v = input.trim()
  if (!v) return null
  let path = ''
  let hash = ''
  try {
    const u = new URL(v, 'https://openwarranty.invalid')
    path = u.pathname
    hash = u.hash.replace(/^#/, '')
  } catch {
    hash = v.replace(/^#/, '')
  }
  const m = path.match(/^\/p\/([A-Za-z0-9]{4,32})\/?$/)
  if (m && hash) return { kind: 'short', id: m[1], key: hash }
  if (hash) return { kind: 'long', data: hash }
  return null
}

/**
 * Checks a pasted passport link and returns the app route that opens it. Throws when the link is not a valid
 * passport (wrong shape, wrong key, expired or unreachable).
 */
export async function resolvePassportLink(input: string): Promise<string> {
  const target = parseLink(input)
  if (!target) throw new Error('not a passport link')
  if (target.kind === 'short') {
    await loadShortShare(target.id, target.key)
    return `/p/${target.id}#${target.key}`
  }
  await decodePassport(target.data)
  return `/passport#${target.data}`
}
