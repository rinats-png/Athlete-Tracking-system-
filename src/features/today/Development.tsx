import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowUp, Hand } from 'lucide-react'
import { DirectionNote } from '@/features/shared/DirectionNote'
import { comparedToText } from '@/features/shared/comparedTo'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { ratingContextOf } from '@/features/shared/profileContext'
import { BigValue } from '@/features/shared/TestHead'
import { RowThumb } from '@/components/ui/Row'
import { testThumbImage } from '@/data/testImages'
import { pictureProps } from '@/data/exerciseImages'
import { getTest } from '@/data/testCatalog'
import { pick } from '@/i18n/pick'
import { testMotif } from './motive'
import { comparableResults, MIN_POINTS_FOR_VERDICT } from '@/domain/change'
import { recentChanges, type RecentChange } from '@/domain/performanceView'
import { standingOf } from '@/domain/coreStatement'
import type { StoredResult } from '@/lib/store/localStore'
import { formatDate } from '@/lib/format'
import { formatChange } from '@/lib/resultView'
import { ruhtText } from '@/features/shared/StaerkenListe'
import { heldText } from '@/features/shared/situationText'
import { resultMark } from '@/domain/resultCaveats'
import { cn } from '@/lib/utils'

/** Höchstens so viele Messungen zeigt die kleine Linie. */
const LINE_POINTS = 8

/**
 * «Deine letzten Tests»: eine weisse Karte, höchstens drei Tests, die zuletzt
 * gemessenen zuerst. Je Zeile Bild, Name und Wert, darunter Datum und ein
 * kurzes Urteil. Antippen öffnet Betrag, Bezug, ausführliches Urteil und die
 * eigene Verlaufslinie (nur vergleichbare Messungen).
 */
export function Development({ latest }: { latest: StoredResult[] }) {
  const { t } = useTranslation()
  const { data, coachMaxAge } = useAppData()
  // Nur die Veränderung zu genau dem gezeigten Wert, nie die eines älteren.
  const changes = recentChanges(data.results, Infinity, ratingContextOf(data.profile), coachMaxAge)
  return (
    <section data-testid="today-changes" className="min-w-0">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="section-title">{t('athleteToday.development.title')}</h2>
        <Link to="/verlauf/werte" className="inline-flex min-h-11 items-center text-[14px] font-semibold text-accent-text">{t('athleteToday.development.all')}</Link>
      </div>
      <div data-testid="today-singles" className="panel divide-y divide-line px-4">
        {latest.map((r) => <TestRow key={r.id} result={r} change={changes.find((c) => c.result.id === r.id) ?? null} />)}
      </div>
    </section>
  )
}

