import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useT } from '@/i18n'
import { FilePicker, SelectField, TextAreaField, TextField } from '@/components/Field'
import PhotoPicker from '@/components/PhotoPicker'
import { commitImages } from '@/lib/images'
import { createProduct } from '@/lib/records'
import { useRecords } from '@/lib/useRecords'
import { CATEGORIES, type Category, type DocumentMeta } from '@/lib/types'
import { addMonths } from '@/lib/warranty'

const CURRENCIES = ['VND', 'USD', 'EUR']

export default function ProductForm() {
  const { t, tx } = useT()
  const navigate = useNavigate()
  const { upsertProduct, log, address } = useRecords()
  const [photos, setPhotos] = useState<DocumentMeta[]>([])

  const [name, setName] = useState('')
  const [category, setCategory] = useState<Category>('smartphone')
  const [brand, setBrand] = useState('')
  const [model, setModel] = useState('')
  const [variant, setVariant] = useState('')
  const [serial, setSerial] = useState('')

  const [pDate, setPDate] = useState('')
  const [seller, setSeller] = useState('')
  const [price, setPrice] = useState('')
  const [currency, setCurrency] = useState('VND')
  const [receipts, setReceipts] = useState<DocumentMeta[]>([])

  const [wProvider, setWProvider] = useState('')
  const [wType, setWType] = useState('')
  const [wStart, setWStart] = useState('')
  const [wEnd, setWEnd] = useState('')
  const [wMonths, setWMonths] = useState('')
  const [wTerms, setWTerms] = useState('')
  const [cards, setCards] = useState<DocumentMeta[]>([])
  const [error, setError] = useState('')

  const setStart = (v: string) => {
    setWStart(v)
    if (v && wMonths) setWEnd(addMonths(v, Number(wMonths)))
  }
  const setMonths = (v: string) => {
    setWMonths(v)
    const n = Number(v)
    if (wStart && n > 0) setWEnd(addMonths(wStart, n))
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError(t('required'))
      return
    }
    const hasPurchase = Boolean(pDate || seller.trim() || price.trim() || receipts.length)
    const hasWarranty = Boolean(wEnd)
    const product = createProduct({
      core: {
        name: name.trim(),
        category,
        brand: brand.trim(),
        model: model.trim(),
        variant: variant.trim(),
        serialSuffix: serial.trim().slice(-8),
      },
      purchase: hasPurchase ? { date: pDate, seller: seller.trim(), price: price.trim(), currency } : undefined,
      warranty: hasWarranty
        ? { provider: wProvider.trim(), type: wType.trim(), start: wStart || pDate, end: wEnd, terms: wTerms.trim() }
        : undefined,
      documents: [...photos, ...receipts, ...cards],
    })
    upsertProduct(product)
    if (address) {
      commitImages(
        address,
        product.documents.filter((d) => d.hasImage).map((d) => d.id),
      ).catch(() => toast.error(t('imgSaveFailed')))
    }
    log({ kind: 'product_registered', productId: product.id, productName: product.core.name, eventType: 'PRODUCT_REGISTERED' })
    toast.success(t('created'))
    void navigate(`/products/${product.id}`)
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl space-y-5">
      <Link to="/products" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
        <ArrowLeft size={16} /> {t('back')}
      </Link>
      <h1 className="font-display text-3xl font-semibold tracking-tight">{t('formNewTitle')}</h1>

      <section className="card space-y-3 p-5">
        <h2 className="font-display text-lg font-semibold">{t('fPhotos')}</h2>
        <PhotoPicker docs={photos} onChange={setPhotos} />
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="font-display text-lg font-semibold">{t('secProduct')}</h2>
        <TextField label={t('fName')} value={name} onChange={setName} required />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label={t('fCategory')}
            value={category}
            onChange={(v) => setCategory(v as Category)}
            options={CATEGORIES.map((c) => ({ value: c, label: tx(`cat_${c}`) }))}
          />
          <TextField label={t('fBrand')} value={brand} onChange={setBrand} />
          <TextField label={t('fModel')} value={model} onChange={setModel} />
          <TextField label={t('fVariant')} value={variant} onChange={setVariant} />
        </div>
        <TextField label={t('fSerial')} value={serial} onChange={setSerial} hint={t('fSerialHint')} />
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="font-display text-lg font-semibold">{t('secPurchase')}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label={t('fPurchaseDate')} type="date" value={pDate} onChange={setPDate} />
          <TextField label={t('fSeller')} value={seller} onChange={setSeller} />
          <TextField label={t('fPrice')} value={price} onChange={setPrice} inputMode="decimal" />
          <SelectField label={t('fCurrency')} value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
        </div>
        <FilePicker label={t('fReceipt')} kind="receipt" docs={receipts} onChange={setReceipts} />
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="font-display text-lg font-semibold">{t('secWarranty')}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label={t('fWProvider')} value={wProvider} onChange={setWProvider} />
          <TextField label={t('fWType')} value={wType} onChange={setWType} />
          <TextField label={t('fWStart')} type="date" value={wStart} onChange={setStart} />
          <TextField label={t('fWMonths')} value={wMonths} onChange={setMonths} inputMode="decimal" />
          <TextField label={t('fWEnd')} type="date" value={wEnd} onChange={setWEnd} />
        </div>
        <TextAreaField label={t('fWTerms')} value={wTerms} onChange={setWTerms} />
        <FilePicker label={t('fWCard')} kind="warranty_card" docs={cards} onChange={setCards} />
      </section>

      {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      <p className="text-sm text-ink-soft">{t('formHint')}</p>
      <button type="submit" className="btn-primary w-full sm:w-auto">
        {t('formCreate')}
      </button>
    </form>
  )
}
