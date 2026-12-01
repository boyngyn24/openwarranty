export interface BackupRecord {
  blob: string
  rev: number
  updatedAt: string
}

export interface ShareStore {
  create(ct: string): Promise<string>
  get(id: string): Promise<string | null>
}

export interface BackupStore {
  get(address: string): Promise<BackupRecord | null>
  /** expected = 0 creates the row; otherwise it must equal the stored revision. */
  put(address: string, blob: string, expected: number): Promise<{ ok: boolean; rev: number }>
  del(address: string): Promise<void>
}

export interface RateLimiter {
  /** true when the caller went over `max` hits inside the current window */
  limited(bucket: string, windowSeconds: number, max: number): Promise<boolean>
}

export const MEDIA_MAX_FILE = 700_000 // bytes per encrypted photo (the Edge gateway rejects bodies close to 1 MB)
export const MEDIA_MAX_FILES = 300 // photos per wallet
export const MEDIA_MAX_TOTAL = 50 * 1024 * 1024 // bytes per wallet
export const PUBLIC_MEDIA_MAX = 150_000 // bytes per shared cover photo

export interface MediaStore {
  list(address: string): Promise<{ docId: string; size: number }[]>
  get(address: string, docId: string): Promise<Uint8Array | null>
  /** 'quota' when this wallet would go over its file or size limit. Replacing an existing photo is always allowed. */
  put(address: string, docId: string, bytes: Uint8Array): Promise<'ok' | 'quota'>
  del(address: string, docId: string): Promise<void>
  delAll(address: string): Promise<void>
  publicCreate(bytes: Uint8Array): Promise<string>
  publicGet(id: string): Promise<Uint8Array | null>
}

export interface Stores {
  shares: ShareStore
  backups: BackupStore
  media: MediaStore
  limiter: RateLimiter
}

export const ID_ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function newShareId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(10))
  return Array.from(bytes, (b) => ID_ALPHABET[b % ID_ALPHABET.length]).join('')
}
