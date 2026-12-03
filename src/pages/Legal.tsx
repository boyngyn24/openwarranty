import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useT } from '@/i18n'
import { legal, type LegalPageId } from '@/docs/legal'
import type { DocBlock } from '@/docs/types'

function Block({ b }: { b: DocBlock }) {
  switch (b.type) {
    case 'p':
      return <p className="text-pretty text-[15px] leading-relaxed text-ink-soft">{b.text}</p>
    case 'h3':
      return <h2 className="pt-3 font-display text-lg font-semibold text-ink">{b.text}</h2>
    case 'ul':
      return (
        <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink-soft marker:text-ink-mute">
          {b.items.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      )
    case 'ol':
      return (
        <ol className="list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink-soft marker:font-semibold marker:text-navy">
          {b.items.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ol>
      )
    case 'note':
      return <div className="rounded-xl border border-navy/15 bg-navy/5 p-4 text-sm leading-relaxed text-ink">{b.text}</div>
    case 'table':
      return (
        <div className="overflow-x-auto rounded-xl ring-1 ring-line">
          <table className="w-full min-w-[440px] text-left text-sm">
            <thead className="bg-canvas text-xs font-semibold text-ink-mute">
              <tr>
                {b.head.map((h) => (
                  <th key={h} scope="col" className="px-4 py-2.5">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {b.rows.map((r) => (
                <tr key={r.join('|')}>
                  {r.map((c, i) => (
                    <td key={`${i}-${c}`} className={`px-4 py-2.5 align-top ${i === 0 ? 'font-semibold text-ink' : 'text-ink-soft'}`}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    default:
      return null
  }
}

/** One of the public pages: About, Privacy Policy or Terms of Use. Needs no wallet and no workspace. */
export default function Legal({ page }: { page: LegalPageId }) {
  const { t, lang } = useT()
  const doc = legal[lang === 'vi' ? 'vi' : 'en'][page]
  return (
    <article className="page-in space-y-4">
      <Link to="/" className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
        <ArrowLeft size={15} /> {t('legalBack')}
      </Link>
      <header className="card p-6 sm:p-8">
        <h1 className="text-balance font-display text-3xl font-semibold tracking-tight">{doc.title}</h1>
        <p className="mt-1 text-xs text-ink-mute">{doc.updated}</p>
        <p className="mt-4 text-pretty leading-relaxed text-ink-soft">{doc.intro}</p>
      </header>
      <div className="card space-y-3 p-6 sm:p-8">
        {doc.blocks.map((b, i) => (
          <Block key={`${b.type}-${i}`} b={b} />
        ))}
      </div>
    </article>
  )
}
