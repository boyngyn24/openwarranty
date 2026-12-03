import { useSyncExternalStore } from 'react'
import type { AgentState } from './agent'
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
  /** tools the agent used to produce this answer */
  tools?: { name: string; ok: boolean }[]
}

interface State {
  open: boolean
  big: boolean
  busy: boolean
  input: string
  messages: AskMessage[]
  /** the agent's own conversation with the model, including a change that waits for confirmation */
  agent: AgentState
  /** what the agent is doing right now */
  status: string
  /** tools used so far in the turn that is still running */
  turnTools: { name: string; ok: boolean }[]
  /** the user allowed the AI model to read records and act */
  agentOn: boolean
}

const KEY = 'ow.ask.session'
const MAX_MESSAGES = 40

const AGENT_KEY = 'ow.ask.agent'

function loadAgentOn(): boolean {
  try {
    return localStorage.getItem(AGENT_KEY) === '1'
  } catch {
    return false
  }
}

function load(): State {
  const base: State = { open: false, big: false, busy: false, input: '', messages: [], agent: { messages: [] }, status: '', turnTools: [], agentOn: loadAgentOn() }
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
      agent: v.agent && Array.isArray(v.agent.messages) ? { messages: v.agent.messages.slice(-30), pending: v.agent.pending } : { messages: [] },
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
    const { open, big, input, messages, agent } = state
    sessionStorage.setItem(KEY, JSON.stringify({ open, big, input, messages: messages.slice(-MAX_MESSAGES), agent }))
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
  clear: () => set({ messages: [], agent: { messages: [] }, turnTools: [], status: '' }),
  setAgent: (agent: AgentState) => set({ agent }),
  setStatus: (status: string) => set({ status }),
  addTool: (name: string, ok: boolean) => set({ turnTools: [...state.turnTools, { name, ok }] }),
  takeTools: () => {
    const t = state.turnTools
    set({ turnTools: [] })
    return t
  },
  setAgentOn: (agentOn: boolean) => {
    try {
      localStorage.setItem(AGENT_KEY, agentOn ? '1' : '0')
    } catch {
      /* storage unavailable */
    }
    set({ agentOn })
  },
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
