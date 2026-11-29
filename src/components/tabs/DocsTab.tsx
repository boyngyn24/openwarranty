import { useState } from 'react'
import { toast } from 'sonner'
import { FileText } from 'lucide-react'
import { useT } from '@/i18n'
import { FilePicker, SelectField } from '@/components/Field'
import { formatDateTime, shortHex } from '@/lib/format'
import { addDocuments } from '@/lib/records'
import { useRecords } from '@/lib/useRecords'
import { DOC_KINDS, type DocKind, type DocumentMeta, type Product } from '@/lib/types'

export default function DocsTab({ product }: { product: Product }) {
  const { t, tx, lang } = useT()
  const { updateProduct, log } = useRecords()
  const [kind, setKind] = useState<DocKind>('receipt')
  const [docs, setDocs] = useState<DocumentMeta[]>([])

  const save = () => {
    if (!docs.length) return
    updateProduct(product.id, (p) => addDocuments(p, docs))
    log({ kind: 'document_added', productId: product.id, productName: product.core.name, eventType: 'DOCUMENT_ADDED', detail: docs.map((d) => d.name).join(', ') })
    setDocs([])
    toast.success(t('docAdded'))
  }

  return (
    <div className="space-y-5">
      <section className="card space-y-4 p-5">
        <h2 className="font-display text-lg font-semibold">{t('docAdd')}</h2>
        <SelectField label={t('docKind')} value={kind} onChange={(v) => setKind(v as DocKind)} options={DOC_KINDS.map((k) => ({ value: k, label: tx(`dk_${k}`) }))} />
        <FilePicker key={kind} label={t('docAdd')} kind={kind} docs={docs} onChange={setDocs} />
        <button className="btn-primary" onClick={save} disabled={!docs.length || product.archived}>
          {t('save')}
        </button>
      </section>

      {product.documents.length === 0 ? (
        <p className="text-sm text-ink-soft">{t('docEmpty')}</p>
      ) : (
        <ul className="space-y-2">
          {product.documents.map((d) => (
            <li key={d.id} className="card flex items-start gap-3 p-4">
              <FileText size={20} className="mt-0.5 shrink-0 text-ink-mute" />
              <div className="min-w-0">
                <div className="truncate font-semibold">{d.name}</div>
                <div className="text-xs text-ink-soft">
                  {tx(`dk_${d.kind}`)} · {(d.size / 1024).toFixed(1)} KB · {formatDateTime(d.addedAt, lang)}
                </div>
                <div className="mt-1 font-mono text-[11px] text-ink-mute">
                  {t('docHash')}: {shortHex(`0x${d.sha256}`, 10, 8)}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
