import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { StoredResult } from '@/lib/store/localStore'
import type { AsStored } from '@/domain/measurementAge'
import { ArrowLeft, ArrowRight, CalendarClock, Camera, FileText, Play, Trash2 } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { KydonCurve } from '@/components/kydon/KydonFormen'
import { RatingScale, RatingWord } from '@/features/shared/RatingScale'
import { isModelPercentile } from '@/domain/referenceSelection'
import { percentileLabel } from '@/features/shared/BenchmarkRow'
import { GoalBlock } from '@/features/shared/GoalBlock'
import { ReferenceSpectrum, type SpectrumMark } from '@/components/signature/ReferenceSpectrum'
import { PersonalComparisonBlock } from '@/features/shared/PersonalComparison'
import { useLocale } from '@/features/shared/useLocale'
import { ratingContextOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { getTest } from '@/data/testCatalog'
import { rateResult } from '@/domain/rating'
import { GroupStandingPanel, MeaningPanel } from './MeaningPanel'
import { gapKey, nextStep, paceFigure, reclassification } from '@/domain/meaning'
import { MetricMeaning, ShareLine, TargetPanel } from './TargetAndShare'
import { assessQuality } from '@/domain/dataQuality'
import { changeReport, missingForError, type ChangeReport } from '@/domain/change'
import { DirectionNote } from '@/features/shared/DirectionNote'
import { formulaFor } from '@/domain/formulaRegistry'
import { formatDate, formatDuration, formatMeasurement, formatNumber, formatSigned } from '@/lib/format'
import { formatResultValue } from '@/lib/resultView'
import { preparePhoto, type PhotoError } from '@/lib/photo'
import { EditResultPanel } from './EditResultPanel'
import type { ReferenceComparison } from '@/data/references'
import { REFERENCE_VERSION } from '@/data/referenceModel'
import { formerRatingOf, percentileShort, ratingFromBand, ratingFromPercentile, ruleIdOf } from '@/domain/referenceSelection'
import { pick } from '@/i18n/pick'
import { methodChoicesFor, protocolSpecFor } from '@/data/protocolV1'
import { MethodLine } from '@/features/shared/MethodMark'
import { isOutdatedProtocol } from '@/domain/protocolRevision'

/**
 * Die Ergebnisanalyse (Konzept §15–§18).
 *
 * Konsequent getrennt: Messwert → Referenz → Interpretation. Der Wert steht
 * zuerst und allein. Dann die Referenz — eine benannte Gruppe mit Quelle
 * und Qualität. Dann die Skala. Dann der Vergleich mit allen weiteren
 * Gruppen, Bevölkerung wie Athleten. Wo keine Referenz vorliegt, steht das
 * so da; ein leeres Feld wäre eine Lücke, ein Satz ist eine Auskunft.
 */
export function ResultScreen() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, setResultPhoto } = useAppData()
  const result = data.results.find((r) => r.id === id) ?? null
  const test = result ? getTest(result.testSlug) : undefined
  const context = ratingContextOf(data.profile)
  const rating = useMemo(() => (result ? rateResult(result, context) : null), [result, context])
  const quality = result ? assessQuality(result, data.profile) : null
  const next = useMemo(
    () =>
      result
        ? nextStep(
            {
              disciplineId: data.profile.disciplineId,
              additionalDisciplineIds: data.profile.additionalDisciplineIds,
              goalKey: data.profile.goalKey,
              sex: data.profile.sex,
              birthDate: data.profile.birthDate,
              reminderIntervalDays: data.profile.reminderIntervalDays,
              results: data.results,
            },
            result.testSlug,
          )
        : null,
    [result, data.profile, data.results],
  )

  if (!result || !test || !rating) {
    return (
      <Panel className="p-6">
        <p className="text-ink-secondary">{t('result.notFound')}</p>
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link to="/verlauf">{t('nav.history')}</Link>
        </Button>
      </Panel>
    )
  }

  const change = changeReport(data.results, result)
  const primary = rating.comparison
  const all = [...(primary ? [primary] : []), ...rating.alternatives]
  const nextTest = next ? getTest(next.slug) : null
  const value = (key: string) => result.metrics[key] ?? result.values[key] ?? null
  const pace = paceFigure(result)
  const reclassified = reclassification(result, context)
  // Die damalige Einordnung wird genannt, solange ihre Fassung noch im Bestand oder Archiv steht.
  const formerRating = reclassified ? formerRatingOf(result) : null
  const former = formerRating && formerRating.comparison.entry !== primary?.entry ? formerRating : null

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to={`/tests/${test.slug}/details`}>
          <ArrowLeft size={14} aria-hidden />
          {pick(test.name, locale)}
        </Link>
      </Button>
      <ScreenHeader eyebrow={t('result.eyebrow')} title={pick(test.name, locale)} intro={t('result.measuredOn', { date: formatDate(result.performedAt, locale) })} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel float className="rise">
          <PanelHeader title={t('result.yourValue')} />
          <div className="relative isolate overflow-hidden px-4 pt-5 pb-8">
            {/* Ruhige Welle am Fuss der Wertfläche (Dekoration der Vorlage). */}
            <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[60%]"><KydonCurve type="exercise" /></div>
            {/* Der Messwert ist der Held der Oberfläche — vor Überschrift,
                Symbol und Fläche. Deshalb diese Grösse. */}
            <p className="readout text-[64px] leading-[0.95] font-semibold tracking-[-0.02em] tabular-nums sm:text-[72px]">
              {formatResultValue(result, locale)}
            </p>
            {pace && (
              <p className="mt-2 text-[16px] font-medium" data-testid="result-pace">
                {t('result.pace', { pace: pace.pace, unit: pace.unit })}
              </p>
            )}
            {rating.metricKey && rating.metricKey !== test.primaryMetric && value(rating.metricKey) != null && (
              <p className="mt-2 text-[13px] text-ink-secondary">
                {t(`metrics.${rating.metricKey}`)}: <span className="readout">{formatNumber(value(rating.metricKey)!, locale, 1)}</span>
              </p>
            )}
            {quality && quality.status !== 'valid' && (
              <p className="mt-2 text-[12px] text-warning">
                {t('result.dataQuality')}: {t(`quality.status.${quality.status}`)} — {quality.reasons.map((r) => t(r)).join(' ')}
              </p>
            )}
            {test.derivedMetrics.some((key) => result.metrics[key] != null) && (
              <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-line pt-3 text-[12px]">
                {test.derivedMetrics
                  .filter((key) => result.metrics[key] != null)
                  .map((key) => (
                    <div key={key} className="contents">
                      <dt className="text-ink-muted">
                        {t(`metrics.${key}`)}
                        {formulaFor(key)?.source === 'provisional' && (
                          <span className="ml-1 text-[10px]">{t('tests.provisional')}</span>
                        )}
                      </dt>
                      <dd className="readout text-right">
                        {/* Ein Tempo liest man als Minuten und Sekunden, nicht als «285,00». */}
                        {key.startsWith('avg_pace_s_')
                          ? formatDuration(result.metrics[key])
                          : formatNumber(result.metrics[key], locale, 2)}
                      </dd>
                    </div>
                  ))}
              </dl>
            )}
            <AgeNote result={result} />
            {result.notes && <p className="mt-3 text-[12px] text-ink-secondary">{t('result.note')}: {result.notes}</p>}
            {isOutdatedProtocol(result) ? (
              <p className="mt-3 rounded-[var(--radius-sm)] bg-accent-quiet px-3 py-2 text-[12px] leading-relaxed" data-testid="protocol-outdated">
                {t('protocol.outdated')}
              </p>
            ) : (
              <ProtocolLine result={result} documented={protocolSpecFor(result.testSlug) != null} />
            )}
            <ContextLine context={result.context} />
          </div>
          <GoalBlock testSlug={result.testSlug} />
          <PhotoBlock
            photo={result.photo}
            onChange={(dataUrl) => setResultPhoto(result.id, dataUrl)}
          />
          {/* Die Korrektur steht am Fuss der Wertkarte und ist zugeklappt:
              ein Messwert soll die Regel sein und das Ändern die Ausnahme. */}
          <div className="border-t border-line px-4 py-2">
            <EditResultPanel result={result} />
          </div>
        </Panel>

        <Panel>
          <div data-testid="result-comparison" data-rule={primary ? ruleIdOf(primary.entry) : ''}>
          <PanelHeader title={t('result.comparison')} subtitle={primary ? pick(primary.entry.cohortLabel, locale) : undefined} />
          {reclassified && (
            <p className="mx-4 mt-3 rounded-[var(--radius-sm)] bg-accent-quiet px-3 py-2 text-[12px] leading-relaxed" data-testid="reclassified" data-status={reclassified}>
              {reclassified === 'withdrawn' && <strong className="block font-semibold">{t('rating.ruleWithdrawn')}</strong>}
              {t(`result.${reclassified}`, { version: formatDate(result.reference?.referenceVersion, locale), current: formatDate(REFERENCE_VERSION, locale) })}
              {former && ` ${t('result.formerGroup', { group: pick(former.comparison.entry.cohortLabel, locale) })}`}
              {former?.level && (
                <span className="block" data-testid="former-rating">
                  {t('result.formerRating', {
                    rating: [
                      t(`rating.levels.${former.level}`),
                      former.comparison.percentile != null ? percentileShort(former.comparison) : pick(former.comparison.band?.label, locale),
                    ].join(' · '),
                  })}
                </span>
              )}
            </p>
          )}
          {primary ? (
            <ComparisonBlock
              comparison={primary}
              // Der Zahlenwert, der auf der Achse liegt — dieselbe Kennzahl
              // wie die Referenz, sonst zeigte das Spektrum Äpfel neben Birnen.
              ownValue={
                rating.metricKey && value(rating.metricKey) != null
                  ? value(rating.metricKey)!
                  : (result.score ?? null)
              }
              // Verglichen wird die Kennzahl der Referenz — beim Cooper-Test
              // die VO₂max, nicht die Distanz. Sonst stünde «3320 m» neben
              // «34,2 ± 2,8» und niemand wüsste, was womit verglichen wird.
              valueLabel={
                rating.metricKey && rating.metricKey !== test.primaryMetric && value(rating.metricKey) != null
                  ? `${formatNumber(value(rating.metricKey)!, locale, 1)} (${t(`metrics.${rating.metricKey}`)})`
                  : formatResultValue(result, locale)
              }
            />
          ) : (
            <p className="px-4 py-3 text-[13px] text-ink-secondary">{t(gapKey(result.testSlug, rating.gap))}</p>
          )}
          </div>
          {/* Der Vergleich mit sich selbst trägt auch dort, wo es keine Norm gibt. */}
          <ChangeBlock
            result={result}
            change={change}
            missing={missingForError(data.results, result.testSlug, undefined, result)}
          />
          <PersonalComparisonBlock results={data.results} result={result} noNorm={!primary} previousId={change.previous?.id} className="border-t border-line px-4 py-3" />
        </Panel>

        <MeaningPanel result={result} rating={rating} />
        <TargetPanel
          test={test}
          rating={rating}
          ownValue={
            rating.metricKey && value(rating.metricKey) != null
              ? value(rating.metricKey)!
              : (result.score ?? null)
          }
        />
        <GroupStandingPanel result={result} />

        {/*
          Stufe, Benchmark und Quellen sind Nachschlagewerk und zugeklappt. Fehlt
          die Referenz, steht die Auskunft offen da — eine Lücke versteckt man nicht.
        */}
        <Panel className="lg:col-span-2">
          <Disclosure title={t('rating.title')} aside={<RatingWord level={rating.level} />} open={!rating.level}>
            <div className="px-4 pb-4">
              <RatingScale level={rating.level} />
              <p className="mt-3 text-[12px] leading-relaxed text-ink-secondary">
                {rating.level && primary
                  ? primary.percentile != null
                    ? t('rating.basisPercentile', {
                        percentile: `${isModelPercentile(primary) ? '≈' : ''}${percentileLabel(primary.percentile, locale)}`,
                        group: pick(primary.entry.cohortLabel, locale),
                      })
                    : t('rating.basisBand', { band: pick(primary.band?.label, locale) ?? '', group: pick(primary.entry.cohortLabel, locale) })
                  : `${t('rating.none')} ${t(gapKey(result.testSlug, rating.gap))}`}
                {rating.level && primary && isModelPercentile(primary) && ` ${t('result.modelPercentile')}.`}
              </p>
              <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">{t('rating.caveat')}</p>
            </div>
          </Disclosure>
          {/* Auch ohne passende Gruppe (etwa ohne Alter) bleibt die Kennzahl erklärt. */}
          <MetricMeaning metricKey={rating.metricKey ?? test.derivedMetrics.find((key) => result.metrics[key] != null) ?? test.primaryMetric} />
        </Panel>

        <Panel className="lg:col-span-2">
          <Disclosure title={t('result.benchmark')} open={all.length === 0 || all.some((c) => c.entry.orientationOnly)}>
            <p className="px-4 pb-2 text-[12px] text-ink-muted">{t('result.benchmarkHint')}</p>
            {all.length === 0 ? (
              <p className="px-4 py-3 text-[13px] text-ink-secondary">{t('result.noSociety')}</p>
            ) : (
              <ul className="divide-y divide-line">
                {all.map((comparison) => (
                  <BenchmarkLine key={ruleIdOf(comparison.entry)} comparison={comparison} />
                ))}
              </ul>
            )}
            {!all.some((c) => c.entry.cohort === 'population') && all.length > 0 && (
              <p className="border-t border-line px-4 py-2 text-[12px] text-ink-muted">{t('result.noSociety')}</p>
            )}
          </Disclosure>
        </Panel>
      </div>

      {/* Aktionsleiste: Messtag, Rohdaten, Nochmals, Wiederholung, Bericht — immer erreichbar. */}
      <div className="mt-4 space-y-2" data-testid="result-actions">
        <p className="text-[12px] text-ink-muted">{t('result.measuredOn', { date: formatDate(result.performedAt, locale) })}</p>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to={`/tests/${test.slug}`}>
              <Play size={13} aria-hidden />
              {t('result.again')}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to={`/verlauf/erinnerungen?test=${test.slug}`}>
              <CalendarClock size={13} aria-hidden />
              {t('result.planRetest')}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/bericht">
              <FileText size={13} aria-hidden />
              {t('result.report')}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to={`/verlauf/test/${test.slug}`}>{t('result.toHistory')}</Link>
          </Button>
          <ShareLine result={result} test={test} rating={rating} />
          {nextTest && (
            <Button asChild variant="primary" size="sm">
              <Link to={`/tests/${nextTest.slug}`}>
                {t('result.next')}: {pick(nextTest.name, locale)}
                <ArrowRight size={13} aria-hidden />
              </Link>
            </Button>
          )}
        </div>
        <RawData result={result} />
      </div>
    </>
  )
}

