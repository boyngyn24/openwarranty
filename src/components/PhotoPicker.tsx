import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Camera, X } from 'lucide-react'
import { useT } from '@/i18n'
import { fileToDoc, MAX_PICK } from '@/lib/docs'
import { dropPending } from '@/lib/images'
import type { DocumentMeta } from '@/lib/types'
import { DocImage } from './ProductPhoto'

/** Real photos of the device. The first one becomes the cover. They stay on this device. */
export default function PhotoPicker({ docs, onChange }: { docs: DocumentMeta[]; onChange: (docs: DocumentMeta[]) => void }) {
  const { t } = useT()
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    try {
      const added: DocumentMeta[] = []
      let failed = 0
      for (const f of Array.from(files).slice(0, MAX_PICK - docs.length)) {
        if (!f.type.startsWith('image/')) {
          failed += 1
          continue
        }
        const r = await fileToDoc(f, 'photo')
        if (r.imageFailed) failed += 1
        else added.push(r.doc)
      }
      if (failed) toast.error(t('imgUnsupported'))
      if (added.length) onChange([...docs, ...added])
    } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }

  return (
    <div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {docs.map((d, i) => (
          <div key={d.id} className="relative aspect-square overflow-hidden rounded-lg ring-1 ring-line">
            <DocImage docId={d.id} which="thumb" alt={d.name} className="h-full w-full object-cover" />
            {i === 0 && <span className="absolute bottom-1 left-1 rounded bg-ink/70 px-1.5 py-0.5 text-[11px] font-semibold text-white">{t('imgCover')}</span>}
            <button
              type="button"
              aria-label={t('imgRemove')}
              className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-surface/90 text-ink shadow-sm hover:bg-surface"
              onClick={() => {
                dropPending(d.id)
                onChange(docs.filter((x) => x.id !== d.id))
              }}
            >
              <X size={14} />
            </button>
          </div>
        ))}
        {docs.length < MAX_PICK && (
          <button
            type="button"
            onClick={() => ref.current?.click()}
            disabled={busy}
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-ink-mute/50 text-sm font-medium text-ink-soft hover:border-navy hover:text-navy disabled:opacity-50"
          >
            <Camera size={20} />
            {busy ? t('loading') : t('imgAdd')}
          </button>
        )}
      </div>
      <input ref={ref} type="file" accept="image/*" multiple className="hidden" onChange={(e) => void pick(e.target.files)} />
      <p className="mt-2 text-xs text-ink-mute">{t('imgHint')}</p>
    </div>
  )
}