function Sparkline({ values, label }: { values: number[]; label: string }) {
  const min = Math.min(...values)
  const span = Math.max(...values) - min
  const points = values.map((v, i) => [3 + (i / (values.length - 1)) * 114, span === 0 ? 20 : 34 - ((v - min) / span) * 28] as const)
  const [x, y] = points[points.length - 1]
  return (
    <svg role="img" aria-label={label} viewBox="0 0 120 40" preserveAspectRatio="none" className="mb-2 h-10 w-full max-w-[320px] overflow-visible text-accent-text">
      <polyline points={points.map((p) => p.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {/* Punkt als Strich ohne Länge: er bleibt rund, auch wenn die Linie gestreckt wird. */}
      <path d={`M${x} ${y}h0`} stroke="currentColor" strokeWidth="8" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function TestRow({ result, change }: { result: StoredResult; change: RecentChange | null }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const [open, setOpen] = useState(false)
  const slug = result.testSlug
  const report = change?.report ?? null
  const v = report?.verdict
  const Icon = v === 'better' ? ArrowUp : v === 'worse' ? ArrowDown : null
  const tone = v === 'better' ? 'text-accent-text' : v === 'worse' ? 'text-critical' : 'text-ink'
  const values = comparableResults(data.results, slug, undefined, result).slice(-LINE_POINTS).map((r) => r.score as number)
  // Ohne Urteil: dieselbe Stellung wie auf der Ergebnisseite; «nicht vergleichbar» steht schon beim Datum.
  const standing = report ? null : standingOf(data.results, result)
  const reason = !report
    ? standing === 'first' ? t('athleteToday.development.baseline') : standing === 'firstConditions' ? t('athleteToday.development.baselineConditions') : null
    : v === 'better' || v === 'worse' || v === 'within_noise'
      ? t(`athleteToday.development.${v}`)
      : report.reason === 'too_few'
        ? t('athleteToday.development.tooFew', { count: Math.max(1, MIN_POINTS_FOR_VERDICT - report.points) })
        : t(`athleteToday.development.${report.reason ?? 'open'}`)
  const test = getTest(slug)
  const motif = testMotif(slug)
  const proven = v === 'better' || v === 'worse'
  // Zwei Zeilen: Name und Wert, darunter Datum und in wenigen Worten, wie
  // sicher die Veränderung ist. Betrag, Bezug und Urteil stehen aufgeklappt.
  const short = report ? t(`athleteToday.development.short.${proven || v === 'within_noise' ? v : 'open'}`) : null
  return (
    <div data-testid={report ? `change-${slug}` : `today-single-${slug}`} className="py-2.5">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex min-h-[52px] w-full min-w-0 items-center gap-3 text-left" data-testid={report ? `change-${slug}-toggle` : undefined}>
        {motif
          ? <span aria-hidden className="size-[52px] shrink-0 overflow-hidden rounded-[var(--radius-sm)] bg-[var(--k-deep)]"><img {...pictureProps(motif, 52)} alt="" loading="lazy" decoding="async" className="size-full" /></span>
          : slug === 'grip_strength'
            ? <RowThumb><Hand aria-hidden /></RowThumb>
            : <RowThumb image={testThumbImage(slug)} />}
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="min-w-0 flex-[1_1_7rem] text-[15px] leading-snug font-semibold tracking-[-0.01em] hyphens-auto [overflow-wrap:anywhere]">{(pick(test?.name, locale) ?? slug).replace(/\s*\([^)]*\)$/, '')}</span>
            <BigValue result={result} className="ml-auto text-[17px]" />
          </span>
          <span className="mt-0.5 block text-[13px] leading-snug text-ink-secondary">
            {formatDate(result.performedAt, locale)}{resultMark(result) ? ` · ${t(resultMark(result)!)}` : ''}
            {report && (
              <>
                {' · '}
                <span className={cn('whitespace-nowrap', proven && `inline-flex items-center gap-0.5 font-semibold ${tone}`)}>
                  {Icon && <Icon size={13} aria-hidden />}
                  {short}
                </span>
              </>
            )}
            {!report && reason && ` · ${reason}`}
          </span>
          {change?.ruht && proven && <span className="mt-0.5 block text-[13px] leading-snug text-ink-secondary" data-testid={`today-ruht-${slug}`}>{ruhtText(change.ruht, result.performedAt, t, locale)}</span>}
        </span>
      </button>
      {open && (
        <div className="pt-3">
          {values.length > 1 && <Sparkline values={values} label={t('athleteToday.development.line', { count: values.length })} />}
          {report && (
            <p className="text-[13px] leading-snug text-ink-secondary">
              <span className={cn('font-semibold whitespace-nowrap', tone)}>{formatChange(slug, report, locale)}</span>{' '}
              <span data-testid={`change-base-${slug}`}>{comparedToText(t, report)}</span>
              {' · '}{reason && `${reason} · `}{t(`athleteToday.changes.sub_${report.comparedTo}`)}
            </p>
          )}
          {report?.held && <p className="mt-1 text-[13px] leading-snug text-ink-secondary" data-testid={`today-held-${slug}`}>{heldText(slug, report.held, t, locale)}</p>}
          {report && <DirectionNote slug={slug} />}
          <span className="mt-2 flex flex-wrap gap-2">
            {[[`/ergebnis/${result.id}`, 'athleteToday.start.baseline.result'], [`/tests/${slug}`, 'athleteToday.next.open'], ['/verlauf', 'athleteToday.changes.all']].map(([to, key]) => (
              <Link key={to} to={to} className="inline-flex min-h-11 items-center rounded-pill bg-surface-raised px-4 text-[14px] font-semibold">{t(key)}</Link>
            ))}
          </span>
        </div>
      )}
    </div>
  )
}
