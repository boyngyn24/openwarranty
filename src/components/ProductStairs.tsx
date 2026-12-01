import {
  Anchor,
  Archive,
  Bell,
  CloudUpload,
  FileText,
  FlaskConical,
  Package,
  PencilLine,
  Share2,
  ShieldCheck,
  ShoppingCart,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { useT } from '@/i18n'
import type { DictKey } from '@/i18n/en'
import { useDescribe } from '@/components/ActivityTimeline'
import StairsTimeline, { type StairItem } from '@/components/StairsTimeline'
import { useActivity, type ActivityEntry } from '@/lib/activity'
import { formatDateTime } from '@/lib/format'
import { useRecords } from '@/lib/useRecords'

/** How many of the latest steps the staircase shows. Older ones stay in the Flowchart page timeline. */
const MAX_STEPS = 8

const BY_EVENT: Record<string, LucideIcon> = {
  PRODUCT_REGISTERED: Package,
  PURCHASE_RECORDED: ShoppingCart,
  WARRANTY_CREATED: ShieldCheck,
  WARRANTY_UPDATED: ShieldCheck,
  REPAIR_RECORDED: Wrench,
  DOCUMENT_ADDED: FileText,
  RECORD_CORRECTED: PencilLine,
  PRODUCT_ARCHIVED: Archive,
}

function iconFor(e: ActivityEntry): LucideIcon {
  if (e.eventType && BY_EVENT[e.eventType]) return BY_EVENT[e.eventType]
  if (e.kind.startsWith('anchor')) return Anchor
  if (e.kind.startsWith('verify')) return ShieldCheck
  if (e.kind.startsWith('backup')) return CloudUpload
  if (e.kind === 'share_created') return Share2
  if (e.kind === 'reminder_changed') return Bell
  if (e.kind === 'samples_loaded') return FlaskConical
  return FileText
}

/** The product's own activity as a staircase, oldest step lowest. */
export default function ProductStairs({ productId }: { productId: string }) {
  const { t, tx, lang } = useT()
  const { address } = useRecords()
  const entries = useActivity(address)
  const describe = useDescribe()

  const mine = entries.filter((e) => e.productId === productId).sort((a, b) => a.ts - b.ts)
  const shown = mine.slice(-MAX_STEPS)
  const items: StairItem[] = shown.map((e) => ({
    id: e.id,
    icon: iconFor(e),
    title: tx(`act_${e.kind}` as DictKey),
    sub: describe(e) || undefined,
    time: formatDateTime(e.ts, lang),
    done: e.tone === 'success',
  }))

  return (
    <section aria-labelledby="product-stairs" className="space-y-2">
      <h2 id="product-stairs" className="sr-only">
        {t('activityFor')}
      </h2>
      {mine.length === 0 ? <p className="text-sm text-ink-soft">{t('activityEmpty')}</p> : <StairsTimeline items={items} label={t('activityFor')} />}
      {mine.length > shown.length && (
        <p className="text-xs text-ink-mute">
          +{mine.length - shown.length} {t('stairsEarlier')}
        </p>
      )}
    </section>
  )
}
