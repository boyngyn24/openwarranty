import { useEffect, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { useT } from '@/i18n'
import { docsEn } from '@/docs/en'
import type { DocBlock } from '@/docs/types'
import { docsVi } from '@/docs/vi'
import { ARC_CHAIN_ID, REGISTRY_ADDRESS } from '@/contracts/registry'
import { buildAddressExplorerUrl, requireChain } from '@/onchain-facts'

function Block({ b }: { b: DocBlock }) {
  const { t } = useT()
  switch (b.type) {
    case 'p':
      return <p className="text-pretty text-[15px] leading-relaxed text-ink-soft">{b.text}</p>
    case 'h3':
      return <h3 className="pt-2 font-display text-base font-semibold text-ink">{b.text}</h3>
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
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead className="bg-canvas text-[11px] font-bold uppercase tracking-[0.1em] text-ink-mute">
              <tr>
                {b.head.map((h) => (
                  <th key={h} className="px-4 py-2.5">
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
    case 'contract': {
      const chain = requireChain(ARC_CHAIN_ID)
      return (
        <dl className="grid gap-3 rounded-xl bg-canvas p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="label">{t('setNetwork')}</dt>
            <dd className="font-semibold">
              {chain.name} · {chain.chainId}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="label">{t('setContract')}</dt>
            <dd>
              {REGISTRY_ADDRESS ? (
                <a href={buildAddressExplorerUrl(ARC_CHAIN_ID, REGISTRY_ADDRESS)} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 font-mono text-xs text-navy hover:underline">
                  <span className="truncate">{REGISTRY_ADDRESS}</span> <ExternalLink size={12} className="shrink-0" />
                </a>
              ) : (
                <span className="text-red-600">{t('noContract')}</span>
              )}
            </dd>
          </div>
        </dl>
      )
    }
  }
}

export default function Docs() {
  const { t, lang } = useT()
  const sections = lang === 'vi' ? docsVi : docsEn
  const [active, setActive] = useState(sections[0].id)

  useEffect(() => {
    const els = sections.map((s) => document.getElementById(`doc-${s.id}`)).filter((e): e is HTMLElement => Boolean(e))
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (visible) setActive(visible.target.id.replace('doc-', ''))
      },
      { rootMargin: '-90px 0px -65% 0px' },
    )
    els.forEach((el) => obs.observe(el))
    return () => obs.disconnect()
  }, [sections])

  const go = (id: string) => {
    document.getElementById(`doc-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setActive(id)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t('navDocs')}</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">{t('docsSub')}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[210px_1fr]">
        <nav aria-label={t('docsOnPage')} className="lg:sticky lg:top-24 lg:self-start">
          <div className="mb-2 hidden px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-mute lg:block">{t('docsOnPage')}</div>
          <ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
            {sections.map((s) => (
              <li key={s.id} className="shrink-0">
                <button
                  onClick={() => go(s.id)}
                  aria-current={active === s.id}
                  className={`min-h-[40px] w-full rounded-xl px-3 text-left text-sm font-semibold transition ${active === s.id ? 'bg-navy/10 text-navy' : 'text-ink-soft hover:bg-white'}`}
                >
                  {s.title}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-5">
          {sections.map((s) => (
            <section key={s.id} id={`doc-${s.id}`} className="card scroll-mt-24 space-y-3 p-5 sm:p-6">
              <h2 className="font-display text-xl font-semibold tracking-tight">{s.title}</h2>
              {s.blocks.map((b, i) => (
                <Block key={i} b={b} />
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
