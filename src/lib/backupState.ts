import { useSyncExternalStore } from 'react'
import { logActivity, onActivityChange, readActivity, replaceActivity } from './activity'
import {
  BackupError,
  decryptWithKey,
  decryptWithPassphrase,
  deleteRemote,
  encryptPayload,
  getRemote,
  newUnlocked,
  openSession,
  putRemote,
  type BackupPayload,
  type BackupSession,
  type RemoteBackup,
  type Unlocked,
} from './backup'
import { getCircleUserToken } from './circleSession'
import { deleteAllRemote, MediaError, syncPhotos, type MediaErrorKind } from './media'
import { mergeActivity, mergeProducts, type MergeSummary } from './merge'
import { onWalletChange, readWallet, replaceWallet } from './store'

export type BackupHow = { kind: 'evm'; sign: (message: string) => Promise<string> } | { kind: 'circle' }
export interface BackupCtx {
  address: string
  how: BackupHow
}

export interface PhotoSync {
  phase: 'idle' | 'syncing' | 'done' | 'error'
  done: number
  total: number
  failed: number
  /** photos the records mention that exist neither on this device nor on the server */
  missing: number
  problem?: MediaErrorKind | 'needsSign'
  lastAt?: number
}

export interface BackupState {
  address?: string
  phase: 'locked' | 'working' | 'ready'
  status: 'idle' | 'saving' | 'saved' | 'dirty' | 'conflict' | 'needsSign' | 'error'
  /** revision we last saw on the server (0 = none) */
  remoteRev: number
  /**
   * false right after unlocking an existing backup, until the user restores it or chooses to overwrite it.
   * Nothing is saved automatically while false, so a fresh device cannot wipe a good backup.
   */
  synced: boolean
  /** revision reported by the server when a save collided */
  serverRev?: number
  lastSavedAt?: number
  error?: BackupError['kind']
  auto: boolean
  photos: PhotoSync
}

const NO_PHOTOS: PhotoSync = { phase: 'idle', done: 0, total: 0, failed: 0, missing: 0 }
const INITIAL: BackupState = { phase: 'locked', status: 'idle', remoteRev: 0, auto: false, synced: true, photos: NO_PHOTOS }
let state: BackupState = INITIAL
const listeners = new Set<() => void>()

