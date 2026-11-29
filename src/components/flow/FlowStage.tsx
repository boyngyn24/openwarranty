import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Maximize2, Minimize2, Moon, Sun } from 'lucide-react'
import { useT } from '@/i18n'
import { STAGE_UI, themeVars, type ThemeName } from '@/lib/flowTheme'

export interface StageCtx {
  live: boolean
  step: number
  theme: ThemeName
}

const STEP_MS = 1100
const HOLD_STEPS = 3

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const btn: CSSProperties = {
  borderColor: 'var(--fs-line)',
  background: 'var(--fs-panel)',
  color: 'var(--fs-text)',
}

/**
 * Dark/light stage for a diagram: a Live button plays the dapp process step by step, Still shows every step at once.
 * Live loops, then holds on the last step for a moment before starting over.
 */
export default function FlowStage({
  title,
  subtitle,
  steps,
  caption,
  legend,
  children,
}: {
  title: string
  subtitle: string
  steps: number
  caption: (step: number) => string
  legend?: ReactNode
  children: (ctx: StageCtx) => ReactNode
}) {
  const { lang } = useT()
  const ui = STAGE_UI[lang]
  const [theme, setTheme] = useState<ThemeName>('dark')
  const [live, setLive] = useState(() => !reducedMotion())
  const [present, setPresent] = useState(false)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!live) return
    const id = window.setInterval(() => setTick((t) => (t + 1) % (steps + HOLD_STEPS)), STEP_MS)
    return () => window.clearInterval(id)
  }, [live, steps])

  useEffect(() => {
    if (!present) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPresent(false)
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [present])

  const step = live ? Math.min(tick, steps - 1) : steps - 1
  const toggleLive = () => {
    setTick(0)
    setLive((v) => !v)
  }

  return (
    <section
      style={{ ...themeVars(theme), background: 'var(--fs-bg)', color: 'var(--fs-text)', borderColor: 'var(--fs-line)' }}
      className={present ? 'fixed inset-0 z-40 overflow-auto p-4 sm:p-8' : 'rounded-3xl border p-4 sm:p-6'}
    >
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button type="button" onClick={() => setTheme((v) => (v === 'dark' ? 'light' : 'dark'))} aria-label={ui.dark + ' / ' + ui.light} className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3 text-sm font-semibold" style={btn}>
          {theme === 'dark' ? <Moon size={15} /> : <Sun size={15} />}
          {theme === 'dark' ? ui.dark : ui.light}
        </button>
        <button type="button" onClick={toggleLive} aria-pressed={live} className="inline-flex min-h-[40px] min-w-[84px] items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold" style={btn}>
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full border ${live ? 'fs-pulse' : ''}`}
            style={{ borderColor: 'var(--t-ui)', background: live ? 'var(--t-ui)' : 'transparent', boxShadow: live ? '0 0 9px var(--t-ui)' : 'none' }}
          />
          {live ? ui.live : ui.still}
        </button>
        <button type="button" onClick={() => setPresent((v) => !v)} aria-pressed={present} className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3 text-sm font-semibold" style={btn}>
          {present ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          {present ? ui.exit : ui.present}
        </button>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${live ? 'fs-pulse' : ''}`} style={{ background: 'var(--t-ui)', boxShadow: '0 0 0 4px color-mix(in srgb, var(--t-ui) 16%, transparent)' }} />
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight">{title}</h2>
          <p className="text-sm" style={{ color: 'var(--fs-muted)' }}>
            {subtitle}
          </p>
        </div>
      </div>

      <div
        className="mt-4 overflow-x-auto rounded-2xl border p-2"
        style={{
          borderColor: 'var(--fs-line)',
          background: 'var(--fs-panel)',
          backgroundImage: 'linear-gradient(var(--fs-grid) 1px, transparent 1px), linear-gradient(90deg, var(--fs-grid) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      >
        {children({ live, step, theme })}
      </div>

      <p className="mt-3 min-h-[1.5rem] font-mono text-xs" style={{ color: 'var(--fs-muted)' }} role="status" aria-live={live ? 'off' : 'polite'}>
        {live ? `${ui.step} ${step + 1}/${steps} · ${caption(step)}` : ui.allShown}
      </p>
      {legend && <div className="mt-2">{legend}</div>}
    </section>
  )
}
