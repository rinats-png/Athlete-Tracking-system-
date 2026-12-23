import { useMeasuredWidth } from '@/components/charts/marks'
import type { TrendPoint } from '@/types/domain'

/**
 * Ab so vielen Punkten zeichnet der Verlauf zwei Pfade statt einer Gruppe je
 * Punkt. Gleiches Bild, aber nicht mehr vier DOM-Knoten je Einheit: bei
 * mehrjährigen Verläufen waren das auf /training über 40.000 Knoten
 * (docs/r11/performance.md). Unterhalb bleibt der Tooltip je Punkt.
 *
 * 40 statt anfangs 90: Bei 200–350 px Breite liegen 40 Punkte keine 8 px
 * auseinander — ein Tooltip je Punkt ist dort nicht mehr zu treffen. Mit dem
 * vollen Übungskatalog (R11.2) lagen sonst vier der zwölf Verläufe knapp
 * unter 90 und brachten /training auf 2 600 Knoten.
 */
export const TREND_DENSE_FROM = 40

/**
 * Der e1RM einer Übung über die Einheiten — klein, ein Punkt je Einheit.
 *
 * Kein Liniendiagramm: zwischen zwei Einheiten wurde nichts geschätzt. Die
 * Achse beginnt bei der Spanne der Werte, nicht bei null — 100 kg auf einer
 * Null-Achse wäre ein Strich ohne Aussage.
 */
export function E1rmTrend({ points, height = 40, label }: { points: TrendPoint[]; height?: number; label: string }) {
  const [box, W] = useMeasuredWidth(200)
  const H = height
  const PAD = 5
  // Kein Math.min(...werte): bei sehr langen Verläufen sprengt das die Argumentgrenze.
  let min = Infinity
  let max = -Infinity
  for (const p of points) {
    if (p.value < min) min = p.value
    if (p.value > max) max = p.value
  }
  const span = max - min || Math.abs(max) * 0.1 || 1
  const lo = min - span * 0.25
  const hi = max + span * 0.25
  const x = (i: number) => (points.length === 1 ? W / 2 : PAD + (i * (W - PAD * 2)) / (points.length - 1))
  const y = (v: number) => H - PAD - ((v - lo) / (hi - lo)) * (H - PAD * 2)
  if (points.length >= TREND_DENSE_FROM) {
    let stems = ''
    let dots = ''
    points.forEach((p, i) => {
      const px = x(i).toFixed(1)
      const py = y(p.value).toFixed(1)
      stems += `M${px} ${py}V${H - PAD}`
      dots += `M${(x(i) - 3).toFixed(1)} ${py}a3 3 0 1 0 6 0a3 3 0 1 0 -6 0`
    })
    return (
      <div ref={box} className="w-full">
        <svg width={W} height={H} role="img" aria-label={label} className="block overflow-visible" data-dense="true">
          <path d={stems} stroke="var(--line)" strokeWidth={1} fill="none" />
          <path d={dots} fill="var(--accent)" />
        </svg>
      </div>
    )
  }
  return (
    <div ref={box} className="w-full">
      <svg width={W} height={H} role="img" aria-label={label} className="block overflow-visible">
        {points.map((p, i) => (
          <g key={p.performedAt}>
            {/* `e1rmHistory` schreibt den Trainingstag als 12 Uhr UTC: abschneiden, nicht `resultDay()`. */}
            <title>{`${p.performedAt.slice(0, 10)}: ${p.value.toFixed(1)} kg`}</title>
            <line x1={x(i)} x2={x(i)} y1={y(p.value)} y2={H - PAD} stroke="var(--line)" strokeWidth={1} />
            <circle cx={x(i)} cy={y(p.value)} r={3} fill="var(--accent)" />
          </g>
        ))}
      </svg>
    </div>
  )
}
