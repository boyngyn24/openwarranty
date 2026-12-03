import { useSyncExternalStore } from 'react'
import type { Action } from './playbook'

export interface AskMessage {
  id: number
  role: 'user' | 'assistant'
  text: string
  sources?: { section: string; title: string }[]
  actions?: Action[]
  /** how the answer was produced */
  via?: 'model' | 'device'
  note?: string
  /** true when this answer was generated with the opt-in record summary */
  sharedRecords?: boolean
}

interface State {
  open: boolean
  big: boolean
  busy: boolean
  input: string
  messages: AskMessage[]
}

const KEY = 'ow.ask.session'
const MAX_MESSAGES = 40

function load(): State {
  const base: State = { open: false, big: false, busy: false, input: '', messages: [] }
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return base
    const v = JSON.parse(raw) as Partial<State>
    return {
      ...base,
      open: Boolean(v.open),
      big: Boolean(v.big),
      input: typeof v.input === 'string' ? v.input.slice(0, 2000) : '',
      messages: Array.isArray(v.messages) ? v.messages.slice(-MAX_MESSAGES) : [],
    }
  } catch {
    return base
  }
}

let state = load()
let nextId = state.messages.reduce((n, m) => Math.max(n, m.id), 0) + 1
const listeners = new Set<() => void>()

function set(next: Partial<State>) {
  state = { ...state, ...next }
  try {
    const { open, big, input, messages } = state
    sessionStorage.setItem(KEY, JSON.stringify({ open, big, input, messages: messages.slice(-MAX_MESSAGES) }))
  } catch {
    /* storage unavailable: the chat still survives page changes in memory */
  }
  listeners.forEach((l) => l())
}

/**
 * The chat lives outside React, so it survives leaving a page (each page mounts its own shell),
 * an answer that arrives after the user moved on, and a reload of the tab.
 */
export const askSession = {
  setOpen: (open: boolean) => set({ open }),
  setBig: (big: boolean) => set({ big }),
  setBusy: (busy: boolean) => set({ busy }),
  setInput: (input: string) => set({ input }),
  push: (m: Omit<AskMessage, 'id'>) => set({ messages: [...state.messages, { ...m, id: nextId++ }].slice(-MAX_MESSAGES) }),
  clear: () => set({ messages: [] }),
}

const subscribe = (cb: () => void) => {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

export function useAskSession(): State {
  return useSyncExternalStore(subscribe, () => state, () => state)
}
