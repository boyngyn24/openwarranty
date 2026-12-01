import { useT } from '@/i18n'
import { useImageUrl } from '@/lib/images'
import { useRecords } from '@/lib/useRecords'
import type { DocumentMeta, Product } from '@/lib/types'
import ProductIcon from './ProductIcon'

/** The photo used as a product's cover: the first document of kind "photo" that has an image. */
export function coverDoc(product: Product): DocumentMeta | undefined {
  return product.documents.find((d) => d.kind === 'photo' && d.hasImage)
}

/** A stored photo, or nothing while it loads or when it is missing on this device. */
export function DocImage({ docId, which, alt, className }: { docId: string; which: 'thumb' | 'full'; alt: string; className?: string }) {
  const { t } = useT()
  const { address } = useRecords()
  const url = useImageUrl(address, docId, which)
  if (!url) return <span className={`block bg-canvas ${className ?? ''}`} title={t('imgMissing')} />
  return <img src={url} alt={alt} className={className} loading="lazy" decoding="async" />
}

/** The product's cover photo when it has one, otherwise the category icon. */
export default function ProductPhoto({ product, size = 40 }: { product: Product; size?: number }) {
  const { address } = useRecords()
  const cover = coverDoc(product)
  const url = useImageUrl(address, cover?.id, 'thumb')
  if (cover && url) {
    return <img src={url} alt={product.core.name} width={size} height={size} className="shrink-0 rounded-xl object-cover ring-1 ring-line" style={{ width: size, height: size }} />
  }
  return <ProductIcon category={product.core.category} size={size} />
}
