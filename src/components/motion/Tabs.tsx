import { useId } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

export interface TabDef<T extends string> {
  id: T
  label: string
}

/** Tabs with an underline that slides to the selected one. */
export default function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: TabDef<T>[]; value: T; onChange: (v: T) => void; label: string }) {
  const uid = useId()
  const reduce = useReducedMotion()
  return (
    <div role="tablist" aria-label={label} className="flex border-b border-line">
      {tabs.map((t) => {
        const active = t.id === value
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={`relative min-h-[40px] flex-1 px-3 text-sm font-medium transition-colors duration-150 ${active ? 'text-ink' : 'text-ink-mute hover:text-ink-soft'}`}
          >
            {t.label}
            {active && <motion.span layoutId={`tab-${uid}`} className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-ink" transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 40 }} />}
          </button>
        )
      })}
    </div>
  )
}
