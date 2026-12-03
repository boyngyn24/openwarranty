import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Download, ExternalLink, Trash2 } from 'lucide-react'
import { useT } from '@/i18n'
import { ARC_CHAIN_ID, REGISTRY_ADDRESS } from '@/contracts/registry'
import BackupCard from '@/components/BackupCard'
import DiagnosticsCard from '@/components/DiagnosticsCard'
import { clearActivity } from '@/lib/activity'
import { deleteImagesFor } from '@/lib/images'
import { lockBackup } from '@/lib/backupState'
import { buildExport, downloadJson } from '@/lib/export'
import { useRecords } from '@/lib/useRecords'
import { buildAddressExplorerUrl, requireChain } from '@/onchain-facts'
import { getPreferredAiProvider, loadAiConfig, setPreferredAiProvider, type AiProviderOption } from '@/lib/ask/remote'

export default function Settings() {
  const { t, lang, setLang } = useT()
  const { address, products, reset, log } = useRecords()
  const [secrets, setSecrets] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [aiProviders, setAiProviders] = useState<AiProviderOption[]>([])
  const [aiProvider, setAiProvider] = useState('')
  const [aiConfigLoaded, setAiConfigLoaded] = useState(false)
  const chain = requireChain(ARC_CHAIN_ID)

  useEffect(() => {
    let active = true
    void loadAiConfig().then((config) => {
      if (!active) return
      setAiProviders(config.providers)
      const saved = getPreferredAiProvider()
      const selected = saved && config.providers.some((p) => p.id === saved) ? saved : (config.defaultProvider ?? config.providers[0]?.id ?? '')
      setAiProvider(selected)
      if (selected) setPreferredAiProvider(selected)
      setAiConfigLoaded(true)
    })
    return () => {
      active = false
    }
  }, [])

  const selectedAiProvider = aiProviders.find((p) => p.id === aiProvider)

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="font-display text-3xl font-semibold tracking-tight">{t('navSettings')}</h1>

      <section className="card space-y-3 p-5">
        <h2 className="font-display text-lg font-semibold">{t('setLang')}</h2>
        <div className="flex gap-2">
          {([['vi', 'Tiếng Việt'], ['en', 'English']] as const).map(([l, label]) => (
            <button key={l} className={lang === l ? 'btn-primary' : 'btn-ghost'} onClick={() => setLang(l)} aria-pressed={lang === l}>
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="card space-y-3 p-5">
        <div>
          <h2 className="font-display text-lg font-semibold">{t('setAiProvider')}</h2>
          <p className="mt-1 text-sm text-ink-soft">{t('setAiProviderHelp')}</p>
        </div>
        {aiProviders.length > 0 ? (
          <>
            <label htmlFor="ask-ai-provider" className="text-sm font-medium text-ink">{t('setAiProviderLabel')}</label>
            <select
              id="ask-ai-provider"
              className="input w-full"
              value={aiProvider}
              onChange={(e) => {
                setAiProvider(e.target.value)
                setPreferredAiProvider(e.target.value)
                toast.success(t('setAiProviderSaved'))
              }}
            >
              {aiProviders.map((provider) => (
                <option key={provider.id} value={provider.id}>{provider.label}</option>
              ))}
            </select>
            {selectedAiProvider && (
              <p className="text-xs text-ink-mute">
                {t('setAiProviderModel')}: <span className="font-mono">{selectedAiProvider.model}</span>
              </p>
            )}
            <p className="text-xs text-ink-mute">{t('setAiProviderPrivacy')}</p>
          </>
        ) : (
          <p className="text-sm text-ink-mute">{aiConfigLoaded ? t('setAiProviderNone') : t('loading')}</p>
        )}
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-display text-lg font-semibold">{t('setNetwork')}</h2>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-ink-soft">{chain.name}</dt>
            <dd className="font-mono text-xs">{chain.chainId}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-ink-soft">{t('setContract')}</dt>
            <dd className="min-w-0">
              {REGISTRY_ADDRESS ? (
                <a href={buildAddressExplorerUrl(ARC_CHAIN_ID, REGISTRY_ADDRESS)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-mono text-xs text-navy hover:underline">
                  <span className="truncate">{REGISTRY_ADDRESS}</span> <ExternalLink size={12} />
                </a>
              ) : (
                <span className="text-red-600">{t('noContract')}</span>
              )}
            </dd>
          </div>
        </dl>
        <p className="text-xs text-ink-mute">{t('setOwnership')}</p>
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-display text-lg font-semibold">{t('setData')}</h2>
        <p className="text-sm text-ink-soft">{t('setDataBody')}</p>
        <label className="flex min-h-[44px] cursor-pointer items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={secrets} onChange={(e) => setSecrets(e.target.checked)} />
          {t('setExportSecrets')}
        </label>
        <button
          className="btn-ghost"
          disabled={!address || products.length === 0}
          onClick={() => {
            if (!address) return
            downloadJson(`openwarranty-${new Date().toISOString().slice(0, 10)}.json`, buildExport(address, products, secrets))
            log({ kind: 'data_exported', detail: `${products.length}` })
          }}
        >
          <Download size={16} /> {t('setExport')}
        </button>
      </section>

      <BackupCard />

      <DiagnosticsCard />

      <section className="card space-y-3 border-red-100 p-5">
        <h2 className="font-display text-lg font-semibold">{t('setReset')}</h2>
        <p className="text-sm text-ink-soft">{t('setResetBody')}</p>
        {!confirming ? (
          <button className="btn-ghost" onClick={() => setConfirming(true)} disabled={products.length === 0}>
            <Trash2 size={16} /> {t('setReset')}
          </button>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              className="btn bg-red-600 text-white hover:bg-red-700"
              onClick={() => {
                // lock first: an automatic backup must not copy the emptied data over a good one
                lockBackup()
                reset()
                clearActivity(address)
                if (address) void deleteImagesFor(address)
                log({ kind: 'data_reset' })
                setConfirming(false)
                toast.success(t('setResetDone'))
              }}
            >
              {t('setResetConfirm')}
            </button>
            <button className="btn-ghost" onClick={() => setConfirming(false)}>
              {t('cancel')}
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
