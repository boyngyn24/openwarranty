/**
 * Batched localStorage writes. Every record change used to serialise the whole wallet to JSON on the spot; a burst
 * of changes (anchoring several events, importing samples) now costs one write. The in-memory copy is always current,
 * and anything still waiting is written when the tab is hidden or closed.
 */
const DELAY_MS = 250
const pending = new Map<string, () => string>()
let timer: ReturnType<typeof setTimeout> | undefined

export function flushPersist(): void {
  if (timer !== undefined) clearTimeout(timer)
  timer = undefined
  for (const [key, serialize] of pending) {
    try {
      localStorage.setItem(key, serialize())
    } catch {
      // storage full or unavailable: the in-memory copy still serves this visit
    }
  }
  pending.clear()
}

export function persistSoon(key: string, serialize: () => string): void {
  pending.set(key, serialize)
  timer ??= setTimeout(flushPersist, DELAY_MS)
}

/** True while a write for this key has not reached storage yet. */
export const hasPending = (key: string): boolean => pending.has(key)

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushPersist)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPersist()
  })
}
