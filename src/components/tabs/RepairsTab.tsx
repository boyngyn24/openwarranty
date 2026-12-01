import { useState } from 'react'
import { toast } from 'sonner'
import { Wrench } from 'lucide-react'
import { useT } from '@/i18n'
import { EvidenceBadge } from '@/components/Badges'
import { FilePicker, SelectField, TextField } from '@/components/Field'
import { commitImages } from '@/lib/images'
import { formatDate, formatMoney } from '@/lib/format'
import { addRepair } from '@/lib/records'
import { useRecords } from '@/lib/useRecords'
import type { DocumentMeta, Product } from '@/lib/types'
import { toDateInput } from '@/lib/warranty'

export default function RepairsTab({ product }: { product: Product }) {
  const { t, lang } = useT()
  const { updateProduct, log, address } = useRecords()
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState(() => toDateInput(Date.now()))
  const [provider, setProvider] = useState('')
  const [issue, setIssue] = useState('')
  const [result, setResult] = useState('')
  const [cost, setCost] = useState('')
  const [currency, setCurrency] = useState(product.purchase?.currency ?? 'VND')
  const [docs, setDocs] = useState<DocumentMeta[]>([])

  const save = () => {
    if (!issue.trim()) return
    updateProduct(product.id, (p) =>
      addRepair(p, { date, provider: provider.trim(), issue: issue.trim(), result: result.trim(), cost: cost.trim(), currency, documents: docs }),
    )
    log({ kind: 'repair_added', productId: product.id, productName: product.core.name, eventType: 'REPAIR_RECORDED', detail: issue.trim() })
    if (address) {
      commitImages(
        address,
        docs.filter((d) => d.hasImage).map((d) => d.id),
      ).catch(() => toast.error(t('imgSaveFailed')))
    }
    setOpen(false)
    setIssue('')
    setResult('')
    setCost('')
    setProvider('')
    setDocs([])
    toast.success(t('rpSaved'))
  }

  return (
    <div className="space-y-5">
      {!open && (
        <button className="btn-primary" onClick={() => setOpen(true)} disabled={product.archived}>
          <Wrench size={16} /> {t('rpAdd')}
        </button>
      )}
      {open && (
        <section className="card space-y-4 p-5">
          <h2 className="font-display text-lg font-semibold">{t('rpAdd')}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={t('rpDate')} type="date" value={date} onChange={setDate} />
            <TextField label={t('rpProvider')} value={provider} onChange={setProvider} />
            <TextField label={t('rpIssue')} value={issue} onChange={setIssue} required />
            <TextField label={t('rpResult')} value={result} onChange={setResult} />
            <TextField label={t('rpCost')} value={cost} onChange={setCost} inputMode="decimal" />
            <SelectField label={t('fCurrency')} value={currency} onChange={setCurrency} options={['VND', 'USD', 'EUR'].map((c) => ({ value: c, label: c }))} />
          </div>
          <FilePicker label={t('rpFile')} kind="repair_invoice" docs={docs} onChange={setDocs} />
          <div className="flex gap-2">
            <button className="btn-primary" onClick={save} disabled={!issue.trim()}>
              {t('save')}
            </button>
            <button className="btn-ghost" onClick={() => setOpen(false)}>
              {t('cancel')}
            </button>
          </div>
        </section>
      )}

      {product.repairs.length === 0 ? (
        <p className="text-sm text-ink-soft">{t('rpEmpty')}</p>
      ) : (
        <ul className="space-y-3">
          {[...product.repairs].reverse().map((r) => (
            <li key={r.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-display font-semibold">{r.issue}</div>
                  <div className="text-sm text-ink-soft">
                    {formatDate(r.date, lang)}
                    {r.provider ? ` · ${r.provider}` : ''}
                  </div>
                </div>
                <EvidenceBadge level={r.evidence} />
              </div>
              {(r.result || r.cost) && (
                <p className="mt-2 text-sm text-ink-soft">
                  {r.result}
                  {r.result && r.cost ? ' · ' : ''}
                  {r.cost ? formatMoney(r.cost, r.currency, lang) : ''}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
