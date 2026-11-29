import { useState } from 'react'
import { toast } from 'sonner'
import { useT } from '@/i18n'
import { EvidenceBadge, WarrantyBadge } from '@/components/Badges'
import { TextAreaField, TextField } from '@/components/Field'
import { formatDate } from '@/lib/format'
import { updateWarranty } from '@/lib/records'
import { useRecords } from '@/lib/useRecords'
import type { Product } from '@/lib/types'
import { addMonths, warrantyStatus } from '@/lib/warranty'

export default function WarrantyTab({ product }: { product: Product }) {
  const { t, lang } = useT()
  const { updateProduct, log } = useRecords()
  const w = product.warranty
  const [editing, setEditing] = useState(!w)
  const [provider, setProvider] = useState(w?.provider ?? '')
  const [type, setType] = useState(w?.type ?? '')
  const [start, setStart] = useState(w?.start ?? product.purchase?.date ?? '')
  const [end, setEnd] = useState(w?.end ?? '')
  const [months, setMonths] = useState('')
  const [terms, setTerms] = useState(w?.terms ?? '')
  const status = warrantyStatus(product)

  const save = () => {
    if (!end) return
    updateProduct(product.id, (p) => updateWarranty(p, { provider: provider.trim(), type: type.trim(), start, end, terms: terms.trim() }))
    log({ kind: 'warranty_saved', productId: product.id, productName: product.core.name, eventType: w ? 'WARRANTY_UPDATED' : 'WARRANTY_CREATED', detail: end })
    setEditing(false)
    toast.success(t('warrantyUpdated'))
  }

  return (
    <div className="space-y-5">
      {w && !editing && (
        <section className="card space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold">{t('warrantyTitle')}</h2>
            <div className="flex flex-wrap gap-2">
              <WarrantyBadge kind={status.kind} daysLeft={status.daysLeft} />
              <EvidenceBadge level={w.evidence} />
            </div>
          </div>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="label">{t('fWProvider')}</dt>
              <dd>{w.provider || '—'}</dd>
            </div>
            <div>
              <dt className="label">{t('fWType')}</dt>
              <dd>{w.type || '—'}</dd>
            </div>
            <div>
              <dt className="label">{t('fWStart')}</dt>
              <dd>{formatDate(w.start, lang)}</dd>
            </div>
            <div>
              <dt className="label">{t('fWEnd')}</dt>
              <dd>{formatDate(w.end, lang)}</dd>
            </div>
          </dl>
          {w.terms && <p className="whitespace-pre-wrap text-sm text-ink-soft">{w.terms}</p>}
          <button className="btn-ghost" onClick={() => setEditing(true)} disabled={product.archived}>
            {t('editWarranty')}
          </button>
        </section>
      )}

      {editing && (
        <section className="card space-y-4 p-5">
          <h2 className="font-display text-lg font-semibold">{w ? t('editWarranty') : t('addWarranty')}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={t('fWProvider')} value={provider} onChange={setProvider} />
            <TextField label={t('fWType')} value={type} onChange={setType} />
            <TextField
              label={t('fWStart')}
              type="date"
              value={start}
              onChange={(v) => {
                setStart(v)
                if (v && Number(months) > 0) setEnd(addMonths(v, Number(months)))
              }}
            />
            <TextField
              label={t('fWMonths')}
              value={months}
              inputMode="decimal"
              onChange={(v) => {
                setMonths(v)
                if (start && Number(v) > 0) setEnd(addMonths(start, Number(v)))
              }}
            />
            <TextField label={t('fWEnd')} type="date" value={end} onChange={setEnd} required />
          </div>
          <TextAreaField label={t('fWTerms')} value={terms} onChange={setTerms} />
          <div className="flex gap-2">
            <button className="btn-primary" onClick={save} disabled={!end}>
              {t('save')}
            </button>
            {w && (
              <button className="btn-ghost" onClick={() => setEditing(false)}>
                {t('cancel')}
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
