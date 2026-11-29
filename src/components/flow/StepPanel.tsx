import { BADGE_LABEL, type StepDetail } from '@/lib/stepDetails'
import { STAGE_UI } from '@/lib/flowTheme'
import { useT } from '@/i18n'

/** What the current step does: title, where it runs, what it means, and a snippet of the data involved. */
export default function StepPanel({ detail, step }: { detail: StepDetail; step: number }) {
  const { lang } = useT()
  const ui = STAGE_UI[lang]
  return (
    <div
      className="mt-2 grid gap-3 rounded-xl border p-3 lg:grid-cols-[1fr_minmax(0,1fr)]"
      style={{ borderColor: 'var(--fs-line)', background: 'var(--fs-panel)' }}
      aria-live="polite"
    >
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-sm font-semibold leading-snug">
              {ui.step} {step + 1}: {detail.title}
            </h3>
            <p className="text-xs" style={{ color: 'var(--fs-muted)' }}>
              {detail.subtitle}
            </p>
          </div>
          <span
            className="shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
            style={{ borderColor: 'color-mix(in srgb, var(--fs-progress) 55%, transparent)', color: 'var(--fs-progress)', background: 'color-mix(in srgb, var(--fs-progress) 12%, transparent)' }}
          >
            {BADGE_LABEL[lang][detail.badge]}
          </span>
        </div>
        <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--fs-text)' }}>
          {detail.body}
        </p>
        {detail.where && (
          <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
            <dt style={{ color: 'var(--fs-muted)' }}>{ui.inApp}</dt>
            <dd className="font-semibold">{detail.where}</dd>
          </dl>
        )}
        
      </div>
      {detail.code && (
        <pre
          className="max-h-36 min-w-0 overflow-auto whitespace-pre-wrap break-words rounded-lg border p-2 font-mono text-[11px] leading-snug"
          style={{ borderColor: 'var(--fs-line)', background: 'var(--fs-bg)', color: 'var(--fs-text)' }}
        >
          {detail.code}
        </pre>
      )}
    </div>
  )
}
