import { useMeasuredWidth } from '@/components/charts/marks'
import type { AppLocale } from '@/types/domain'

const H = 78
const PAD = 8
/** Platz je Monatsangabe; engere werden ausgelassen, die verglichenen nie zuerst. */
const LABEL_W = 62

/**
 * Verlauf auf der Wertkarte des Leistungsprofils (Entwurf 056): wie `DeepTrend`,
 * dazu die Monate unter den Punkten und das verglichene Punktepaar markiert —
 * so ist erkennbar, worauf sich «zuletzt» bezieht.
 */
export function MarkedTrend({
  points,
  locale,
  errorPercent = null,
  errorAbsolute = null,
}: {
  points: { id: string; at: string; value: number; compared?: boolean }[]
  locale: AppLocale
  errorPercent?: number | null
  errorAbsolute?: number | null
}) {
  const [box, W] = useMeasuredWidth()
  if (points.length < 2) return null
  const times = points.map((p) => Date.parse(p.at))
  const spread = (v: number) => errorAbsolute ?? (errorPercent == null ? 0 : (Math.abs(v) * errorPercent) / 100)
  const lo = Math.min(...points.map((p) => p.value - spread(p.value)))
  const hi = Math.max(...points.map((p) => p.value + spread(p.value)))
  const [from, to] = [times[0], times[times.length - 1]]
  const x = (i: number) => PAD + (to === from ? i / (points.length - 1) : (times[i] - from) / (to - from)) * (W - 2 * PAD)
  const y = (v: number) => (hi === lo ? H / 2 : H - PAD - ((v - lo) / (hi - lo)) * (H - 2 * PAD))
  const line = points.map((p, i) => `${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')
  const label = (iso: string) => new Date(iso).toLocaleDateString(locale, { month: 'short', year: '2-digit' })

  // Erst das jüngste, dann die verglichenen, dann das erste: was nicht passt, bleibt weg.
  const last = points.length - 1
  const left = (i: number) => Math.min(Math.max(x(i) - LABEL_W / 2, 0), Math.max(0, W - LABEL_W))
  const labelled: number[] = []
  for (const i of [last, ...points.flatMap((p, i) => (p.compared ? [i] : [])), 0, ...points.map((_, i) => i)]) {
    if (!labelled.includes(i) && labelled.every((j) => Math.abs(left(i) - left(j)) >= LABEL_W)) labelled.push(i)
  }

  return (
    <span className="mt-2 block">
      <div ref={box} className="w-full">
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full overflow-visible" aria-hidden>
          {[PAD, H / 2, H - PAD].map((g) => <line key={g} x1={PAD} x2={W - PAD} y1={g} y2={g} stroke="currentColor" strokeOpacity="0.18" strokeDasharray="3 5" />)}
          <polygon points={`${x(0)},${H} ${line} ${x(last)},${H}`} fill="var(--k-deep-accent)" fillOpacity="0.14" />
          {(errorPercent != null || errorAbsolute != null) &&
            points.map((p, i) => (
              <line key={`e${p.id}`} x1={x(i)} x2={x(i)} y1={y(p.value - spread(p.value))} y2={y(p.value + spread(p.value))} stroke="var(--k-deep-accent)" strokeOpacity="0.45" strokeWidth="7" strokeLinecap="round" />
            ))}
          <polyline points={line} fill="none" stroke="var(--k-deep-accent)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
          {points.map((p, i) => (
            <g key={p.id}>
              {p.compared && <circle cx={x(i)} cy={y(p.value)} r="10" fill="var(--k-deep-accent)" fillOpacity="0.28" data-testid="perf-compared" />}
              <circle cx={x(i)} cy={y(p.value)} r={p.compared ? 5.5 : 4.5} fill={p.compared ? '#fff' : 'var(--k-deep-accent)'} stroke="var(--k-deep)" strokeWidth="2" />
            </g>
          ))}
        </svg>
      </div>
      <span className="relative mt-1.5 block text-[13px] leading-5 text-[var(--k-deep-soft)] tabular-nums" style={{ height: 20 }}>
        {labelled.map((i) => (
          <span key={points[i].id} className={`absolute top-0 whitespace-nowrap ${points[i].compared ? 'font-bold text-white' : ''}`} style={i === 0 ? { left: 0 } : i === last ? { right: 0 } : { left: left(i), width: LABEL_W, textAlign: 'center' }}>
            {label(points[i].at)}
          </span>
        ))}
      </span>
    </span>
  )
}
