import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { TrendChart } from '@/components/charts/TrendChart'
import { Button } from '@/components/ui/Button'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { getTest } from '@/data/testCatalog'
import { gapKey } from '@/domain/meaning'
import { assessPerformance, type ComparisonKey, type ComparisonOption, type PerformanceAssessment } from '@/domain/performanceAssessment'
import { incomparableReason } from '@/domain/protocolMatch'
import { uncountedBefore } from '@/domain/uncounted'
import { BenchmarkRow } from '@/features/shared/BenchmarkRow'
import { DirectionNote } from '@/features/shared/DirectionNote'
import { ratingContextOf } from '@/features/shared/profileContext'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import { formatDate } from '@/lib/format'
import { heldText } from '@/features/shared/situationText'
import { formatChange, formatDifference, formatLimit, formatResultValue } from '@/lib/resultView'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredResult } from '@/lib/store/localStore'

const TONE = { better: 'text-good', worse: 'text-critical', within_noise: 'text-ink-secondary', unknown_error: 'text-ink-secondary' } as const

/**
 * Die persönliche Entwicklung zu einer Messung, gestuft nach der Zahl
 * vergleichbarer Messungen (docs/entscheidungen/LEISTUNGSBEWERTUNG.md).
 * Gerechnet wird in `performanceAssessment.ts`; hier steht nur, was die
 * Zahlen heissen: was sich geändert hat, ob das mehr ist als Schwankung,
 * wohin die Reihe zeigt und wo der Wert gegenüber anderen steht — vier
 * getrennte Aussagen.
 */
