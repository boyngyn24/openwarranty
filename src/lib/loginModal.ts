import { useSyncExternalStore } from 'react'

let open = false
const listeners = new Set<() => void>()
const set = (v: boolean) => {
  if (open === v) return
  open = v
  listeners.forEach((l) => l())
}

/** The sign-in modal is opened from the top bar, the home page and any page that needs a signed-in user. */
export const openLogin = () => set(true)
export const closeLogin = () => set(false)

export function useLoginOpen(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => open,
    () => false,
  )
}
