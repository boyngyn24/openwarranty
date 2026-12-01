import { useSyncExternalStore } from 'react'

export type Theme = 'dark' | 'light'

const KEY = 'openwarranty:theme'
const listeners = new Set<() => void>()

function read(): Theme {
  try {
    return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

let current: Theme = typeof document === 'undefined' ? 'dark' : document.documentElement.classList.contains('dark') ? 'dark' : read()

export function setTheme(next: Theme) {
  current = next
  document.documentElement.classList.toggle('dark', next === 'dark')
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // the choice then lasts for this visit only
  }
  listeners.forEach((l) => l())
}

export function useTheme(): { theme: Theme; toggle: () => void } {
  const theme = useSyncExternalStore<Theme>(
    (cb) => {
      listeners.add(cb)
      return () => {
        listeners.delete(cb)
      }
    },
    () => current,
    () => 'dark',
  )
  return { theme, toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark') }
}
