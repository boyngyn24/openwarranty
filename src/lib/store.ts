import { useCallback, useSyncExternalStore } from 'react'
import type { Product, WalletData } from './types'

const EMPTY: WalletData = { products: [] }
const cache = new Map<string, WalletData>()
const listeners = new Set<() => void>()

const storageKey = (address: string) => `openwarranty:v1:${address.toLowerCase()}`

function read(address: string): WalletData {
  const hit = cache.get(address)
  if (hit) return hit
  let data: WalletData = EMPTY
  try {
    const raw = localStorage.getItem(storageKey(address))
    if (raw) {
      const parsed = JSON.parse(raw) as WalletData
      if (parsed && Array.isArray(parsed.products)) data = parsed
    }
  } catch {
    data = EMPTY
  }
  cache.set(address, data)
  return data
}

function write(address: string, data: WalletData) {
  cache.set(address, data)
  try {
    localStorage.setItem(storageKey(address), JSON.stringify(data))
  } catch {
    // storage full or unavailable: keep in-memory copy
  }
  listeners.forEach((l) => l())
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  const onStorage = () => {
    cache.clear()
    cb()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(cb)
    window.removeEventListener('storage', onStorage)
  }
}

/** Non-hook access for the backup module. */
export const readWallet = (address: string): WalletData => read(address)
export function replaceWallet(address: string, data: WalletData) {
  write(address, data)
}
export function onWalletChange(cb: () => void): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

export function clearWallet(address: string) {
  write(address, EMPTY)
}

export function useWallet(address: string | undefined) {
  const data = useSyncExternalStore(
    subscribe,
    () => (address ? read(address) : EMPTY),
    () => EMPTY,
  )

  const mutate = useCallback(
    (fn: (d: WalletData) => WalletData) => {
      if (!address) return
      write(address, fn(read(address)))
    },
    [address],
  )

  const upsertProduct = useCallback(
    (p: Product) => {
      mutate((d) => {
        const exists = d.products.some((x) => x.id === p.id)
        return { products: exists ? d.products.map((x) => (x.id === p.id ? p : x)) : [p, ...d.products] }
      })
    },
    [mutate],
  )

  const updateProduct = useCallback(
    (id: string, fn: (p: Product) => Product) => {
      mutate((d) => ({ products: d.products.map((x) => (x.id === id ? fn(x) : x)) }))
    },
    [mutate],
  )

  const addMany = useCallback(
    (ps: Product[]) => mutate((d) => ({ products: [...ps, ...d.products] })),
    [mutate],
  )

  const reset = useCallback(() => {
    if (address) clearWallet(address)
  }, [address])

  return { products: data.products, upsertProduct, updateProduct, addMany, reset }
}
