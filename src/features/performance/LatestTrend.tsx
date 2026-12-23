import { useAppData } from '@/lib/store/AppDataProvider'
import { ratingContextOf } from '@/domain/referenceSelection'
import { judgedChange } from '@/domain/performanceAssessment'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowDownRight, ArrowRight, ArrowUpRight, ChevronRight } from 'lucide-react'
import { comparableResults } from '@/domain/change'
import { testOf } from '@/data/testCatalog'
import { formatDate, formatMeasurement, formatNumber } from '@/lib/format'
import { formatResultValue } from '@/lib/resultView'
import { heldText } from '@/features/shared/situationText'
import { OutdatedMark } from '@/features/shared/OutdatedMark'
import { useLocale } from '@/features/shared/useLocale'
import type { StoredResult } from '@/lib/store/localStore'
import { pick } from '@/i18n/pick'

const W = 300
const H = 92
const PAD = 6

/**
 * Dunkelgrüne Wertkarte «Mein Verlauf» (Vorschau 17B): der zuletzt gemessene
 * Test mit mindestens zwei vergleichbaren Messungen. Der Abstand zur
 * Vormessung steht neutral als Zahl; «besser/schlechter» sagt nur das Urteil
 * aus `domain/change.ts` (Messfehler). Die Punkte liegen nach Datum, nicht
 * gleichmäßig — eine Pause bleibt als Pause sichtbar.
 */
export function LatestTrend({ results }: { results: StoredResult[] }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const profile = data.profile
  const view = useMemo(() => {
    const newest = [...results].filter((r) => r.score != null).sort((a, b) => b.performedAt.localeCompare(a.performedAt))
    for (const candidate of newest) {
      const series = comparableResults(results, candidate.testSlug)
      if (series.length < 2) continue
      const last = series[series.length - 1]
      const test = testOf(last.testSlug, last.values)
      if (!test) continue
      return { test, last, previous: series[series.length - 2], series: series.slice(-6), report: judgedChange(results, last, ratingContextOf(profile)) }
    }
    return null
  }, [results, profile])
  if (!view) return null
  const { test, last, previous, series, report } = view

  const values = series.map((r) => r.score as number)
  const times = series.map((r) => Date.parse(r.performedAt))
  const [lo, hi] = [Math.min(...values), Math.max(...values)]
  const [from, to] = [times[0], times[times.length - 1]]
  const x = (i: number) => PAD + (to === from ? i / (series.length - 1) : (times[i] - from) / (to - from)) * (W - 2 * PAD)
  const y = (v: number) => (hi === lo ? H / 2 : H - PAD - ((v - lo) / (hi - lo)) * (H - 2 * PAD))
  const line = series.map((_, i) => `${x(i).toFixed(1)},${y(values[i]).toFixed(1)}`).join(' ')

  const diff = (last.score as number) - (previous.score as number)
  const amount = Math.abs(diff)
  // Die Differenz in derselben Einheit wie der Wert (5 m Unterschied im Lauf sind keine 500 cm).
  const measured = test.primaryUnit === 'm' && (last.score as number) >= 10 ? { value: formatNumber(amount, locale, 0), unit: 'm' } : formatMeasurement(amount, test.primaryUnit, locale)
  const DiffIcon = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : ArrowRight
  const name = pick(test.name, locale) ?? test.slug
  const month = (iso: string) => new Date(iso).toLocaleDateString(locale, { month: 'short', year: '2-digit' })

  return (
    <Link to={`/verlauf/test/${test.slug}`} data-testid="perf-trend" className="deep-card block min-w-0 p-5">
      <span className="eyebrow block">{name}</span>
      <span className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="font-display text-[42px] leading-none font-semibold tracking-[-0.03em] tabular-nums">{formatResultValue(last, locale)}</span>
        <span className="inline-flex items-center gap-1 rounded-pill bg-[#E3F5DF] px-3 py-1 text-[13px] font-semibold text-[#155A36] tabular-nums" data-testid="perf-trend-diff">
          <DiffIcon size={14} aria-hidden />
          {diff > 0 ? '+' : diff < 0 ? '−' : '±'}{measured.value}{measured.unit ? ` ${measured.unit}` : ''}
        </span>
      </span>
      <OutdatedMark result={last} className="mt-1 text-[var(--k-deep-soft)]" />
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 block h-auto w-full overflow-visible" aria-hidden>
        {[PAD, H / 2, H - PAD].map((g) => <line key={g} x1={PAD} x2={W - PAD} y1={g} y2={g} stroke="currentColor" strokeOpacity="0.16" strokeDasharray="2 5" />)}
        <polygon points={`${x(0)},${H} ${line} ${x(series.length - 1)},${H}`} fill="var(--k-deep-accent)" fillOpacity="0.14" />
        <polyline points={line} fill="none" stroke="var(--k-deep-accent)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        {series.map((r, i) => <circle key={r.id} cx={x(i)} cy={y(values[i])} r="3.8" fill="var(--k-deep-accent)" stroke="var(--k-deep)" strokeWidth="1.6" />)}
      </svg>
      <span className="mt-2 flex justify-between text-[13px] text-[var(--k-deep-soft)]">
        <span>{month(series[0].performedAt)}</span>
        <span>{month(last.performedAt)}</span>
      </span>
      <span className="mt-3 flex items-end justify-between gap-3 border-t pt-3 text-[13px] leading-snug text-[var(--k-deep-soft)]" style={{ borderColor: 'rgb(255 255 255 / 0.16)' }}>
        <span>
          {formatDate(previous.performedAt, locale)} → {formatDate(last.performedAt, locale)} · {t(`athleteToday.changes.verdict.${report.verdict}`)}
          {report.held && <span className="mt-1 block" data-testid="perf-trend-held">{heldText(test.slug, report.held, t, locale)}</span>}
        </span>
        <ChevronRight size={18} aria-hidden className="shrink-0" />
      </span>
    </Link>
  )
}
