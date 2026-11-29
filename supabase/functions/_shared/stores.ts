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

export interface Stores {
  shares: ShareStore
  backups: BackupStore
  limiter: RateLimiter
}

export const ID_ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function newShareId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(10))
  return Array.from(bytes, (b) => ID_ALPHABET[b % ID_ALPHABET.length]).join('')
}
