import { apiUrl } from '@/lib/api'
import { AGENT_TOOLS, TOOL_BY_NAME, type ToolRisk } from '../../../../supabase/functions/_shared/agentSpec'
import { getPreferredAiProvider, loadAiConfig } from '../remote'
import { ToolError, t2, type ToolCtx } from './core'
import * as read from './read'
import * as write from './write'

export { describeCall } from './write'
export type { ToolCtx } from './core'

type Args = Record<string, unknown>
type Impl = (a: Args, ctx: ToolCtx) => unknown

/** Every tool the model may call. A name that is not here, or not in the shared spec, never runs. */
const IMPL: Record<string, Impl> = {
  get_wallet: read.getWallet,
  get_overview: read.getOverview,
  list_products: read.listProducts,
  get_product: read.getProduct,
  get_registry_stats: read.getRegistryStats,
  search_help: read.searchHelp,
  verify_events: read.verifyEvents,
  navigate: read.navigate,
  set_language: read.setLanguage,
  set_theme: read.setTheme,
  add_product: write.addProduct,
  update_warranty: write.updateWarrantyTool,
  add_repair: write.addRepairTool,
  correct_record: write.correctRecordTool,
  archive_product: write.archiveProductTool,
  set_reminder: write.setReminder,
  create_share_link: write.createShareLink,
  export_data: write.exportData,
  backup_now: write.backupNow,
  anchor_events: write.anchorEvents,
}

export interface ToolCall {
  id: string
  name: string
  arguments: string
}
export interface WireMessage {
  role: 'user' | 'assistant' | 'tool'
  content: string
  tool_calls?: ToolCall[]
  tool_call_id?: string
}
export interface Pending {
  call: ToolCall
  risk: Exclude<ToolRisk, 'read'>
  title: string
  lines: string[]
  /** calls from the same model turn that still wait their turn */
  queue: ToolCall[]
}
export interface AgentState {
  messages: WireMessage[]
  pending?: Pending
}
export interface AgentHooks {
  /** what the agent is doing, for the status line */
  status: (text: string) => void
  /** a tool finished */
  tool: (name: string, ok: boolean) => void
}
export interface AgentOutcome {
  state: AgentState
  /** the model's final answer, when it finished */
  answer?: string
  /** an action waits for the user's confirmation */
  pending?: Pending
}

export class AgentError extends Error {
  constructor(
    public kind: 'rate' | 'unavailable',
    public status?: number,
  ) {
    super(kind)
  }
}

const MAX_STEPS = 6
const MAX_KEEP = 24

/** Keeps the conversation short but valid: it must begin with a user turn, so no tool result is left without its call. */
export function trim(messages: WireMessage[]): WireMessage[] {
  if (messages.length <= MAX_KEEP) return messages
  let start = messages.length - MAX_KEEP
  while (start < messages.length && messages[start].role !== 'user') start++
  return messages.slice(start)
}

async function callModel(messages: WireMessage[], lang: 'vi' | 'en'): Promise<{ content: string; tool_calls: ToolCall[] }> {
  const config = await loadAiConfig()
  if (!config.enabled) throw new AgentError('unavailable')
  const preferred = getPreferredAiProvider()
  const provider = config.providers.some((p) => p.id === preferred) ? preferred : config.defaultProvider
  let res: Response
  try {
    res = await fetch(apiUrl('/ai/agent'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lang, provider, messages }) })
  } catch {
    throw new AgentError('unavailable')
  }
  if (res.status === 429) throw new AgentError('rate')
  if (!res.ok) throw new AgentError('unavailable', res.status)
  const j = (await res.json()) as { message?: { content?: string; tool_calls?: ToolCall[] } }
  return { content: j.message?.content ?? '', tool_calls: j.message?.tool_calls ?? [] }
}

function parseArgs(raw: string): Args {
  try {
    const v: unknown = JSON.parse(raw || '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Args) : {}
  } catch {
    return {}
  }
}

function pack(result: unknown): string {
  const s = JSON.stringify(result)
  return s.length > 5500 ? `${s.slice(0, 5400)}…(truncated)` : s
}

async function execute(call: ToolCall, ctx: ToolCtx, hooks: AgentHooks): Promise<WireMessage> {
  const impl = IMPL[call.name]
  let content: string
  let ok = true
  try {
    if (!impl || !TOOL_BY_NAME.has(call.name)) throw new ToolError(`Unknown tool ${call.name}`)
    content = pack(await Promise.resolve(impl(parseArgs(call.arguments), ctx)))
  } catch (e) {
    ok = false
    content = JSON.stringify({ error: e instanceof ToolError ? e.message : t2(ctx, 'Thao tác thất bại.', 'The action failed.') })
  }
  hooks.tool(call.name, ok)
  return { role: 'tool', tool_call_id: call.id, content }
}

const STATUS: Record<string, [string, string]> = {
  anchor_events: ['Đang neo lên Arc, hãy duyệt trong ví…', 'Anchoring on Arc, approve in your wallet…'],
  verify_events: ['Đang đối chiếu với Arc…', 'Checking against Arc…'],
  get_wallet: ['Đang đọc ví…', 'Reading your wallet…'],
  get_registry_stats: ['Đang đọc registry…', 'Reading the registry…'],
  create_share_link: ['Đang tạo liên kết…', 'Creating the link…'],
}

async function drain(state: AgentState, queue: ToolCall[], ctx: ToolCtx, hooks: AgentHooks): Promise<Pending | undefined> {
  for (let i = 0; i < queue.length; i++) {
    const call = queue[i]
    const spec = TOOL_BY_NAME.get(call.name)
    if (spec && spec.risk !== 'read') {
      const { describeCall } = write
      const d = describeCall(call.name, parseArgs(call.arguments), ctx)
      if (d.error) {
        // an invalid request goes back to the model at once; the user is never asked to confirm it
        hooks.tool(call.name, false)
        state.messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify({ error: d.error }) })
        continue
      }
      return { call, risk: spec.risk, title: d.title, lines: d.lines, queue: queue.slice(i + 1) }
    }
    const s = STATUS[call.name]
    hooks.status(s ? t2(ctx, s[0], s[1]) : t2(ctx, 'Đang đọc hồ sơ…', 'Reading your records…'))
    state.messages.push(await execute(call, ctx, hooks))
  }
  return undefined
}

