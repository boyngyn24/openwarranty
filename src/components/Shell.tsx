import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAccount } from 'wagmi'
import { ConnectKitButton } from 'connectkit'
import { motion, useReducedMotion } from 'framer-motion'
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarClock,
  GitBranch,
  LayoutGrid,
  Moon,
  Package,
  Search,
  Settings as SettingsIcon,
  Share2,
  ShieldCheck,
  Sun,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { useT } from '@/i18n'
import type { DictKey } from '@/i18n/en'
import { ARC_CHAIN_ID } from '@/contracts/registry'
import { requireChain } from '@/onchain-facts'
import { useRecords } from '@/lib/useRecords'
import { useTheme } from '@/lib/theme'
import { collectAlerts } from '@/lib/warranty'
import { initialsOf } from '@/lib/format'
import CommandPalette from './CommandPalette'
import { NetworkGuard, UsdcBalance } from './NetworkGuard'
import ProfileMenu from './ProfileMenu'

interface NavItem {
  to: string
  key: DictKey
  icon: LucideIcon
  end?: boolean
}

const PLATFORM: NavItem[] = [
  { to: '/', key: 'navOverview', icon: LayoutGrid, end: true },
  { to: '/products', key: 'navMyProducts', icon: Package },
  { to: '/warranties', key: 'navWarranties', icon: CalendarClock },
  { to: '/repairs', key: 'navRepairs', icon: Wrench },
  { to: '/passports', key: 'navPassports', icon: Share2 },
  { to: '/verify', key: 'navVerify', icon: ShieldCheck },
  { to: '/analysis', key: 'navAnalysis', icon: BarChart3 },
]
const SYSTEM: NavItem[] = [
  { to: '/flow', key: 'navFlow', icon: GitBranch },
  { to: '/docs', key: 'navDocs', icon: BookOpen },
  { to: '/settings', key: 'navSettings', icon: SettingsIcon },
]
const ALL: NavItem[] = [...PLATFORM, ...SYSTEM]

const TITLES: [string, DictKey][] = [
  ['/products/new', 'addProduct'],
  ['/products', 'navMyProducts'],
  ['/warranties', 'navWarranties'],
  ['/repairs', 'navRepairs'],
  ['/passports', 'navPassports'],
  ['/verify', 'navVerify'],
  ['/analysis', 'navAnalysis'],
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
    <NavLink to="/" className="group flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy font-display text-sm font-bold text-white transition-transform duration-200 group-hover:scale-105">OW</span>
      {!compact && (
        <span className="leading-tight">
          <span className="block font-display text-base font-semibold tracking-tight">{t('appName')}</span>
          <span className="block text-xs text-ink-mute">{t('brandSub')}</span>
        </span>
      )}
    </NavLink>
  )
}

export function LangToggle() {
  const { lang, setLang, t } = useT()
  return (
    <div className="flex rounded-lg border border-line bg-surface p-0.5" role="group" aria-label={t('setLang')}>
      {(['vi', 'en'] as const).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`min-h-[32px] rounded-md px-2.5 text-xs font-semibold transition-colors duration-150 active:scale-95 ${lang === l ? 'bg-navy text-white' : 'text-ink-soft hover:text-ink'}`}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  )
}

function ThemeToggle() {
  const { t } = useT()
  const { theme, toggle } = useTheme()
  const dark = theme === 'dark'
  const icon = 'absolute transition-all duration-300 ease-out'
  return (
    <button
      onClick={toggle}
      aria-label={dark ? t('themeToLight') : t('themeToDark')}
      title={dark ? t('themeToLight') : t('themeToDark')}
      className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface text-ink-soft transition duration-150 hover:border-ink-mute/50 hover:text-ink active:scale-95"
    >
      <Sun size={17} className={`${icon} ${dark ? 'rotate-0 scale-100 opacity-100' : 'rotate-90 scale-50 opacity-0'}`} />
      <Moon size={17} className={`${icon} ${dark ? '-rotate-90 scale-50 opacity-0' : 'rotate-0 scale-100 opacity-100'}`} />
    </button>
  )
}

