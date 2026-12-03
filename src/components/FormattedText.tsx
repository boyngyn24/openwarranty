import type { ReactNode } from 'react'

/** Drops markdown the model may still emit: **bold** becomes plain bold, stray asterisks and backticks disappear. */
function inline(line: string): ReactNode[] {
  return line
    .replace(/\*\*\*([^*]+)\*\*\*/g, '**$1**')
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={i}>{part.slice(2, -2).replace(/[*`]/g, '')}</strong>
      return part.replace(/[*`]/g, '')
    })
}

type Block = { kind: 'p'; lines: string[] } | { kind: 'ol' | 'ul'; items: string[] } | { kind: 'table'; head: string[]; rows: string[][] }

const ROW = /^\s*\|.*\|\s*$/
const SEPARATOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/
const cells = (line: string): string[] => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
/** A cell that is a number, price or percentage lines up on the right. */
const numeric = (s: string) => /^[~≈+-]?[\d.,\s]+(%|[A-Za-z]{0,4})?$/.test(s.trim()) && /\d/.test(s)

function parse(text: string): Block[] {
  const blocks: Block[] = []
  const lines = text.replace(/\r/g, '').split('\n')
  for (let li = 0; li < lines.length; li++) {
    const raw = lines[li]
    // A markdown table: a header row, a separator row, then body rows.
    if (ROW.test(raw) && li + 1 < lines.length && SEPARATOR.test(lines[li + 1])) {
      const head = cells(raw)
      const rows: string[][] = []
      let k = li + 2
      while (k < lines.length && ROW.test(lines[k])) rows.push(cells(lines[k++]))
      blocks.push({ kind: 'table', head, rows })
      li = k - 1
      continue
    }
    const line = raw.replace(/^\s*#{1,6}\s+/, '').trimEnd()
    if (!line.trim()) {
      blocks.push({ kind: 'p', lines: [] })
      continue
    }
    const num = line.match(/^\s*\d+[.)]\s+(.*)$/)
    const dash = line.match(/^\s*[-*•]\s+(.*)$/)
    const kind = num ? 'ol' : dash ? 'ul' : 'p'
    const content = num ? num[1] : dash ? dash[1] : line.trim()
    const last = blocks[blocks.length - 1]
    if (kind === 'p') {
      if (last?.kind === 'p' && last.lines.length > 0) last.lines.push(content)
      else blocks.push({ kind: 'p', lines: [content] })
    } else if (last?.kind === kind) last.items.push(content)
    else blocks.push({ kind, items: [content] })
  }
  return blocks.filter((b) => (b.kind === 'p' ? b.lines.length > 0 : true))
}

/** Renders an answer as short paragraphs, numbered steps and bullet lists. No markdown reaches the screen. */
export default function FormattedText({ text }: { text: string }) {
  const blocks = parse(text)
  return (
    <div className="space-y-2">
      {blocks.map((b, i) => {
        if (b.kind === 'table') {
          return (
            <div key={i} className="-mx-1 overflow-x-auto rounded-lg ring-1 ring-line">
              <table className="w-full min-w-max border-collapse text-left text-xs">
                <thead className="bg-canvas/70 text-ink-mute">
                  <tr>
                    {b.head.map((h, j) => (
                      <th key={j} scope="col" className="whitespace-nowrap px-2.5 py-1.5 font-semibold">
                        {inline(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {b.rows.map((r, j) => (
                    <tr key={j}>
                      {b.head.map((_, k) => {
                        const v = r[k] ?? ''
                        return (
                          <td key={k} className={`px-2.5 py-1.5 align-top ${k === 0 ? 'font-medium text-ink' : 'text-ink-soft'} ${k > 0 && numeric(v) ? 'whitespace-nowrap text-right tabular-nums' : ''}`}>
                            {inline(v)}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
        if (b.kind === 'p') {
          const next = blocks[i + 1]
          const heading = b.lines.length === 1 && b.lines[0].length <= 70 && (next?.kind === 'ol' || next?.kind === 'ul') && /[:：]$|^[^.!?]*$/.test(b.lines[0])
          return (
            <p key={i} className={heading ? 'font-semibold' : undefined}>
              {b.lines.map((l, j) => (
                <span key={j}>
                  {j > 0 && <br />}
                  {inline(l)}
                </span>
              ))}
            </p>
          )
        }
        const Tag = b.kind === 'ol' ? 'ol' : 'ul'
        return (
          <Tag key={i} className={`space-y-1 pl-5 ${b.kind === 'ol' ? 'list-decimal' : 'list-disc'}`}>
            {b.items.map((it, j) => (
              <li key={j}>{inline(it)}</li>
            ))}
          </Tag>
        )
      })}
    </div>
  )
}
