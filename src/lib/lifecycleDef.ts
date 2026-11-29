import type { FlowType } from './flowDef'
import type { Variant } from './flowTheme'
import type { L } from './seqDef'

export type Machine = 'anchor' | 'warranty'

export const SW = 136
export const SH = 58

export interface LState {
  id: string
  machine: Machine
  type: FlowType
  x: number
  y: number
  label: L
  sub: L
}

export interface LTrans {
  id: string
  machine: Machine
  from: string
  to: string
  pts: [number, number][]
  label: L
  lx: number
  ly: number
  variant: Variant
}

export const PANELS: { machine: Machine; y: number; h: number; title: L }[] = [
  { machine: 'anchor', y: 84, h: 262, title: { en: 'Anchor status of an event', vi: 'Trạng thái neo của một sự kiện' } },
  { machine: 'warranty', y: 372, h: 250, title: { en: 'Warranty status of a product', vi: 'Trạng thái bảo hành của một sản phẩm' } },
]

const l = (en: string, vi: string): L => ({ en, vi })

export const STATES: LState[] = [
  { id: 'local', machine: 'anchor', type: 'external', x: 170, y: 200, label: l('LOCAL', 'LOCAL'), sub: l('saved in browser', 'lưu trong trình duyệt') },
  { id: 'pending', machine: 'anchor', type: 'action', x: 480, y: 200, label: l('PENDING', 'PENDING'), sub: l('waiting for receipt', 'chờ receipt') },
  { id: 'confirmed', machine: 'anchor', type: 'logic', x: 850, y: 150, label: l('CONFIRMED', 'CONFIRMED'), sub: l('receipt + log match', 'receipt + log khớp') },
  { id: 'failed', machine: 'anchor', type: 'policy', x: 850, y: 270, label: l('FAILED', 'FAILED'), sub: l('revert or no log', 'revert hoặc thiếu log') },

  { id: 'none', machine: 'warranty', type: 'external', x: 120, y: 520, label: l('No warranty', 'Chưa có'), sub: l('nothing recorded', 'chưa ghi nhận') },
  { id: 'active', machine: 'warranty', type: 'logic', x: 322, y: 520, label: l('Active', 'Còn hạn'), sub: l('end date ahead', 'chưa tới ngày hết hạn') },
  { id: 'expiring', machine: 'warranty', type: 'action', x: 524, y: 520, label: l('Expiring', 'Sắp hết'), sub: l('in reminder window', 'trong khoảng nhắc hạn') },
  { id: 'expired', machine: 'warranty', type: 'policy', x: 726, y: 520, label: l('Expired', 'Hết hạn'), sub: l('end date passed', 'đã qua ngày hết hạn') },
  { id: 'archived', machine: 'warranty', type: 'context', x: 940, y: 520, label: l('Archived', 'Lưu trữ'), sub: l('PRODUCT_ARCHIVED', 'PRODUCT_ARCHIVED') },
]

export const TRANSITIONS: LTrans[] = [
  { id: 't1', machine: 'anchor', from: 'local', to: 'pending', pts: [[238, 200], [412, 200]], label: l('sign + send', 'ký + gửi'), lx: 325, ly: 191, variant: 'emphasis' },
  { id: 't2', machine: 'anchor', from: 'pending', to: 'confirmed', pts: [[548, 190], [700, 190], [700, 150], [782, 150]], label: l('receipt + log match', 'receipt + log khớp'), lx: 624, ly: 182, variant: 'emphasis' },
  { id: 't3', machine: 'anchor', from: 'pending', to: 'failed', pts: [[548, 212], [700, 212], [700, 270], [782, 270]], label: l('revert / no log', 'revert / thiếu log'), lx: 624, ly: 232, variant: 'exception' },
  { id: 't4', machine: 'anchor', from: 'pending', to: 'local', pts: [[444, 229], [444, 306], [204, 306], [204, 229]], label: l('signature rejected', 'từ chối chữ ký'), lx: 324, ly: 300, variant: 'default' },
  { id: 't5', machine: 'anchor', from: 'failed', to: 'pending', pts: [[850, 299], [850, 322], [510, 322], [510, 229]], label: l('retry', 'thử lại'), lx: 680, ly: 316, variant: 'info' },

  { id: 'b1', machine: 'warranty', from: 'none', to: 'active', pts: [[188, 520], [254, 520]], label: l('saved', 'đã lưu'), lx: 221, ly: 511, variant: 'emphasis' },
  { id: 'b2', machine: 'warranty', from: 'active', to: 'expiring', pts: [[390, 520], [456, 520]], label: l('remind', 'báo hạn'), lx: 423, ly: 511, variant: 'default' },
  { id: 'b3', machine: 'warranty', from: 'expiring', to: 'expired', pts: [[592, 520], [658, 520]], label: l('ended', 'quá hạn'), lx: 625, ly: 511, variant: 'exception' },
  { id: 'b4', machine: 'warranty', from: 'expired', to: 'archived', pts: [[794, 520], [872, 520]], label: l('archive', 'lưu trữ'), lx: 833, ly: 511, variant: 'info' },
  { id: 'b5', machine: 'warranty', from: 'expiring', to: 'active', pts: [[540, 491], [540, 440], [340, 440], [340, 491]], label: l('warranty updated', 'cập nhật bảo hành'), lx: 440, ly: 433, variant: 'info' },
  { id: 'b6', machine: 'warranty', from: 'expired', to: 'active', pts: [[726, 491], [726, 410], [304, 410], [304, 491]], label: l('renewed', 'gia hạn'), lx: 515, ly: 403, variant: 'info' },
]

/** The playback script of Live mode: one transition per step. */
export const SCRIPT = ['t1', 't4', 't1', 't3', 't5', 't2', 'b1', 'b2', 'b5', 'b2', 'b3', 'b4']

export const INITIAL: Record<Machine, string> = { anchor: 'local', warranty: 'none' }
