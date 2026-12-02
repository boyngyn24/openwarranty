import { useEffect, type ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { ConnectGate } from '@/components/ConnectGate'
import ErrorBoundary from '@/components/ErrorBoundary'
import Shell, { LangToggle, Logo } from '@/components/Shell'
import { logActivity } from '@/lib/activity'
import { useBootSession, useSession } from '@/lib/session'
import { useRecords } from '@/lib/useRecords'
import PublicOverview from '@/components/PublicOverview'
import Dashboard from '@/pages/Dashboard'
import Analysis from '@/pages/Analysis'
import Docs from '@/pages/Docs'
import Flowchart from '@/pages/Flowchart'
import Passport from '@/pages/Passport'
import Passports from '@/pages/Passports'
import ProductDetail from '@/pages/ProductDetail'
import ProductForm from '@/pages/ProductForm'
import Products from '@/pages/Products'
import Repairs from '@/pages/Repairs'
import Settings from '@/pages/Settings'
import VerifyCenter from '@/pages/VerifyCenter'
import Warranties from '@/pages/Warranties'

function Private({ children }: { children: ReactNode }) {
  const { isConnected } = useRecords()
  return isConnected ? <>{children}</> : <ConnectGate />
}

/** The Overview is public: the product intro and what is on chain, until someone signs in. */
function Home() {
  const { isConnected } = useRecords()
  return (
    <Shell>
      <ErrorBoundary>{isConnected ? <Dashboard /> : <PublicOverview />}</ErrorBoundary>
    </Shell>
  )
}

function Page({ children }: { children: ReactNode }) {
  return (
    <Shell>
      <ErrorBoundary>
        <Private>{children}</Private>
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
        <ErrorBoundary>{children}</ErrorBoundary>
      </main>
    </div>
  )
}

export default function App() {
  const { address } = useSession()
  useBootSession()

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
      <Route path="/flow" element={<Shell><ErrorBoundary><Flowchart /></ErrorBoundary></Shell>} />
      <Route path="/docs" element={<Shell><ErrorBoundary><Docs /></ErrorBoundary></Shell>} />
      <Route path="/settings" element={<Page><Settings /></Page>} />
      <Route path="/passport" element={<PublicPage><Passport /></PublicPage>} />
      <Route path="/p/:id" element={<PublicPage><Passport /></PublicPage>} />
      <Route path="/alerts" element={<Navigate to="/warranties" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
