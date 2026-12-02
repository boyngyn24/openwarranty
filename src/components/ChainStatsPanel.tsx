import { useMemo } from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import { useT } from '@/i18n'
import AreaChart from '@/components/motion/AreaChart'
import CountUp from '@/components/motion/CountUp'
import { RecentAnchors, TopWallets, TypeBars, ago } from '@/components/ChainLists'
import { REGISTRY_ADDRESS } from '@/contracts/registry'
import { useChainStats } from '@/lib/chainStats'

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="card px-4 py-3.5">
      <div className="font-display text-2xl font-semibold tabular-nums">{children}</div>
      <div className="mt-0.5 text-xs text-ink-soft">{label}</div>
    </div>
  )
}

/** Public numbers read live from the registry on Arc: totals across every wallet, not just yours. */
export default function ChainStatsPanel() {
  const { t, lang } = useT()
  const { stats, loading, error, refresh } = useChainStats()
  const points = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(lang === 'vi' ? 'vi-VN' : 'en-GB', { day: 'numeric', month: 'short' })
    return (stats?.perDay ?? []).map((d) => ({ label: fmt.format(new Date(`${d.day}T00:00:00`)), value: d.count }))
  }, [stats, lang])

  if (!REGISTRY_ADDRESS) return <p className="card p-5 text-sm text-ink-soft">{t('chainNoContract')}</p>

  return (
    <section className="space-y-4" aria-busy={loading}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight">{t('chainTitle')}</h2>
          <p className="text-sm text-ink-soft">{t('chainSub')}</p>
        </div>
        <div className="flex items-center gap-3 text-xs text-ink-mute">
          {stats && (
            <span className="tabular-nums">
              {t('chainThrough')} {stats.throughBlock.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US')}
            </span>
          )}
          <button type="button" className="btn-ghost min-h-[36px] px-3 text-xs" onClick={refresh} disabled={loading}>
            {loading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} {t('chainRefresh')}
          </button>
        </div>
      </div>

      {error && !stats && (
        <div className="card flex items-center justify-between gap-3 p-4 text-sm">
          <span className="text-red-500">{t('chainError')}</span>
          <button type="button" className="btn-ghost min-h-[36px] px-3 text-xs" onClick={refresh}>
            {t('chainRetry')}
          </button>
        </div>
      )}

      {!stats && loading && <div className="card h-40 animate-pulse bg-surface-2" aria-hidden="true" />}

      {stats && stats.total === 0 && <p className="card p-5 text-sm text-ink-soft">{t('chainEmpty')}</p>}

      {stats && stats.total > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label={t('chainEvents')}>
              <CountUp value={stats.total} />
            </Stat>
            <Stat label={t('chainProducts')}>
              <CountUp value={stats.products} />
            </Stat>
            <Stat label={t('chainWallets')}>
              <CountUp value={stats.wallets} />
            </Stat>
            <Stat label={t('chainLast')}>
              <span className="text-lg">{stats.lastAt ? ago(stats.lastAt, lang) : t('chainNever')}</span>
            </Stat>
          </div>

          <div className="card p-5">
            <h3 className="mb-2 text-sm font-semibold">{t('chainPerDay')}</h3>
            <AreaChart points={points} ariaLabel={t('chainPerDay')} unit={t('chainPerDayUnit')} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card p-5">
              <h3 className="mb-3 text-sm font-semibold">{t('chainByType')}</h3>
              <TypeBars stats={stats} />
            </div>
            <div className="card p-5">
              <h3 className="mb-3 text-sm font-semibold">{t('chainTopWallets')}</h3>
              <TopWallets stats={stats} />
              <p className="mt-3 text-xs text-ink-mute">{t('chainWalletsNote')}</p>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold">{t('chainRecent')}</h3>
            <RecentAnchors logs={stats.recent} />
          </div>
        </>
      )}
    </section>
  )
}
