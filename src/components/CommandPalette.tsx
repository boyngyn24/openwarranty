import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { CornerDownLeft, Package, Search, type LucideIcon } from 'lucide-react'
import { useT } from '@/i18n'
import type { DictKey } from '@/i18n/en'
import { useRecords } from '@/lib/useRecords'

export interface PaletteLink {
  to: string
  key: DictKey
  icon: LucideIcon
}

interface Entry {
  id: string
  to: string
  label: string
  hint?: string
  icon: ReactNode
  group: 'cmdPages' | 'cmdProducts'
}

/** Ctrl/Cmd+K: jump to a page or a product. Arrow keys move, Enter opens, Esc closes. */
export default function CommandPalette({ links, onClose }: { links: PaletteLink[]; onClose: () => void }) {
  const { t } = useT()
  const navigate = useNavigate()
  const { products } = useRecords()
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  const entries = useMemo<Entry[]>(() => {
    const needle = q.trim().toLowerCase()
    const pages: Entry[] = links.map((l) => ({ id: l.to, to: l.to, label: t(l.key), icon: <l.icon size={16} />, group: 'cmdPages' }))
    const items: Entry[] = products
      .filter((p) => !p.archived)
      .map((p) => ({
        id: p.id,
        to: `/products/${p.id}`,
        label: p.core.name,
        hint: [p.core.brand, p.core.model].filter(Boolean).join(' · '),
        icon: <Package size={16} />,
        group: 'cmdProducts' as const,
      }))
    const match = (e: Entry) => !needle || `${e.label} ${e.hint ?? ''}`.toLowerCase().includes(needle)
    return [...pages.filter(match), ...items.filter(match).slice(0, 8)]
  }, [q, links, products, t])

  const go = (e: Entry) => {
    onClose()
    void navigate(e.to)
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose()
    else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, entries.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && entries[active]) go(entries[active])
  }

  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active, entries])

  let lastGroup = ''
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-black/50 p-4 pt-[12vh] backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={t('cmdTitle')} onKeyDown={onKey} className="w-full max-w-lg animate-pop-in overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={16} className="shrink-0 text-ink-mute" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setActive(0)
            }}
            placeholder={t('cmdPlaceholder')}
            aria-label={t('cmdPlaceholder')}
            className="h-12 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-mute"
          />
          <kbd className="rounded-md border border-line px-1.5 py-0.5 text-[11px] text-ink-mute">Esc</kbd>
        </div>
        <ul ref={listRef} className="max-h-[50vh] overflow-y-auto p-2">
          {entries.length === 0 && <li className="px-3 py-6 text-center text-sm text-ink-mute">{t('cmdEmpty')}</li>}
          {entries.map((e, i) => {
            const header = e.group !== lastGroup
            lastGroup = e.group
            return (
              <li key={`${e.group}-${e.id}`}>
                {header && <div className="px-3 pb-1 pt-2 text-xs font-medium text-ink-mute">{t(e.group)}</div>}
                <button
                  data-active={i === active}
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(e)}
                  className={`flex min-h-[40px] w-full items-center gap-3 rounded-lg px-3 text-left text-sm transition-colors ${i === active ? 'bg-surface-2 text-ink' : 'text-ink-soft'}`}
                >
                  <span className="shrink-0 text-ink-mute">{e.icon}</span>
                  <span className="min-w-0 flex-1 truncate">{e.label}</span>
                  {e.hint && <span className="hidden truncate text-xs text-ink-mute sm:block">{e.hint}</span>}
                  {i === active && <CornerDownLeft size={14} className="shrink-0 text-ink-mute" />}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
