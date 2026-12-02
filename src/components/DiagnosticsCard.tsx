import { useState } from 'react'
import { useAccount, usePublicClient } from 'wagmi'
import { toast } from 'sonner'
import { AlertTriangle, CheckCircle2, Copy, Loader2, Stethoscope, XCircle } from 'lucide-react'
import { useT } from '@/i18n'
import { ARC_CHAIN_ID } from '@/contracts/registry'
import { runDiagnostics, type Check, type Level } from '@/lib/diagnostics'
import { useSession } from '@/lib/session'

const NAMES = {
  en: { rpc: 'Arc RPC providers', registry: 'Registry contract', wallet: 'Wallet', balance: 'Fee balance', fees: 'Network fees', dryrun: 'Dry run of an anchor', backend: 'App backend', explorer: 'Explorer data' },
  vi: { rpc: 'Nhà cung cấp RPC của Arc', registry: 'Contract registry', wallet: 'Ví', balance: 'Số dư trả phí', fees: 'Phí mạng', dryrun: 'Chạy thử một lần neo', backend: 'Backend của ứng dụng', explorer: 'Dữ liệu explorer' },
} as const

const ICON: Record<Level, { Icon: typeof CheckCircle2; cls: string }> = {
  ok: { Icon: CheckCircle2, cls: 'text-emerald-500' },
  warn: { Icon: AlertTriangle, cls: 'text-amber-500' },
  fail: { Icon: XCircle, cls: 'text-red-500' },
}

/** Checks everything an anchor depends on and shows the real result of each step. Sends no transaction. */
export default function DiagnosticsCard() {
  const { t, lang } = useT()
  const { address, kind } = useSession()
  const { chainId } = useAccount()
  const client = usePublicClient({ chainId: ARC_CHAIN_ID })
  const [checks, setChecks] = useState<Check[] | null>(null)
  const [busy, setBusy] = useState(false)
  const names = NAMES[lang] as Record<string, string>

  const run = async () => {
    if (!client) return
    setBusy(true)
    try {
      setChecks(await runDiagnostics({ client, address, kind, walletChainId: chainId }))
    } finally {
      setBusy(false)
    }
  }
  const report = () => (checks ?? []).map((c) => `${c.level.toUpperCase()} ${names[c.id] ?? c.id}: ${c.detail}`).join('\n')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(report())
      toast.success(t('pmCopied'))
    } catch {
      toast.error(t('walletFailed'))
    }
  }

  return (
    <section id="diagnostics" className="card scroll-mt-20 p-5" aria-labelledby="diag-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="diag-title" className="font-display text-lg font-semibold">
            {t('diagTitle')}
          </h2>
          <p className="text-xs text-ink-mute">{t('diagBody')}</p>
        </div>
        <button type="button" className="btn-ghost" disabled={busy} onClick={() => void run()}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Stethoscope size={15} />} {t('diagRun')}
        </button>
      </div>
      {checks && (
        <>
          <ul className="mt-4 divide-y divide-line/60 rounded-lg border border-line/70" aria-live="polite">
            {checks.map((c) => {
              const { Icon, cls } = ICON[c.level]
              return (
                <li key={c.id} className="flex items-start gap-3 px-3 py-2 text-sm">
                  <Icon size={16} className={`mt-0.5 shrink-0 ${cls}`} aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-semibold">{names[c.id] ?? c.id}</div>
                    <div className="break-words text-xs text-ink-soft">{c.detail}</div>
                  </div>
                </li>
              )
            })}
          </ul>
          <button type="button" className="btn-ghost mt-3" onClick={() => void copy()}>
            <Copy size={14} /> {t('diagCopy')}
          </button>
        </>
      )}
    </section>
  )
}
