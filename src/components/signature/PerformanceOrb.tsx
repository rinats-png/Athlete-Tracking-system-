import { useTranslation } from 'react-i18next'
import { useLocale } from '@/features/shared/useLocale'
import { axisLabel } from '@/data/profileAxes'
import type { PerformanceScore } from '@/domain/performanceScore'

/** Messprofil mit separaten Achsen und Kennzeichnung fehlender Referenzen. */

/** Zeichenfläche. Breiter als hoch, weil die Beschriftungen seitlich Platz brauchen. */
const W = 320
const H = 212
const CX = 160
const CY = 106
/** Radius bei Wert 0. Auch ein leeres Profil ist eine Form, kein Punkt. */
const BASE = 26
const SCALE = 0.46
/** Radius bei Wert 100 — der äussere Massstabsring. */
const FULL_R = BASE + 100 * SCALE
/** Ring der Beschriftungen, knapp ausserhalb des Massstabs. */
const LABEL_R = FULL_R + 12

export interface OrbAxis {
  axisId: string
  /** 0–100, oder null wenn keine belegte Referenz vorliegt. */
  score: number | null
}

/**
 * Geschlossene Catmull-Rom-Kurve, als kubische Bézier geschrieben.
 *
 * Sie läuft durch JEDEN Punkt. Die Spannung ist leicht unter 1 gesetzt: bei
 * einem grossen Sprung zwischen zwei Nachbarn — eine starke Achse neben
 * vier unbelegten — wölbt sich eine volle Catmull-Rom über den Knoten
 * hinaus, und die Form behauptete dort mehr, als gemessen wurde.
 */
function closedSpline(points: { x: number; y: number }[], tension = 0.82): string {
  const n = points.length
  if (n < 3) return ''
  const f = (v: number) => v.toFixed(2)
  let d = `M ${f(points[0].x)} ${f(points[0].y)}`
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n]
    const p1 = points[i]
    const p2 = points[(i + 1) % n]
    const p3 = points[(i + 2) % n]
    const c1x = p1.x + ((p2.x - p0.x) / 6) * tension
    const c1y = p1.y + ((p2.y - p0.y) / 6) * tension
    const c2x = p2.x - ((p3.x - p1.x) / 6) * tension
    const c2y = p2.y - ((p3.y - p1.y) / 6) * tension
    d += ` C ${f(c1x)} ${f(c1y)}, ${f(c2x)} ${f(c2y)}, ${f(p2.x)} ${f(p2.y)}`
  }
  return `${d} Z`
}

/** Winkel der i-ten Achse, im Bogenmass. Die erste steht oben. */
const angleOf = (i: number, count: number) => ((-90 + (i * 360) / count) * Math.PI) / 180

export function PerformanceOrb({
  axes,
  score,
  className,
}: {
  axes: OrbAxis[]
  score: PerformanceScore
  className?: string
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  // Die Kontur hat dieselbe Lage wie ihre Messpunkte. Ihre Geometrie
  // hängt vom Bestand ab und verändert sich nicht mit einer Animation.
  const dims = axes.slice(0, 6)
  const points = dims.map((dim, index) => {
    const angle = angleOf(index, dims.length)
    const radius = BASE + (dim.score ?? 0) * SCALE
    return { x: CX + Math.cos(angle) * radius, y: CY + Math.sin(angle) * radius }
  })

  /**
   * Die Beschriftungen auf dem Ring — einmal gerechnet, nicht je Bild.
   * `anchor` hält sie vom Bild weg, `dy` setzt die Grundlinie: oben über
   * den Punkt, unten darunter, seitlich auf halbe Zeilenhöhe.
   */
  const labels = dims.map((dim, index) => {
    const angle = angleOf(index, dims.length)
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const anchor: 'start' | 'end' | 'middle' = cos > .3 ? 'start' : cos < -.3 ? 'end' : 'middle'
    return {
      axisId: dim.axisId,
      x: CX + cos * LABEL_R,
      y: CY + sin * LABEL_R,
      anchor,
      dy: sin < -.7 ? -2 : sin > .7 ? 9 : 3.2,
    }
  })

  return (
    <div className={className}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mx-auto block w-full max-w-[360px]"
        role="img"
        aria-label={
          score.value == null
            ? t('orb.altNoScore')
            : t('orb.alt', { score: score.value, rated: score.ratedAxes, total: score.totalAxes })
        }
      >
        {/* Der Massstab, blass und ohne Beschriftung: er ordnet ein, er
            konkurriert nicht mit den Daten. */}
        <g stroke="var(--grid)" fill="none" aria-hidden>
          <circle cx={CX} cy={CY} r={FULL_R} />
          <circle cx={CX} cy={CY} r={BASE + 50 * SCALE} />
          {dims.map((dim, i) => {
            const angle = angleOf(i, dims.length)
            return (
              <line
                key={dim.axisId}
                x1={CX}
                y1={CY}
                x2={CX + Math.cos(angle) * FULL_R}
                y2={CY + Math.sin(angle) * FULL_R}
              />
            )
          })}
        </g>

        <path
          d={points.length >= 3 ? closedSpline(points) : undefined}
          fill="var(--accent-quiet)"
          stroke="var(--series-1)"
          strokeWidth={1.4}
        />

        {/* Ein offener Kreis heisst: gemessen, aber ohne belegte Referenz.
            Gefüllt heisst: eingeordnet. */}
        {dims.map((dim, i) => (
          <circle
            key={dim.axisId}
            cx={points[i].x}
            cy={points[i].y}
            r={4.5}
            data-orb-node={dim.axisId}
            fill={dim.score == null ? 'var(--surface)' : 'var(--accent)'}
            stroke="var(--accent)"
            strokeWidth={dim.score == null ? 1.4 : 0}
          />
        ))}

        {labels.map((label) => (
          <text
            key={label.axisId}
            x={label.x}
            y={label.y}
            dy={label.dy}
            textAnchor={label.anchor}
            fontFamily="var(--font-body)"
            fontSize={9}
            fontWeight={600}
            letterSpacing={0.9}
            fill="var(--ink-muted)"
            data-orb-label={label.axisId}
          >
            {axisLabel(label.axisId, t, locale).toUpperCase()}
          </text>
        ))}

      </svg>
    </div>
  )
}
