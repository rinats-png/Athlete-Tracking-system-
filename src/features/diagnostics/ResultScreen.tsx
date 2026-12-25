import { useEmpfohlen } from '@/features/today/useEmpfohlen'
import { droppedKeys } from '@/domain/storedRules'
import { resultCaveats } from '@/domain/resultCaveats'
import { isApproachWatt, outdatedMetric } from '@/domain/metricContract'
import { useMemo, useState } from 'react'
import { isMetricShown } from '@/domain/retiredMetrics'
import { statedMethod } from '@/domain/protocolMatch'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { StoredResult } from '@/lib/store/localStore'
import type { AsStored } from '@/domain/measurementAge'
import { ArrowRight, BookOpen, Camera, ChevronDown, FileText, Play, Trash2 } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { Button } from '@/components/ui/Button'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { RatingScale, RatingWord } from '@/features/shared/RatingScale'
import { isModelPercentile } from '@/domain/referenceSelection'
import { BenchmarkRow, centerLine, centerText, personsText } from '@/features/shared/BenchmarkRow'
import { GoalBlock } from '@/features/shared/GoalBlock'
import { ReferenceSpectrum, type SpectrumMark } from '@/components/signature/ReferenceSpectrum'
import { useLocale } from '@/features/shared/useLocale'
import { ratingContextOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { getTest } from '@/data/testCatalog'
import { rateResult } from '@/domain/rating'
import { SideBlock } from '@/features/diagnostics/SideBlock'
import { GroupStandingPanel } from './MeaningPanel'
import { ResultViews } from './ResultViews'
import { gapKey, nextStep, reclassification } from '@/domain/meaning'
import { MetricMeaning, ShareLine, TargetPanel } from './TargetAndShare'
import { assessPerformance } from '@/domain/performanceAssessment'
import { metricLabelKey } from '@/domain/metricLabel'
import { assessQuality } from '@/domain/dataQuality'
import { formulaFor } from '@/domain/formulaRegistry'
import { formatMetric } from '@/features/shared/metricUnit'
import { formatDate, formatVersion, formatNumber, formatSigned } from '@/lib/format'
import { formatReferenceValue, formatResultValue } from '@/lib/resultView'
import { preparePhoto, type PhotoError } from '@/lib/photo'
import { EditResultPanel } from './EditResultPanel'
import { OutlookPanel, OutlookReliability, useReliabilityText } from './OutlookPanel'
import { MeaningPanel } from './MeaningPanel'
import { splitTitle } from './splitTitle'
import type { ReferenceComparison } from '@/data/references'
import { readByAi } from '@/data/referencesBase'
import { REFERENCE_VERSION } from '@/data/referenceModel'
import { rankShort } from '@/domain/rankDisplay'
import { ruleIdOf } from '@/domain/referenceSelection'
import { formerRatingOf } from '@/domain/referenceHistory'
import { ARCHIVED_REFERENCES } from '@/data/referencesArchive'
import { registerLateContent } from '@/i18n/contentRegistry'
import { pick } from '@/i18n/pick'
import { isVariantKey } from '@/domain/testVariants'
import { methodChoicesFor, protocolSpecFor } from '@/data/protocolTexts'
import { VariantLine } from '@/features/shared/VariantFields'
import { MethodLine } from '@/features/shared/MethodMark'
import { isOutdatedProtocol } from '@/domain/protocolRevision'

// Frühere Einordnungen in der Sprache der Person; das Archiv kommt erst mit diesem Bildschirm.
registerLateContent(ARCHIVED_REFERENCES)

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
  const { data, setResultPhoto, coachMaxAge } = useAppData()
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

  // Dieselbe Empfehlung wie auf der Startseite; der gezeigte Test selbst wird nie vorgeschlagen.
  const empfohlen = useEmpfohlen(next)

  if (!result || !test || !rating) {
    return (
      <Panel className="p-6">
        <h1 className="section-title">{t('result.notFound')}</h1>
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link to="/verlauf">{t('nav.history')}</Link>
        </Button>
      </Panel>
    )
  }

  const assessment = assessPerformance(data.results, result, { context, maxAge: coachMaxAge })
  const primary = rating.comparison
  const all = [...(primary ? [primary] : []), ...rating.alternatives]
  const weiter = empfohlen && empfohlen.slug !== result.testSlug ? empfohlen : next
  const nextTest = weiter ? getTest(weiter.slug) : null
  const value = (key: string) => result.metrics[key] ?? result.values[key] ?? null
  const [title, titleNote] = splitTitle(pick(test.name, locale))
  const reclassified = reclassification(result, context)
  // Die damalige Einordnung wird genannt, solange ihre Fassung noch im Bestand oder Archiv steht.
  const formerRating = reclassified ? formerRatingOf(result) : null
  const former = formerRating && formerRating.comparison.entry !== primary?.entry ? formerRating : null

  return (
    <>
      {/* Entwurf 007: Kennung mit Datum, Testname einmal, das Gerät als Unterzeile. */}
      <ScreenHeader eyebrow={t('result.headEyebrow', { date: formatDate(result.performedAt, locale) })} title={title} className={titleNote ? 'mb-1' : undefined} />
      {titleNote && <p className="mb-5 text-[17px] leading-snug text-ink-secondary" data-testid="result-title-note">{titleNote.slice(1, -1)}</p>}

      <ResultViews
        next={
          <div className="space-y-2" data-testid="result-actions">
            <OutlookPanel result={result} />
            {nextTest && (
              <Button asChild variant="outline" size="md" className="h-auto min-h-12 w-full py-2 text-center whitespace-normal">
                <Link to={`/tests/${nextTest.slug}`}>
                  <span className="min-w-0">{t('result.next')}: {pick(nextTest.name, locale)}</span>
                  <ArrowRight size={15} aria-hidden />
                </Link>
              </Button>
            )}
            <div className="flex flex-wrap justify-center gap-x-2">
              <Button asChild variant="ghost" size="sm">
                <Link to={`/tests/${test.slug}`}>
                  <Play size={13} aria-hidden />
                  {t('result.again')}
                </Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link to="/bericht">
                  <FileText size={13} aria-hidden />
                  {t('result.report')}
                </Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link to={`/verlauf/test/${test.slug}`}>{t('result.toHistory')}</Link>
              </Button>
            </div>
          </div>
        }
        after={
          <>
            <RowGroup testId="result-method-row">
              <Row to={`/tests/${test.slug}/details`} title={t('result.methodRow')} sub={titleNote ? titleNote.slice(1, -1) : title} lead={<RowThumb><BookOpen aria-hidden /></RowThumb>} />
            </RowGroup>
            <div className="flex flex-wrap justify-center gap-2 [&_button]:min-h-12 [&_button]:flex-1">
              <ShareLine result={result} test={test} rating={rating} />
            </div>
          </>
        }
        sides={<SideBlock results={data.results} result={result} />}
        standing={
          <>
            {primary && (
              <Panel>
                <FoldSection title={t('rating.title')} aside={rating.level && <RatingWord level={rating.level} />} open>
                  <div className="px-4 pb-4">
                    {rating.level && rating.basis !== 'band' && <RatingScale level={rating.level} />}
                    <p className="mt-3 text-[12px] leading-relaxed text-ink-secondary">
                      {rating.level && primary?.percentile != null
                        ? t('rating.basisPercentile', {
                            percentile: rankShort(primary) ?? '—',
                            group: pick(primary.entry.cohortLabel, locale),
                          })
                        : rating.basis === 'band' && primary
                          ? `${t('rating.basisBand', { band: pick(primary.band?.label, locale) ?? '', group: pick(primary.entry.cohortLabel, locale) })}. ${t('rating.gap.source_band')}`
                          : `${t('rating.none')} ${t(gapKey(result.testSlug, rating.gap))}`}
                      {rating.level && primary && isModelPercentile(primary) && ` ${t('result.modelPercentile')}.`}
                    </p>
                    {rating.level && rating.basis !== 'band' && <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">{t('rating.caveat')}</p>}
                  </div>
                </FoldSection>
              </Panel>
            )}
            <GroupStandingPanel result={result} />
          </>
        }
        side={
          <>
            <Panel className="[&>div]:border-t-0">
              <GoalBlock key={result.testSlug} result={result} />
            </Panel>
            <TargetPanel
              test={test}
              rating={rating}
              ownValue={rating.metricKey && value(rating.metricKey) != null ? value(rating.metricKey)! : (result.score ?? null)}
            />
          </>
        }
        result={result}
        results={data.results}
        rating={rating}
        assessment={assessment}
        notes={
          <div className="space-y-2 empty:hidden">
            {quality && quality.reasons.length > 0 && (
              <p className="rounded-[var(--radius-md)] bg-[var(--k-tone-note)] px-4 py-3 text-[13px] text-[var(--k-tone-note-ink)]" data-testid="result-quality">
                {t('result.dataQuality')}: {t(`quality.status.${quality.status}`)} — {quality.reasons.map((r) => t(r)).join(' ')}
                {droppedKeys(result).length > 0 && ` ${t('quality.droppedValues', { list: droppedKeys(result).map((k) => t(metricLabelKey(result.testSlug, k))).join(', ') })}`}
              </p>
            )}
            {resultCaveats(result).map((key) => (
              <p key={key} className="rounded-[var(--radius-md)] bg-[var(--k-tone-note)] px-4 py-3 text-[13px] leading-relaxed text-[var(--k-tone-note-ink)]" data-testid="result-caveat">
                {t(key)}
              </p>
            ))}
            {/* Ohne gespeicherten Nachweis wird nichts nachgetragen, sondern gesagt, dass er fehlt. */}
            {/* Auch nach einer Bearbeitung lesbar: Sie ordnet nach dem dann geltenden Stand ein. */}
            {primary && result.reference && !reclassified && (
              <p className="px-1 text-[12px] leading-relaxed text-ink-muted" data-testid="reference-state">
                {t('result.stampState', { version: formatDate(result.reference.referenceVersion, locale) })}
              </p>
            )}
            {primary && !result.reference && (
              <p className="px-1 text-[12px] leading-relaxed text-ink-muted" data-testid="reference-state-missing">
                {t('result.stampMissing', { current: formatDate(REFERENCE_VERSION, locale) })}
              </p>
            )}
            <AgeNote result={result} />
            {isOutdatedProtocol(result) && (
              <p className="rounded-[var(--radius-md)] bg-accent-quiet px-4 py-3 text-[13px] leading-relaxed" data-testid="protocol-outdated">
                {t('protocol.outdated')}
              </p>
            )}
          </div>
        }
        disciplineIds={[data.profile.disciplineId, ...(data.profile.additionalDisciplineIds ?? [])]}
        reclassified={
          reclassified && (
            <p className="rounded-[var(--radius-md)] bg-[var(--k-tone-note)] px-4 py-3 text-[13px] leading-relaxed text-[var(--k-tone-note-ink)]" data-testid="reclassified" data-status={reclassified}>
              {reclassified === 'withdrawn' && <strong className="block font-semibold">{t('rating.ruleWithdrawn')}</strong>}
              {t(`result.${reclassified}`, { version: formatVersion(result.reference?.referenceVersion, REFERENCE_VERSION, locale), current: formatVersion(REFERENCE_VERSION, result.reference?.referenceVersion ?? '', locale) })}
              {former && ` ${t('result.formerGroup', { group: pick(former.comparison.entry.cohortLabel, locale) })}`}
              {former && (former.level || former.comparison.band || rankShort(former.comparison)) && (
                <span className="block" data-testid="former-rating">
                  {t('result.formerRating', {
                    rating: [
                      ...(former.level ? [t(`rating.levels.${former.level}`)] : []),
                      rankShort(former.comparison) ?? pick(former.comparison.band?.label, locale),
                    ].join(' · '),
                  })}
                </span>
              )}
            </p>
          )
        }
        comparisonBlock={(comparison) => (
          <ComparisonDetails
            comparison={comparison}
            // Verglichen wird die Kennzahl der Referenz — beim Cooper-Test
            // die VO₂max, nicht die Distanz. Sonst stünde «3320 m» neben
            // «34,2 ± 2,8» und niemand wüsste, was womit verglichen wird.
            ownValue={rating.metricKey && value(rating.metricKey) != null ? value(rating.metricKey)! : (result.score ?? null)}
            valueLabel={
              rating.metricKey && rating.metricKey !== test.primaryMetric && value(rating.metricKey) != null
                ? `${formatReferenceValue({ testSlug: result.testSlug, metricKey: rating.metricKey }, value(rating.metricKey)!, locale)} (${t(metricLabelKey(result.testSlug, rating.metricKey))})`
                : formatResultValue(result, locale, data.profile.unitSystem)
            }
          />
        )}
      />

      {/* Nachschlagen, zugeklappt: Messung, Genauigkeit, Quellen. */}
      <div className="mt-6 space-y-3">
        <Panel className="min-w-0">
          <FoldSection title={t('result.how')} testId="result-how" open>
            <div className="px-[18px] pb-3">
              {/* Was gemessen wurde: derselbe Satz wie auf der Testseite. */}
              <MetricMeaning
                description={pick(test.summary, locale) ?? ''}
                metricKey={rating.metricKey ?? test.derivedMetrics.find((key) => isMetricShown(key) && !isApproachWatt(result, key) && result.metrics[key] != null) ?? test.primaryMetric}
              />
              {rating.metricKey && rating.metricKey !== test.primaryMetric && value(rating.metricKey) != null && (
                <p className="mt-2 text-[13px] text-ink-secondary">
                  {t([metricLabelKey(result.testSlug, rating.metricKey), `fields.${rating.metricKey}`])}: <span className="readout">{formatMetric(test, rating.metricKey, value(rating.metricKey)!, locale)}</span>
                </p>
              )}
              {test.derivedMetrics.some((key) => isMetricShown(key) && !isApproachWatt(result, key) && result.metrics[key] != null) && (
                <dl className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-t border-line pt-3 text-[13px]">
                  {test.derivedMetrics
                    .filter((key) => isMetricShown(key) && !isApproachWatt(result, key) && result.metrics[key] != null)
                    .map((key) => (
                      <div key={key} className="contents">
                        <dt className="min-w-0 text-ink-muted hyphens-auto [overflow-wrap:anywhere]">
                          {t([metricLabelKey(result.testSlug, key), `fields.${key}`])}
                          {outdatedMetric(result, key) && <span className="ml-1 text-[12px] text-warning">{t('result.outdatedMetric')}</span>}
                          {formulaFor(key)?.source === 'provisional' && (
                            <span className="ml-1 text-[12px]">{t('tests.provisional')}</span>
                          )}
                        </dt>
                        <dd className="readout text-right">
                          {formatMetric(test, key, result.metrics[key], locale)}
                        </dd>
                      </div>
                    ))}
                </dl>
              )}
              {result.notes && <p className="mt-3 text-[13px] text-ink-secondary">{t('result.note')}: {result.notes}</p>}
              {!isOutdatedProtocol(result) && <ProtocolLine result={result} documented={protocolSpecFor(result.testSlug) != null} />}
              <ContextLine context={result.context} />
            </div>
          </FoldSection>
        </Panel>

        <Panel className="min-w-0">
          <FoldSection title={t('result.accuracy')} sub={<Reliability result={result} />} testId="result-accuracy">
            <OutlookReliability result={result} />
            <MeaningPanel result={result} rating={rating} />
          </FoldSection>
        </Panel>

        {all.length > 0 && (
          <Panel className="min-w-0">
            <FoldSection title={t('result.sourcesTitle')} testId="result-benchmarks" open={all.some((c) => c.entry.orientationOnly)}>
              <h3 className="px-4 text-[14px] font-semibold">{t('result.benchmark')}</h3>
              <p className="px-4 pt-1 pb-2 text-[12px] text-ink-muted">{t('result.benchmarkHint')}</p>
              <ul className="divide-y divide-line">
                {all.map((comparison) => (
                  <BenchmarkRow key={ruleIdOf(comparison.entry)} comparison={comparison} rated={null} />
                ))}
              </ul>
              {!all.some((c) => c.entry.cohort === 'population') && (
                <p className="border-t border-line px-4 py-2 text-[12px] text-ink-muted">{t('result.noSociety')}</p>
              )}
            </FoldSection>
          </Panel>
        )}

        <Panel className="min-w-0 [&>div:first-child]:border-t-0">
          <PhotoBlock
            photo={result.photo}
            onChange={(dataUrl) => setResultPhoto(result.id, dataUrl)}
          />
          {/* Die Korrektur steht am Fuss und ist zugeklappt: ein Messwert soll
              die Regel sein und das Ändern die Ausnahme. */}
          <div className="border-t border-line px-[18px] py-2">
            <EditResultPanel result={result} />
          </div>
        </Panel>
      </div>

      <RawData result={result} />
    </>
  )
}

function Reliability({ result }: { result: StoredResult }) {
  return <>{useReliabilityText(result)}</>
}

/** Aufklappbarer Abschnitt ohne eigenes Skript: Überschrift immer sichtbar, Inhalt bleibt auffindbar. */
function FoldSection({
  title,
  aside,
  sub,
  open,
  testId,
  children,
}: {
  title: string
  aside?: React.ReactNode
  /** Die Kernaussage, solange der Abschnitt zu ist. */
  sub?: React.ReactNode
  open?: boolean
  testId?: string
  children: React.ReactNode
}) {
  return (
    <details open={open} className="group/fold" data-testid={testId}>
      <summary className="flex min-h-14 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-[18px] py-2">
        <span className="min-w-0 flex-1">
          <h2 className="text-[16px] font-bold">{title}</h2>
          {sub && <span className="mt-0.5 block text-[13px] leading-snug text-ink-secondary group-open/fold:hidden" data-testid="fold-sub">{sub}</span>}
        </span>
        {aside}
        <ChevronDown size={18} aria-hidden className="shrink-0 text-ink-muted group-open/fold:rotate-180" />
      </summary>
      {children}
    </details>
  )
}

/** Die eingegebenen Werte, unverändert. */
function RawData({ result }: { result: StoredResult }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const fieldOf = (key: string) => getTest(result.testSlug)?.fields.find((f) => f.key === key)
  return (
    <details data-testid="result-raw">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-[13px] text-ink-secondary">
        {t('result.rawData')} <span aria-hidden>▾</span>
      </summary>
      <dl className="max-w-sm space-y-1 text-[13px]">
        {Object.entries(result.values).map(([key, raw]) => (
          <div key={key} className="flex justify-between gap-3">
            <dt className="text-ink-muted">{t(`fields.${fieldOf(key)?.labelKey ?? key}`)}</dt>
            <dd className="readout text-right">
              {isVariantKey(result.testSlug, key)
                ? t(`variants.${key}.${raw}`)
                : new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(raw)}
              {fieldOf(key)?.unit ? `\u00a0${fieldOf(key)?.unit}` : ''}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  )
}

/** «Quelle & Messverfahren»: Dein Wert gegen Mittel, Untergrenze und Elitebereich der Gruppe. */
function ComparisonDetails({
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
  const { entry, shown } = comparison
  const center = centerLine(comparison, t, locale)
  const direction = getTest(entry.testSlug)?.direction ?? 'higher_is_better'

  /**
   * Die Marken des Spektrums. Nur was die Quelle wirklich hergibt: bei
   * `mean_sd` lassen sich Mittel, Elitebereich und Untergrenze ableiten,
   * bei einem blossen Median nicht. Eine erfundene Marke wäre hier
   * besonders schädlich, weil eine Achse Genauigkeit suggeriert.
   * Mittelpunkt und eigener Wert allein ergeben keine Achse: sie lägen immer
   * an den Enden, auch wenn sie fast gleich sind. Dort steht die Zeile darunter.
   */
  // Streut die Gruppe um weniger als 1, trägt erst die zweite Stelle den Unterschied (Sprintzeiten).
  const digits = entry.sd != null && entry.sd < 1 ? 2 : 1
  const marks: SpectrumMark[] = []
  if (entry.method === 'mean_sd' && entry.mean != null && entry.sd != null) {
    const sign = direction === 'lower_is_better' ? -1 : 1
    marks.push({ key: 'cutoff', label: t('result.cutoff'), value: entry.mean - sign * entry.sd })
    marks.push({ key: 'mean', label: t('result.groupMean', { group: '' }).trim(), value: entry.mean })
    marks.push({ key: 'elite', label: t('result.elite'), value: entry.mean + sign * 2 * entry.sd })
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
  if (entry.method === 'mean' && entry.mean != null) {
    // Mittel und Streuung stehen da, wie die Quelle sie nennt; ein Rang oder eine Schwelle folgt daraus nicht.
    rows.push({
      label: t('result.groupMean', { group: '' }).trim(),
      value: `${formatReferenceValue(entry, entry.mean, locale)}${entry.sd == null || comparison.smallSample ? '' : ` ${t('result.groupSd', { sd: formatReferenceValue(entry, entry.sd, locale) })}`}`,
    })
  }
  if (shown?.bands.length) {
    rows.push({ label: t('result.band'), value: shown.bands.map((b) => `${pick(b.label, locale)}${b.upTo != null ? ` ≤ ${formatNumber(b.upTo, locale, 2)}` : ''}`).join(' · ') })
  }
  if (entry.method === 'anchor' && entry.anchor != null) {
    rows.push({ label: t('testInfo.anchor', { anchor: formatNumber(entry.anchor, locale, 1) }), value: t('result.percentOfAnchor', { percent: formatNumber(comparison.percentOfAnchor ?? 0, locale, 0) }) })
  }
  if (shown?.center?.kind === 'median') {
    const percent = comparison.percentFromMedian
    rows.push({
      label: t('result.groupMedian'),
      value: `${centerText(entry, shown.center.value, t, locale)}${percent == null ? '' : ` · ${t('result.percentFromMedian', { percent: `${formatSigned(percent, locale, 0)}` })}`}`,
    })
  }
  return (
    <>
    {center && <p className="border-t border-line pt-3 text-[13px] text-ink-secondary" data-testid="result-center">{center}</p>}
    <details className="group border-t border-line" data-testid="result-sources">
      <summary className="flex min-h-12 cursor-pointer flex-wrap items-center justify-between gap-x-3 py-2 text-[14px] font-semibold">
        {t('result.sources')}
        <span className="text-accent-text">{t('result.details')} <span aria-hidden>›</span></span>
      </summary>
      {marks.length >= 2 && <ReferenceSpectrum marks={marks} direction={direction} digits={digits} className="mb-3" />}
      <dl className="space-y-1 text-[13px]">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-3">
            <dt className="text-ink-muted">{row.label}</dt>
            <dd className="readout text-right">{row.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 pb-1 text-[12px] leading-relaxed text-ink-muted">
        {t('result.quality', { quality: entry.quality })} · {t('result.source', { study: entry.source.study })}
        {` · ${personsText(entry, t)}`}
        {entry.protocolNote && <span className="block">{t('result.protocolNote', { note: pick(entry.protocolNote, locale) })}</span>}
        {readByAi(entry) && <span className="block" data-testid="read-by-ai">{t('result.readByAi')}</span>}
      </p>
    </details>
    </>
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
            <span className="text-[12px] text-ink-muted">
              {t('result.photoAdded', { date: formatDate(photo.addedAt, locale) })}
            </span>
          </div>
        </div>
      ) : (
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill text-[13px] text-ink-secondary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]">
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
      <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">{t('result.photoHint')}</p>
      {error && (
        <p role="alert" className="mt-1 text-[12px] text-critical">
          {t(`result.photoError.${error}`)}
        </p>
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
        <VariantLine result={result} />
        <p>{t(documented ? 'protocol.unknown' : 'protocol.undocumented')}</p>
        {(protocol?.invalidAttempts.length ?? 0) > 0 && <p>{t('protocol.invalidCount', { count: protocol!.invalidAttempts.length })}</p>}
      </div>
    )
  }
  const parts = [
    t('protocol.version', { version: protocol.version }),
    // Wo das Verfahren zählt, steht es als eigene Zeile da — auch wenn es fehlt.
    !asksMethod && statedMethod(result) ? t(`protocol.methods.${statedMethod(result)}`) : null,
    protocol.tester ? `${t('protocol.tester')}: ${protocol.tester}` : null,
  ].filter(Boolean)
  return (
    <div className="mt-3 space-y-1 text-[12px] text-ink-secondary" data-testid="result-protocol">
      <MethodLine result={result} />
      <VariantLine result={result} />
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
  const changed = Object.keys({ ...stored.metrics, ...result.metrics }).filter((key) => isMetricShown(key) && stored.metrics[key] !== result.metrics[key])
  return changed.map((key) => (
    <p key={key} className="text-[12px] leading-relaxed text-ink-secondary" data-testid="age-recalculated">
      {t(`result.${stored.metrics[key] == null ? 'ageAdded' : result.metrics[key] == null ? 'ageNoEstimate' : 'ageRecalculated'}`, {
        metric: t(metricLabelKey(result.testSlug, key)),
        age: result.ageYears,
        value: stored.metrics[key] == null ? '' : formatNumber(stored.metrics[key], locale, 2),
      })}
    </p>
  ))
}
