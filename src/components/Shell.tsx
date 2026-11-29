import { useState, type FormEvent, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAccount } from 'wagmi'
import { ConnectKitButton } from 'connectkit'
import {
  Bell,
  BookOpen,
  CalendarClock,
  GitBranch,
  LayoutGrid,
  Package,
  Search,
  Settings as SettingsIcon,
  Share2,
  ShieldCheck,
  Wrench,
  type LucideIcon,
  LogOut,
} from 'lucide-react'
import { useT } from '@/i18n'
import type { DictKey } from '@/i18n/en'
import { ARC_CHAIN_ID } from '@/contracts/registry'
import { requireChain } from '@/onchain-facts'
import { useRecords } from '@/lib/useRecords'
import { collectAlerts } from '@/lib/warranty'
import { NetworkGuard, UsdcBalance } from './NetworkGuard'

interface NavItem {
  to: string
  key: DictKey
  icon: LucideIcon
  end?: boolean
}

const NAV: NavItem[] = [
  { to: '/', key: 'navOverview', icon: LayoutGrid, end: true },
  { to: '/products', key: 'navMyProducts', icon: Package },
  { to: '/warranties', key: 'navWarranties', icon: CalendarClock },
  { to: '/repairs', key: 'navRepairs', icon: Wrench },
  { to: '/passports', key: 'navPassports', icon: Share2 },
  { to: '/verify', key: 'navVerify', icon: ShieldCheck },
  { to: '/flow', key: 'navFlow', icon: GitBranch },
  { to: '/docs', key: 'navDocs', icon: BookOpen },
]

const TITLES: [string, DictKey][] = [
  ['/products/new', 'addProduct'],
  ['/products', 'navMyProducts'],
  ['/warranties', 'navWarranties'],
  ['/repairs', 'navRepairs'],
  ['/passports', 'navPassports'],
  ['/verify', 'navVerify'],
  ['/flow', 'navFlow'],
  ['/docs', 'navDocs'],
  ['/settings', 'navSettings'],
]

function pageTitle(path: string): DictKey {
  if (path === '/') return 'navOverview'
  return TITLES.find(([p]) => path === p || path.startsWith(`${p}/`))?.[1] ?? 'navOverview'
}

export function Logo({ compact = false }: { compact?: boolean }) {
  const { t } = useT()
  return (
    <NavLink to="/" className="flex items-center gap-3">
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#3B72F6] to-[#6A4DF0] font-display text-base font-bold text-white shadow-card">
        OW
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block font-display text-lg font-semibold tracking-tight">{t('appName')}</span>
          <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-mute">{t('brandSub')}</span>
        </span>
      )}
    </NavLink>
  )
}

function initials(address?: string) {
  return address ? address.slice(2, 4).toUpperCase() : '··'
}

export function LangToggle() {
  const { lang, setLang, t } = useT()
  return (
    <div className="flex rounded-xl bg-white p-0.5 ring-1 ring-line" role="group" aria-label={t('setLang')}>
      {(['vi', 'en'] as const).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`min-h-[34px] rounded-[10px] px-2.5 text-xs font-bold uppercase tracking-wider ${lang === l ? 'bg-navy text-white' : 'text-ink-soft'}`}
        >
          {l}
        </button>
      ))}
    </div>
  )
}

