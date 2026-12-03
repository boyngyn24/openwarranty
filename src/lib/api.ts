/**
 * Base URL of the backend (share links, Circle sign-in, backups, encrypted media and Ask AI).
 * Locally Vite proxies /api to the dev server. In production set VITE_API_BASE to the Supabase Edge Function,
 * for example https://<project>.supabase.co/functions/v1/api
 */
const raw = (import.meta.env.VITE_API_BASE as string | undefined)?.trim()

export const API_BASE = (raw && raw.length > 0 ? raw : '/api').replace(/\/$/, '')

export const apiUrl = (path: string): string => `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`