/** Aufklappbarer Abschnitt ohne eigenes Skript: Überschrift immer sichtbar. */
function Disclosure({
  title,
  aside,
  open,
  children,
}: {
  title: string
  aside?: React.ReactNode
  open?: boolean
  children: React.ReactNode
}) {
  return (
    <details open={open}>
      <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
        <h2 className="min-w-0 flex-1 text-[14px] font-semibold">{title}</h2>
        {aside}
        <span aria-hidden className="text-ink-muted">▾</span>
      </summary>
      {children}
    </details>
  )
}

/** Die eingegebenen Werte, unverändert. */
function RawData({ result }: { result: StoredResult }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const unitOf = (key: string) => getTest(result.testSlug)?.fields.find((f) => f.key === key)?.unit
  return (
    <details data-testid="result-raw">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-[13px] text-ink-secondary">
        {t('result.rawData')} <span aria-hidden>▾</span>
      </summary>
      <dl className="max-w-sm space-y-1 text-[13px]">
        {Object.entries(result.values).map(([key, raw]) => (
          <div key={key} className="flex justify-between gap-3">
            <dt className="text-ink-muted">{t(`fields.${key}`)}</dt>
            <dd className="readout text-right">
              {new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(raw)}
              {unitOf(key) ? `\u00a0${unitOf(key)}` : ''}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  )
}

/** Eine Referenzgruppe mit dem eigenen Ergebnis darin; Modellschätzungen mit ≈. */
function BenchmarkLine({ comparison }: { comparison: ReferenceComparison }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { entry } = comparison
  // Nur zur Orientierung: Perzentil ja, Stufe nein — samt Protokollhinweis.
  const level = entry.orientationOnly ? null : comparison.percentile != null ? ratingFromPercentile(comparison.percentile) : comparison.band ? ratingFromBand(comparison) : null
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5">
      <span className="min-w-0">
        <span className="label-tag">{t(`result.groups.${entry.cohort}`)}</span>
        <span className="block text-[13px]">{pick(entry.cohortLabel, locale)}</span>
        <span className="block text-[11px] text-ink-muted">
          {t('result.quality', { quality: entry.quality })} · {entry.source.study}
          {isModelPercentile(comparison) && ` · ${t('result.modelPercentile')}`}
        </span>
        {entry.orientationOnly && entry.protocolNote && (
          <span className="block text-[11px] text-ink-secondary" data-testid="orientation-note">
            {t('result.protocolNote', { note: pick(entry.protocolNote, locale) })}
          </span>
        )}
      </span>
      <span className="flex items-center gap-3">
        {comparison.sdFromMean != null && (
          <span className="text-[12px] text-ink-secondary">{t('result.sdFromMean', { sd: formatNumber(comparison.sdFromMean, locale, 1) })}</span>
        )}
        <span className="readout text-[14px]">
          <Standing comparison={comparison} />
        </span>
        <RatingWord level={level} />
      </span>
    </li>
  )
}

/** Wo der Wert in der Gruppe liegt, in einer Angabe: Perzentil (≈ bei Modell), Band oder Abstand. */
function Standing({ comparison }: { comparison: ReferenceComparison }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { percentile, band, percentFromMedian, percentOfAnchor } = comparison
  if (comparison.entry.orientationOnly) {
    const orientation = comparison.orientationPercentile
    return <>{orientation == null ? '—' : t('rating.orientationPercentile', { percentile: percentileLabel(orientation, locale) })}</>
  }
  if (percentile != null) {
    const text = percentile >= 99.5 ? t('result.percentileTop') : t('result.percentile', { percentile: percentileLabel(percentile, locale) })
    return <>{isModelPercentile(comparison) ? `≈ ${text}` : text}</>
  }
  if (band) return <>{pick(band.label, locale)}</>
  if (percentFromMedian != null) return <>{t('result.percentFromMedian', { percent: formatSigned(percentFromMedian, locale, 0) })}</>
  if (percentOfAnchor != null) return <>{t('result.percentOfAnchor', { percent: formatNumber(percentOfAnchor, locale, 0) })}</>
  return <>—</>
}

/** Dein Wert gegen Mittel, Untergrenze und Elitebereich der Gruppe. */
function ComparisonBlock({
  comparison,
  valueLabel,
  ownValue,
}: {
  comparison: ReferenceComparison
  valueLabel: string
  ownValue: number | null
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { entry } = comparison
  const direction = getTest(entry.testSlug)?.direction ?? 'higher_is_better'

  /**
   * Die Marken des Spektrums. Nur was die Quelle wirklich hergibt: bei
   * `mean_sd` lassen sich Mittel, Elitebereich und Untergrenze ableiten,
   * bei einem blossen Median nicht. Eine erfundene Marke wäre hier
   * besonders schädlich, weil eine Achse Genauigkeit suggeriert.
   */
  // Streut die Gruppe um weniger als 1, trägt erst die zweite Stelle den Unterschied (Sprintzeiten).
  const digits = entry.sd != null && entry.sd < 1 ? 2 : 1
  const marks: SpectrumMark[] = []
  if (entry.method === 'mean_sd' && entry.mean != null && entry.sd != null) {
    const sign = direction === 'lower_is_better' ? -1 : 1
    marks.push({ key: 'cutoff', label: t('result.cutoff'), value: entry.mean - sign * entry.sd })
    marks.push({ key: 'mean', label: t('result.groupMean', { group: '' }).trim(), value: entry.mean })
    marks.push({ key: 'elite', label: t('result.elite'), value: entry.mean + sign * 2 * entry.sd })
  } else if (entry.method === 'median' && entry.median != null) {
    marks.push({ key: 'median', label: t('result.groupMedian'), value: entry.median })
  }
  if (ownValue != null && marks.length > 0) {
    marks.push({ key: 'you', label: t('result.you'), value: ownValue, own: true })
  }
  const rows: { label: string; value: string }[] = [{ label: t('result.you'), value: valueLabel }]
  if (entry.method === 'mean_sd' && entry.mean != null && entry.sd != null) {
    const direction = getTest(entry.testSlug)?.direction ?? 'higher_is_better'
    const sign = direction === 'lower_is_better' ? -1 : 1
    rows.push({ label: t('result.groupMean', { group: '' }).trim(), value: `${formatNumber(entry.mean, locale, digits)} ${t('result.groupSd', { sd: formatNumber(entry.sd, locale, digits) })}` })
    rows.push({ label: t('result.elite'), value: formatNumber(entry.mean + sign * 2 * entry.sd, locale, digits) })
    rows.push({ label: t('result.cutoff'), value: formatNumber(entry.mean - sign * entry.sd, locale, digits) })
  }
  if (entry.method === 'bands' && entry.bands) {
    rows.push({ label: t('result.band'), value: entry.bands.map((b) => `${pick(b.label, locale)}${b.upTo != null ? ` ≤ ${formatNumber(b.upTo, locale, 2)}` : ''}`).join(' · ') })
  }
  if (entry.method === 'anchor' && entry.anchor != null) {
    rows.push({ label: t('testInfo.anchor', { anchor: formatNumber(entry.anchor, locale, 1) }), value: t('result.percentOfAnchor', { percent: formatNumber(comparison.percentOfAnchor ?? 0, locale, 0) }) })
  }
  if (entry.method === 'median' && entry.median != null) {
    const percent = comparison.percentFromMedian
    rows.push({
      label: t('result.groupMedian'),
      value: `${formatNumber(entry.median, locale, 1)}${percent == null ? '' : ` · ${t('result.percentFromMedian', { percent: `${formatSigned(percent, locale, 0)}` })}`}`,
    })
  }
  return (
    <div className="px-4 py-3">
      <p className="readout text-[22px]" data-testid="result-standing">
        <Standing comparison={comparison} />
      </p>
      {isModelPercentile(comparison) && (
        <p className="text-[12px] text-ink-muted">{t('result.modelPercentile')}</p>
      )}
      {marks.length >= 2 && (
        <ReferenceSpectrum marks={marks} direction={direction} digits={digits} className="mt-3" ripple />
      )}
      <details className="mt-2" data-testid="result-sources">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-[13px] text-ink-secondary">
        {t('result.sources')} <span aria-hidden>▾</span>
      </summary>
      <dl className="space-y-1 text-[13px]">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-3">
            <dt className="text-ink-muted">{row.label}</dt>
            <dd className="readout text-right">{row.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
        {t('result.quality', { quality: entry.quality })} · {t('result.source', { study: entry.source.study })}
        {entry.source.n != null && ` · ${t('testInfo.n', { n: entry.source.n })}`}
        {entry.protocolNote && <span className="block">{t('result.protocolNote', { note: pick(entry.protocolNote, locale) })}</span>}
      </p>
      </details>
    </div>
  )
}


/**
 * Der Beleg zur Messung (§14).
 *
 * Ein Bild vom Display der Zeitmessung beantwortet Monate später die Frage
 * «woher kommt diese Zahl» — die eine Notiz nicht beantwortet. Genau eines je
 * Ergebnis, verkleinert vor dem Speichern, und es bleibt auf dem Gerät.
 */
function PhotoBlock({
  photo,
  onChange,
}: {
  photo: { dataUrl: string; addedAt: string } | null
  onChange: (dataUrl: string | null) => void
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const [error, setError] = useState<PhotoError | null>(null)
  const [busy, setBusy] = useState(false)

  const pick = async (file: File) => {
    setBusy(true)
    setError(null)
    const outcome = await preparePhoto(file)
    setBusy(false)
    if (outcome.dataUrl) onChange(outcome.dataUrl)
    else setError(outcome.error)
  }

  return (
    <div className="border-t border-line px-4 py-3">
      {photo ? (
        <div className="space-y-2">
          <img
            src={photo.dataUrl}
            alt={t('result.photoAlt')}
            className="max-h-64 w-auto rounded-md border border-line"
          />
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => onChange(null)}>
              <Trash2 size={14} aria-hidden />
              {t('result.photoRemove')}
            </Button>
            <span className="text-[11px] text-ink-muted">
              {t('result.photoAdded', { date: formatDate(photo.addedAt, locale) })}
            </span>
          </div>
        </div>
      ) : (
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-[13px] text-ink-secondary">
          <Camera size={16} aria-hidden />
          <span>{busy ? t('result.photoWorking') : t('result.photoAdd')}</span>
          <input
            type="file"
            accept="image/*"
            aria-label={t('result.photoAdd')}
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void pick(file)
            }}
          />
        </label>
      )}
      <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">{t('result.photoHint')}</p>
      {error && (
        <p role="alert" className="mt-1 text-[12px] text-critical">
          {t(`result.photoError.${error}`)}
        </p>
      )}
    </div>
  )
}


/**
 * Die Veränderung gegenüber der letzten Messung — und ob sie etwas bedeutet.
 *
 * Der Satz «+8 % gegenüber deinem letzten Test» ist ohne die eigene Streuung
 * wertlos: liegt die typische Abweichung dieses Athleten in diesem Test bei
 * 6 %, sind 8 % kaum mehr als ein guter Tag. Deshalb steht die Streuung immer
 * daneben, und solange sie unbekannt ist, sagt der Block das, statt die
 * Prozentzahl allein zu feiern.
 */
function ChangeBlock({ result, change, missing }: { result: StoredResult; change: ChangeReport; missing: number }) {
  const { t } = useTranslation()
  const locale = useLocale()
  if (change.verdict === 'first') {
    return (
      <div className="border-t border-line px-4 py-3">
        <span className="label-tag">{t('change.title')}</span>
        <p className="mt-1 text-[13px] text-ink-secondary">{change.otherProtocol > 0 ? t('change.firstProtocol', { count: change.otherProtocol }) : t('change.first')}</p>
      </div>
    )
  }

  const percent = change.changePercent ?? 0
  const previous = change.previous
  const unit = getTest(result.testSlug)?.primaryUnit ?? ''
  const difference = previous?.score != null && result.score != null ? result.score - previous.score : null
  const amount = () => {
    const size = Math.abs(difference!)
    const shown = formatMeasurement(size, unit, locale)
    return `${shown.value}${shown.unit ? `\u00a0${shown.unit}` : ''}`
  }
  const certainty =
    change.verdict === 'within_noise'
      ? 'result.noiseWithin'
      : change.verdict === 'unknown_error'
        ? 'result.errorUnknown'
        : 'result.realChange'
  // Nach einer Vormessung von null gibt es keine Prozentangabe; die Differenz steht darunter.
  const signed = change.changePercent == null ? '—' : `${formatSigned(percent, locale, 1)} %`
  const tone =
    change.verdict === 'better'
      ? 'text-good'
      : change.verdict === 'worse'
        ? 'text-critical'
        : 'text-ink-secondary'

  return (
    <div className="border-t border-line px-4 py-3">
      <span className="label-tag">{t('change.title')}</span>
      <p className="mt-1 flex items-baseline gap-2">
        <span className={`readout text-[22px] whitespace-nowrap tabular-nums ${tone}`}>{signed}</span>
        <span className="text-[12px] text-ink-muted">
          {t('change.sincePrevious', { days: change.daysSincePrevious ?? 0 })}
        </span>
      </p>
      {change.changePercent != null && <DirectionNote slug={result.testSlug} />}
      {previous && difference != null && (
        <p className="mt-1 text-[13px]" data-testid="self-comparison">
          {t('result.previous', {
            value: formatResultValue(previous, locale),
            date: formatDate(previous.performedAt, locale),
          })}
          {' · '}
          {difference === 0 ? t('result.diffSame') : t(difference > 0 ? 'result.diffMore' : 'result.diffLess', { amount: amount() })}
        </p>
      )}
      <p className={`mt-1 text-[13px] font-medium ${tone}`} data-testid="change-certainty">
        {t(certainty)}
      </p>
      <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">
        {change.typicalErrorPercent == null
          ? t('change.unknownError', { count: missing })
          : t(`change.verdict.${change.verdict}`, {
              error: formatNumber(change.typicalErrorPercent, locale, 1),
              detectable: formatNumber(change.detectablePercent ?? 0, locale, 1),
              points: change.points,
            })}
      </p>

      {/*
       * Der Vorteil wird benannt, nicht nur gerechnet. Innerhalb der
       * Schwankung: wer das nicht weiss, ändert jetzt sein Programm. Darüber:
       * das ist der Moment, in dem ein Bericht etwas festhält, das es wert
       * ist — nicht die Preisliste im Profil.
       */}
      {change.verdict === 'within_noise' && (
        <p className="mt-2 text-[12px] leading-relaxed text-ink-muted" data-testid="noise-advantage">
          {t('change.noiseAdvantage')}
        </p>
      )}
      {(change.verdict === 'better' || change.verdict === 'worse') && (
        <div className="mt-3 rounded-[var(--radius-sm)] bg-accent-quiet px-3 py-2.5" data-testid="proven-offer">
          <span className="label-tag text-accent-text">{t('change.provenTitle')}</span>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">{t('change.provenBody')}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button asChild variant="primary" size="sm">
              <Link to="/bericht">{t('change.toReport')}</Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Die Messbedingungen, die beim Erfassen eingetragen wurden. Das Eingabefeld
 * verspricht, dass sie «später beim Einordnen» helfen — dann müssen sie am
 * Ergebnis auch zu sehen sein. Leere Angaben erscheinen nicht.
 */
function ContextLine({ context }: { context: StoredResult['context'] | undefined }) {
  const { t } = useTranslation()
  const locale = useLocale()
  if (!context) return null
  const parts = [
    context.surface ? `${t('context.surface')}: ${context.surface}` : null,
    context.temperatureC != null ? `${t('context.temperature')}: ${formatNumber(context.temperatureC, locale, Number.isInteger(context.temperatureC) ? 0 : 1)}` : null,
    context.timeOfDay ? `${t('context.timeOfDay')}: ${context.timeOfDay}` : null,
    context.equipment ? `${t('context.equipment')}: ${context.equipment}` : null,
    context.trainingStatus ? `${t('context.trainingStatus')}: ${context.trainingStatus}` : null,
  ].filter(Boolean)
  if (parts.length === 0) return null
  return (
    <p className="mt-1 text-[12px] text-ink-secondary" data-testid="result-context">
      <span className="font-medium">{t('context.title')}</span> · {parts.join(' · ')}
    </p>
  )
}

/**
 * Unter welchem Protokoll gemessen wurde. «Protokoll unbekannt» ist keine
 * Abwertung, nur die ehrliche Angabe für Ergebnisse von vor v1.0. Hat der
 * Test gar kein dokumentiertes Protokoll, sagt die Zeile genau das — sonst
 * behauptete sie bei einer heutigen Messung «gemessen vor Einführung» (R11.0, M15).
 */
function ProtocolLine({ result, documented }: { result: StoredResult; documented: boolean }) {
  const { t } = useTranslation()
  const protocol: StoredResult['protocol'] | undefined = result.protocol
  const asksMethod = methodChoicesFor(result.testSlug).length > 0
  if (!protocol?.version) {
    return (
      <div className="mt-3 space-y-1 text-[12px] text-ink-muted" data-testid="result-protocol">
        <MethodLine result={result} />
        <p>{t(documented ? 'protocol.unknown' : 'protocol.undocumented')}</p>
        {(protocol?.invalidAttempts.length ?? 0) > 0 && <p>{t('protocol.invalidCount', { count: protocol!.invalidAttempts.length })}</p>}
      </div>
    )
  }
  const parts = [
    t('protocol.version', { version: protocol.version }),
    // Wo das Verfahren zählt, steht es als eigene Zeile da — auch wenn es fehlt.
    protocol.method && !asksMethod ? t(`protocol.methods.${protocol.method}`) : null,
    protocol.tester ? `${t('protocol.tester')}: ${protocol.tester}` : null,
  ].filter(Boolean)
  return (
    <div className="mt-3 space-y-1 text-[12px] text-ink-secondary" data-testid="result-protocol">
      <MethodLine result={result} />
      <p>{parts.join(' · ')}</p>
      {protocol.deviation && (
        <p>
          {t('protocol.deviation')}: {protocol.deviation}
        </p>
      )}
      {protocol.abortReason && (
        <p>
          {t('protocol.abortReason')}: {protocol.abortReason}
        </p>
      )}
      {protocol.invalidAttempts.length > 0 && (
        <p>
          {t('protocol.invalidCount', { count: protocol.invalidAttempts.length })}
        </p>
      )}
    </div>
  )
}

/** Nennt, was nach nachgetragener oder korrigierter Geburtsangabe neu gerechnet ist — der Bestand bleibt. */
function AgeNote({ result }: { result: StoredResult & { asStored?: AsStored } }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const stored = result.asStored
  if (!stored) return null
  const changed = Object.keys({ ...stored.metrics, ...result.metrics }).filter((key) => stored.metrics[key] !== result.metrics[key])
  return changed.map((key) => (
    <p key={key} className="mt-3 text-[12px] leading-relaxed text-ink-secondary" data-testid="age-recalculated">
      {t(`result.${stored.metrics[key] == null ? 'ageAdded' : result.metrics[key] == null ? 'ageNoEstimate' : 'ageRecalculated'}`, {
        metric: t(`metrics.${key}`),
        age: result.ageYears,
        value: stored.metrics[key] == null ? '' : formatNumber(stored.metrics[key], locale, 2),
      })}
    </p>
  ))
}
