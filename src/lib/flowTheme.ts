import type { CSSProperties } from 'react'
import type { FlowType } from './flowDef'

export type ThemeName = 'dark' | 'light'

const DARK: Record<string, string> = {
  '--fs-bg': '#090a0e',
  '--fs-panel': '#0e1016',
  '--fs-text': '#e9ecf3',
  '--fs-muted': '#97a0b5',
  '--fs-dim': '#5f697e',
  '--fs-line': 'rgba(255,255,255,0.12)',
  '--fs-grid': 'rgba(255,255,255,0.045)',
  '--fs-lane': 'rgba(255,255,255,0.022)',
  '--fs-mask': '#0e1016',
  '--fs-arrow': '#6c768c',
  '--t-external': '#9aa5b8',
  '--t-ui': '#22d3ee',
  '--t-logic': '#34d399',
  '--t-policy': '#fb7185',
  '--t-action': '#fb923c',
  '--t-context': '#a78bfa',
}

const LIGHT: Record<string, string> = {
  '--fs-bg': '#f3f6fb',
  '--fs-panel': '#ffffff',
  '--fs-text': '#0f1a33',
  '--fs-muted': '#51607c',
  '--fs-dim': '#8591a8',
  '--fs-line': '#dbe2ee',
  '--fs-grid': 'rgba(15,26,51,0.05)',
  '--fs-lane': '#f7f9fc',
  '--fs-mask': '#ffffff',
  '--fs-arrow': '#94a3b8',
  '--t-external': '#64748b',
  '--t-ui': '#0891b2',
  '--t-logic': '#059669',
  '--t-policy': '#e11d48',
  '--t-action': '#ea580c',
  '--t-context': '#7c3aed',
}

export function themeVars(name: ThemeName): CSSProperties {
  return (name === 'dark' ? DARK : LIGHT)
}

export const typeStroke = (t: FlowType) => `var(--t-${t})`
export const typeFill = (t: FlowType) => `color-mix(in srgb, var(--t-${t}) 11%, var(--fs-mask))`

export type Variant = 'default' | 'emphasis' | 'exception' | 'info'

export const VARIANT_STYLE: Record<Variant, { stroke: string; width: number; dash?: string }> = {
  default: { stroke: 'var(--fs-arrow)', width: 1.8 },
  emphasis: { stroke: 'var(--t-logic)', width: 2.6 },
  exception: { stroke: 'var(--t-policy)', width: 2, dash: '7 6' },
  info: { stroke: 'var(--t-context)', width: 2, dash: '7 6' },
}

export const MONO = "'JetBrains Mono', Menlo, monospace"

/** Bilingual text for the stage chrome. */
export const STAGE_UI = {
  en: { dark: 'Dark', light: 'Light', live: 'Live', still: 'Still', present: 'Present', exit: 'Exit', step: 'Step', allShown: 'Still view: every step is shown.', legend: 'Legend' },
  vi: { dark: 'Tối', light: 'Sáng', live: 'Live', still: 'Tĩnh', present: 'Trình chiếu', exit: 'Thoát', step: 'Bước', allShown: 'Chế độ tĩnh: hiển thị mọi bước.', legend: 'Chú giải' },
} as const
