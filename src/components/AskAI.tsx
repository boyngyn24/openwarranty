import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FormattedText from '@/components/FormattedText'
import { openLogin } from '@/lib/loginModal'
import { useAnchor } from '@/lib/anchor'
import { readWallet } from '@/lib/store'
import { setTheme } from '@/lib/theme'
import { readUsdc } from '@/lib/walletBalance'
import { AgentError, dropPending, resolvePending, runAgent, toolLabel, type AgentOutcome, type ToolCtx } from '@/lib/ask/agent'
import { ArrowUp, Check, Loader2, Maximize2, Minimize2, Palette, RotateCcw, Sparkles, X } from 'lucide-react'
import { useT } from '@/i18n'
import type { DictKey } from '@/i18n/en'
import { factsFor } from '@/lib/ask/faq'
import { findHowTo } from '@/lib/ask/playbook'
import { answerLocal, classifyIntent } from '@/lib/ask/local'
import { cachedChainStats, loadChainStats, myChainStats, type ChainStats } from '@/lib/chainStats'
import { normalize, search } from '@/lib/ask/corpus'
import { loadAiConfig, askServer, AskError, recordsSummary } from '@/lib/ask/remote'
import type { Product } from '@/lib/types'
import { useRecords } from '@/lib/useRecords'
import { warrantyStatus } from '@/lib/warranty'
import { askSession, useAskSession } from '@/lib/ask/session'

/** With Agent mode on, the chat can do things, so the suggestions are things to ask it to do. */
const AGENT_SUGGESTIONS: DictKey[] = ['askQBalance', 'askQAnchorAll', 'askQVerifyAll', 'askQAddDevice', 'askQReport', 'askQExpiring']

/** Suggested questions follow what is actually going on in the user's records. */
function suggestionsFor(products: Product[], signedIn: boolean, now: number): DictKey[] {
  if (!signedIn) return ['askQConnect', 'askQCheck', 'askQChain', 'askQFirst']
  const live = products.filter((p) => !p.archived)
  if (live.length === 0) return ['askQWallet', 'askQMine', 'askQNetwork', 'askQFirst']
  const failed = live.some((p) => p.events.some((e) => e.anchor.status === 'FAILED'))
  const pending = live.some((p) => p.events.some((e) => e.anchor.status !== 'CONFIRMED' && e.anchor.status !== 'FAILED'))
  const due = live.some((p) => ['expiring', 'expired'].includes(warrantyStatus(p, now).kind))
  const list: DictKey[] = ['askQReport', 'askQBest', 'askQCompare']
  if (failed) list.push('askQFailed')
  if (pending) list.push('askQUnanchored')
  if (due) list.push('askQExpiring')
  for (const k of ['askQWallet', 'askQSpend', 'askQNetwork', 'askQRecent', 'askQMine', 'askQNext'] as DictKey[]) if (list.length < 6) list.push(k)
  return list.slice(0, 6)
}

const COLORS = {
  teal: { a: '#0d9488', b: '#0ea5e9' },
  emerald: { a: '#059669', b: '#65a30d' },
  amber: { a: '#d97706', b: '#f43f5e' },
  rose: { a: '#e11d48', b: '#f97316' },
  violet: { a: '#6366f1', b: '#d946ef' },
  blue: { a: '#2563eb', b: '#06b6d4' },
} as const
type ColorKey = keyof typeof COLORS
const COLOR_KEY = 'ow.ask.color'
const ACCENT = { backgroundImage: 'linear-gradient(90deg, var(--ask-a), var(--ask-b))' } as const

function savedColor(): ColorKey {
  try {
    const v = localStorage.getItem(COLOR_KEY)
    if (v && v in COLORS) return v as ColorKey
  } catch {
    /* storage unavailable */
  }
  return 'teal'
}

