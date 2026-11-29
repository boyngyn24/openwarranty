import { useState } from 'react'
import { toast } from 'sonner'
import { Archive, PencilLine } from 'lucide-react'
import { useT } from '@/i18n'
import { SelectField, TextAreaField, TextField } from '@/components/Field'
import { EvidenceBadge } from '@/components/Badges'
import { displayValue, formatDate, formatMoney } from '@/lib/format'
import { archiveProduct, correctRecord, CORRECTABLE_FIELDS, getFieldValue, type CorrectableField } from '@/lib/records'
import { useRecords } from '@/lib/useRecords'
import type { Product } from '@/lib/types'

const REMINDER_OPTIONS = [60, 30, 14, 7, 3, 1]

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-mute">{label}</dt>
      <dd className="break-words text-[15px] text-ink">{children}</dd>
    </div>
  )
}

export default function OverviewTab({ product }: { product: Product }) {
  const { t, tx, lang } = useT()
  const { updateProduct, log } = useRecords()
  const ctx = { productId: product.id, productName: product.core.name }
  const [field, setField] = useState<CorrectableField>('name')
  const [value, setValue] = useState('')
  const [reason, setReason] = useState('')
  const [archiveReason, setArchiveReason] = useState('')

  const toggleDay = (d: number) => {
    const days = product.reminder.days.includes(d) ? product.reminder.days.filter((x) => x !== d) : [...product.reminder.days, d]
    updateProduct(product.id, (p) => ({ ...p, reminder: { ...p.reminder, days: days.sort((a, b) => b - a) } }))
    log({ kind: 'reminder_changed', ...ctx, detail: days.join(', ') })
  }

  const applyCorrection = () => {
    if (!value.trim() || value.trim() === getFieldValue(product, field)) return
    updateProduct(product.id, (p) => correctRecord(p, field, value.trim(), reason.trim()))
    log({ kind: 'record_corrected', ...ctx, eventType: 'RECORD_CORRECTED', detail: field })
    setValue('')
    setReason('')
    toast.success(t('corrDone'))
  }

  const pu = product.purchase
  return (
    <div className="space-y-5">
      <section className="card p-5">
        <h2 className="mb-4 font-display text-lg font-semibold">{t('secProduct')}</h2>
        <dl className="grid gap-4 sm:grid-cols-3">
          <Row label={t('fl_brand')}>{product.core.brand || '—'}</Row>
          <Row label={t('fl_model')}>{product.core.model || '—'}</Row>
          <Row label={t('fl_variant')}>{product.core.variant || '—'}</Row>
          <Row label={t('fl_category')}>{displayValue('category', product.core.category, tx, lang)}</Row>
          <Row label={t('fl_serialSuffix')}>{product.core.serialSuffix || '—'}</Row>
        </dl>
      </section>

      <section className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold">{t('purchaseTitle')}</h2>
          {pu && <EvidenceBadge level={pu.evidence} />}
        </div>
        {pu ? (
          <dl className="grid gap-4 sm:grid-cols-3">
            <Row label={t('fl_purchaseDate')}>{formatDate(pu.date, lang)}</Row>
            <Row label={t('fl_seller')}>{pu.seller || '—'}</Row>
            <Row label={t('fl_price')}>{formatMoney(pu.price, pu.currency, lang)}</Row>
          </dl>
        ) : (
          <p className="text-sm text-ink-soft">{t('noPurchase')}</p>
        )}
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-display text-lg font-semibold">{t('remTitle')}</h2>
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={product.reminder.enabled}
            onChange={(e) => {
              updateProduct(product.id, (p) => ({ ...p, reminder: { ...p.reminder, enabled: e.target.checked } }))
              log({ kind: 'reminder_changed', ...ctx, detail: e.target.checked ? 'on' : 'off' })
            }}
          />
          {t('remEnabled')}
        </label>
        <div>
          <div className="label">{t('remDays')}</div>
          <div className="flex flex-wrap gap-2">
            {REMINDER_OPTIONS.map((d) => (
              <button
                key={d}
                type="button"
                disabled={!product.reminder.enabled}
                onClick={() => toggleDay(d)}
                aria-pressed={product.reminder.days.includes(d)}
                className={`min-h-[40px] rounded-xl px-3.5 text-sm font-semibold tabular-nums transition disabled:opacity-40 ${
                  product.reminder.days.includes(d) ? 'bg-navy text-white' : 'bg-white text-ink-soft ring-1 ring-line'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs text-ink-mute">{t('remNote')}</p>
      </section>

      <section className="card space-y-4 p-5">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <PencilLine size={18} /> {t('corrTitle')}
          </h2>
          <p className="mt-1 text-sm text-ink-soft">{t('corrHelp')}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label={t('corrField')}
            value={field}
            onChange={(v) => setField(v as CorrectableField)}
            options={CORRECTABLE_FIELDS.map((f) => ({ value: f, label: t(`fl_${f}` as never) }))}
          />
          <TextField label={t('corrNew')} value={value} onChange={setValue} hint={getFieldValue(product, field) ? `${t('fl_previousValue')}: ${getFieldValue(product, field)}` : undefined} />
        </div>
        <TextField label={t('corrReason')} value={reason} onChange={setReason} />
        <button className="btn-primary" onClick={applyCorrection} disabled={!value.trim()}>
          {t('corrApply')}
        </button>
      </section>

      {!product.archived && (
        <section className="card space-y-3 p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Archive size={18} /> {t('archiveTitle')}
          </h2>
          <p className="text-sm text-ink-soft">{t('archiveHelp')}</p>
          <TextAreaField label={t('archiveReason')} value={archiveReason} onChange={setArchiveReason} />
          <button
            className="btn-ghost"
            onClick={() => {
              updateProduct(product.id, (p) => archiveProduct(p, archiveReason.trim()))
              log({ kind: 'product_archived', ...ctx, eventType: 'PRODUCT_ARCHIVED' })
            }}
          >
            {t('archiveBtn')}
          </button>
        </section>
      )}
    </div>
  )
}
