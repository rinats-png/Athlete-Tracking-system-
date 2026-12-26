import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { HatchPattern, useHatchId, useMeasuredWidth } from './marks'
import { decimals, formatDate, formatMeasurement, formatNumber } from '@/lib/format'
import type { AppLocale, TrendPoint } from '@/types/domain'

/**
 * Verlauf eines einzelnen Tests über die Messzeitpunkte (Vorschau 17B):
 * 3 px Linie, Punkte, gestrichelte Hilfslinien, Werte- und Zeitachse.
 *
 * Die Punkte liegen nach Datum. Ein Zeitraum, der deutlich länger ist als der
 * übliche Abstand, ist SCHRAFFIERT und gestrichelt überbrückt: dort liegt
 * keine Messung, und das soll man sehen. Ist der Messfehler bekannt, trägt
 * jeder Punkt einen senkrechten Balken ±Fehler. Die Farben kommen aus Rollen,
 * damit dieselbe Kurve auch auf der dunklen Wertkarte steht.
 *
 * Die Achse beginnt nicht bei null: bei Diagnostikwerten ist der interessante
 * Bereich die Spanne der tatsächlichen Messwerte.
 */

const PAD_L = 46
const PAD_R = 12
/** Platz für ein Datum unter der Achse, samt Abstand. */
const DATE_W = 68
const PAD_T = 16

/**
 * Ab welchem Vielfachen des üblichen Abstands ein Zeitraum als Lücke gilt.
 *
 * 1,8 und nicht 2: Diagnostik wird selten auf den Tag genau eingehalten, und
 * bei genau 2 fiele ein um zwei Wochen verschobener Termin schon als Lücke
 * auf. Ab 1,8 ist der Abstand fast doppelt so lang wie gewohnt — das ist eine
 * Pause und keine Verschiebung.
 */
const GAP_FACTOR = 1.8

