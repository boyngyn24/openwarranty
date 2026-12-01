import type { Cohort } from '@/lib/analysisCohorts'

/** Pink for low retention, purple for high. */
const LOW = [251, 182, 206]
const HIGH = [124, 58, 237]
const shade = (p: number) => `rgb(${LOW.map((l, i) => Math.round(l + (HIGH[i] - l) * Math.min(1, Math.max(0, p)))).join(' ')})`

/** Of the devices registered in a month (rows), how many recorded something in each later month (columns). */
export default function RetentionHeatmap({ cohorts, labels, columnLabel, sizeLabel, ariaLabel }: { cohorts: Cohort[]; labels: string[]; columnLabel: string; sizeLabel: string; ariaLabel: string }) {
  const cols = Math.max(1, ...cohorts.map((c) => c.retention.length))
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] border-separate border-spacing-1 text-xs" aria-label={ariaLabel}>
        <thead>
          <tr>
            <th scope="col" className="w-20 text-left font-medium text-ink-mute">
              {sizeLabel}
            </th>
            {Array.from({ length: cols }, (_, k) => (
              <th key={k} scope="col" className="font-medium text-ink-mute" title={`${columnLabel} ${k}`}>
                {k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cohorts.map((c, r) => (
            <tr key={c.month}>
              <th scope="row" className="text-left font-medium text-ink-soft">
                {labels[r]}
                <span className="ml-1 text-ink-mute">({c.size})</span>
              </th>
              {Array.from({ length: cols }, (_, k) => {
                const p = c.retention[k]
                if (p === undefined) return <td key={k} />
                return (
                  <td
                    key={k}
                    className="page-in rounded-md px-1 py-2 text-center font-semibold tabular-nums"
                    style={{ background: shade(p), color: p > 0.5 ? '#fff' : '#3b0764', animationDelay: `${r * 45 + k * 30}ms` }}
                    title={`${labels[r]} · ${columnLabel} ${k}: ${Math.round(p * 100)}%`}
                  >
                    {Math.round(p * 100)}%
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
