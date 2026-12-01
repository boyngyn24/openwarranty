import { useRef, useState, type ReactNode } from 'react'
import { Paperclip, X } from 'lucide-react'
import { useT } from '@/i18n'
import { toast } from 'sonner'
import { fileToDoc } from '@/lib/docs'
import { dropPending } from '@/lib/images'
import type { DocKind, DocumentMeta } from '@/lib/types'
import { DocImage } from './ProductPhoto'

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-ink-mute">{hint}</p>}
    </div>
  )
}

interface TextProps {
  label: string
  value: string
  onChange: (v: string) => void
  type?: string
  hint?: string
  placeholder?: string
  required?: boolean
  inputMode?: 'text' | 'decimal'
}

export function TextField({ label, value, onChange, type = 'text', hint, placeholder, required, inputMode }: TextProps) {
  return (
    <Field label={`${label}${required ? ' *' : ''}`} hint={hint}>
      {/* unslop-anything-ignore placeholder-label */}
      <input
        className="input"
        type={type}
        value={value}
        placeholder={placeholder}
        inputMode={inputMode}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  )
}

export function TextAreaField({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  return (
    <Field label={label} hint={hint}>
      <textarea className="input min-h-[88px] py-2.5" value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  )
}

export function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <Field label={label}>
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  )
}

/** Picks files. The record keeps the name, size and SHA-256; images also keep a resized copy on this device. */
export function FilePicker({
  label,
  kind,
  docs,
  onChange,
  accept,
}: {
  label: string
  kind: DocKind
  docs: DocumentMeta[]
  onChange: (docs: DocumentMeta[]) => void
  accept?: string
}) {
  const { t } = useT()
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    try {
      const added: DocumentMeta[] = []
      let failed = 0
      for (const f of Array.from(files)) {
        const r = await fileToDoc(f, kind)
        if (r.imageFailed) failed += 1
        added.push(r.doc)
      }
      if (failed) toast.error(t('imgUnsupported'))
      onChange([...docs, ...added])
    } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }

  return (
    <Field label={label} hint={t('filesNote')}>
      <input ref={ref} type="file" multiple accept={accept} className="hidden" onChange={(e) => void pick(e.target.files)} />
      <button type="button" className="btn-ghost w-full justify-start" onClick={() => ref.current?.click()} disabled={busy}>
        <Paperclip size={16} /> {busy ? t('loading') : label}
      </button>
      {docs.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {docs.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-2 rounded-lg bg-canvas px-3 py-2 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                {d.hasImage && <DocImage docId={d.id} which="thumb" alt="" className="h-9 w-9 shrink-0 rounded object-cover" />}
                <span className="truncate">{d.name}</span>
              </span>
              <button
                type="button"
                aria-label="remove"
                className="shrink-0 text-ink-mute hover:text-ink"
                onClick={() => {
                  dropPending(d.id)
                  onChange(docs.filter((x) => x.id !== d.id))
                }}
              >
                <X size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Field>
  )
}
