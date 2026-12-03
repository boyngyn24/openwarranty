import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { ConnectGate } from '@/components/ConnectGate'
import ErrorBoundary from '@/components/ErrorBoundary'
import Shell, { LangToggle, Logo } from '@/components/Shell'
import { logActivity } from '@/lib/activity'
import { useBootSession, useSession } from '@/lib/session'
import { useRecords } from '@/lib/useRecords'
import PublicOverview from '@/components/PublicOverview'
import LegalLinks from '@/components/LegalLinks'

// Every page is its own chunk: a visitor opening a passport link does not download the dashboard, charts or docs.
const loaders = {
  Dashboard: () => import('@/pages/Dashboard'),
  Analysis: () => import('@/pages/Analysis'),
  Docs: () => import('@/pages/Docs'),
  Flowchart: () => import('@/pages/Flowchart'),
  Passport: () => import('@/pages/Passport'),
  Passports: () => import('@/pages/Passports'),
  ProductDetail: () => import('@/pages/ProductDetail'),
  ProductForm: () => import('@/pages/ProductForm'),
  Products: () => import('@/pages/Products'),
  Repairs: () => import('@/pages/Repairs'),
  Settings: () => import('@/pages/Settings'),
  VerifyCenter: () => import('@/pages/VerifyCenter'),
  Warranties: () => import('@/pages/Warranties'),
}
const Dashboard = lazy(loaders.Dashboard)
const Analysis = lazy(loaders.Analysis)
const Docs = lazy(loaders.Docs)
const Flowchart = lazy(loaders.Flowchart)
const Passport = lazy(loaders.Passport)
const Passports = lazy(loaders.Passports)
const ProductDetail = lazy(loaders.ProductDetail)
const ProductForm = lazy(loaders.ProductForm)
const Products = lazy(loaders.Products)
const Repairs = lazy(loaders.Repairs)
const Settings = lazy(loaders.Settings)
const VerifyCenter = lazy(loaders.VerifyCenter)
const Warranties = lazy(loaders.Warranties)
const Legal = lazy(() => import('@/pages/Legal'))

/** Pages a signed-in user opens first. Fetched in idle time so the next click does not wait for the network. */
const WARM: (keyof typeof loaders)[] = ['Dashboard', 'Products', 'ProductDetail', 'ProductForm', 'Warranties']
function warmPages() {
  const run = () => {
    for (const name of WARM) void loaders[name]().catch(() => undefined)
  }
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 4000 })
  else setTimeout(run, 1500)
}

function PageFallback() {
  return (
    <div className="flex items-center justify-center gap-2 p-10 text-ink-soft" role="status" aria-live="polite">
      <Loader2 size={16} className="animate-spin" />
    </div>
  )
}

function Private({ children }: { children: ReactNode }) {
  const { isConnected } = useRecords()
  return isConnected ? <>{children}</> : <ConnectGate />
}

/** The Overview is public: the product intro and what is on chain, until someone signs in. */
function Home() {
  const { isConnected } = useRecords()
  return (
    <Shell>
      <ErrorBoundary>{isConnected ? <Suspense fallback={<PageFallback />}><Dashboard /></Suspense> : <PublicOverview />}</ErrorBoundary>
    </Shell>
  )
}

function Page({ children }: { children: ReactNode }) {
  return (
    <Shell>
      <ErrorBoundary>
        <Private>
          <Suspense fallback={<PageFallback />}>{children}</Suspense>
        </Private>
      </ErrorBoundary>
    </Shell>
  )
}

/** Read-only passport viewers need no wallet and no workspace chrome. */
function PublicPage({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Logo />
          <LangToggle />
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-24 pt-6">
        <ErrorBoundary>
          <Suspense fallback={<PageFallback />}>{children}</Suspense>
        </ErrorBoundary>
        <LegalLinks className="mt-10" />
      </main>
    </div>
  )
}

export default function App() {
  const { address } = useSession()
  useBootSession()

  // Once someone is signed in, fetch the pages they are likely to open next.
  useEffect(() => {
    if (address) warmPages()
  }, [address])

  // One activity entry per wallet per browser session.
  useEffect(() => {
    if (!address) return
    const flag = `openwarranty:session:${address.toLowerCase()}`
    try {
      if (sessionStorage.getItem(flag)) return
      sessionStorage.setItem(flag, '1')
    } catch {
      // sessionStorage unavailable: log every mount
    }
    logActivity(address, { kind: 'wallet_connected', detail: `${address.slice(0, 6)}…${address.slice(-4)}` })
  }, [address])

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/products" element={<Page><Products /></Page>} />
      <Route path="/products/new" element={<Page><ProductForm /></Page>} />
      <Route path="/products/:id" element={<Page><ProductDetail /></Page>} />
      <Route path="/warranties" element={<Page><Warranties /></Page>} />
      <Route path="/repairs" element={<Page><Repairs /></Page>} />
      <Route path="/passports" element={<Page><Passports /></Page>} />
      <Route path="/verify" element={<Page><VerifyCenter /></Page>} />
      <Route path="/analysis" element={<Page><Analysis /></Page>} />
      <Route path="/flow" element={<Shell><ErrorBoundary><Suspense fallback={<PageFallback />}><Flowchart /></Suspense></ErrorBoundary></Shell>} />
      <Route path="/docs" element={<Shell><ErrorBoundary><Suspense fallback={<PageFallback />}><Docs /></Suspense></ErrorBoundary></Shell>} />
      <Route path="/settings" element={<Page><Settings /></Page>} />
      <Route path="/passport" element={<PublicPage><Passport /></PublicPage>} />
      <Route path="/p/:id" element={<PublicPage><Passport /></PublicPage>} />
      <Route path="/about" element={<PublicPage><Legal page="about" /></PublicPage>} />
      <Route path="/privacy" element={<PublicPage><Legal page="privacy" /></PublicPage>} />
      <Route path="/terms" element={<PublicPage><Legal page="terms" /></PublicPage>} />
      <Route path="/alerts" element={<Navigate to="/warranties" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
