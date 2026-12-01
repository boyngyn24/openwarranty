import { useEffect, useState, useSyncExternalStore } from 'react'

/*
 * Photos stay on this device. The browser keeps a resized copy in IndexedDB; the record itself only
 * stores the file name, size and SHA-256 of the original, exactly like every other document.
 */

const DB_NAME = 'openwarranty-images'
const STORE = 'images'
const FULL_EDGE = 1280
const THUMB_EDGE = 360

export interface StoredImage {
  full: Blob
  thumb: Blob
}

/** Bumped whenever photos arrive from the server, so thumbnails that were empty draw themselves. */
let version = 0
const versionListeners = new Set<() => void>()
const bump = () => {
  version += 1
  versionListeners.forEach((l) => l())
}
const subscribeVersion = (cb: () => void) => {
  versionListeners.add(cb)
  return () => {
    versionListeners.delete(cb)
  }
}

const keyOf = (address: string, docId: string) => `${address.toLowerCase()}:${docId}`

/** Images picked in a form that has not been saved yet. They move to IndexedDB when the record is saved. */
const pending = new Map<string, StoredImage>()

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('indexedDB'))
  })
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode)
    const r = run(t.objectStore(STORE))
    t.oncomplete = () => {
      db.close()
      resolve(r.result)
    }
    t.onerror = () => {
      db.close()
      reject(t.error ?? new Error('indexedDB'))
    }
  })
}

function scale(bmp: ImageBitmap, edge: number): { w: number; h: number } {
  const k = Math.min(1, edge / Math.max(bmp.width, bmp.height))
  return { w: Math.max(1, Math.round(bmp.width * k)), h: Math.max(1, Math.round(bmp.height * k)) }
}

async function toJpeg(bmp: ImageBitmap, edge: number, quality: number): Promise<Blob> {
  const { w, h } = scale(bmp, edge)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(bmp, 0, 0, w, h)
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/jpeg', quality))
}

/** Reads a picked image, fixes its orientation and makes a full-size and a thumbnail copy. Throws for formats the browser cannot decode. */
export async function processImage(file: File): Promise<StoredImage> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    return { full: await toJpeg(bmp, FULL_EDGE, 0.85), thumb: await toJpeg(bmp, THUMB_EDGE, 0.8) }
  } finally {
    bmp.close()
  }
}

export function holdPending(docId: string, image: StoredImage): void {
  pending.set(docId, image)
}

export function dropPending(docId: string): void {
  pending.delete(docId)
}

/** Moves the pending images of these documents into IndexedDB under this wallet address. */
export async function commitImages(address: string, docIds: string[]): Promise<void> {
  for (const id of docIds) {
    const img = pending.get(id)
    if (!img) continue
    await tx('readwrite', (s) => s.put(img, keyOf(address, id)))
    pending.delete(id)
    bump()
  }
}

export async function getImage(address: string, docId: string): Promise<StoredImage | undefined> {
  const held = pending.get(docId)
  if (held) return held
  if (!address) return undefined
  const found: unknown = await tx<unknown>('readonly', (s) => s.get(keyOf(address, docId)) as IDBRequest<unknown>)
  return found ? (found as StoredImage) : undefined
}

/** Removes every stored photo for this wallet address (used by "reset demo data"). */
export async function deleteImagesFor(address: string): Promise<void> {
  const lo = `${address.toLowerCase()}:`
  await tx('readwrite', (s) => s.delete(IDBKeyRange.bound(lo, `${lo}\uffff`)))
}

/** An object URL for a stored photo, or null while it loads or when there is none. */
export function useImageUrl(address: string | undefined, docId: string | undefined, which: 'thumb' | 'full'): string | null {
  const [url, setUrl] = useState<string | null>(null)
  const seen = useSyncExternalStore(subscribeVersion, () => version, () => 0)
  useEffect(() => {
    if (!docId) return
    let alive = true
    let made: string | null = null
    getImage(address ?? '', docId)
      .then((img) => {
        if (!alive || !img) return
        made = URL.createObjectURL(img[which])
        setUrl(made)
      })
      .catch(() => undefined)
    return () => {
      alive = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [address, docId, which, seen])
  return docId ? url : null
}

/** Document ids that have a photo stored on this device for this wallet. */
export async function listLocalIds(address: string): Promise<string[]> {
  const lo = `${address.toLowerCase()}:`
  const keys: unknown = await tx<unknown>('readonly', (s) => s.getAllKeys(IDBKeyRange.bound(lo, `${lo}\uffff`)) as IDBRequest<unknown>)
  return (Array.isArray(keys) ? (keys as string[]) : []).map((k) => k.slice(lo.length))
}

/** Stores a downloaded full-size photo and makes its thumbnail again. */
export async function storeFull(address: string, docId: string, full: Blob): Promise<void> {
  const bmp = await createImageBitmap(full)
  try {
    const thumb = await toJpeg(bmp, THUMB_EDGE, 0.8)
    await tx('readwrite', (s) => s.put({ full, thumb } satisfies StoredImage, keyOf(address, docId)))
    bump()
  } finally {
    bmp.close()
  }
}

/** The full-size copy of a stored photo (or one still held from a form), if there is one. */
export async function readFullImage(address: string, docId: string): Promise<Blob | undefined> {
  return (await getImage(address, docId))?.full
}
