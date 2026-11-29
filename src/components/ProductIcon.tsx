import { Activity, Camera, Gamepad2, Headphones, Laptop, Plug, Smartphone, Tablet, Watch, type LucideIcon } from 'lucide-react'
import type { Category } from '@/lib/types'

const ICONS: Record<Category, LucideIcon> = {
  smartphone: Smartphone,
  tablet: Tablet,
  laptop: Laptop,
  camera: Camera,
  smartwatch: Watch,
  wearable: Activity,
  audio: Headphones,
  console: Gamepad2,
  accessory: Plug,
}

export default function ProductIcon({ category, size = 40 }: { category: Category; size?: number }) {
  const Icon = ICONS[category] ?? Plug
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-xl bg-canvas text-ink ring-1 ring-line"
      style={{ width: size, height: size }}
    >
      <Icon size={Math.round(size * 0.48)} />
    </span>
  )
}
