import type { ActivityKind } from './activity'

export type FlowType = 'external' | 'ui' | 'logic' | 'policy' | 'action' | 'context'
export type EdgeVariant = 'default' | 'emphasis' | 'exception' | 'info'

export interface FlowLane {
  id: string
  num: string
  variant?: 'exception'
}

export interface FlowNode {
  id: string
  lane: number
  col: number
  type: FlowType
  /** Activity entries that light this step up and filter the timeline. */
  kinds?: ActivityKind[]
}

export interface FlowEdge {
  from: string
  to: string
  variant: EdgeVariant
  fromDx?: number
  toDx?: number
  /** Text lives in flowText under `edges[from-to]`. */
  label?: boolean
}

export const LANES: FlowLane[] = [
  { id: 'setup', num: '01' },
  { id: 'record', num: '02' },
  { id: 'anchor', num: '03' },
  { id: 'exception', num: 'EX', variant: 'exception' },
  { id: 'verify', num: '04' },
  { id: 'share', num: '05' },
  { id: 'data', num: '06' },
]

export const NODES: FlowNode[] = [
  { id: 'user', lane: 0, col: 0, type: 'external' },
  { id: 'connect', lane: 0, col: 1, type: 'ui', kinds: ['wallet_connected'] },
  { id: 'network', lane: 0, col: 2, type: 'policy' },
  { id: 'dashboard', lane: 0, col: 3, type: 'ui', kinds: ['samples_loaded'] },
  { id: 'reminder', lane: 0, col: 4, type: 'context', kinds: ['reminder_changed'] },

  { id: 'register', lane: 1, col: 0, type: 'logic', kinds: ['product_registered'] },
  { id: 'purchase', lane: 1, col: 1, type: 'logic', kinds: ['warranty_saved'] },
  { id: 'repair', lane: 1, col: 2, type: 'logic', kinds: ['repair_added', 'document_added'] },
  { id: 'event', lane: 1, col: 3, type: 'context' },
  { id: 'correct', lane: 1, col: 4, type: 'logic', kinds: ['record_corrected', 'product_archived'] },

  { id: 'sign', lane: 2, col: 0, type: 'action', kinds: ['anchor_submitted'] },
  { id: 'receipt', lane: 2, col: 1, type: 'action' },
  { id: 'log', lane: 2, col: 2, type: 'action' },
  { id: 'confirmed', lane: 2, col: 3, type: 'logic', kinds: ['anchor_confirmed'] },

  { id: 'cancelled', lane: 3, col: 0, type: 'policy', kinds: ['anchor_cancelled'] },
  { id: 'retry', lane: 3, col: 1, type: 'action' },
  { id: 'failed', lane: 3, col: 2, type: 'policy', kinds: ['anchor_failed'] },

  { id: 'recompute', lane: 4, col: 2, type: 'logic' },
  { id: 'read', lane: 4, col: 3, type: 'action', kinds: ['verify_error'] },
  { id: 'result', lane: 4, col: 4, type: 'logic', kinds: ['verify_match', 'verify_mismatch', 'verify_not_anchored'] },

  { id: 'fields', lane: 5, col: 2, type: 'ui' },
  { id: 'link', lane: 5, col: 3, type: 'action', kinds: ['share_created'] },
  { id: 'viewer', lane: 5, col: 4, type: 'external' },

  { id: 'export', lane: 6, col: 0, type: 'ui', kinds: ['data_exported'] },
  { id: 'reset', lane: 6, col: 1, type: 'policy', kinds: ['data_reset'] },
]

export const EDGES: FlowEdge[] = [
  { from: 'user', to: 'connect', variant: 'default' },
  { from: 'connect', to: 'network', variant: 'default' },
  { from: 'network', to: 'dashboard', variant: 'emphasis', label: true },
  { from: 'dashboard', to: 'reminder', variant: 'info', label: true },
  { from: 'dashboard', to: 'register', variant: 'emphasis', label: true },

  { from: 'register', to: 'purchase', variant: 'default' },
  { from: 'purchase', to: 'repair', variant: 'default' },
  { from: 'repair', to: 'event', variant: 'emphasis', label: true },
  { from: 'correct', to: 'event', variant: 'info', label: true },

  { from: 'event', to: 'sign', variant: 'emphasis', label: true },
  { from: 'sign', to: 'receipt', variant: 'default' },
  { from: 'receipt', to: 'log', variant: 'default' },
  { from: 'log', to: 'confirmed', variant: 'emphasis', label: true },

  { from: 'sign', to: 'cancelled', variant: 'exception', label: true, fromDx: -40, toDx: -40 },
  { from: 'log', to: 'failed', variant: 'exception', label: true },
  { from: 'failed', to: 'retry', variant: 'exception' },
  { from: 'retry', to: 'sign', variant: 'info', label: true, toDx: 40 },

  { from: 'confirmed', to: 'recompute', variant: 'emphasis', label: true },
  { from: 'recompute', to: 'read', variant: 'default' },
  { from: 'read', to: 'result', variant: 'default' },
  { from: 'result', to: 'fields', variant: 'emphasis', label: true },

  { from: 'fields', to: 'link', variant: 'default' },
  { from: 'link', to: 'viewer', variant: 'emphasis', label: true },
]

export function kindsOfNode(id: string): ActivityKind[] {
  return NODES.find((n) => n.id === id)?.kinds ?? []
}

export const TYPE_COLORS: Record<FlowType, { stroke: string; fill: string }> = {
  external: { stroke: '#64748b', fill: '#eef0f4' },
  ui: { stroke: '#0891b2', fill: '#e0f7fb' },
  logic: { stroke: '#059669', fill: '#d9f5e8' },
  policy: { stroke: '#e11d48', fill: '#ffe4e8' },
  action: { stroke: '#ea580c', fill: '#ffeedd' },
  context: { stroke: '#7c3aed', fill: '#ede9fe' },
}

export const EDGE_STYLE: Record<EdgeVariant, { stroke: string; width: number; dash?: string }> = {
  default: { stroke: '#94a3b8', width: 2 },
  emphasis: { stroke: '#059669', width: 3 },
  exception: { stroke: '#e11d48', width: 2.2, dash: '7 6' },
  info: { stroke: '#7c3aed', width: 2.2, dash: '7 6' },
}

/** Edge keys (`from-to`) in the order Live mode plays them: the happy path of the app. */
export const LIVE_ORDER = [
  'user-connect',
  'connect-network',
  'network-dashboard',
  'dashboard-register',
  'register-purchase',
  'purchase-repair',
  'repair-event',
  'event-sign',
  'sign-receipt',
  'receipt-log',
  'log-confirmed',
  'confirmed-recompute',
  'recompute-read',
  'read-result',
  'result-fields',
  'fields-link',
  'link-viewer',
]
