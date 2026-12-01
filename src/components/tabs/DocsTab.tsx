import { useState } from 'react'
import { toast } from 'sonner'
import { FileText } from 'lucide-react'
import { useT } from '@/i18n'
import { FilePicker, SelectField } from '@/components/Field'
import Modal from '@/components/Modal'
import { DocImage } from '@/components/ProductPhoto'
import { formatDateTime, shortHex } from '@/lib/format'
import { commitImages } from '@/lib/images'
import { addDocuments } from '@/lib/records'
import { useRecords } from '@/lib/useRecords'
import { DOC_KINDS, type DocKind, type DocumentMeta, type Product } from '@/lib/types'

export default function DocsTab({ product }: { product: Product }) {
  const { t, tx, lang } = useT()
  const { updateProduct, log, address } = useRecords()
  const [kind, setKind] = useState<DocKind>('photo')
  const [docs, setDocs] = useState<DocumentMeta[]>([])
  const [viewing, setViewing] = useState<DocumentMeta | null>(null)

  const save = () => {
    if (!docs.length) return
    updateProduct(product.id, (p) => addDocuments(p, docs))
    if (address) {
      commitImages(
        address,
        docs.filter((d) => d.hasImage).map((d) => d.id),
      ).catch(() => toast.error(t('imgSaveFailed')))
    }
    log({ kind: 'document_added', productId: product.id, productName: product.core.name, eventType: 'DOCUMENT_ADDED', detail: docs.map((d) => d.name).join(', ') })
    setDocs([])
    toast.success(t('docAdded'))
  }

  const photos = product.documents.filter((d) => d.hasImage)

  return (
    <div className="space-y-5">
      <section className="card space-y-4 p-5">
        <h2 className="font-display text-lg font-semibold">{t('docAdd')}</h2>
        <SelectField label={t('docKind')} value={kind} onChange={(v) => setKind(v as DocKind)} options={DOC_KINDS.map((k) => ({ value: k, label: tx(`dk_${k}`) }))} />
        <FilePicker key={kind} label={t('docAdd')} kind={kind} docs={docs} onChange={setDocs} accept={kind === 'photo' ? 'image/*' : undefined} />
        <p className="text-xs text-ink-mute">{t('imgHint')}</p>
        <button className="btn-primary" onClick={save} disabled={!docs.length || product.archived}>
          {t('save')}
        </button>
      </section>

      {photos.length > 0 && (
        <section className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {photos.map((d) => (
            <button key={d.id} type="button" onClick={() => setViewing(d)} aria-label={`${t('imgOpen')}: ${d.name}`} className="group relative aspect-square overflow-hidden rounded-lg ring-1 ring-line">
              <DocImage docId={d.id} which="thumb" alt={d.name} className="h-full w-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 truncate bg-ink/60 px-2 py-1 text-left text-[11px] text-white">{tx(`dk_${d.kind}`)}</span>
            </button>
          ))}
        </section>
      )}

      {product.documents.length === 0 ? (
        <p className="text-sm text-ink-soft">{t('docEmpty')}</p>
      ) : (
        <ul className="space-y-2">
          {product.documents.map((d) => (
            <li key={d.id} className="card flex items-start gap-3 p-4">
              {d.hasImage ? (
                <button type="button" onClick={() => setViewing(d)} aria-label={`${t('imgOpen')}: ${d.name}`} className="shrink-0 overflow-hidden rounded-lg ring-1 ring-line">
                  <DocImage docId={d.id} which="thumb" alt="" className="h-12 w-12 object-cover" />
                </button>
              ) : (
                <FileText size={20} className="mt-0.5 shrink-0 text-ink-mute" />
              )}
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

      {viewing && (
        <Modal title={viewing.name} onClose={() => setViewing(null)}>
          <DocImage docId={viewing.id} which="full" alt={viewing.name} className="max-h-[70dvh] w-full rounded-lg object-contain" />
        </Modal>
      )}
    </div>
  )
}
