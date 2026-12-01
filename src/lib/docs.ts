import { sha256File } from '@/lib/commitment'
import { holdPending, processImage } from '@/lib/images'
import { uuid } from '@/lib/records'
import type { DocKind, DocumentMeta } from '@/lib/types'

/** The most images one form accepts at a time. */
export const MAX_PICK = 8

/**
 * Turns a picked file into a document record. The record keeps the name, size and SHA-256 of the
 * original. For images, a resized copy is held until the form is saved, then kept on this device.
 */
export async function fileToDoc(file: File, kind: DocKind): Promise<{ doc: DocumentMeta; imageFailed: boolean }> {
  const doc: DocumentMeta = {
    id: uuid(),
    name: file.name,
    size: file.size,
    mimeType: file.type || 'application/octet-stream',
    sha256: await sha256File(file),
    kind,
    addedAt: Date.now(),
  }
  let imageFailed = false
  if (file.type.startsWith('image/')) {
    try {
      holdPending(doc.id, await processImage(file))
      doc.hasImage = true
    } catch {
      imageFailed = true
    }
  }
  return { doc, imageFailed }
}