/** Floating assistant. Answers about the user's own records stay on the device; docs questions can use a model. */
export default function AskAI() {
  const { t, lang, setLang } = useT()
  const { products, isConnected, address, kind, walletName, upsertProduct, updateProduct, log } = useRecords()
  const { open, big, messages, input, busy, agent, status, agentOn } = useAskSession()
  const navigate = useNavigate()
  const anchor = useAnchor(updateProduct)
  const { setOpen, setBig, setInput, setBusy } = askSession
  const [color, setColor] = useState<ColorKey>(savedColor)
  const [palette, setPalette] = useState(false)
  const [modelOn, setModelOn] = useState(false)
  const [chain, setChain] = useState<ChainStats | null>(() => cachedChainStats())
  const [shareRecords, setShareRecords] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    void loadAiConfig().then((config) => setModelOn(config.enabled))
    void loadChainStats().then(setChain).catch(() => undefined)
    const id = requestAnimationFrame(() => field.current?.focus())
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(id)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, setOpen])

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' })
  }, [messages, busy])

  const push = askSession.push

  const [mountedAt] = useState(() => Date.now())
  const suggestions = agentOn && isConnected && modelOn ? AGENT_SUGGESTIONS : suggestionsFor(products, isConnected, mountedAt)

  /** What the agent's tools may touch, built from the live app at the moment a tool runs. */
  const toolCtx = (): ToolCtx => ({
    lang,
    address,
    kind,
    walletName,
    now: () => Date.now(),
    getProducts: () => (address ? readWallet(address).products : []),
    upsertProduct,
    updateProduct,
    anchorAll: (p) => anchor.anchorAll(p),
    navigate: (path) => void navigate(path),
    setLang,
    setTheme,
    log,
  })
  const hooks = { status: askSession.setStatus, tool: askSession.addTool }

  const finish = (out: AgentOutcome) => {
    askSession.setAgent(out.state)
    if (out.answer) push({ role: 'assistant', text: out.answer, via: 'model', tools: askSession.takeTools() })
  }
  const fail = (e: unknown) => {
    askSession.takeTools()
    askSession.setAgent({ messages: agent.messages })
    push({ role: 'assistant', text: t(e instanceof AgentError && e.kind === 'rate' ? 'askRateLimited' : 'askAgentFail'), via: 'device' })
  }
  const answerPending = async (approved: boolean) => {
    if (!agent.pending || busy) return
    setBusy(true)
    try {
      finish(await resolvePending(agent, approved, toolCtx(), hooks))
    } catch (e) {
      fail(e)
    } finally {
      setBusy(false)
      askSession.setStatus('')
    }
  }

  const ask = async (raw: string) => {
    const question = raw.trim()
    if (!question || busy) return
    setInput('')
    push({ role: 'user', text: question })
    // a typed "ok" or "cancel" answers the confirmation card, so the user can stay on the keyboard
    if (agent.pending) {
      const word = normalize(question).replace(/[^a-z0-9 ]/g, '').trim()
      if (/^(ok|oke|okay|yes|y|yep|confirm|go|do it|dong y|xac nhan|duoc|co|lam di|chac chan)$/.test(word)) return void answerPending(true)
      if (/^(no|n|nope|cancel|stop|huy|khong|thoi|dung)$/.test(word)) return void answerPending(false)
    }
    setBusy(true)
    const now = Date.now()
    try {
      const wantsBalance = /usdc|balance|so du/.test(normalize(question))
      const balance = wantsBalance && address ? (await readUsdc(address))?.text : undefined
      const local = answerLocal(question, lang, products, now, chain, { signedIn: isConnected, mine: myChainStats(address), wallet: address ? { address, kind, label: walletName, balance } : undefined })
      const command = isConnected && classifyIntent(question) === 'request'
      // an answer to the agent's own question ("what is the name and purchase date?") continues the agent's task
      const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant')
      const inAgentThread = agentOn && lastAssistant?.via === 'model' && lastAssistant.tools !== undefined
      if (command && modelOn && !agentOn) {
        push({ role: 'assistant', text: t('askAgentOff'), actions: [{ label: t('askAgentEnable'), to: 'agent' }], via: 'device' })
        return
      }
      if (agentOn && modelOn && isConnected && !local.autoAction && (command || inAgentThread || !(local.fromRecords || local.fromPlaybook || local.offTopic))) {
        askSession.setAgent(dropPending(agent))
        try {
          finish(await runAgent(dropPending(agent), question, toolCtx(), hooks))
        } catch (e) {
          fail(e)
        } finally {
          askSession.setStatus('')
        }
        return
      }
      // questions about the user's own records are always answered on the device
      if (local.fromRecords || local.fromPlaybook || local.offTopic || !modelOn) {
        push({ role: 'assistant', text: local.text, sources: local.sources, actions: local.actions, via: 'device' })
        if (local.autoAction === 'login') openLogin()
        return
      }
      try {
        const chunks = search(question, lang, 3)
        const context = chunks.map((c) => `${c.title}: ${c.text}`)
        const how = findHowTo(question, lang)
        if (how) context.unshift(`Task "${how.title}": ${how.steps.map((s, i) => `${i + 1}. ${s}`).join(' ')}`)
        context.unshift(`Key facts: ${factsFor(lang)}`)
        if (chain) context.unshift(`Public registry numbers on Arc Testnet (all wallets): ${chain.total} events anchored, ${chain.products} products, ${chain.wallets} wallets.`)
        // Never forward local record answers: they can contain device names and warranty dates.
        const history = messages
          .filter((m) => m.role === 'user' || (m.role === 'assistant' && m.via === 'model' && (!m.sharedRecords || shareRecords)))
          .slice(-6)
          .map(({ role, text }) => ({ role, content: text }))
        const text = await askServer({ question, lang, context, history, records: shareRecords ? recordsSummary(products, now) : undefined })
        push({ role: 'assistant', text, sources: chunks.map((c) => ({ section: c.section, title: c.title })), via: 'model', sharedRecords: shareRecords })
      } catch (e) {
        push({
          role: 'assistant',
          text: local.text,
          sources: local.sources,
          actions: local.actions,
          via: 'device',
          note: t(e instanceof AskError && e.kind === 'rate' ? 'askRateLimited' : 'askFailed'),
        })
      }
    } finally {
      setBusy(false)
    }
  }

  const vars = { '--ask-a': COLORS[color].a, '--ask-b': COLORS[color].b } as React.CSSProperties
  const pick = (k: ColorKey) => {
    setColor(k)
    setPalette(false)
    try {
      localStorage.setItem(COLOR_KEY, k)
    } catch {
      /* storage unavailable */
    }
  }

  return (
    <div className="contents" style={vars}>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          style={ACCENT}
          className="fixed bottom-20 right-4 z-40 flex min-h-[48px] items-center gap-2 rounded-full px-5 text-sm font-semibold text-white shadow-lg transition duration-200 hover:-translate-y-0.5 hover:shadow-xl active:scale-95"
        >
          <Sparkles size={16} /> {t('askAi')}
        </button>
      )}

      {open && (
        <div
          ref={box}
          role="dialog"
          aria-label={t('askAi')}
          className={`fixed bottom-20 right-4 z-50 flex animate-pop-in flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl transition-[width,height] duration-300 ease-out ${big ? 'h-[min(86vh,50rem)] w-[min(96vw,64rem)]' : 'h-[min(72vh,34rem)] w-[min(94vw,30rem)]'}`}
        >
          <header className="flex items-center gap-2 border-b border-line px-4 py-3">
            <Sparkles size={16} style={{ color: 'var(--ask-a)' }} />
            <h2 className="flex-1 font-display text-sm font-semibold">{t('askAi')}</h2>
            <div className="relative">
              <button type="button" onClick={() => setPalette((v) => !v)} className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition hover:bg-surface-2 hover:text-ink" aria-label={t('askColor')} title={t('askColor')} aria-expanded={palette}>
                <Palette size={15} />
              </button>
              {palette && (
                <div role="group" aria-label={t('askColor')} className="absolute right-0 top-9 z-10 flex animate-pop-in gap-1.5 rounded-xl border border-line bg-surface p-2 shadow-lg">
                  {(Object.keys(COLORS) as ColorKey[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => pick(k)}
                      aria-label={k}
                      aria-pressed={k === color}
                      className="flex h-6 w-6 items-center justify-center rounded-full text-white ring-offset-1 ring-offset-surface transition hover:scale-110 focus-visible:ring-2 focus-visible:ring-ink"
                      style={{ backgroundImage: `linear-gradient(135deg, ${COLORS[k].a}, ${COLORS[k].b})` }}
                    >
                      {k === color && <Check size={13} strokeWidth={3} />}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button type="button" onClick={() => setBig(!big)} className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition hover:bg-surface-2 hover:text-ink" aria-label={big ? t('askShrink') : t('askExpand')} title={big ? t('askShrink') : t('askExpand')} aria-pressed={big}>
              {big ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
            {messages.length > 0 && (
              <button type="button" onClick={askSession.clear} className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition hover:bg-surface-2 hover:text-ink" aria-label={t('askClear')} title={t('askClear')}>
                <RotateCcw size={15} />
              </button>
            )}
            <button type="button" onClick={() => setOpen(false)} className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition hover:bg-surface-2 hover:text-ink" aria-label={t('askClose')}>
              <X size={16} />
            </button>
          </header>

          <div ref={list} className="flex-1 space-y-3 overflow-y-auto px-4 py-3" aria-live="polite">
            {messages.length === 0 && (
              <div>
                <p className="text-sm text-ink-soft">{isConnected && products.length > 0 ? t('askHintMine') : t('askHint')}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {suggestions.map((k) => (
                    <button key={k} type="button" onClick={() => void ask(t(k))} className="rounded-full border border-line px-3 py-1.5 text-left text-xs font-medium text-ink-soft transition hover:border-navy/50 hover:text-ink">
                      {t(k)}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) => (
              <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex'}>
                <div
                  className={`max-w-[94%] animate-page-in rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.role === 'user' ? 'text-white' : 'bg-surface-2 text-ink'
                  }`}
                  style={m.role === 'user' ? ACCENT : undefined}
                >
                  {m.role === 'user' ? <p className="whitespace-pre-line">{m.text}</p> : <FormattedText text={m.text} />}
                  {m.tools && m.tools.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {m.tools.map((x, i) => (
                        <span key={i} className="rounded-md border border-line px-1.5 py-0.5 text-[11px] text-ink-soft">
                          {x.ok ? '✓' : '✕'} {toolLabel(x.name, lang)}
                        </span>
                      ))}
                    </div>
                  )}
                  {m.actions && m.actions.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {m.actions.map((a) =>
                        a.to === 'agent' ? (
                          <button key={a.to} type="button" className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white transition hover:brightness-110" style={ACCENT} onClick={() => askSession.setAgentOn(true)}>
                            {a.label}
                          </button>
                        ) : a.to === 'login' ? (
                          <button key={a.to} type="button" className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white transition hover:brightness-110" style={ACCENT} onClick={() => { setOpen(false); openLogin() }}>
                            {a.label}
                          </button>
                        ) : (
                          <Link key={a.to} to={a.to} onClick={() => setOpen(false)} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white transition hover:brightness-110" style={ACCENT}>
                            {a.label}
                          </Link>
                        ),
                      )}
                    </div>
                  )}
                  {m.note && <p className="mt-2 text-xs text-amber-500">{m.note}</p>}
                  {m.sources && m.sources.length > 0 && (
                    <p className="mt-2 text-xs text-ink-soft">
                      {t('askSource')}:{' '}
                      {m.sources.map((s, i) => (
                        <span key={s.section}>
                          {i > 0 && ', '}
                          <Link to="/docs" onClick={() => setOpen(false)} className="font-medium text-navy hover:underline">
                            {s.title}
                          </Link>
                        </span>
                      ))}
                    </p>
                  )}
                </div>
              </div>
            ))}
            {agent.pending && !busy && (
              <div className="animate-page-in rounded-2xl border border-line bg-surface p-3 text-sm" role="group" aria-label={agent.pending.title}>
                <p className="text-[11px] font-semibold text-amber-500">{agent.pending.risk === 'tx' ? t('askPendingTx') : t('askPendingWrite')}</p>
                <p className="mt-1 font-semibold">{agent.pending.title}</p>
                {agent.pending.lines.length > 0 && (
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-ink-soft">
                    {agent.pending.lines.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                )}
                <div className="mt-3 flex gap-2">
                  <button type="button" className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110" style={ACCENT} onClick={() => void answerPending(true)}>
                    {t('askConfirm')}
                  </button>
                  <button type="button" className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:bg-surface-2" onClick={() => void answerPending(false)}>
                    {t('askCancel')}
                  </button>
                </div>
              </div>
            )}
            {busy && (
              <div className="flex items-center gap-2 text-xs text-ink-soft">
                <Loader2 size={14} className="animate-spin" /> {status || t('askThinking')}
              </div>
            )}
          </div>

          <div className="border-t border-line px-3 pb-3 pt-2">
            {modelOn && isConnected && (
              <label className="mb-2 flex cursor-pointer items-start gap-2 text-[11px] leading-snug text-ink-soft">
                <input type="checkbox" role="switch" checked={agentOn} onChange={(e) => askSession.setAgentOn(e.target.checked)} className="mt-0.5" />
                <span>
                  <strong className="font-semibold text-ink">{t('askAgent')}</strong> {t('askAgentHint')}
                </span>
              </label>
            )}
            {modelOn && !agentOn && (
              <label className="mb-2 flex cursor-pointer items-start gap-2 text-[11px] leading-snug text-ink-soft">
                <input type="checkbox" checked={shareRecords} onChange={(e) => setShareRecords(e.target.checked)} className="mt-0.5" />
                <span>
                  {t('askRecords')} <span className="text-ink-mute">{t('askRecordsHint')}</span>
                </span>
              </label>
            )}
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                void ask(input)
              }}
            >
              <textarea
                ref={field}
                value={input}
                rows={1}
                maxLength={600}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    void ask(input)
                  }
                }}
                placeholder={t('askPlaceholder')}
                aria-label={t('askPlaceholder')}
                className="input max-h-28 min-h-[44px] flex-1 resize-none py-2.5"
              />
              <button type="submit" disabled={busy || !input.trim()} className="btn h-11 w-11 shrink-0 justify-center p-0 text-white hover:brightness-110" style={ACCENT} aria-label={t('askSend')}>
                <ArrowUp size={18} />
              </button>
            </form>
            <p className="mt-2 text-[11px] leading-snug text-ink-mute">{modelOn ? t('askModeAi') : t('askModeLocal')}</p>
          </div>
        </div>
      )}
    </div>
  )
}
