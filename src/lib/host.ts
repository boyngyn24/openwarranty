/**
 * Anti-phishing: tells the app when it is being served from an address that is not the official one, for example a
 * look-alike domain that copied the page. The official address comes from VITE_PUBLIC_APP_URL; without it nothing is flagged.
 * The Arc Studio preview (a frame) and localhost are never flagged.
 */
const OFFICIAL = (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined)?.trim().replace(/\/+$/, '') || undefined

export const officialOrigin = (): string | undefined => OFFICIAL

export function isUnofficialHost(): boolean {
  if (!OFFICIAL || typeof window === 'undefined') return false
  if (window.self !== window.top) return false
  const host = window.location.hostname
  if (host === 'localhost' || host === '127.0.0.1') return false
  try {
    return new URL(OFFICIAL).hostname !== host
  } catch {
    return false
  }
}
