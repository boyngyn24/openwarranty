import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useSignMessage } from 'wagmi'
import { CloudUpload, ImageUp, Loader2, Lock, RotateCcw, ShieldAlert, Trash2 } from 'lucide-react'
import { useT } from '@/i18n'
import { formatDateTime } from '@/lib/format'
import type { DictKey } from '@/i18n/en'
import { BackupError, MIN_PASSPHRASE } from '@/lib/backup'
import {
  applyRestore,
  lockBackup,
  overwrite,
  previewRestore,
  removeBackup,
  saveNow,
  setAuto,
  syncPhotosNow,
  unlock,
  useBackupState,
  type BackupCtx,
  type RestorePreview,
} from '@/lib/backupState'
import { useSession } from '@/lib/session'

function errorText(e: unknown, t: (k: DictKey) => string): string {
  const kind = e instanceof BackupError ? e.kind : 'server'
  return t(`bkErr_${kind}` as DictKey)
}

export default function BackupCard() {
  const { t, lang } = useT()
  const { address, kind } = useSession()
  const { signMessageAsync } = useSignMessage()
  const st = useBackupState()
  const [pass, setPass] = useState('')
  const [confirm, setConfirm] = useState('')
  const [needConfirm, setNeedConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [preview, setPreview] = useState<RestorePreview | 'none' | null>(null)
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const ctx = useMemo<BackupCtx | null>(() => {
    if (!address || !kind) return null
    return { address, how: kind === 'evm' ? { kind: 'evm', sign: (message) => signMessageAsync({ message }) } : { kind: 'circle' } }
  }, [address, kind, signMessageAsync])

  // A different wallet must never reuse this key.
  useEffect(() => {
    if (st.address && address && st.address.toLowerCase() !== address.toLowerCase()) lockBackup()
  }, [address, st.address])

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setMsg(null)
    try {
      await fn()
    } catch (e) {
      setMsg(errorText(e, t))
    } finally {
      setBusy(false)
    }
  }

  const submit = () => {
    if (!ctx) return
    if (pass.length < MIN_PASSPHRASE) return setMsg(t('bkTooShort'))
    if (needConfirm && confirm !== pass) return setMsg(t('bkMismatch'))
    void run(async () => {
      const r = await unlock(ctx, pass, confirm)
      if (r === 'needConfirm') {
        setNeedConfirm(true)
        setMsg(t('bkNoneFound'))
        return
      }
      setPass('')
      setConfirm('')
      setNeedConfirm(false)
    })
  }

  const openRestore = () =>
    void run(async () => {
      const p = await previewRestore()
      setPreview(p ?? 'none')
    })

  const applyNow = () => {
    if (!preview || preview === 'none') return
    applyRestore(preview, mode)
    setPreview(null)
    toast.success(t('bkRestored'))
  }

  const status = (() => {
    if (st.status === 'saving') return t('bkSaving')
    if (st.status === 'conflict') return t('bkConflict')
    if (st.status === 'needsSign') return t('bkNeedSign')
    if (st.status === 'error' && st.error) return t(`bkErr_${st.error}` as DictKey)
    if (st.status === 'dirty') return t('bkDirty')
    if (st.lastSavedAt) return `${t('bkSaved')} · ${formatDateTime(st.lastSavedAt, lang)}`
    return t('bkNever')
  })()
  const bad = st.status === 'conflict' || st.status === 'error' || st.status === 'needsSign'

  return (
    <section className="card space-y-4 p-5">
      <div className="flex items-start gap-3">
        <CloudUpload size={20} className="mt-1 shrink-0 text-navy" />
        <div>
          <h2 className="font-display text-lg font-semibold">{t('bkTitle')}</h2>
          <p className="mt-1 text-sm text-ink-soft">{t('bkIntro')}</p>
        </div>
      </div>
      <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
        <ShieldAlert size={16} className="mt-0.5 shrink-0" /> {t('bkWarn')}
      </p>

      {st.phase !== 'ready' ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <label className="block text-sm font-semibold">
            {t('bkPass')}
            <input type="password" autoComplete="new-password" className="input mt-1" value={pass} onChange={(e) => setPass(e.target.value)} disabled={busy} />
          </label>
          {needConfirm && (
            <label className="block text-sm font-semibold">
              {t('bkPassConfirm')}
              <input type="password" autoComplete="new-password" className="input mt-1" value={confirm} onChange={(e) => setConfirm(e.target.value)} disabled={busy} />
            </label>
          )}
          <p className="text-xs text-ink-mute">{t('bkPassHint')}</p>
          <button type="submit" className="btn-primary" disabled={busy || !ctx || pass.length === 0}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />} {busy ? t('bkWorking') : t('bkUnlock')}
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          <p className={`text-sm ${bad ? 'text-red-600' : 'text-ink-soft'}`} aria-live="polite">
            {status}
          </p>

          {!st.synced && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{t('bkNotSynced')}</p>}

          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" onClick={openRestore} disabled={busy}>
              <RotateCcw size={16} /> {t('bkRestore')}
            </button>
            {st.synced && (
              <button className="btn-primary" disabled={busy || st.status === 'saving'} onClick={() => void run(() => saveNow(true))}>
                {st.status === 'saving' ? <Loader2 size={16} className="animate-spin" /> : <CloudUpload size={16} />} {t('bkSaveNow')}
              </button>
            )}
            {(!st.synced || st.status === 'conflict') && (
              <button className="btn-ghost text-red-700" disabled={busy} onClick={() => void run(overwrite)}>
                {t('bkOverwrite')}
              </button>
            )}
            <button className="btn-ghost" onClick={lockBackup}>
              <Lock size={16} /> {t('bkLock')}
            </button>
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={st.auto} onChange={(e) => setAuto(e.target.checked)} disabled={!st.synced} />
            {t('bkAuto')}
          </label>

          <div className="space-y-2 border-t border-line pt-4 text-sm" aria-live="polite">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold">{t('phTitle')}</div>
                <div className={st.photos.phase === 'error' ? 'text-red-600' : 'text-ink-soft'}>
                  {st.photos.phase === 'syncing'
                    ? `${t('phSyncing')} ${st.photos.done}/${st.photos.total}`
                    : st.photos.phase === 'error'
                      ? `${t('phFail')}: ${t(`phProblem_${st.photos.problem ?? 'server'}` as DictKey)}${st.photos.failed ? ` (${st.photos.failed})` : ''}`
                      : st.photos.phase === 'done'
                        ? t('phOk')
                        : t('phIdle')}
                </div>
              </div>
              <button className="btn-ghost" disabled={st.photos.phase === 'syncing'} onClick={() => void syncPhotosNow(true)}>
                {st.photos.phase === 'syncing' ? <Loader2 size={16} className="animate-spin" /> : <ImageUp size={16} />} {t('phSyncNow')}
              </button>
            </div>
            {st.photos.missing > 0 && <p className="text-amber-800">{`${st.photos.missing} ${t('phMissing')}`}</p>}
            <p className="text-xs text-ink-mute">{t('phLose')}</p>
          </div>

          {preview && (
            <div className="space-y-3 rounded-2xl border border-line p-4">
              <h3 className="font-display text-base font-semibold">{t('bkRestoreTitle')}</h3>
              {preview === 'none' ? (
                <p className="text-sm text-ink-soft">{t('bkNever')}</p>
              ) : (
                <>
                  <ul className="text-sm text-ink-soft">
                    <li>
                      {preview.summary.addedProducts} {t('bkSumAdded')}
                    </li>
                    <li>
                      {preview.summary.updatedProducts} {t('bkSumUpdated')}
                    </li>
                    <li>
                      {preview.summary.addedActivity} {t('bkSumActivity')}
                    </li>
                  </ul>
                  {preview.summary.addedProducts + preview.summary.updatedProducts + preview.summary.addedActivity === 0 && (
                    <p className="text-sm text-ink-soft">{t('bkNothing')}</p>
                  )}
                  <fieldset className="space-y-1 text-sm">
                    {(['merge', 'replace'] as const).map((m) => (
                      <label key={m} className="flex min-h-[40px] cursor-pointer items-center gap-2">
                        <input type="radio" name="restore-mode" checked={mode === m} onChange={() => setMode(m)} />
                        {t(m === 'merge' ? 'bkMerge' : 'bkReplace')}
                      </label>
                    ))}
                  </fieldset>
                </>
              )}
              <div className="flex gap-2">
                {preview !== 'none' && (
                  <button className="btn-primary" onClick={applyNow}>
                    {t('bkApply')}
                  </button>
                )}
                <button className="btn-ghost" onClick={() => setPreview(null)}>
                  {t('cancel')}
                </button>
              </div>
            </div>
          )}

          <div className="border-t border-line pt-3">
            {confirmDelete ? (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span>{t('bkDeleteConfirm')}</span>
                <button
                  className="btn-ghost text-red-700"
                  onClick={() =>
                    void run(async () => {
                      await removeBackup()
                      setConfirmDelete(false)
                      toast.success(t('bkDeleted'))
                    })
                  }
                >
                  <Trash2 size={16} /> {t('bkDelete')}
                </button>
                <button className="btn-ghost" onClick={() => setConfirmDelete(false)}>
                  {t('cancel')}
                </button>
              </div>
            ) : (
              <button className="btn-ghost text-red-700" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={16} /> {t('bkDelete')}
              </button>
            )}
          </div>
        </div>
      )}

      {msg && (
        <p className="text-sm text-red-600" role="alert">
          {msg}
        </p>
      )}
    </section>
  )
}
