import type { Product } from '@/lib/types'
import { warrantyStatus } from '@/lib/warranty'
import type { Action, Lang } from './playbook'

const T = {
  en: {
    head: 'Here is what I would do next:',
    allGood: 'Everything is up to date: no failed anchors, nothing waiting to be anchored and no warranty running out. A good moment to back up your records in Settings.',
    first: 'Add your first device. It takes a minute and everything else builds on it.',
    failed: (n: number, name: string) => `${n} anchor${n === 1 ? '' : 's'} failed on ${name}. Open it and press Anchor on Arc again.`,
    pending: (n: number, name: string) => `${n} event${n === 1 ? '' : 's'} on ${name} ${n === 1 ? 'is' : 'are'} not anchored yet. Anchor them so a buyer can verify the history.`,
    expired: (name: string, d: number) => `The warranty of ${name} ended ${Math.abs(d)} day${Math.abs(d) === 1 ? '' : 's'} ago. Record a repair or update the warranty if it was extended.`,
    expiring: (name: string, d: number) => `The warranty of ${name} ends in ${d} day${d === 1 ? '' : 's'}. Check the device now and record any issue while it is covered.`,
    noWarranty: (name: string) => `${name} has no warranty end date. Add it to get reminders.`,
    open: (name: string) => `Open ${name}`,
  },
  vi: {
    head: 'Đây là việc tôi sẽ làm tiếp theo:',
    allGood: 'Mọi thứ đã cập nhật: không có lần neo thất bại, không có gì chờ neo và không bảo hành nào sắp hết. Đây là lúc tốt để sao lưu hồ sơ trong Cài đặt.',
    first: 'Thêm thiết bị đầu tiên của bạn. Chỉ mất một phút và mọi thứ khác dựa vào đó.',
    failed: (n: number, name: string) => `${n} lần neo thất bại ở ${name}. Mở sản phẩm và bấm Neo lên Arc lại.`,
    pending: (n: number, name: string) => `${n} sự kiện của ${name} chưa neo. Hãy neo để người mua kiểm tra được lịch sử.`,
    expired: (name: string, d: number) => `Bảo hành của ${name} đã hết ${Math.abs(d)} ngày. Ghi lần sửa chữa hoặc cập nhật bảo hành nếu được gia hạn.`,
    expiring: (name: string, d: number) => `Bảo hành của ${name} còn ${d} ngày. Kiểm tra thiết bị ngay và ghi lại sự cố khi còn được bảo hành.`,
    noWarranty: (name: string) => `${name} chưa có ngày hết bảo hành. Thêm để nhận nhắc hạn.`,
    open: (name: string) => `Mở ${name}`,
  },
} as const

export interface NextSteps {
  text: string
  actions: Action[]
}

/** A short, ordered to-do list built from the user's own records. Failures first, then anchoring, then deadlines. */
export function nextSteps(products: Product[], lang: Lang, now: number): NextSteps {
  const t = T[lang]
  const live = products.filter((p) => !p.archived)
  if (live.length === 0) return { text: t.first, actions: [{ to: '/products/new', label: lang === 'vi' ? 'Thêm thiết bị' : 'Add a device' }] }

  const lines: { text: string; action: Action }[] = []
  const open = (p: Product): Action => ({ to: `/products/${p.id}`, label: t.open(p.core.name) })

  for (const p of live) {
    const n = p.events.filter((e) => e.anchor.status === 'FAILED').length
    if (n) lines.push({ text: t.failed(n, p.core.name), action: open(p) })
  }
  for (const p of live) {
    const n = p.events.filter((e) => e.anchor.status !== 'CONFIRMED' && e.anchor.status !== 'FAILED').length
    if (n) lines.push({ text: t.pending(n, p.core.name), action: open(p) })
  }
  const due = live
    .map((p) => ({ p, s: warrantyStatus(p, now) }))
    .filter((x) => x.s.kind === 'expired' || x.s.kind === 'expiring')
    .sort((a, b) => (a.s.daysLeft ?? 0) - (b.s.daysLeft ?? 0))
  for (const { p, s } of due) lines.push({ text: s.kind === 'expired' ? t.expired(p.core.name, s.daysLeft ?? 0) : t.expiring(p.core.name, s.daysLeft ?? 0), action: open(p) })
  for (const p of live) if (!p.warranty?.end) lines.push({ text: t.noWarranty(p.core.name), action: open(p) })

  if (lines.length === 0) return { text: t.allGood, actions: [{ to: '/settings', label: lang === 'vi' ? 'Mở Cài đặt' : 'Open Settings' }] }
  const top = lines.slice(0, 4)
  const seen = new Set<string>()
  const actions = top.map((l) => l.action).filter((a) => (seen.has(a.to) ? false : (seen.add(a.to), true)))
  return { text: [t.head, ...top.map((l, i) => `${i + 1}. ${l.text}`)].join('\n'), actions }
}