function Sidebar() {
  const { t } = useT()
  const { address, products, kind } = useRecords()
  const chain = requireChain(ARC_CHAIN_ID)
  const count = products.filter((p) => !p.archived).length
  const link = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${
      isActive ? 'bg-navy/10 text-navy' : 'text-ink-soft hover:bg-canvas hover:text-ink'
    }`
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[260px] flex-col border-r border-line bg-white px-4 py-5 lg:flex">
      <div className="px-2">
        <Logo />
      </div>
      <div className="mt-8 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-mute">{t('workspace')}</div>
      <nav className="mt-2 flex-1 space-y-1 overflow-y-auto">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={link}>
            <n.icon size={18} />
            <span className="flex-1">{t(n.key)}</span>
            {n.to === '/products' && (
              <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-bold tabular-nums text-ink-soft ring-1 ring-line">{String(count).padStart(2, '0')}</span>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="mb-3 rounded-2xl border border-navy/15 bg-navy/5 p-4">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> {t('networkLabel')}
          </span>
          <span className="rounded-md bg-navy/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-navy">{t('testnetChip')}</span>
        </div>
        <div className="mt-2 font-display text-lg font-semibold">{chain.name}</div>
        <div className="mt-0.5 text-xs text-ink-soft">Chain ID {chain.chainId}</div>
        <div className="mt-0.5 text-xs text-ink-mute">{t('networkNote')}</div>
      </div>
      <NavLink to="/settings" className={link}>
        <SettingsIcon size={18} /> {t('navSettings')}
      </NavLink>
      <div className="mt-3 flex items-center gap-3 border-t border-line px-2 pt-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-navy/10 text-xs font-bold text-navy">{initials(address)}</span>
        <div className="min-w-0 leading-tight">
          <div className="truncate font-mono text-xs font-semibold">{address ? `${address.slice(0, 6)}…${address.slice(-4)}` : '—'}</div>
          <div className="text-[11px] text-ink-mute">{kind === 'circle' ? t('badgeGoogle') : kind === 'evm' ? t('badgeEvm') : t('personalWorkspace')}</div>
        </div>
      </div>
    </aside>
  )
}

function Topbar() {
  const { t } = useT()
  const loc = useLocation()
  const navigate = useNavigate()
  const { chainId } = useAccount()
  const { products, address, kind, isConnected, logout } = useRecords()
  const [q, setQ] = useState('')
  const alerts = collectAlerts(products).length
  const wrong = kind === 'evm' && chainId !== ARC_CHAIN_ID

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void navigate(q.trim() ? `/products?q=${encodeURIComponent(q.trim())}` : '/products')
  }

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
      <div className="flex items-center gap-3 px-4 py-3 lg:px-8">
        <div className="lg:hidden">
          <Logo compact />
        </div>
        <div className="hidden min-w-0 items-center gap-1.5 text-sm lg:flex">
          <span className="text-ink-mute">{t('workspace').charAt(0) + t('workspace').slice(1).toLowerCase()}</span>
          <span className="text-ink-mute">/</span>
          <span className="truncate font-semibold">{t(pageTitle(loc.pathname))}</span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <form onSubmit={submit} className="hidden md:block">
            <label className="relative block">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchPlaceholder')} className="input h-10 min-h-0 w-64 pl-9 text-sm" />
            </label>
          </form>
          <span className={`hidden items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ring-1 sm:inline-flex ${wrong ? 'bg-amber-50 text-amber-800 ring-amber-200' : 'bg-white text-ink ring-line'}`}>
            <span className={`h-2 w-2 rounded-full ${wrong ? 'bg-amber-500' : isConnected ? 'bg-emerald-500' : 'bg-stone-300'}`} />
            {wrong ? t('wrongNetworkShort') : 'Arc Testnet'}
          </span>
          <UsdcBalance />
          <NavLink to="/warranties" aria-label={t('navWarranties')} className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white text-ink-soft ring-1 ring-line hover:text-ink">
            <Bell size={17} />
            {alerts > 0 && <span className="absolute -right-1 -top-1 min-w-[18px] rounded-full bg-amber-500 px-1 text-center text-[10px] font-bold text-white">{alerts}</span>}
          </NavLink>
          <LangToggle />
          {kind === 'circle' ? (
            <>
              <span className="hidden items-center gap-1.5 rounded-full bg-navy/10 px-2.5 py-1.5 text-xs font-bold text-navy sm:inline-flex">{t('badgeGoogle')}</span>
              <button onClick={logout} aria-label={t('signOut')} title={t('signOut')} className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-ink-soft ring-1 ring-line hover:text-ink">
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <ConnectKitButton.Custom>
              {({ show, isConnected: ok }) =>
                ok ? (
                  <button onClick={show} aria-label={t('connectWallet')} className="flex h-10 w-10 items-center justify-center rounded-full bg-navy/10 text-xs font-bold text-navy hover:bg-navy/20">
                    {initials(address)}
                  </button>
                ) : (
                  <button onClick={show} className="btn-primary min-h-[40px] px-3.5 text-sm">
                    {t('connectWallet')}
                  </button>
                )
              }
            </ConnectKitButton.Custom>
          )}
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-t border-line px-3 py-1.5 lg:hidden">
        {[...NAV, { to: '/settings', key: 'navSettings' as DictKey, icon: SettingsIcon }].map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={'end' in n ? n.end : false}
            className={({ isActive }) => `flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ${isActive ? 'bg-navy/10 text-navy' : 'text-ink-soft'}`}
          >
            <n.icon size={15} /> {t(n.key)}
          </NavLink>
        ))}
      </nav>
    </header>
  )
}

export default function Shell({ children }: { children: ReactNode }) {
  const loc = useLocation()
  return (
    <div className="min-h-dvh bg-canvas lg:pl-[260px]">
      <Sidebar />
      <Topbar />
      <NetworkGuard />
      <main key={loc.pathname} className="mx-auto max-w-6xl px-4 pb-24 pt-6 lg:px-8">
        {children}
      </main>
    </div>
  )
}
