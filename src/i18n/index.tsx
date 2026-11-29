import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import en, { type DictKey } from './en'
import vi from './vi'

export type Lang = 'vi' | 'en'
const dicts = { en, vi }
const STORAGE = 'openwarranty:lang'

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE)
    if (saved === 'vi' || saved === 'en') return saved
  } catch {
    // ignore
  }
  return navigator.language?.toLowerCase().startsWith('vi') ? 'vi' : 'en'
}

interface Ctx {
  lang: Lang
  setLang: (l: Lang) => void
  t: (key: DictKey) => string
  /** Looks up a key built at runtime, falling back to the raw name. */
  tx: (key: string) => string
}

const I18nContext = createContext<Ctx | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang)
  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    try {
      localStorage.setItem(STORAGE, l)
    } catch {
      // ignore
    }
    document.documentElement.lang = l
  }, [])

  const value = useMemo<Ctx>(() => {
    const dict = dicts[lang] as Record<string, string>
    return {
      lang,
      setLang,
      t: (key) => dict[key] ?? key,
      tx: (key) => dict[key] ?? key,
    }
  }, [lang, setLang])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useT(): Ctx {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useT must be used inside I18nProvider')
  return ctx
}
