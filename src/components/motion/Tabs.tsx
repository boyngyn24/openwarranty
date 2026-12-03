
export interface TabDef<T extends string> {
  id: T
  label: string
}

/** Tabs with an underline that grows in under the selected one. */
export default function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: TabDef<T>[]; value: T; onChange: (v: T) => void; label: string }) {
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
            <span aria-hidden="true" className={`absolute inset-x-2 -bottom-px h-0.5 origin-center rounded-full bg-ink transition-transform duration-200 ease-out motion-reduce:transition-none ${active ? 'scale-x-100' : 'scale-x-0'}`} />
          </button>
        )
      })}
    </div>
  )
}
