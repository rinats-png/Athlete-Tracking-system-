import { useTranslation } from 'react-i18next'
import { HatchPattern, STRIPE_GAP, useHatchId, useMeasuredWidth } from '@/components/charts/marks'
import { formatNumber } from '@/lib/format'
import { useLocale } from '@/features/shared/useLocale'
import { MIN_CYCLES } from '@/domain/gaitProfile'

/**
 * Verlauf eines Winkels über den Doppelschritt (R12.10).
 *
 * In der Sprache der Diagramme (charts/marks.tsx): die Streuung von
 * Doppelschritt zu Doppelschritt als STREIFEN (Mittel ± Streuung je
 * Prozentpunkt), das Mittel als Linie darüber; Prozentpunkte mit weniger als
 * {@link MIN_CYCLES} Doppelschritten sind SCHRAFFIERT (nicht gemessen). Der
 * Stand (Aufsatz bis Abdruck) ist an der Achse markiert. Keine Normkurve,
 * kein Zielbereich (Regel 6).
 */
export function GaitCycleChart({ mean, sd, n, toeOffPct, name, testId }: {
  mean: Float64Array
  sd: Float64Array
  n: Float64Array
  toeOffPct: number
  name: string
  testId?: string
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const hatch = useHatchId()
  const [ref, width] = useMeasuredWidth(320)
  const W = Math.max(200, width)
  const H = 150
  const PAD_L = 30
  const PAD_R = 8
  const PAD_T = 10
  const PAD_B = 30
  const K = mean.length
  const ok = (k: number) => n[k] >= MIN_CYCLES && Number.isFinite(mean[k])
  const lo: number[] = []
  const hi: number[] = []
  for (let k = 0; k < K; k++) {
    if (!ok(k)) continue
    const s = Number.isFinite(sd[k]) ? sd[k] : 0
    lo.push(mean[k] - s)
    hi.push(mean[k] + s)
  }
  if (!lo.length) return null
  let yMin = Math.floor(Math.min(...lo) / 10) * 10
  let yMax = Math.ceil(Math.max(...hi) / 10) * 10
  if (yMax - yMin < 20) {
    const c = (yMax + yMin) / 2
    yMin = c - 10
    yMax = c + 10
  }
  const x = (pct: number) => PAD_L + ((W - PAD_L - PAD_R) * pct) / 100
  const y = (v: number) => PAD_T + ((H - PAD_T - PAD_B) * (yMax - v)) / (yMax - yMin)
  const pctOf = (k: number) => (100 * k) / (K - 1)

  // Streifen: so dicht wie STRIPE_GAP es erlaubt, je Streifen der nächste Prozentpunkt
  const stripes: { x: number; y1: number; y2: number }[] = []
  for (let px = x(0); px <= x(100) + 0.01; px += STRIPE_GAP) {
    const k = Math.round(((px - PAD_L) / (W - PAD_L - PAD_R)) * (K - 1))
    if (k < 0 || k >= K || !ok(k)) continue
    const s = Number.isFinite(sd[k]) ? sd[k] : 0
    stripes.push({ x: px, y1: y(mean[k] + s), y2: y(mean[k] - s) })
  }
  // Mittel als Linie; Lücken unterbrechen sie
  const segs: string[] = []
  let cur = ''
  for (let k = 0; k < K; k++) {
    if (!ok(k)) {
      if (cur) segs.push(cur)
      cur = ''
      continue
    }
    cur += `${cur ? 'L' : 'M'}${x(pctOf(k)).toFixed(1)},${y(mean[k]).toFixed(1)}`
  }
  if (cur) segs.push(cur)
  // Fehlstellen schraffiert
  const gaps: { a: number; b: number }[] = []
  for (let k = 0; k < K; k++) {
    if (ok(k)) continue
    const last = gaps[gaps.length - 1]
    if (last && last.b === k - 1) last.b = k
    else gaps.push({ a: k, b: k })
  }
  const ticks = [yMin, (yMin + yMax) / 2, yMax]
  const stance = Number.isFinite(toeOffPct) ? Math.min(Math.max(toeOffPct, 0), 100) : NaN
  const label = t('gait.curve.aria', { name, min: formatNumber(Math.min(...lo), locale, 0), max: formatNumber(Math.max(...hi), locale, 0) })

  return (
    <div ref={ref} className="w-full" data-testid={testId}>
      <svg width={W} height={H} role="img" aria-label={label} className="block">
        <HatchPattern id={hatch} />
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD_L} x2={W - PAD_R} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth={1} />
            <text x={PAD_L - 4} y={y(v) + 3} textAnchor="end" fontSize={9} fill="var(--ink-muted)">
              {`${formatNumber(v, locale, 0)}°`}
            </text>
          </g>
        ))}
        {gaps.map((g) => (
          <rect key={g.a} x={x(pctOf(g.a))} width={Math.max(2, x(pctOf(g.b)) - x(pctOf(g.a)))} y={PAD_T} height={H - PAD_T - PAD_B} fill={`url(#${hatch})`} />
        ))}
        {stripes.map((s, i) => (
          <line key={i} x1={s.x} x2={s.x} y1={s.y1} y2={s.y2} stroke="var(--series-1)" strokeWidth={1} opacity={0.35} />
        ))}
        {segs.map((d, i) => (
          <path key={i} d={d} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" />
        ))}
        {/* Stand (Aufsatz bis Abdruck) an der Achse */}
        {Number.isFinite(stance) && (
          <g>
            <line x1={x(0)} x2={x(stance)} y1={H - PAD_B + 6} y2={H - PAD_B + 6} stroke="var(--ink)" strokeWidth={2} />
            <line x1={x(stance)} x2={x(stance)} y1={PAD_T} y2={H - PAD_B + 6} stroke="var(--line-strong)" strokeWidth={1} strokeDasharray="2 3" />
            <text x={x(stance / 2)} y={H - PAD_B + 17} textAnchor="middle" fontSize={9} fill="var(--ink-muted)">
              {t('gait.curve.stance')}
            </text>
          </g>
        )}
        <text x={x(100)} y={H - 3} textAnchor="end" fontSize={9} fill="var(--ink-muted)">
          {t('gait.curve.axis')}
        </text>
        <text x={x(0)} y={H - 3} textAnchor="start" fontSize={9} fill="var(--ink-muted)">
          0
        </text>
      </svg>
    </div>
  )
}