function set(patch: Partial<BackupState>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

// secrets that must never leave memory
let unlocked: Unlocked | undefined
let session: BackupSession | undefined
let ctx: BackupCtx | undefined
let applying = false
let photosRunning = false
let timer: ReturnType<typeof setTimeout> | undefined
let unsubs: (() => void)[] = []

const autoKey = (a: string) => `openwarranty:backup-auto:${a.toLowerCase()}`
const readAuto = (a: string): boolean => {
  try {
    return localStorage.getItem(autoKey(a)) === '1'
  } catch {
    return false
  }
}

async function getSession(c: BackupCtx, interactive: boolean): Promise<BackupSession> {
  if (session && session.expires - Date.now() > 60_000) return session
  if (c.how.kind === 'evm' && !interactive) throw new BackupError('cancelled')
  session = await openSession(c.address, c.how.kind === 'evm' ? { kind: 'evm', sign: c.how.sign } : { kind: 'circle', userToken: getCircleUserToken() })
  return session
}

function buildPayload(address: string): BackupPayload {
  return { v: 1, savedAt: Date.now(), products: readWallet(address).products, activity: readActivity(address) }
}

function watch(address: string) {
  unsubs.forEach((u) => u())
  const mark = () => {
    if (applying || state.phase !== 'ready') return
    if (state.status !== 'conflict') set({ status: 'dirty' })
    clearTimeout(timer)
    if (state.auto && state.synced) timer = setTimeout(() => void saveNow(false), 5000)
  }
  unsubs = [onWalletChange(mark), onActivityChange(mark)]
  void address
}

/* ---------- actions ---------- */

export type UnlockResult = 'ok' | 'needConfirm'

/** Proves wallet ownership, then opens an existing backup or prepares a new one. */
export async function unlock(c: BackupCtx, passphrase: string, confirm: string): Promise<UnlockResult> {
  set({ phase: 'working', error: undefined })
  try {
    const s = await getSession(c, true)
    const remote = await getRemote(s)
    let u: Unlocked
    let rev = 0
    let when: number | undefined
    if (remote) {
      u = (await decryptWithPassphrase(passphrase, remote.blob)).unlocked
      rev = remote.rev
      when = Date.parse(remote.updatedAt)
    } else {
      if (confirm !== passphrase) {
        set({ phase: 'locked' })
        return 'needConfirm'
      }
      u = await newUnlocked(passphrase)
    }
    unlocked = u
    ctx = c
    set({ address: c.address, phase: 'ready', status: remote ? 'saved' : 'idle', synced: !remote, remoteRev: rev, lastSavedAt: Number.isFinite(when) ? when : undefined, auto: readAuto(c.address), serverRev: undefined })
    watch(c.address)
    void syncPhotosNow(false)
    return 'ok'
  } catch (e) {
    set({ phase: 'locked', error: e instanceof BackupError ? e.kind : 'server' })
    throw e
  }
}

export async function saveNow(interactive = true): Promise<void> {
  if (!unlocked || !ctx || state.phase !== 'ready' || state.status === 'saving' || !state.synced) return
  const c = ctx
  set({ status: 'saving', error: undefined })
  try {
    const s = await getSession(c, interactive)
    const blob = await encryptPayload(unlocked, buildPayload(c.address))
    const rev = await putRemote(s, blob, state.remoteRev)
    set({ status: 'saved', remoteRev: rev, lastSavedAt: Date.now(), serverRev: undefined })
    logActivity(c.address, { kind: 'backup_saved', detail: `rev ${rev}` })
    void syncPhotosNow(false)
  } catch (e) {
    const err = e instanceof BackupError ? e : new BackupError('server')
    if (err.kind === 'conflict') set({ status: 'conflict', serverRev: err.rev })
    else if (err.kind === 'cancelled' && !interactive) set({ status: 'needsSign' })
    else if (err.kind === 'unauthorized') {
      session = undefined
      set({ status: 'error', error: err.kind })
    } else set({ status: 'error', error: err.kind })
    if (interactive) throw err
  }
}

/** After a conflict: keep this device's data and replace the server copy. */
export async function overwrite(): Promise<void> {
  set({ remoteRev: state.serverRev ?? state.remoteRev, synced: true, status: 'dirty' })
  await saveNow(true)
}

export interface RestorePreview {
  remote: RemoteBackup
  payload: BackupPayload
  summary: MergeSummary
  merged: { products: BackupPayload['products']; activity: BackupPayload['activity'] }
}

export async function previewRestore(): Promise<RestorePreview | null> {
  if (!unlocked || !ctx) return null
  const s = await getSession(ctx, true)
  const remote = await getRemote(s)
  if (!remote) return null
  const payload = await decryptWithKey(unlocked, remote.blob)
  const local = readWallet(ctx.address).products
  const { products, summary } = mergeProducts(local, payload.products)
  const act = mergeActivity(readActivity(ctx.address), payload.activity)
  return { remote, payload, summary: { ...summary, addedActivity: act.added }, merged: { products, activity: act.activity } }
}

export function applyRestore(preview: RestorePreview, mode: 'merge' | 'replace'): void {
  if (!ctx) return
  applying = true
  try {
    if (mode === 'merge') {
      replaceWallet(ctx.address, { products: preview.merged.products })
      replaceActivity(ctx.address, preview.merged.activity)
    } else {
      replaceWallet(ctx.address, { products: preview.payload.products })
      replaceActivity(ctx.address, preview.payload.activity)
    }
  } finally {
    applying = false
  }
  logActivity(ctx.address, { kind: 'backup_restored', detail: mode })
  // a merge can hold more than the server copy; the server revision we saw is the one to build on
  set({ synced: true, remoteRev: preview.remote.rev, status: mode === 'merge' ? 'dirty' : 'saved', serverRev: undefined, lastSavedAt: Date.parse(preview.remote.updatedAt) })
  void syncPhotosNow(false)
}

export async function removeBackup(): Promise<void> {
  if (!ctx) return
  const s = await getSession(ctx, true)
  await deleteAllRemote(s).catch(() => undefined)
  await deleteRemote(s)
  set({ remoteRev: 0, synced: true, status: 'idle', lastSavedAt: undefined, serverRev: undefined, photos: NO_PHOTOS })
}

/**
 * Uploads photos that exist only here and downloads photos that exist only on the server.
 * Needs the backup unlocked, because every photo is encrypted with the backup key.
 */
export async function syncPhotosNow(interactive = true): Promise<void> {
  if (!unlocked || !ctx || state.phase !== 'ready' || photosRunning) return
  const c = ctx
  const u = unlocked
  photosRunning = true
  set({ photos: { ...state.photos, phase: 'syncing', done: 0, total: 0, failed: 0, problem: undefined } })
  try {
    const s = await getSession(c, interactive)
    const wanted = readWallet(c.address).products.flatMap((p) => p.documents.filter((d) => d.hasImage).map((d) => d.id))
    const r = await syncPhotos(s, u, c.address, wanted, (done, total) => set({ photos: { ...state.photos, done, total } }))
    set({ photos: { phase: r.failed > 0 ? 'error' : 'done', done: r.uploaded + r.downloaded, total: r.uploaded + r.downloaded + r.failed, failed: r.failed, missing: r.missing, problem: r.problem, lastAt: Date.now() } })
  } catch (e) {
    const needsSign = e instanceof BackupError && e.kind === 'cancelled'
    if (e instanceof MediaError && e.kind === 'unauthorized') session = undefined
    set({ photos: { ...state.photos, phase: 'error', problem: needsSign ? 'needsSign' : e instanceof MediaError ? e.kind : 'server', lastAt: Date.now() } })
  } finally {
    photosRunning = false
  }
}

export function setAuto(on: boolean) {
  if (!state.address) return
  try {
    localStorage.setItem(autoKey(state.address), on ? '1' : '0')
  } catch {
    // storage unavailable: the choice lasts for this session only
  }
  set({ auto: on })
  if (on && state.status === 'dirty' && state.synced) void saveNow(false)
}

/** Wipes the key and session from memory. Called on sign-out, wallet change and from the Lock button. */
export function lockBackup() {
  clearTimeout(timer)
  unsubs.forEach((u) => u())
  unsubs = []
  unlocked = undefined
  session = undefined
  ctx = undefined
  state = INITIAL
  listeners.forEach((l) => l())
}

export const backupAddress = (): string | undefined => state.address
export const getBackupState = (): BackupState => state

export function useBackupState(): BackupState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => {
        listeners.delete(cb)
      }
    },
    () => state,
    () => INITIAL,
  )
}
