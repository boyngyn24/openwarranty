import { CheckCircle2, CircleDashed, Clock, FileCheck2, ShieldAlert, ShieldCheck, ShieldOff, TriangleAlert, UserRound, XCircle } from 'lucide-react'
import { useT } from '@/i18n'
import type { AnchorStatus, EvidenceLevel, WarrantyStatusKind } from '@/lib/types'
import type { VerifyState } from '@/lib/verify'

export function EvidenceBadge({ level }: { level: EvidenceLevel }) {
  const { t } = useT()
  if (level === 'DOCUMENT_SUPPORTED')
    return (
      <span className="chip bg-sky-50 text-sky-800" title={t('evDocDesc')}>
        <FileCheck2 size={13} /> {t('evDoc')}
      </span>
    )
  if (level === 'ISSUER_VERIFIED')
    return (
      <span className="chip bg-emerald-50 text-emerald-800" title={t('evIssuerDesc')}>
        <ShieldCheck size={13} /> {t('evIssuer')}
      </span>
    )
  return (
    <span className="chip bg-stone-100 text-stone-700" title={t('evUserDesc')}>
      <UserRound size={13} /> {t('evUser')}
    </span>
  )
}

export function AnchorBadge({ status }: { status: AnchorStatus }) {
  const { t } = useT()
  switch (status) {
    case 'CONFIRMED':
      return (
        <span className="chip bg-emerald-50 text-emerald-800">
          <CheckCircle2 size={13} /> {t('anConfirmed')}
        </span>
      )
    case 'PENDING':
      return (
        <span className="chip bg-amber-50 text-amber-800">
          <Clock size={13} /> {t('anPending')}
        </span>
      )
    case 'FAILED':
      return (
        <span className="chip bg-red-50 text-red-700">
          <XCircle size={13} /> {t('anFailed')}
        </span>
      )
    default:
      return (
        <span className="chip bg-stone-100 text-stone-600">
          <CircleDashed size={13} /> {t('anLocal')}
        </span>
      )
  }
}

export function WarrantyBadge({ kind, daysLeft }: { kind: WarrantyStatusKind; daysLeft: number | null }) {
  const { t } = useT()
  const days = daysLeft === null ? '' : daysLeft >= 0 ? ` · ${daysLeft} ${t('daysLeft')}` : ` · ${Math.abs(daysLeft)} ${t('daysAgo')}`
  if (kind === 'active')
    return (
      <span className="chip bg-emerald-50 text-emerald-800">
        <ShieldCheck size={13} /> {t('wsActive')}
        {days}
      </span>
    )
  if (kind === 'expiring')
    return (
      <span className="chip bg-amber-50 text-amber-800">
        <TriangleAlert size={13} /> {t('wsExpiring')}
        {days}
      </span>
    )
  if (kind === 'expired')
    return (
      <span className="chip bg-red-50 text-red-700">
        <ShieldAlert size={13} /> {t('wsExpired')}
        {days}
      </span>
    )
  return (
    <span className="chip bg-stone-100 text-stone-600">
      <ShieldOff size={13} /> {t('wsNone')}
    </span>
  )
}

export function VerifyBadge({ state }: { state: VerifyState }) {
  const { t } = useT()
  if (state === 'MATCH')
    return (
      <span className="chip bg-emerald-50 text-emerald-800">
        <CheckCircle2 size={13} /> {t('vMatch')}
      </span>
    )
  if (state === 'MISMATCH')
    return (
      <span className="chip bg-red-50 text-red-700">
        <XCircle size={13} /> {t('vMismatch')}
      </span>
    )
  if (state === 'NOT_ANCHORED')
    return (
      <span className="chip bg-stone-100 text-stone-600">
        <CircleDashed size={13} /> {t('vNotAnchored')}
      </span>
    )
  if (state === 'NO_CONTRACT')
    return (
      <span className="chip bg-stone-100 text-stone-600">
        <CircleDashed size={13} /> {t('vNoContract')}
      </span>
    )
  return (
    <span className="chip bg-amber-50 text-amber-800">
      <TriangleAlert size={13} /> {t('vError')}
    </span>
  )
}