export function TrendChart({
  points,
  unit,
  locale,
  label,
  height = 180,
  line = null,
  errorPercent = null,
  errorAbsolute = null,
  emphasizeLast = false,
  compareWith = null,
  monthDates = false,
}: {
  points: TrendPoint[]
  unit: string
  locale: AppLocale
  label: string
  height?: number
  /** Ausgleichsgerade aus `testTrend`: dieselbe Rechnung wie das Urteil, hier nur gezeichnet. */
  line?: TrendPoint[] | null
  /** Typische Abweichung in Prozent aus `domain/change.ts`; null = unbekannt. */
  errorPercent?: number | null
  /** Dieselbe Schwankung in der Einheit des Tests, wo Prozent nichts bedeuten. */
  errorAbsolute?: number | null
  /** Jüngster Punkt grösser und mit Hof. */
  emphasizeLast?: boolean
  /**
   * Zeitpunkt (`performedAt`), mit dem der jüngste Wert verglichen wird: beide
   * Punkte tragen einen Ring und ihr Datum steht immer auf der Achse, damit der
   * Bezug von «+1,5 kg seit Januar» zu sehen ist.
   */
  compareWith?: string | null
  /** Achse in der Kurzform «Aug. 25» (Wertkarte); das volle Datum steht an jedem Punkt. */
  monthDates?: boolean
}) {
  const { t } = useTranslation()
  const hatch = useHatchId()
  const [box, W] = useMeasuredWidth()
  const H = height

  const view = useMemo(() => {
    if (points.length === 0) return null
    const sorted = [...points].sort((a, b) => a.performedAt.localeCompare(b.performedAt))
    const values = sorted.map((p) => p.value)
    const days = sorted.map((p) => new Date(p.performedAt).getTime() / 86_400_000)

    const spread = (v: number) => errorAbsolute ?? (errorPercent == null ? 0 : (Math.abs(v) * errorPercent) / 100)
    const min = Math.min(...values.map((v) => v - spread(v)))
    const max = Math.max(...values.map((v) => v + spread(v)))
    // Etwas Luft, damit der höchste Wert nicht am Rand klebt. Bei einer
    // einzigen Messung eine feste Spanne, sonst wäre der Nenner null.
    const span = max - min || Math.abs(max) * 0.1 || 1
    const lo = min - span * 0.18
    const hi = max + span * 0.18

    const [from, to] = [days[0], days[days.length - 1]]
    const x = (i: number) =>
      PAD_L + (to === from ? (sorted.length === 1 ? 0.5 : i / (sorted.length - 1)) : (days[i] - from) / (to - from)) * (W - PAD_L - PAD_R)
    const y = (v: number) => H - 26 - ((v - lo) / (hi - lo)) * (H - 26 - PAD_T)

    // Die Gerade steht nur über den Messungen, aus denen das Urteil stammt, darum Punkt für Punkt.
    const fit = (line ?? []).flatMap((p) => {
      const i = sorted.findIndex((q) => q.performedAt === p.performedAt)
      return i < 0 ? [] : [`${x(i)},${y(p.value)}`]
    })

    /** Zeiträume ohne Messung. Der Bezug ist der Median der Abstände. */
    const gaps: { from: number; to: number }[] = []
    if (sorted.length > 2) {
      const deltas = days.slice(1).map((d, i) => d - days[i])
      const median = [...deltas].sort((a, b) => a - b)[Math.floor(deltas.length / 2)]
      deltas.forEach((d, i) => {
        if (median > 0 && d > median * GAP_FACTOR) gaps.push({ from: i, to: i + 1 })
      })
    }

    return { sorted, values, x, y, lo, hi, fit, gaps, spread }
  }, [points, line, errorPercent, errorAbsolute, H, W])

  const formatValue = (value: number, digits = value < 10 ? 2 : value < 100 ? decimals(value) : Number.isInteger(Math.round(value * 10) / 10) ? 0 : 1) => {
    if (unit !== 's') return formatNumber(value, locale, digits)
    const shown = formatMeasurement(value, unit, locale)
    return `${shown.value}${shown.unit ? ` ${shown.unit}` : ''}`
  }

  if (!view) return null
  const { sorted, x, y, lo, hi, fit, gaps, spread } = view
  const dense = sorted.length > 24
  // Ab so vielen Punkten liefen die Einzelbalken ineinander: ein Band, markiert nur der letzte Punkt.
  const band = sorted.length >= 30

  // Drei Marken auf der Werteachse: mehr wäre ein Gitter, weniger kein Bezug.
  // Zeitmarken ab einer Minute auf ganze Sekunden: eine gerechnete Marke hat keine Hundertstel.
  const ticks = [lo + (hi - lo) * 0.12, (lo + hi) / 2, hi - (hi - lo) * 0.12].map((v) => {
    if (unit !== 's' || v < 60) return v
    // Ganze Sekunden nur, wo die Spanne die Marken auseinanderhält und im Bild lässt; sonst Hundertstel.
    return hi - lo >= 5 ? Math.round(v) : Math.round(v * 100) / 100
  })

  // So viele Stellen, dass keine zwei Marken dieselbe Zahl zeigen.
  let digits = (lo + hi) / 2 < 10 ? 2 : 0
  while (unit !== 's' && digits < 2 && new Set(ticks.map((v) => formatNumber(v, locale, digits))).size < ticks.length) digits += 1

  // Daten unter der Achse nur, wo sie nebeneinander passen; erstes und letztes immer.
  const last = sorted.length - 1
  // Schmal (etwa bei doppelter Schrift): Kurzform, und reicht auch die nicht, stehen die zwei Daten versetzt.
  const room = W - PAD_L - PAD_R
  const short = last > 0 && room < 2 * DATE_W
  const staggered = last > 0 && room < DATE_W + 16
  const dateText = (at: string) => (monthDates && !short ? new Date(at).toLocaleDateString(locale, { month: 'short', year: '2-digit' }) : short ? new Date(at).toLocaleDateString(locale, { month: '2-digit', year: '2-digit' }) : formatDate(at, locale))
  const dated = new Set([0, last])
  const pair = compareWith == null ? -1 : sorted.findIndex((p) => p.performedAt === compareWith)
  // Der Bezugspunkt geht vor; steht er zu nah am Rand, weicht das Datum des ersten Punkts.
  if (pair > 0 && pair < last) {
    dated.add(pair)
    if (x(pair) - DATE_W / 2 < x(0) + DATE_W) dated.delete(0)
  }
  let right = x(0) + DATE_W
  for (let i = 1; i < last; i++) {
    if (pair > 0 && Math.abs(x(i) - x(pair)) < DATE_W) continue
    if (x(i) - DATE_W / 2 < right || x(i) + DATE_W / 2 > x(last) - DATE_W) continue
    dated.add(i)
    right = x(i) + DATE_W / 2
  }

  return (
    <div ref={box} className="w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        className="block overflow-visible"
        role="img"
        aria-label={label}
      >
        <HatchPattern id={hatch} />
        <defs>
          <linearGradient id={`${hatch}-flaeche`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--series-1)" stopOpacity={0.24} />
            <stop offset="1" stopColor="var(--series-1)" stopOpacity={0} />
          </linearGradient>
        </defs>

        {ticks.map((v, i) => (
          <g key={i}>
            <line x1={PAD_L} y1={y(v)} x2={W - PAD_R} y2={y(v)} stroke="var(--line)" strokeWidth={1} strokeDasharray="3 5" />
            <text x={PAD_L - 6} y={y(v) + 3} textAnchor="end" className="readout" fontSize={10} fill="var(--ink-muted)">
              {formatValue(v, digits)}
            </text>
          </g>
        ))}

        {/* Zeiträume ohne Messung. */}
        {gaps.map((g) => (
          <rect key={g.from} x={x(g.from)} y={PAD_T} width={x(g.to) - x(g.from)} height={H - 26 - PAD_T} fill={`url(#${hatch})`} />
        ))}

        {sorted.length > 1 && (
          <polygon
            points={`${x(0)},${H - 26} ${sorted.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} ${x(sorted.length - 1)},${H - 26}`}
            fill={`url(#${hatch}-flaeche)`}
          />
        )}

        {band && (errorPercent != null || errorAbsolute != null) && (
          <polygon
            data-testid="error-band"
            points={[...sorted.map((p, i) => `${x(i)},${y(p.value + spread(p.value))}`), ...sorted.map((p, i) => `${x(i)},${y(p.value - spread(p.value))}`).reverse()].join(' ')}
            fill="var(--series-1)"
            opacity={0.22}
          />
        )}

        {!band && (errorPercent != null || errorAbsolute != null) &&
          sorted.map((p, i) => (
            <line key={`e${p.performedAt}${i}`} x1={x(i)} x2={x(i)} y1={y(p.value - spread(p.value))} y2={y(p.value + spread(p.value))} stroke="var(--series-1)" strokeOpacity={0.35} strokeWidth={8} strokeLinecap="round" />
          ))}

        {/* Die Ausgleichsgerade als Lesehilfe. */}
        {fit.length > 1 && (
          <polyline data-testid="trend-line" points={fit.join(' ')} fill="none" stroke="var(--ink-muted)" strokeWidth={1} strokeDasharray="4 3" opacity={0.8} />
        )}

        {sorted.slice(1).map((p, i) => (
          <line
            key={`l${p.performedAt}${i}`}
            x1={x(i)}
            y1={y(sorted[i].value)}
            x2={x(i + 1)}
            y2={y(p.value)}
            stroke="var(--series-1)"
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={gaps.some((g) => g.from === i) ? '2 7' : undefined}
          />
        ))}

        {/* Die Messungen selbst. */}
        {sorted.map((p, i) => (
          <g key={p.performedAt + i}>
            <title>{`${formatDate(p.performedAt, locale)}: ${formatValue(p.value)} ${unit === 's' ? '' : unit}`}</title>
            {(i === pair || (pair >= 0 && i === last) || (emphasizeLast && i === last)) && (
              // Hof als Ellipse: er ist kein Messpunkt.
              <ellipse cx={x(i)} cy={y(p.value)} rx={11} ry={11} fill="var(--series-1)" fillOpacity={0.2} stroke={i === pair ? 'var(--series-1)' : 'none'} strokeWidth={1.5} data-testid={i === pair ? 'trend-compared' : undefined} />
            )}
            {(!band || i === last || i === pair) && <circle cx={x(i)} cy={y(p.value)} r={emphasizeLast && i === last ? 6 : band ? 4.5 : dense ? 2.5 : 4.5} fill="var(--series-1)" stroke="var(--surface-raised)" strokeWidth={dense && !band ? 1 : 2} />}
            {dated.has(i) && (
              <text
                x={x(i)}
                y={staggered && i === last ? H + 3 : H - 8}
                // Am Rand bündig, sonst mittig: das letzte Datum lief sonst
                // über die Kante hinaus und wurde abgeschnitten.
                textAnchor={i === 0 ? 'start' : i === last ? 'end' : x(i) - DATE_W / 2 < PAD_L - 20 ? 'start' : 'middle'}
                className="readout"
                fontSize={monthDates ? 11 : 9}
                fill="var(--ink-muted)"
              >
                {dateText(p.performedAt)}
              </text>
            )}
          </g>
        ))}

        <line
          x1={PAD_L}
          y1={H - 26}
          x2={W - PAD_R}
          y2={H - 26}
          stroke="var(--line-strong)"
          strokeWidth={0.9}
        />
        {gaps.length > 0 && (
          <text x={W - PAD_R} y={PAD_T - 4} textAnchor="end" fontSize={8.5} fill="var(--ink-muted)">
            {t('charts.gapHint')}
          </text>
        )}
      </svg>
    </div>
  )
}
