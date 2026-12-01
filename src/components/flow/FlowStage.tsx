import { useCallback, useEffect, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Moon, Pause, Play, Sun, ZoomIn, ZoomOut } from 'lucide-react'
import { useT } from '@/i18n'
import { STAGE_UI, themeVars, type ThemeName } from '@/lib/flowTheme'
import type { StepDetail } from '@/lib/stepDetails'
import StepPanel from './StepPanel'

export interface StageCtx {
  /** true while steps are highlighted (playing or paused on a step); false in the still view */
  live: boolean
  step: number
  theme: ThemeName
  /** true when the diagram must fit its box instead of scrolling */
  fit: boolean
}

const STEP_MS = 1500
const HOLD_STEPS = 3
const ZOOMS = [0, 1, 1.5, 2] as const // 0 = fit the box

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const btn: CSSProperties = { borderColor: 'var(--fs-line)', background: 'var(--fs-panel)', color: 'var(--fs-text)' }
const btnClass = 'inline-flex min-h-[32px] items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold disabled:opacity-40'

/**
 * Dark/light stage for a diagram.
 * Live plays the process step by step and loops; the bar under the diagram shows progress from 0 to 100% and can be
 * clicked or stepped with the arrow keys to pause on any step. Still shows every step at once.
 */
export default function FlowStage({
  title,
  subtitle,
  steps,
  detail,
  legend,
  children,
}: {
  title: string
  subtitle: string
  steps: number
  detail: (step: number) => StepDetail
  legend?: ReactNode
  children: (ctx: StageCtx) => ReactNode
}) {
  const { lang } = useT()
  const ui = STAGE_UI[lang]
  const [theme, setTheme] = useState<ThemeName>('dark')
  const [live, setLive] = useState(() => !reducedMotion())
  const [pinned, setPinned] = useState<number | null>(null)
  const [present, setPresent] = useState(false)
  const [tick, setTick] = useState(0)
  const [zoomIdx, setZoomIdx] = useState(1) // 100%: readable text; the box follows the active step

  const playing = live && pinned === null
  const highlight = live || pinned !== null
  const step = pinned ?? (live ? Math.min(tick, steps - 1) : steps - 1)
  const percent = highlight ? Math.round(((step + 1) / steps) * 100) : 100
  const fit = ZOOMS[zoomIdx] === 0

  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => setTick((t) => (t + 1) % (steps + HOLD_STEPS)), STEP_MS)
    return () => window.clearInterval(id)
  }, [playing, steps])

  const goTo = useCallback(
    (n: number) => {
      setPinned(Math.max(0, Math.min(steps - 1, n)))
    },
    [steps],
  )
  /** Play pauses on the current step; when paused or still it plays on from here. */
  const togglePlay = useCallback(() => {
    if (playing) {
      setPinned(step)
      return
    }
    setTick(pinned !== null && pinned < steps - 1 ? pinned : 0)
    setPinned(null)
    setLive(true)
  }, [playing, pinned, step, steps])

  // keyboard control in the presentation view
  useEffect(() => {
    if (!present) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPresent(false)
      else if (e.key === 'ArrowRight') goTo(step + 1)
      else if (e.key === 'ArrowLeft') goTo(step - 1)
      else if (e.key === ' ') {
        e.preventDefault()
        togglePlay()
      }
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [present, step, goTo, togglePlay])

  const onBarClick = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    goTo(Math.round(((e.clientX - r.left) / r.width) * (steps - 1)))
  }
  const onBarKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') goTo(step + 1)
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') goTo(step - 1)
    else if (e.key === 'Home') goTo(0)
    else if (e.key === 'End') goTo(steps - 1)
    else return
    e.preventDefault()
  }

  const boxHeight = present ? 'max(300px, calc(100dvh - 330px))' : 'clamp(340px, 58vh, 640px)'

  const section = (
    <section
      role={present ? 'dialog' : undefined}
      aria-modal={present || undefined}
      aria-label={title}
      style={{ ...themeVars(theme), background: 'var(--fs-bg)', color: 'var(--fs-text)', borderColor: 'var(--fs-line)' }}
      className={present ? 'fixed inset-0 z-[100] overflow-y-auto p-4 sm:p-5' : 'rounded-2xl border p-3 sm:p-4'}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {/* unslop-anything-ignore status-dot */}
          <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${playing ? 'fs-pulse' : ''}`} style={{ background: 'var(--t-ui)', boxShadow: '0 0 0 4px color-mix(in srgb, var(--t-ui) 16%, transparent)' }} />
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold leading-tight tracking-tight">{title}</h2>
            <p className="text-xs" style={{ color: 'var(--fs-muted)' }}>
              {subtitle}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1" role="group" aria-label={ui.fit}>
            <button type="button" className={btnClass} style={btn} onClick={() => setZoomIdx((i) => Math.max(0, i - 1))} disabled={zoomIdx === 0} aria-label={ui.zoomOut} title={ui.zoomOut}>
              <ZoomOut size={13} />
            </button>
            <button type="button" className={`${btnClass} min-w-[52px]`} style={btn} onClick={() => setZoomIdx(0)} aria-pressed={fit} title={ui.fit}>
              {fit ? ui.fit : `${Math.round(ZOOMS[zoomIdx] * 100)}%`}
            </button>
            <button type="button" className={btnClass} style={btn} onClick={() => setZoomIdx((i) => Math.min(ZOOMS.length - 1, i + 1))} disabled={zoomIdx === ZOOMS.length - 1} aria-label={ui.zoomIn} title={ui.zoomIn}>
              <ZoomIn size={13} />
            </button>
          </div>
          <button type="button" onClick={() => setTheme((v) => (v === 'dark' ? 'light' : 'dark'))} aria-label={`${ui.dark} / ${ui.light}`} className={btnClass} style={btn}>
            {theme === 'dark' ? <Moon size={13} /> : <Sun size={13} />}
            {theme === 'dark' ? ui.dark : ui.light}
          </button>
          <button
            type="button"
            onClick={() => {
              setPinned(null)
              setTick(0)
              setLive(!playing)
            }}
            aria-pressed={playing}
            className={`${btnClass} min-w-[84px]`}
            style={btn}
          >
            <span
              aria-hidden="true"
              /* unslop-anything-ignore status-dot */
              className={`h-2 w-2 rounded-full border ${playing ? 'fs-pulse' : ''}`}
              style={{ borderColor: 'var(--t-ui)', background: playing ? 'var(--t-ui)' : 'transparent', boxShadow: playing ? '0 0 9px var(--t-ui)' : 'none' }}
            />
            {playing ? ui.live : ui.still}
          </button>
          <button type="button" onClick={() => setPresent((v) => !v)} aria-pressed={present} className={btnClass} style={btn}>
            {present ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            {present ? ui.exit : ui.present}
          </button>
        </div>
      </div>

      <div
        data-flow-box="true"
        className="mt-3 overflow-auto rounded-xl border p-1"
        style={{
          borderColor: 'var(--fs-line)',
          background: 'var(--fs-panel)',
          backgroundImage: 'linear-gradient(var(--fs-grid) 1px, transparent 1px), linear-gradient(90deg, var(--fs-grid) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
          height: boxHeight,
        }}
      >
        <div style={fit ? { height: '100%' } : { width: `${ZOOMS[zoomIdx] * 100}%`, minWidth: 640 }}>{children({ live: highlight, step, theme, fit })}</div>
      </div>

      <div className="mt-2 rounded-xl border px-2.5 py-1.5" style={{ borderColor: 'var(--fs-line)', background: 'var(--fs-panel)' }}>
        <div className="flex items-center gap-2">
          <button type="button" className={btnClass} style={btn} onClick={() => goTo(step - 1)} disabled={highlight && step <= 0} aria-label={ui.prev} title={ui.prev}>
            <ChevronLeft size={14} />
          </button>
          <button type="button" className={btnClass} style={btn} onClick={togglePlay} aria-label={playing ? ui.pause : ui.play} title={playing ? ui.pause : ui.play}>
            {playing ? <Pause size={13} /> : <Play size={13} />}
          </button>
          <button type="button" className={btnClass} style={btn} onClick={() => goTo(step + 1)} disabled={step >= steps - 1} aria-label={ui.next} title={ui.next}>
            <ChevronRight size={14} />
          </button>
          <div
            role="slider"
            tabIndex={0}
            aria-label={ui.progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-valuetext={`${ui.step} ${step + 1} ${ui.of} ${steps}`}
            onClick={onBarClick}
            onKeyDown={onBarKey}
            className="group relative mx-1 flex h-7 min-w-0 flex-1 cursor-pointer items-center"
          >
            <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ background: 'color-mix(in srgb, var(--fs-text) 14%, transparent)' }}>
              <div className="h-full rounded-full transition-[width] duration-500 ease-out" style={{ width: `${percent}%`, background: 'var(--fs-progress)' }} />
            </div>
          </div>
          <span className="w-10 shrink-0 text-right font-mono text-xs font-semibold tabular-nums" style={{ color: 'var(--fs-progress)' }}>
            {percent}%
          </span>
        </div>
        {!highlight && (
          <p className="text-[11px]" style={{ color: 'var(--fs-muted)' }}>
            {ui.allShown}
          </p>
        )}
      </div>

      <StepPanel detail={detail(step)} step={step} />

      {legend && <div className="mt-2">{legend}</div>}
      {present && (
        <p className="mt-3 text-xs" style={{ color: 'var(--fs-dim)' }}>
          {ui.keys}
        </p>
      )}
    </section>
  )

  return present ? createPortal(section, document.body) : section
}