export function DevelopmentBlock({ results, result, chart = true, hideReference = false, stateShown = false, retest = true, className }: { results: StoredResult[]; result: StoredResult; /** Kurve ab der dritten Messung; aus, wo schon eine steht. */ chart?: boolean; /** Ohne jede Vergleichsgruppe steht der Grund schon daneben. */ hideReference?: boolean; /** Der Hinweis auf den Referenzstand steht schon daneben. */ stateShown?: boolean; /** Der Hinweis zum Wiederholen; aus, wo eine eigene Karte dafür steht. */ retest?: boolean; className?: string }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, coachMaxAge } = useAppData()
  const a = useMemo(() => assessPerformance(results, result, { context: ratingContextOf(data.profile), maxAge: coachMaxAge }), [results, result, data.profile, coachMaxAge])
  const units = data.profile.unitSystem
  const [picked, setPicked] = useState<ComparisonKey | null>(null)
  if (result.score == null) return null

  const notComparable = incomparableReason(result)
  if (notComparable) {
    return (
      <section className={className} data-testid="development" data-stage="none" aria-label={t('development.title')}>
        <h2 className="label-tag">{t('development.title')}</h2>
        <p className="mt-2 text-[13px] leading-relaxed" data-testid="development-not-comparable">{t(notComparable)}</p>
      </section>
    )
  }

  const uncounted = uncountedBefore(results, result)
  const otherShown = a.otherProtocol - uncounted.ranked
  const slug = result.testSlug
  const test = getTest(slug)
  const offered = a.comparisons.filter((c) => c.available)
  const missing = a.comparisons.filter((c) => !c.available && !(hideReference && c.reason === 'no_reference'))
  const main = a.reliable.comparedTo
  const selected = offered.find((c) => c.key === picked) ?? offered.find((c) => c.key === main) ?? offered[0] ?? null
  const dated = (value: number, at: string) => `${formatDifference(slug, value, locale, { near: value, signed: false, units })} · ${formatDate(at, locale)}`

  return (
    <section className={className} data-testid="development" data-stage={a.stage} aria-label={t('development.title')}>
      <h2 className="label-tag">{t('development.title')}</h2>
      <p className="mt-0.5 text-[12px] text-ink-muted" data-testid="development-count">
        {t('development.count', { count: a.count })}
        {otherShown > 0 && ` ${t('development.otherProtocol', { count: otherShown })}`}
        {uncounted.total > 0 && ` ${t('development.uncounted', { count: uncounted.total })}`}
      </p>

      {a.stage === 'first' && (
        <div className="mt-2 space-y-1.5 text-[13px] leading-relaxed">
          <p data-testid="development-baseline">{t('development.first', { value: formatResultValue(result, locale, units), date: formatDate(result.performedAt, locale) })}</p>
        </div>
      )}

      {/* Wann wieder messen gehört zu jeder Messung, nicht nur zur ersten. */}
      {retest && (
        <p className="mt-2 text-[13px] leading-relaxed text-ink-secondary" data-testid="development-retest">
          {data.profile.reminderIntervalDays[slug] == null
            ? t('development.retest')
            : t('development.retestOwn', { days: data.profile.reminderIntervalDays[slug] })}{' '}
          <Link to={`/verlauf/erinnerungen?test=${slug}`} className="inline-flex min-h-11 items-center text-accent-text underline underline-offset-2">
            {t('result.planRetest')}
          </Link>
        </p>
      )}

      {offered.length > 1 && (
        <div className="mt-3">
          <p className="text-[12px] text-ink-secondary" aria-hidden>{t('development.compareWith')}</p>
          {/* Am Telefon zwei je Zeile; ein Wort, das nicht passt, bekommt die ganze Zeile und bricht erst dann an der Wortgrenze. */}
          <SegmentedControl<ComparisonKey>
            className="mt-1 [&>button]:px-2 [&>button]:text-[13px] max-sm:[&>button]:basis-auto max-sm:[&>button]:min-w-[45%]"
            label={t('development.compareWith')}
            value={selected!.key}
            onChange={setPicked}
            options={offered.map((c) => ({ value: c.key, label: t(`development.option.${c.key}`) }))}
          />
        </div>
      )}

      {selected && (
        <div className="mt-3" aria-live="polite" data-testid="development-comparison" data-key={selected.key} data-verdict={selected.verdict ?? 'none'}>
          {selected.personal ? <OwnComparison a={a} option={selected} result={result} /> : <OtherComparison option={selected} rated={stateShown ? null : { result, context: ratingContextOf(data.profile) }} />}
        </div>
      )}

      {/* Warum der veröffentlichte Messfehler noch kein Urteil trägt. Nur eine Auskunft, keine Aufforderung. */}
      {a.reliable.literatureMissing.length > 0 && (
        <p className="mt-2 text-[12px] leading-relaxed text-ink-muted" data-testid="literature-missing">
          {t('development.literatureMissing', { list: a.reliable.literatureMissing.map((gap) => t(`development.literatureGap.${gap}`)).join(', ') })}
        </p>
      )}

      {a.best && (
        <dl className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 border-t border-line pt-3 text-[13px]">
          <dt className="text-ink-secondary">{t('development.best')}</dt>
          <dd className="readout text-right" data-testid="development-best">
            {a.best.isBest ? t('development.isBest') : dated(a.best.value, a.best.performedAt)}
          </dd>
          {a.tendency && (
            <>
              <dt className="text-ink-secondary">{t('development.tendencyLabel')}</dt>
              <dd className="text-right" data-testid="development-tendency" data-direction={a.tendency.direction} data-provisional={a.tendency.provisional}>
                {t(`development.tendency.${a.tendency.provisional ? a.tendency.direction : a.trend!.label}`)}
              </dd>
            </>
          )}
        </dl>
      )}

      {chart && a.trend && test && (
        <div className="mt-3" style={{ ['--accent' as string]: 'var(--series-1)' }} data-testid="development-chart">
          <TrendChart
            points={a.series.map((r) => ({ performedAt: r.performedAt, value: r.score as number, testSlug: slug, protocol: r.protocol }))}
            unit={test.primaryUnit}
            locale={locale}
            label={t('development.chart', { test: pick(test.name, locale) })}
            height={170}
            line={a.stage === 'established' ? a.trend.line : null}
          />
        </div>
      )}

      <Notes a={a} slug={slug} />

      {a.tendency && (
        <details className="mt-2 text-[12px] text-ink-secondary" data-testid="development-detection">
          <summary className="flex min-h-11 cursor-pointer items-center">{t('development.detection.title')}</summary>
          <p className="pb-1 leading-relaxed">{t('development.detection.body')}</p>
        </details>
      )}

      {missing.length > 0 && (
        <details className="mt-2 text-[12px] text-ink-secondary" data-testid="development-missing">
          <summary className="flex min-h-11 cursor-pointer items-center">{t('development.missing', { count: missing.length })}</summary>
          <ul className="space-y-1 pb-1">
            {missing.map((c) => (
              <li key={c.key} data-testid={`development-missing-${c.key}`} data-reason={c.reason}>
                <span className="font-medium text-ink">{t(`development.option.${c.key}`)}:</span>{' '}
                {c.reason === 'no_reference' ? t(gapKey(slug, c.gap)) : t(`development.reason.${c.reason}`)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

/** Vergleich mit eigenen Messungen: zuerst die Zahl, dann getrennt davon, was sie trägt. */
function OwnComparison({ a, option, result }: { a: PerformanceAssessment; option: ComparisonOption; result: StoredResult }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const units = useAppData().data.profile.unitSystem
  const slug = result.testSlug
  const { key, base } = option
  const verdict = option.verdict
  // Besser/schlechter-Farbe nur, wenn auch die belastbare Einordnung ein Urteil hat (Regel 7).
  const tone = verdict && a.reliable.verdict ? TONE[verdict] : 'text-ink-secondary'
  const { literature } = option
  const limit = formatLimit(slug, option, locale, units)
  const value = base ? formatDifference(slug, base.value, locale, { near: base.value, signed: false, units }) : ''

  return (
    <>
      <p className="text-[12px] text-ink-secondary">{t('development.observed')}</p>
      <p className={`readout text-[24px] leading-tight tabular-nums ${tone}`} data-testid="development-change">
        {formatChange(slug, option, locale, { units })}
      </p>
      <p className="mt-0.5 text-[13px]" data-testid="self-comparison">
        {key === 'longterm'
          ? t('development.base.longterm', { count: a.tendency!.points, days: a.tendency!.spanDays })
          : t(`development.base.${key}`, { value, count: base!.count, date: formatDate(base!.from, locale), to: formatDate(base!.to, locale), days: a.observed?.days ?? 0 })}
        {option.changePercent != null && key !== 'longterm' && ` · ${formatDifference(slug, option.difference!, locale, { near: base!.value, units })}`}
      </p>
      <DirectionNote slug={slug} />

      <p className="mt-2 text-[12px] text-ink-secondary">{t('development.meaning')}</p>
      {key === 'longterm' ? (
        <p className={`text-[13px] leading-relaxed ${tone}`} data-testid="change-certainty">
          {t(`development.longterm.${verdict === 'unknown_error' ? 'unknown' : verdict}`)}
        </p>
      ) : verdict == null ? (
        <p className="text-[13px] leading-relaxed text-ink-secondary" data-testid="change-certainty">{t('development.bestNote')}</p>
      ) : (
        <>
          <p className={`text-[13px] font-medium ${tone}`} data-testid="change-certainty">
            {t(`development.verdict.${verdict}`)}
          </p>
          <p className="mt-0.5 text-[13px] leading-relaxed text-ink-secondary">
            {verdict === 'unknown_error'
              ? t(`development.unknown.${option.verdictReason ?? 'too_few'}`, { count: a.reliable.missing })
              : literature
                ? t('development.limit.published', { limit })
                : t('development.limit.own', { limit, count: a.count - 1 })}
            {(verdict === 'better' || verdict === 'worse') && ` ${t('development.noCause')}`}
          </p>
          {a.confirmation && key === a.reliable.comparedTo && (
            <p className="mt-1 text-[13px] leading-relaxed text-ink" data-testid="development-confirmation" data-state={a.confirmation}>
              {t(`development.confirmation.${a.confirmation}`)}
              {/* Nur wo unten eine Richtung steht. */}
              {a.confirmation === 'not_confirmed' && a.tendency && a.best && ` ${t('development.confirmation.seeDirection')}`}
            </p>
          )}
          {literature && (
            <p className="mt-1 text-[12px] leading-relaxed text-ink-muted" data-testid="development-literature">
              {t(`development.literature.${literature.id}`)}{' '}
              <a href={`https://doi.org/${literature.source.doi}`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                {literature.source.title}
              </a>
              . {t('development.literature.caution')}
            </p>
          )}
          {a.held && (
            <p className="mt-1 text-[13px] leading-relaxed text-ink" data-testid="development-held">
              {heldText(slug, a.held, t, locale)}
            </p>
          )}
          {/* «Eine Zahl, die morgen anders aussieht» stimmt nicht, wenn die Veränderung anhält. */}
          {verdict === 'within_noise' && !a.held && (
            <p className="mt-1 text-[12px] leading-relaxed text-ink-muted" data-testid="noise-advantage">
              {t('change.noiseAdvantage')}
            </p>
          )}
          {(verdict === 'better' || verdict === 'worse') && (
            <div className="mt-3 rounded-[var(--radius-sm)] bg-accent-quiet px-3 py-2.5" data-testid="proven-offer">
              <p className="text-[13px] leading-relaxed text-ink-secondary">{t('change.provenBody')}</p>
              <Button asChild variant="primary" size="sm" className="mt-2">
                <Link to="/bericht">{t('change.toReport')}</Link>
              </Button>
            </div>
          )}
        </>
      )}
    </>
  )
}

/** Vergleich mit anderen: sagt, wo der Wert steht — nichts über die eigene Entwicklung. */
function OtherComparison({ option, rated }: { option: ComparisonOption; rated: Parameters<typeof BenchmarkRow>[0]['rated'] }) {
  const { t } = useTranslation()
  return (
    <>
      <ul className="-mx-4">
        <BenchmarkRow comparison={option.reference!} rated={rated} />
      </ul>
      <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">{t('development.otherNote')}</p>
    </>
  )
}

/** Was den Vergleich einschränkt: kurze Reihe, lange Pause, andere Bedingungen, ein Ausreisser. */
function Notes({ a, slug }: { a: PerformanceAssessment; slug: string }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const units = useAppData().data.profile.unitSystem
  const value = (v: number) => formatDifference(slug, v, locale, { near: v, signed: false, units })
  const label = { surface: 'context.surface', equipment: 'context.equipment', timeOfDay: 'context.timeOfDay', trainingStatus: 'context.trainingStatus', temperatureC: 'context.temperature' } as const
  const notes = [
    (a.stage === 'second' || a.stage === 'early') && { id: 'few', text: t('development.few', { count: a.count }) },
    // «Hält an» steht oben beim Urteil und sagt dasselbe mit Datum.
    a.previousConfirmation != null && !(a.held && a.previousConfirmation === 'confirmed') && { id: 'confirmation', text: [t(`development.previousConfirmation.${a.previousConfirmation}`), a.previousConfirmation === 'not_confirmed' && a.tendency && a.best && t('development.confirmation.seeDirection')].filter(Boolean).join(' ') },
    a.deviceMissing && { id: 'device', text: t('development.deviceMissing') },
    a.longGapDays != null && { id: 'gap', text: t('development.longGap', { days: a.longGapDays }) },
    a.conditions.length > 0 && {
      id: 'conditions',
      text: t('development.conditions', { list: a.conditions.map((c) => t('development.condition', { name: t(label[c.field]), now: c.now, before: c.before })).join('; ') }),
    },
    a.outlier != null && {
      id: 'outlier',
      text: t('development.outlier', { value: value(a.outlier.value), date: formatDate(a.outlier.performedAt, locale), median: value(a.outlier.median), mean: value(a.outlier.mean) }),
    },
  ].filter((n) => n !== false)
  if (notes.length === 0) return null
  return (
    <ul className="mt-3 space-y-1 border-t border-line pt-2 text-[12px] leading-relaxed text-ink-secondary">
      {notes.map((n) => (
        <li key={n.id} data-testid={`development-note-${n.id}`}>{n.text}</li>
      ))}
    </ul>
  )
}