function SideLink({ item, badge }: { item: NavItem; badge?: number }) {
  const { t } = useT()
  const reduce = useReducedMotion()
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        `group relative flex min-h-[40px] items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors duration-150 ${isActive ? 'text-ink' : 'text-ink-soft hover:text-ink'}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-lg bg-surface-2 ring-1 ring-line" transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 42 }} />
          )}
          <item.icon size={17} className="relative transition-transform duration-150 group-hover:scale-110" />
          <span className="relative flex-1">{t(item.key)}</span>
          {badge !== undefined && <span className="relative rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-ink-soft ring-1 ring-line">{badge}</span>}
        </>
      )}
    </NavLink>
  )
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

function Sidebar({ onSearch }: { onSearch: () => void }) {
  const { t } = useT()
  const { address, products, kind, name, email } = useRecords()
  const chain = requireChain(ARC_CHAIN_ID)
  const count = products.filter((p) => !p.archived).length
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[256px] flex-col border-r border-line bg-canvas px-3 py-4 lg:flex">
      <div className="px-2">
        <Logo />
      </div>
      <button
        onClick={onSearch}
        className="mt-5 flex min-h-[40px] items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm text-ink-mute transition duration-150 hover:border-ink-mute/50 hover:text-ink-soft active:scale-[0.98]"
      >
        <Search size={15} />
        <span className="flex-1 text-left">{t('searchShort')}</span>
        <kbd className="rounded border border-line px-1.5 text-[11px]">{isMac ? '⌘' : 'Ctrl'} K</kbd>
      </button>
      <nav className="mt-5 flex-1 space-y-5 overflow-y-auto">
        <div>
          <div className="mb-1 px-3 text-xs font-medium text-ink-mute">{t('navPlatform')}</div>
          <div className="space-y-0.5">
            {PLATFORM.map((n) => (
              <SideLink key={n.to} item={n} badge={n.to === '/products' ? count : undefined} />
            ))}
          </div>
        </div>
        <div>
          <div className="mb-1 px-3 text-xs font-medium text-ink-mute">{t('navSystem')}</div>
          <div className="space-y-0.5">
            {SYSTEM.map((n) => (
              <SideLink key={n.to} item={n} />
            ))}
          </div>
        </div>
      </nav>
      <p className="mb-3 px-3 text-xs leading-relaxed text-ink-mute">
        {chain.name} · Chain ID {chain.chainId}
        <br />
        {t('networkNote')}
      </p>
      <div className="flex items-center gap-3 border-t border-line px-2 pt-3">
        {/* unslop-anything-ignore icon-tile */}
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-bold text-ink-soft ring-1 ring-line">{initialsOf(name, address)}</span>
        <div className="min-w-0 leading-tight">
          {name ? (
            <div className="truncate text-sm font-semibold">{name}</div>
          ) : (
            <div className="truncate font-mono text-xs font-semibold">{address ? `${address.slice(0, 6)}…${address.slice(-4)}` : '—'}</div>
          )}
          <div className="truncate text-[11px] text-ink-mute" title={email}>
            {kind === 'circle' ? email ?? t('badgeGoogle') : kind === 'evm' ? t('badgeEvm') : t('personalWorkspace')}
          </div>
        </div>
      </div>
    </aside>
  )
}

function Topbar({ onSearch }: { onSearch: () => void }) {
  const { t } = useT()
  const loc = useLocation()
  const { chainId } = useAccount()
  const { products, isConnected, kind } = useRecords()
  const alerts = collectAlerts(products).length
  const wrong = kind === 'evm' && chainId !== ARC_CHAIN_ID

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas/80 backdrop-blur-md">
      <div className="flex items-center gap-3 px-4 py-3 lg:px-8">
        <div className="lg:hidden">
          <Logo compact />
        </div>
        <div className="hidden min-w-0 lg:block">
          <span key={loc.pathname} className="page-in block truncate text-sm font-semibold">
            {t(pageTitle(loc.pathname))}
          </span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={onSearch}
            aria-label={t('cmdTitle')}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface text-ink-soft transition duration-150 hover:border-ink-mute/50 hover:text-ink active:scale-95 lg:hidden"
          >
            <Search size={17} />
          </button>
          <span className={`hidden items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold sm:inline-flex ${wrong ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-line bg-surface text-ink'}`}>
            {/* unslop-anything-ignore status-dot */}
            <span className={`h-2 w-2 rounded-full ${wrong ? 'bg-amber-500' : isConnected ? 'bg-emerald-500' : 'bg-stone-300'}`} />
            {wrong ? t('wrongNetworkShort') : 'Arc Testnet'}
          </span>
          <UsdcBalance />
          <NavLink to="/warranties" aria-label={t('navWarranties')} className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface text-ink-soft transition duration-150 hover:border-ink-mute/50 hover:text-ink active:scale-95">
            <Bell size={17} />
            {alerts > 0 && <span className="absolute -right-1 -top-1 min-w-[18px] rounded-full bg-amber-500 px-1 text-center text-[10px] font-bold text-white">{alerts}</span>}
          </NavLink>
          <ThemeToggle />
          <LangToggle />
          {isConnected ? (
            <ProfileMenu />
          ) : (
            <ConnectKitButton.Custom>
              {({ show }) => (
                <button onClick={show} className="btn-primary min-h-[40px] px-3.5 text-sm">
                  {t('connectWallet')}
                </button>
              )}
            </ConnectKitButton.Custom>
          )}
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-t border-line px-3 py-1.5 lg:hidden">
        {ALL.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) => `flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors ${isActive ? 'bg-surface-2 text-ink' : 'text-ink-soft'}`}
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
  const [palette, setPalette] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((o) => !o)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="min-h-dvh bg-canvas lg:pl-[256px]">
      <Sidebar onSearch={() => setPalette(true)} />
      <Topbar onSearch={() => setPalette(true)} />
      <NetworkGuard />
      <main key={loc.pathname} className="page-in mx-auto max-w-6xl px-4 pb-24 pt-6 lg:px-8">
        {children}
      </main>
      {palette && <CommandPalette links={ALL} onClose={() => setPalette(false)} />}
    </div>
  )
}
