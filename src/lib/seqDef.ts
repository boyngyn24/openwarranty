import type { FlowType } from './flowDef'

export interface L {
  en: string
  vi: string
}

export interface Participant {
  id: string
  type: FlowType
  label: L
  sub: L
}

export type MsgVariant = 'default' | 'emphasis' | 'security' | 'dashed'

export interface Msg {
  from: string
  to: string
  label: L
  variant: MsgVariant
  segment: number
}

export const PARTICIPANTS: Participant[] = [
  { id: 'user', type: 'external', label: { en: 'You', vi: 'Bạn' }, sub: { en: 'device owner', vi: 'chủ thiết bị' } },
  { id: 'app', type: 'ui', label: { en: 'OpenWarranty', vi: 'OpenWarranty' }, sub: { en: 'web app', vi: 'ứng dụng web' } },
  { id: 'store', type: 'context', label: { en: 'Browser storage', vi: 'Bộ nhớ cục bộ' }, sub: { en: 'records + salts', vi: 'hồ sơ + muối' } },
  { id: 'wallet', type: 'policy', label: { en: 'Wallet', vi: 'Ví' }, sub: { en: 'signs transactions', vi: 'ký giao dịch' } },
  { id: 'arc', type: 'action', label: { en: 'Arc Registry', vi: 'Arc Registry' }, sub: { en: 'OpenWarrantyRegistry', vi: 'OpenWarrantyRegistry' } },
  { id: 'link', type: 'logic', label: { en: 'Link service', vi: 'Dịch vụ liên kết' }, sub: { en: 'ciphertext only', vi: 'chỉ bản mã' } },
  { id: 'viewer', type: 'external', label: { en: 'Viewer', vi: 'Người xem' }, sub: { en: 'no wallet needed', vi: 'không cần ví' } },
]

export const SEGMENTS: L[] = [
  { en: 'Record', vi: 'Ghi nhận' },
  { en: 'Anchor on Arc', vi: 'Neo lên Arc' },
  { en: 'Verify', vi: 'Xác minh' },
  { en: 'Share a passport', vi: 'Chia sẻ passport' },
]

const m = (from: string, to: string, segment: number, variant: MsgVariant, en: string, vi: string): Msg => ({ from, to, segment, variant, label: { en, vi } })

export const MESSAGES: Msg[] = [
  m('user', 'app', 0, 'emphasis', 'register product', 'đăng ký sản phẩm'),
  m('app', 'store', 0, 'default', 'save record', 'lưu hồ sơ'),
  m('store', 'app', 0, 'dashed', 'event · local', 'sự kiện chưa neo'),

  m('user', 'app', 1, 'emphasis', 'anchor event', 'neo sự kiện'),
  m('app', 'arc', 1, 'default', 'simulate anchorEvent', 'mô phỏng anchorEvent'),
  m('arc', 'app', 1, 'dashed', 'would succeed', 'sẽ thành công'),
  m('app', 'wallet', 1, 'security', 'ask for signature', 'yêu cầu chữ ký'),
  m('wallet', 'app', 1, 'dashed', 'signed', 'đã ký'),
  m('app', 'arc', 1, 'emphasis', 'send transaction', 'gửi giao dịch'),
  m('arc', 'app', 1, 'dashed', 'receipt + EventAnchored', 'biên nhận + EventAnchored'),
  m('app', 'store', 1, 'default', 'set confirmed', 'đặt đã xác nhận'),

  m('user', 'app', 2, 'emphasis', 'verify event', 'xác minh sự kiện'),
  m('app', 'store', 2, 'default', 'read fields', 'đọc trường'),
  m('app', 'arc', 2, 'default', 'getEvent(eventKey)', 'getEvent(eventKey)'),
  m('arc', 'app', 2, 'dashed', 'stored fingerprint', 'dấu vân tay đã lưu'),
  m('app', 'user', 2, 'dashed', 'result: MATCH', 'kết quả: KHỚP'),

  m('user', 'app', 3, 'emphasis', 'share passport', 'chia sẻ passport'),
  m('app', 'link', 3, 'security', 'upload ciphertext', 'tải lên bản mã'),
  m('link', 'app', 3, 'dashed', 'short id', 'mã ngắn'),
  m('app', 'user', 3, 'dashed', 'link /p/id#key', 'liên kết rút gọn'),
  m('viewer', 'link', 3, 'default', 'open /p/id', 'mở /p/id'),
  m('link', 'viewer', 3, 'dashed', 'ciphertext', 'bản mã'),
  m('viewer', 'arc', 3, 'default', 'read fingerprints', 'đọc dấu vân tay'),
  m('arc', 'viewer', 3, 'dashed', 'match', 'khớp'),
]