async function loop(state: AgentState, ctx: ToolCtx, hooks: AgentHooks): Promise<AgentOutcome> {
  for (let step = 0; step < MAX_STEPS; step++) {
    hooks.status(t2(ctx, 'Đang suy nghĩ…', 'Thinking…'))
    const reply = await callModel(trim(state.messages), ctx.lang)
    state.messages.push({ role: 'assistant', content: reply.content, ...(reply.tool_calls.length ? { tool_calls: reply.tool_calls } : {}) })
    if (reply.tool_calls.length === 0) return { state, answer: reply.content }
    const pending = await drain(state, reply.tool_calls, ctx, hooks)
    if (pending) {
      state.pending = pending
      return { state, pending }
    }
  }
  return { state, answer: t2(ctx, 'Tôi đã làm hết các bước có thể. Hãy nói rõ hơn nếu bạn cần thêm.', 'I did what I could. Tell me more if you need something else.') }
}

/** The user wrote something: hand it to the model and run what it asks for. */
export async function runAgent(state: AgentState, question: string, ctx: ToolCtx, hooks: AgentHooks): Promise<AgentOutcome> {
  const next: AgentState = { messages: [...trim(state.messages), { role: 'user', content: question }] }
  return loop(next, ctx, hooks)
}

/** The user answered a confirmation: run (or skip) the waiting call and its queue, then let the model finish. */
export async function resolvePending(state: AgentState, approved: boolean, ctx: ToolCtx, hooks: AgentHooks): Promise<AgentOutcome> {
  const p = state.pending
  if (!p) return { state }
  const next: AgentState = { messages: [...state.messages] }
  if (approved) {
    const s = STATUS[p.call.name]
    hooks.status(s ? t2(ctx, s[0], s[1]) : t2(ctx, 'Đang thực hiện…', 'Working…'))
    next.messages.push(await execute(p.call, ctx, hooks))
    const again = await drain(next, p.queue, ctx, hooks)
    if (again) {
      next.pending = again
      return { state: next, pending: again }
    }
  } else {
    for (const c of [p.call, ...p.queue]) next.messages.push({ role: 'tool', tool_call_id: c.id, content: JSON.stringify({ error: 'The user declined this action. Do not retry it.' }) })
  }
  return loop(next, ctx, hooks)
}

export const AGENT_TOOL_COUNT = AGENT_TOOLS.length

/** The user asked something else instead of answering a confirmation: the waiting call is declined, quietly. */
export function dropPending(state: AgentState): AgentState {
  const p = state.pending
  if (!p) return state
  const skipped = [p.call, ...p.queue].map((c): WireMessage => ({ role: 'tool', tool_call_id: c.id, content: JSON.stringify({ error: 'The user did not confirm and asked something else.' }) }))
  return { messages: [...state.messages, ...skipped] }
}

const LABEL: Record<string, [string, string]> = {
  get_wallet: ['Đọc ví', 'Read wallet'],
  get_overview: ['Đọc thống kê', 'Read statistics'],
  list_products: ['Đọc danh sách thiết bị', 'Read devices'],
  get_product: ['Đọc thiết bị', 'Read device'],
  get_registry_stats: ['Đọc registry', 'Read registry'],
  search_help: ['Tra tài liệu', 'Searched docs'],
  verify_events: ['Xác minh trên Arc', 'Verified on Arc'],
  navigate: ['Mở trang', 'Opened page'],
  set_language: ['Đổi ngôn ngữ', 'Changed language'],
  set_theme: ['Đổi giao diện', 'Changed theme'],
  add_product: ['Thêm thiết bị', 'Added device'],
  update_warranty: ['Cập nhật bảo hành', 'Updated warranty'],
  add_repair: ['Ghi sửa chữa', 'Recorded repair'],
  correct_record: ['Sửa thông tin', 'Corrected detail'],
  archive_product: ['Lưu trữ thiết bị', 'Archived device'],
  set_reminder: ['Đặt nhắc hạn', 'Set reminder'],
  create_share_link: ['Tạo liên kết', 'Created link'],
  export_data: ['Xuất dữ liệu', 'Exported data'],
  backup_now: ['Sao lưu', 'Backed up'],
  anchor_events: ['Neo lên Arc', 'Anchored on Arc'],
}
export const toolLabel = (name: string, lang: 'vi' | 'en') => (LABEL[name] ?? [name, name])[lang === 'vi' ? 0 : 1]
