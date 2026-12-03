import type { Hex } from 'viem'
import { confirmFromChain } from '@/lib/anchor'
import { loadChainStats, myChainStats } from '@/lib/chainStats'
import { eventTypeIndex, recomputeLocal } from '@/lib/commitment'
import { verifyAgainstChain } from '@/lib/verify'
import { arcClient, readUsdc } from '@/lib/walletBalance'
import { warrantyStatus } from '@/lib/warranty'
import { search } from '../corpus'
import { brief, counts, pick, text, ToolError, t2, type ToolCtx } from './core'

type Args = Record<string, unknown>

const live = (ctx: ToolCtx) => ctx.getProducts().filter((p) => !p.archived)

export async function getWallet(_a: Args, ctx: ToolCtx) {
  if (!ctx.address) throw new ToolError(t2(ctx, 'Chưa đăng nhập.', 'Not signed in.'))
  const [usdc, chain] = await Promise.all([readUsdc(ctx.address), loadChainStats().catch(() => null)])
  const mine = chain ? myChainStats(ctx.address) : null
  return {
    signedInWith: ctx.kind === 'circle' ? 'Google (wallet managed by Circle, fees are sponsored)' : `${ctx.walletName ?? 'EVM wallet'} (pays network fees in test USDC)`,
    address: ctx.address,
    network: 'Arc Testnet (chain id 5042002)',
    usdcBalance: usdc ? `${usdc.text} USDC` : 'could not be read right now',
    devicesInThisBrowser: live(ctx).length,
    eventsAnchoredByThisWallet: mine ? mine.count : 'unknown',
  }
}

export function getOverview(_a: Args, ctx: ToolCtx) {
  const now = ctx.now()
  const products = live(ctx)
  const byCategory: Record<string, number> = {}
  const warranty = { active: 0, expiring: 0, expired: 0, none: 0 }
  const events = { total: 0, anchored: 0, waiting: 0, failed: 0 }
  const spend: Record<string, number> = {}
  let repairs = 0
  for (const p of products) {
    byCategory[p.core.category] = (byCategory[p.core.category] ?? 0) + 1
    warranty[warrantyStatus(p, now).kind]++
    const c = counts(p)
    events.total += c.total
    events.anchored += c.anchored
    events.waiting += c.waiting
    events.failed += c.failed
    repairs += p.repairs.length
    const price = Number((p.purchase?.price ?? '').replace(/[^\d]/g, ''))
    if (price > 0) spend[p.purchase?.currency || '?'] = (spend[p.purchase?.currency || '?'] ?? 0) + price
  }
  return { devices: products.length, byCategory, warranty, events, repairs, recordedSpending: spend }
}

export function listProducts(_a: Args, ctx: ToolCtx) {
  const now = ctx.now()
  return { products: live(ctx).map((p) => brief(p, now)) }
}

export function getProduct(a: Args, ctx: ToolCtx) {
  const p = pick(ctx, a.product)
  const now = ctx.now()
  return {
    ...brief(p, now),
    purchase: p.purchase ? { date: p.purchase.date, seller: p.purchase.seller, price: p.purchase.price, currency: p.purchase.currency } : null,
    warrantyDetail: p.warranty ? { provider: p.warranty.provider, type: p.warranty.type, start: p.warranty.start, end: p.warranty.end } : null,
    repairList: p.repairs.map((r) => ({ date: r.date, provider: r.provider, issue: r.issue, result: r.result, cost: r.cost, currency: r.currency })),
    documents: p.documents.length,
    reminder: p.reminder,
    eventList: p.events.map((e) => ({ version: e.version, type: e.type, createdAt: new Date(e.createdAt).toISOString().slice(0, 16), anchor: e.anchor.status, problem: e.anchor.error })),
  }
}

export async function getRegistryStats(_a: Args, ctx: ToolCtx) {
  const s = await loadChainStats()
  const mine = myChainStats(ctx.address)
  return {
    note: 'Public numbers read from the registry contract on Arc Testnet',
    eventsAnchored: s.total,
    productsWithProof: s.products,
    wallets: s.wallets,
    lastAnchorAt: s.lastAt ? new Date(s.lastAt * 1000).toISOString().slice(0, 16) : null,
    byType: s.byType,
    thisWallet: mine ? { events: mine.count, products: mine.products } : null,
  }
}

export function searchHelp(a: Args, ctx: ToolCtx) {
  const q = text(a.query, 200)
  if (!q) throw new ToolError(t2(ctx, 'Thiếu từ khóa.', 'Missing query.'))
  return { passages: search(q, ctx.lang, 3).map((c) => ({ title: c.title, text: c.text.slice(0, 700) })) }
}

/** Checks events against the registry. An event the chain confirms is marked Confirmed here too. */
export async function verifyEvents(a: Args, ctx: ToolCtx) {
  const products = a.product && !/^(all|everything|tat ca)$/i.test(text(a.product, 20)) ? [pick(ctx, a.product)] : live(ctx)
  const tally = { match: 0, mismatch: 0, notAnchored: 0, error: 0 }
  const problems: { device: string; event: string; state: string }[] = []
  let checked = 0
  for (const p of products) {
    for (const ev of p.events) {
      if (checked >= 40) break
      checked++
      const res = await verifyAgainstChain(arcClient(), {
        eventKey: ev.eventKey as Hex,
        commitment: recomputeLocal(ev),
        productKey: p.productKey as Hex,
        prevEventKey: ev.prevEventKey as Hex,
        version: ev.version,
        eventType: eventTypeIndex(ev.type),
      })
      if (res.state === 'MATCH') {
        tally.match++
        confirmFromChain(ctx.updateProduct, p.id, ev, res.onchain ? res.onchain.anchoredAt * 1000 : undefined)
      } else {
        if (res.state === 'MISMATCH') tally.mismatch++
        else if (res.state === 'NOT_ANCHORED') tally.notAnchored++
        else tally.error++
        if (problems.length < 8) problems.push({ device: p.core.name, event: ev.type, state: res.state })
      }
    }
  }
  const kind = tally.mismatch ? 'verify_mismatch' : tally.notAnchored ? 'verify_not_anchored' : 'verify_match'
  ctx.log({ kind, detail: `agent ${checked}` })
  return { checked, ...tally, problems, truncated: checked >= 40 || undefined }
}

const PAGES: Record<string, string> = {
  overview: '/',
  products: '/products',
  warranties: '/warranties',
  repairs: '/repairs',
  passports: '/passports',
  verify: '/verify',
  analysis: '/analysis',
  flow: '/flow',
  docs: '/docs',
  settings: '/settings',
  'new-product': '/products/new',
}

export function navigate(a: Args, ctx: ToolCtx) {
  const page = text(a.page, 30)
  if (!(page in PAGES)) throw new ToolError(t2(ctx, 'Trang không hợp lệ.', 'Unknown page.'))
  const path = page === 'products' && a.product ? `/products/${pick(ctx, a.product).id}` : PAGES[page]
  ctx.navigate(path)
  return { opened: path }
}

export function setLanguage(a: Args, ctx: ToolCtx) {
  if (a.lang !== 'vi' && a.lang !== 'en') throw new ToolError('lang must be vi or en')
  ctx.setLang(a.lang)
  return { language: a.lang }
}

export function setTheme(a: Args, ctx: ToolCtx) {
  if (a.theme !== 'dark' && a.theme !== 'light') throw new ToolError('theme must be dark or light')
  ctx.setTheme(a.theme)
  return { theme: a.theme }
}
