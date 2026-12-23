import { useMeasuredWidth } from './marks'
import { formatDate } from '@/lib/format'
import type { AppLocale } from '@/types/domain'

const H = 112
const PAD = 8

/**
 * Verlaufslinie auf der dunklen Wertkarte (Vorschau 17B «Dein Ergebnis»):
 * 3 px, Punkte, gestrichelte Hilfslinien, Zeitachse mit Datum. Die Punkte
 * liegen nach Datum, nicht gleichmäßig — eine Pause bleibt sichtbar. Ist der
 * Messfehler bekannt, trägt jeder Punkt einen senkrechten Strich ±Fehler.
 */
export function DeepTrend({
  points,
  locale,
  errorPercent = null,
  errorAbsolute = null,
  dates = 'full',
}: {
  points: { id: string; at: string; value: number; current?: boolean }[]
  locale: AppLocale
  /** Typische Abweichung in Prozent aus `domain/change.ts`; null = unbekannt. */
  errorPercent?: number | null
  /** Dieselbe Schwankung in der Einheit des Tests, wo Prozent nichts bedeuten. */
  errorAbsolute?: number | null
  dates?: 'full' | 'month'
}) {
  // Breite gemessen, Höhe fest: eine breite Karte macht die Kurve nicht höher.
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
  const label = (iso: string) =>
    dates === 'month' ? new Date(iso).toLocaleDateString(locale, { month: 'short', year: '2-digit' }) : formatDate(iso, locale)

  return (
    <span className="mt-4 block">
      <div ref={box} className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full overflow-visible" aria-hidden>
        {[PAD, H / 2, H - PAD].map((g) => <line key={g} x1={PAD} x2={W - PAD} y1={g} y2={g} stroke="currentColor" strokeOpacity="0.18" strokeDasharray="3 5" />)}
        <polygon points={`${x(0)},${H} ${line} ${x(points.length - 1)},${H}`} fill="var(--k-deep-accent)" fillOpacity="0.14" />
        {(errorPercent != null || errorAbsolute != null) &&
          points.map((p, i) => (
            <line key={`e${p.id}`} x1={x(i)} x2={x(i)} y1={y(p.value - spread(p.value))} y2={y(p.value + spread(p.value))} stroke="var(--k-deep-accent)" strokeOpacity="0.45" strokeWidth="7" strokeLinecap="round" />
          ))}
        <polyline points={line} fill="none" stroke="var(--k-deep-accent)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle key={p.id} cx={x(i)} cy={y(p.value)} r={p.current ? 6 : 4.5} fill={p.current ? '#fff' : 'var(--k-deep-accent)'} stroke="var(--k-deep)" strokeWidth="2" />
        ))}
      </svg>
      </div>
      <span className="mt-2 flex justify-between gap-2 text-[13px] text-[var(--k-deep-soft)] tabular-nums">
        <span>{label(points[0].at)}</span>
        <span className="text-right">{label(points[points.length - 1].at)}</span>
      </span>
    </span>
  )
}
