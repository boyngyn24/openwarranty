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
  '--fs-progress': '#c5f13a',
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
  '--fs-progress': '#4d7c0f',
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

/** Bilingual text for the stage chrome. Every visible word on the stage comes from here or from the diagram data. */
export const STAGE_UI = {
  en: {
    dark: 'Dark',
    light: 'Light',
    live: 'Live',
    still: 'Still',
    present: 'Present',
    exit: 'Exit',
    step: 'Step',
    of: 'of',
    allShown: 'Still view: every step is shown.',
    legend: 'Legend',
    prev: 'Previous step',
    next: 'Next step',
    play: 'Play',
    pause: 'Pause',
    progress: 'Progress',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    fit: 'Fit',
    inApp: 'In the app',
    keys: 'Keys: ← → step, Space play or pause, Esc exit',
    principlesTitle: 'Three principles throughout',
    principlesBody:
      'Self-entered data never gets a "verified" label. Only a commitment goes onchain, never a name, serial number or invoice. Being the record controller does not mean legally owning the device.',
  },
  vi: {
    dark: 'Tối',
    light: 'Sáng',
    live: 'Trực tiếp',
    still: 'Tĩnh',
    present: 'Trình chiếu',
    exit: 'Thoát',
    step: 'Bước',
    of: 'trên',
    allShown: 'Chế độ tĩnh: hiển thị mọi bước.',
    legend: 'Chú giải',
    prev: 'Bước trước',
    next: 'Bước sau',
    play: 'Chạy',
    pause: 'Tạm dừng',
    progress: 'Tiến trình',
    zoomIn: 'Phóng to',
    zoomOut: 'Thu nhỏ',
    fit: 'Vừa khung',
    inApp: 'Trong ứng dụng',
    keys: 'Phím: ← → đổi bước, Space chạy hoặc dừng, Esc thoát',
    principlesTitle: 'Ba nguyên tắc xuyên suốt',
    principlesBody:
      'Không dùng nhãn "đã xác thực" cho dữ liệu tự nhập. Chỉ dấu vân tay (commitment), không phải tên, số serial hay hóa đơn, được đưa lên chuỗi. Chủ hồ sơ không đồng nghĩa với chủ sở hữu hợp pháp của thiết bị.',
  },
} as const
