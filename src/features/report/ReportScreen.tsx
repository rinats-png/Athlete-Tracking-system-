import { unvaluedAxis } from '@/domain/uncounted'
import { basisSummary } from '@/domain/performanceView'
import { basisLine } from '@/features/shared/basisLine'
import { MIN_AXES_FOR_FINDINGS, unratedAxesBlocking } from '@/domain/performanceScore'
import { OutdatedNote } from '@/features/shared/OutdatedNote'
import { isApproachWatt } from '@/domain/metricContract'
import { JudgedLimit } from '@/features/shared/JudgedLimit'
import { useMemo } from 'react'
import { MethodLine } from '@/features/shared/MethodMark'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, FileText, Printer, Table2, UserRound } from 'lucide-react'
import { PhotoHero } from '@/components/ui/PhotoHero'
import { Notice } from '@/components/ui/Notice'
import { IconTile, Row, RowGroup } from '@/components/ui/Row'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { TestValueRow } from '@/features/shared/TestRows'
import { motivFuer } from '@/data/motive'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'
import { coreSlugs, disciplineById } from '@/data/sportProfiles'
import { FORMULA_REGISTRY } from '@/domain/formulaRegistry'
import { isMetricShown } from '@/domain/retiredMetrics'
import { resultsForAssessment, coveredDimensions, missingDimensions } from '@/domain/assessment'
import { baselineComparisons, testTrend } from '@/domain/analytics'
import { buildInsights } from '@/domain/insights'
import { StaerkenAlle } from '@/features/shared/StaerkenListe'
import { useStaerken } from '@/features/shared/useStaerken'
import { adviceMode } from '@/lib/adviceMode'
import { assessQuality } from '@/domain/dataQuality'
import { BezugsBericht } from '@/features/profil/BezugsBericht'
import { radarProfile } from '@/lib/scoring'
import { ageAt } from '@/domain/age'
import { isModelled } from '@/domain/referenceClass'
import { isModelPercentile, selectForResult } from '@/domain/referenceSelection'
import { rankShort } from '@/domain/rankDisplay'
import { getTest } from '@/data/testCatalog'
import type { JudgedComparison } from '@/domain/change'
import { formatDate, formatNumber } from '@/lib/format'
import { heldText } from '@/features/shared/situationText'
import { axisLabel } from '@/data/profileAxes'
import { activeFocuses, focusOutcome } from '@/domain/trainingFocus'
import { formatChange, formatResultValue } from '@/lib/resultView'
import { resultsToCsv, downloadFile } from '@/lib/export/csv'
import { PERFORMANCE_DIMENSIONS } from '@/types/domain'
import { RadarProfile } from '@/components/charts/RadarProfile'
import { SportArt } from '@/components/signature/SportArt'
import { compareAssessments } from '@/domain/analytics'
import { coverageByDimension } from '@/domain/benchmark'
import { coverageLine } from '@/features/shared/coverageLine'
import { ReadinessBreakdown } from '@/features/assessments/ReadinessBreakdown'
import { getTest as lookupTest } from '@/data/testCatalog'
import type { StoredResult } from '@/lib/store/localStore'
import { pick } from '@/i18n/pick'
import { useLocale } from '@/features/shared/useLocale'
import { RuleStatusNote } from '@/features/shared/RuleStatusNote'
import { localDay } from '@/domain/diary'
import { plannedRetests } from '@/domain/reminders'
import { athleteNames } from '@/domain/athleteName'
import { reminderSettingsOf } from '@/features/shared/profileContext'
import { ratingContextOf } from '@/domain/referenceSelection'
import { OutdatedMark } from '@/features/shared/OutdatedMark'

/**
 * Diagnostikbericht.
 *
 * Bewusst KEINE PDF-Bibliothek. Der Bericht ist eine für den Druck gebaute
 * Seite; „Drucken → Als PDF sichern“ erzeugt die Datei über die Engine des
 * Systems. Das kostet keine 300 kB Abhängigkeit, funktioniert offline,
 * bricht Seiten nach den Regeln des Browsers um, ist mit dem Screenreader
 * lesbar und lässt sich in jeder Sprache setzen. Eine eingebundene
 * PDF-Bibliothek müsste all das nachbauen — und Schriften mitliefern.
 *
 * Der Bericht ist ausdrücklich kein Marketingdokument: er nennt seine
 * Lücken, die Belegstärke jeder Aussage und die Herkunft der Referenzwerte.
 */
/** Gründe, die erklären, warum eine Zeile keinen oder keinen vergleichbaren Wert hat. */
const WHY_NO_VALUE = new Set(['quality.noScore', 'quality.storedUnderOldRule', 'quality.unverifiable', 'quality.brickTotal', 'quality.missingCondition', 'quality.rsiNoHeight', 'quality.aborted'])

export function ReportScreen() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const locale = useLocale()
  const { data, coachMaxAge, athleteNotes, focuses, athletes, activeAthleteId } = useAppData()
  const verdictNote = (j: JudgedComparison) => `${t(`athleteToday.changes.verdict.${j.verdict}`)}`
  // Anforderungskontur der Disziplin, sofern eine gewählt ist.
  const discipline = disciplineById(data.profile.disciplineId ?? '')
  const [searchParams] = useSearchParams()

  const assessment = id ? (data.assessments.find((a) => a.id === id) ?? null) : null

  // Ein Termin, oder das ganze Profil.
  const results: StoredResult[] = assessment
    ? resultsForAssessment(data, assessment.id)
    : [...data.results].sort((a, b) => a.performedAt.localeCompare(b.performedAt))

  const axes = useMemo(() => radarProfile(data.results, 'population', new Date(), data.profile.disciplineId, ratingContextOf(data.profile)), [
    data.results,
    data.profile,
  ])
  const insights = useMemo(
    () => buildInsights(data.results, data.assessments, data.profile, new Date(), adviceMode(), coachMaxAge),
    [axes, data.results, data.assessments, data.profile, coachMaxAge],
  )
  const profil = useStaerken()
  const openFocuses = useMemo(() => activeFocuses(focuses), [focuses])
  const basis = useMemo(() => basisSummary(data.profile.disciplineId, data.results, ratingContextOf(data.profile), new Date(), coachMaxAge), [data.results, data.profile, coachMaxAge])
  const comparisons = useMemo(() => baselineComparisons(data.results, ratingContextOf(data.profile)), [data.results, data.profile])

  const covered = coveredDimensions(results)
  const missing = missingDimensions(results)
  const coverage = useMemo(() => coverageByDimension(data.results), [data.results])
  const usedFormulas = useMemo(() => {
    // Wattwerte, die ein Test nicht (mehr) führt, stehen nirgends; dann auch keine Formel.
    const keys = new Set(results.flatMap((r) => Object.keys(r.metrics ?? {}).filter((k) => !k.startsWith('peak_power_w') || (!isApproachWatt(r, k) && getTest(r.testSlug)?.derivedMetrics.includes(k)))))
    return FORMULA_REGISTRY.filter((f) => keys.has(f.metricKey) && isMetricShown(f.metricKey))
  }, [results])

  /**
   * Der vorherige abgeschlossene Termin (§33). Ohne ihn ist ein Bericht eine
   * Momentaufnahme; mit ihm wird er eine Entwicklung.
   */
  const previousAssessment = useMemo(() => {
    if (!assessment) return null
    return (
      data.assessments
        .filter(
          (a) =>
            a.id !== assessment.id &&
            a.status === 'completed' &&
            a.performedOn < assessment.performedOn,
        )
        .sort((a, b) => b.performedOn.localeCompare(a.performedOn))[0] ?? null
    )
  }, [assessment, data.assessments])

  const comparisonRows = useMemo(
    () =>
      assessment && previousAssessment
        ? compareAssessments(data, previousAssessment.id, assessment.id)
        : [],
    [data, assessment, previousAssessment],
  )
  const showInsights = searchParams.get('hinweise') !== 'aus'
  const unrated = unratedAxesBlocking(axes, MIN_AXES_FOR_FINDINGS)

  // Derselbe Name wie in den Listen (`domain/athleteName.ts`).
  const athlete = athleteNames(athletes).get(activeAthleteId) || t('report.anonymousAthlete')
  // Gezählt werden gemessene Tests, nicht Messungen. Ein Pflichttest ohne
  // Messung steht als «nicht gemessen» da und wird nicht bewertet.
  const testsMeasured = new Set(results.filter((r) => r.score != null).map((r) => r.testSlug)).size
  const everMeasured = new Set(data.results.filter((r) => r.score != null).map((r) => r.testSlug))
  const notMeasured = (discipline ? coreSlugs(discipline) : []).filter((slug) => !everMeasured.has(slug))
  const planned = plannedRetests(data.results, reminderSettingsOf(data.profile))
  const nextDate = insights.next.basis === 'planned' ? insights.next.date : (planned[0]?.dueOn ?? insights.next.date)
  // Alter zum Datum auf dem Deckblatt: das Messdatum des Termins, sonst heute.
  const age = ageAt(data.profile.birthDate, assessment?.performedOn ?? localDay())

  const exportCsv = () => downloadFile(`kydon-${assessment?.performedOn ?? localDay()}.csv`, resultsToCsv(data, locale), 'text/csv')

  /*
   * Laufende Nummer der Abschnitte. Sie wird bei jedem Rendern neu bei null
   * begonnen und beim Ausgeben hochgezählt — ein Abschnitt, den der Bestand
   * nicht hergibt, hinterlässt damit keine Lücke in der Reihe.
   */
  let sectionNo = 0

  return (
    <div className="report mx-auto max-w-[820px]">
      {/* Kopf des Entwurfs und Bedienung — im Druck ausgeblendet. */}
      <div className="no-print mb-5">
        {assessment ? (
          <>
            <ScreenHeader eyebrow={t('v17.dayEyebrow', { date: formatDate(assessment.performedOn, locale) })} title={t('v17.dayTitle')} />
            <PhotoHero short className="mb-3" motiv={motivFuer({ sport: data.profile.disciplineId, ansicht: 'held' })} chip={[athlete, pick(discipline?.name, locale)].filter(Boolean).join(' · ')} title={t('v17.dayTests', { count: testsMeasured })} to={`/diagnostik/${assessment.id}`} />
            <Button variant="primary" size="lg" className="mb-4 w-full" onClick={() => window.print()}>
              {t('v17.printReport')}
              <Printer size={18} aria-hidden />
            </Button>
            {results.length > 0 && (
              <RowGroup className="mb-3" title={t('v17.excerpt')} action={<Link to={`/diagnostik/${assessment.id}`} className="inline-flex min-h-11 items-center text-[14px] font-bold text-accent-text">{t('v17.allN', { count: testsMeasured })}</Link>}>
                {results.slice(-3).reverse().map((r) => <TestValueRow key={r.id} slug={r.testSlug} result={r} />)}
              </RowGroup>
            )}
            <RowGroup>
              <Row onClick={exportCsv} lead={<IconTile><Table2 aria-hidden /></IconTile>} title={t('v17.csv')} sub={t('v17.csvSub')} />
              <Row to="/einseiter" lead={<IconTile><UserRound aria-hidden /></IconTile>} title={t('onePager.title')} />
            </RowGroup>
          </>
        ) : (
          <>
            <ScreenHeader eyebrow={t('v17.reportEyebrow', { name: athlete })} title={t('v17.reportTitle')} />
            <PhotoHero short className="mb-4" motiv={motivFuer({ sport: data.profile.disciplineId, ansicht: 'held' })} chip={t('v17.profile')} title={athlete} titleAs="p" sub={pick(discipline?.name, locale)} to="/performance" />
            <RowGroup className="mb-3" title={t('v17.chooseOutput')}>
              <Row onClick={() => window.print()} lead={<IconTile><FileText aria-hidden /></IconTile>} title={t('v17.pdf')} sub={t('v17.pdfSub')} />
              <Row onClick={exportCsv} lead={<IconTile><Table2 aria-hidden /></IconTile>} title={t('v17.csv')} sub={t('v17.csvSub')} />
              <Row to="/einseiter" lead={<IconTile><UserRound aria-hidden /></IconTile>} title={t('onePager.title')} />
            </RowGroup>
            <Notice>{t('v17.personalCheck')}</Notice>
          </>
        )}
        <Button asChild variant="ghost" size="sm" className="mt-2 -ml-2">
          <Link to={assessment ? `/diagnostik/${assessment.id}` : '/analyse'}>
            <ArrowLeft size={14} aria-hidden />
            {t('actions.back')}
          </Link>
        </Button>
      </div>

      <p className="no-print mb-5 rounded-[var(--radius-md)] bg-surface-sunken px-4 py-3 text-[12px] leading-relaxed text-ink-secondary">
        {t('report.printHint')}
      </p>

      <p className="no-print mb-5 rounded-[var(--radius-sm)] bg-accent-quiet px-3 py-2 text-[12px] leading-relaxed text-ink-secondary">
        {t('report.themeHint')}
      </p>

      {/* --- Der Bericht ------------------------------------------------- */}

      {/*
        Deckblatt: eine eigene Druckseite.
        
        Es trägt den NAMEN in Auszeichnungsgrösse, nicht die Dokumentart — das
        Papier gehört einem Menschen, und «Diagnostikbericht» in 22 px als
        grösstes Element machte daraus ein Formular. Die Dokumentart steht als
        Zeile darüber, die Eckwerte als Ableseleiste darunter, und das Motiv
        der Sportart liegt ruhig im Hintergrund. Alles aus den Rollenfarben —
        am Bildschirm folgt das Deckblatt dem Modus, im Druck bekommen die
        Rollen die helle Druckpalette (src/styles/print.css).
      */}
      <section className="report-cover corner-brackets">
        {data.profile.disciplineId && (
          <SportArt
            disciplineId={data.profile.disciplineId}
            categoryId={data.profile.sportCategoryId}
            className="report-motif"
            position="50% 30%"
          />
        )}

        <div className="relative flex items-center justify-between gap-4">
          <p className="label-tag">{data.branding.organisation || t('app.name')}</p>
          {data.branding.logoDataUrl ? (
            /* Das Logo steht auf dem Deckblatt und nicht mehr nur im
               Bildschirmkopf — der wird im Ausdruck ausgeblendet, und eine
               Marke, die beim Drucken verschwindet, ist keine.
               Nutzerlogo aus dem lokalen Bestand, nie von fremder Quelle. */
            <img
              src={data.branding.logoDataUrl}
              alt={data.branding.organisation || t('report.logoAlt')}
              className="max-h-10 max-w-[120px] object-contain"
            />
          ) : (
            <p className="font-display text-[12px] font-semibold text-ink-muted">
              {t('app.name')}
            </p>
          )}
        </div>

        <div className="relative">
          {/*
            Die Dokumentart ist die Überschrift des Dokuments, der Name seine
            Auszeichnung. Umgekehrt — «Diagnostikbericht» als grösstes Element —
            las sich das Deckblatt wie ein Formular, und der Mensch, um den es
            geht, kam als Kleingedrucktes vor.
          */}
          <h2 className="label-tag">
            {assessment
              ? (assessment.title ?? t('report.assessmentTitle'))
              : t('report.profileTitle')}
          </h2>
          <p className="report-name mt-1.5">{athlete}</p>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-secondary">
            {[
              pick(discipline?.name, locale) ?? data.profile.sport,
              data.profile.performanceLevel &&
                t(`profile.level.${data.profile.performanceLevel}`),
              age != null && t('report.age', { count: age }),
              // `profile.sex` ist die Feldbeschriftung, nicht der Namensraum
              // der Werte — die Werte liegen flach daneben.
              data.profile.sex &&
                t(data.profile.sex === 'other' ? 'profile.otherSex' : `profile.${data.profile.sex}`),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>

        <div className="relative">
          <div className="report-rule mb-3" aria-hidden />
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
            <CoverField
              label={t('report.date')}
              value={
                assessment
                  ? formatDate(assessment.performedOn, locale)
                  : formatDate(new Date().toISOString(), locale)
              }
            />
            <CoverField label={t('report.testCount')} value={String(testsMeasured)} />
            <CoverField
              label={t('report.axesCovered')}
              value={`${covered.length} / ${PERFORMANCE_DIMENSIONS.length}`}
            />
          </dl>
          <p className="mt-3 text-[13px]" data-testid="report-basis">{basisLine(t, basis)}</p>
        </div>
      </section>

      <Section no={++sectionNo} title={t('report.summary')}>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-[13px] sm:grid-cols-4">
          <Figure label={t('report.testCount')} value={String(testsMeasured)} />
          <Figure
            label={t('report.axesCovered')}
            value={`${covered.length} / ${PERFORMANCE_DIMENSIONS.length}`}
          />
          <Figure
            label={t('insights.nextAssessment')}
            value={nextDate ? formatDate(nextDate, locale) : '—'}
          />
        </dl>
        <p className="mt-2 text-[13px]">{basisLine(t, basis)}</p>

        {missing.some((d) => unvaluedAxis(results, d)) && (
          <p className="mt-3 rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-3 py-2 text-[12px] leading-relaxed">
            {t('analysis.unvaluedNote', { axes: missing.filter((d) => unvaluedAxis(results, d)).map((d) => t(`dimensions.${d}`)).join(', ') })}
          </p>
        )}

        {missing.some((d) => !unvaluedAxis(results, d)) && (
          <p className="mt-3 rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-3 py-2 text-[12px] leading-relaxed">
            {t('report.gaps', { axes: missing.filter((d) => !unvaluedAxis(results, d)).map((d) => t(`dimensions.${d}`)).join(', ') })}
          </p>
        )}
        {notMeasured.length > 0 && (
          <p className="mt-2 text-[12px] leading-relaxed text-ink-secondary" data-testid="report-not-measured">
            {t('report.notMeasured', { names: notMeasured.map((slug) => pick(getTest(slug)?.name, locale) ?? slug).join(', ') })}
          </p>
        )}
      </Section>

      <Section no={++sectionNo} title={t('radar.title')}>
        {/* Das Profil gehört in den Bericht: sechs Zahlen in einer Tabelle
            beantworten «wo stehe ich» schlechter als ein Netz. Die
            Tabellenansicht liegt darunter und macht es ohne Diagramm
            lesbar. */}
        {/* Datenfarbe (Reihe 1) statt Aktionsfarbe. */}
        <div style={{ ['--accent' as string]: 'var(--series-1)' }}>
          <RadarProfile
            axes={axes}
            mode="population"
            locale={locale}
            disciplineWeights={discipline?.dimensionWeights}
            disciplineLabel={pick(discipline?.name, locale)}
          />
        </div>
        <OutdatedNote results={data.results} />
      </Section>

      {!assessment && <BezugsBericht />}

      <Section no={++sectionNo} title={t('coverage.title')}>
        <p className="mb-2 text-[13px]">{coverageLine(t, data.profile.disciplineId, data.results)}</p>
        <div tabIndex={0} className="overflow-x-auto print:overflow-visible">
        <table className="report-table text-[12px]">
          <thead>
            <tr>
              <th scope="col">{t('table.dimension')}</th>
              <th scope="col">{t('coverage.title')}</th>
              <th scope="col">{t('report.testsMeasured')}</th>
            </tr>
          </thead>
          <tbody>
            {coverage.map((entry) => (
              <tr key={entry.dimension}>
                <th scope="row" className="text-left font-normal">
                  {t(`dimensions.${entry.dimension}`)}
                </th>
                <td>
                  {/* Dieselben zwei Zeichen wie in den Diagrammen: Streifen
                      für das Belegte, Schraffur für das Fehlende. */}
                  <span
                    aria-hidden
                    className="coverage-bar"
                    style={{ '--coverage': `${entry.percent}%` } as React.CSSProperties}
                  />
                </td>
                <td className="num">
                  {entry.measured} / {entry.available}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <p className="mt-2 text-[12px] print:text-[11px] leading-relaxed text-ink-muted">{t('coverage.explain')}</p>
      </Section>

      <Section no={++sectionNo} title={t('report.measurements')}>
        <div tabIndex={0} className="overflow-x-auto print:overflow-visible">
        <table role="table" className="report-stack report-table text-[12px]">
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col">{t('table.test')}</th>
              <th role="columnheader" scope="col">{t('report.date')}</th>
              <th role="columnheader" scope="col">{t('table.value')}</th>
              <th role="columnheader" scope="col" className="w-[34%]">{t('report.comparison')}</th>
              <th role="columnheader" scope="col">{t('table.quality')}</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {results.map((result) => {
              const test = getTest(result.testSlug)
              // Dieselbe Auswahl wie die Ergebnisseite (Vertrag a, Beispiel 7),
              // und die Vergleichsgruppe steht bei jedem Wert.
              const selection = test ? selectForResult(result, ratingContextOf(data.profile)) : null
              const candidate = selection?.primary ?? null
              const reference = candidate ?? selection?.all[0] ?? null
              const quality = assessQuality(result, data.profile)
              return (
                <tr role="row" key={result.id}>
                  <th role="rowheader" scope="row" className="text-left font-normal hyphens-auto max-sm:font-semibold max-sm:[overflow-wrap:anywhere]">
                    {pick(test?.name, locale) ?? result.testSlug}
                    {/* Handzeit und Lichtschranke stehen nie ohne Angabe untereinander. */}
                    <span className="block text-[12px] print:text-[11px] text-ink-muted"><MethodLine result={result} /></span>
                  </th>
                  <td role="cell" data-label={t('report.date')} className="num">
                    {formatDate(result.performedAt, locale)}
                  </td>
                  <td role="cell" data-label={t('table.value')} className="num">
                    {formatResultValue(result, locale, data.profile.unitSystem)}
                    <OutdatedMark result={result} />
                  </td>
                  <td role="cell" data-label={t('report.comparison')} className="num" data-rule={reference?.ruleId}>
                    {candidate?.comparison.percentile != null && rankShort(candidate.comparison) ? rankShort(candidate.comparison) : candidate?.level ? t(`rating.levels.${candidate.level}`) : '—'}
                    <span className="block text-[12px] print:text-[11px] text-ink-muted" data-testid={`report-group-${result.testSlug}`}>
                      {reference ? pick(reference.comparison.entry.cohortLabel, locale) : t('report.selfOnly')}
                      {reference && !candidate && ` · ${t(isModelled(reference.comparison.entry) ? 'report.modelledOnly' : 'report.anchorOnly')}`}
                      {candidate && isModelPercentile(candidate.comparison) && ` · ${t('result.modelPercentile')}`}
                    </span>
                    <RuleStatusNote result={result} context={ratingContextOf(data.profile)} />
                  </td>
                  <td role="cell" data-label={t('table.quality')}>
                    {t(`quality.status.${quality.status}`)}
                    {quality.reasons.filter((r) => WHY_NO_VALUE.has(r)).map((r) => <span key={r} className="block text-[12px] print:text-[11px] text-ink-muted">{t(r)}</span>)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        </div>
        {results.length === 0 && (
          <p className="text-[13px] text-ink-secondary">{t('assessments.noResults')}</p>
        )}
      </Section>

      {comparisons.length > 0 && (
        <Section no={++sectionNo} title={t('analysis.sinceBaseline')}>
          <div tabIndex={0} className="overflow-x-auto print:overflow-visible">
          <table role="table" className="report-stack report-table text-[12px]">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">{t('table.test')}</th>
                <th role="columnheader" scope="col">{t('analysis.first')}</th>
                <th role="columnheader" scope="col">{t('analysis.latest')}</th>
                <th role="columnheader" scope="col">{t('analysis.changeFirstLatest')}</th>
                <th role="columnheader" scope="col">{t('analysis.trendAll')}</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {comparisons.map((row) => {
                const trend = testTrend(data.results, row.testSlug)
                return (
                  <tr role="row" key={row.testSlug}>
                    <th role="rowheader" scope="row" className="text-left font-normal hyphens-auto max-sm:font-semibold max-sm:[overflow-wrap:anywhere]">
                      {pick(getTest(row.testSlug)?.name, locale) ?? row.testSlug}
                    </th>
                    <td role="cell" data-label={t('analysis.first')} className="num">
                      {formatResultValue(row.baseline, locale, data.profile.unitSystem)}
                    </td>
                    <td role="cell" data-label={t('analysis.latest')} className="num">
                      {formatResultValue(row.current, locale, data.profile.unitSystem)}
                    </td>
                    <td role="cell" data-label={t('analysis.changeFirstLatest')} className="num">
                      {formatChange(row.testSlug, row.judged, locale)}
                      <span className="block text-[12px] print:text-[11px] text-ink-muted">
                        {verdictNote(row.judged)} ({t('analysis.overDays', { count: row.daysBetween })})
                      </span>
                      <JudgedLimit result={row.current} judged={row.judged} />
                      {row.held && <span className="block text-[11px]">{heldText(row.testSlug, row.held, t, locale)}</span>}
                    </td>
                    <td role="cell" data-label={t('analysis.trendAll')}>
                      {trend.label === 'insufficient'
                        ? t('analysis.trendLabel.insufficient', { count: trend.points })
                        : trend.label === 'unclear' && trend.tendency
                          ? t(`analysis.tendency.${trend.tendency}`)
                          : `${t(`analysis.trendLabel.${trend.label}`)} · R² ${formatNumber(trend.rSquared ?? 0, locale, 2)}`}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          </div>
        </Section>
      )}

      {showInsights && (
        <Section no={++sectionNo} title={t('staerken.titel')}>
          <StaerkenAlle profil={profil} />
          {profil.naechsterSchritt && unrated > 0 && <p className="text-[13px] text-ink-secondary" data-testid="report-unrated">{t('overview.unrated', { count: unrated })}</p>}
        </Section>
      )}

      {previousAssessment && comparisonRows.length > 0 && (
        <Section
          title={t('report.versusPrevious', {
            date: formatDate(previousAssessment.performedOn, locale),
          })}
        >
          <div tabIndex={0} className="overflow-x-auto print:overflow-visible">
          <table role="table" className="report-stack report-table text-[12px]">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">{t('table.test')}</th>
                <th role="columnheader" scope="col">{t('analysis.before')}</th>
                <th role="columnheader" scope="col">{t('analysis.after')}</th>
                <th role="columnheader" scope="col">{t('analysis.change')}</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {comparisonRows.map((row) => (
                <tr role="row" key={row.testSlug}>
                  <th role="rowheader" scope="row" className="text-left font-normal hyphens-auto max-sm:font-semibold max-sm:[overflow-wrap:anywhere]">
                    {pick(lookupTest(row.testSlug)?.name, locale) ?? row.testSlug}
                  </th>
                  <td role="cell" data-label={t('analysis.before')} className="num">
                    {row.before
                      ? formatResultValue(row.before, locale, data.profile.unitSystem)
                      : '—'}
                  </td>
                  <td role="cell" data-label={t('analysis.after')} className="num">
                    {row.after
                      ? formatResultValue(row.after, locale, data.profile.unitSystem)
                      : '—'}
                  </td>
                  <td role="cell" data-label={t('analysis.change')} className="num">
                    {row.onlyIn
                      ? t(`analysis.onlyIn.${row.onlyIn}`)
                      : row.otherProtocol
                        ? t('analysis.otherProtocol')
                        : row.judged == null
                          ? '—'
                          : formatChange(row.testSlug, row.judged, locale)}
                    {row.judged && <span className="block text-[12px] print:text-[11px] text-ink-muted">{verdictNote(row.judged)}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </Section>
      )}

      {assessment?.readiness && (
        <Section no={++sectionNo} title={t('readiness.title')}>
          <ReadinessBreakdown readiness={assessment.readiness} ageYears={age} dense />
          <p className="mt-1 text-[12px] print:text-[11px] leading-relaxed text-ink-muted">
            {t('readiness.disclaimer')}
          </p>
        </Section>
      )}

      {showInsights && insights.recommendations.length > 0 && (
        <Section no={++sectionNo} title={t('insights.recommendations')}>
          <ol className="space-y-2 text-[12px]">
            {insights.recommendations.slice(0, 5).map((recommendation, index) => (
              <li key={`${recommendation.kind}-${index}`} data-testid="report-recommendation" data-kind={recommendation.kind}>
                <strong className="font-semibold">
                  {t('report.priority', { rank: index + 1 })}
                </strong>{' '}
                {t(`insights.recommendation.${recommendation.kind}`, {
                  ...recommendation.values,
                  dimension: recommendation.dimension
                    ? t(`dimensions.${recommendation.dimension}`)
                    : '',
                  test: pick(getTest(recommendation.suggestedTestSlugs[0])?.name, locale) ?? '',
                })}
                {recommendation.emphasis && (
                  <span className="block text-ink-secondary">
                    {recommendation.emphasis.focusKeys.map((key) => t(key)).join(' · ')} ·{' '}
                    {t('emphasis.volume', {
                      minWeeks: recommendation.emphasis.weeksToRetest[0],
                      maxWeeks: recommendation.emphasis.weeksToRetest[1],
                    })}
                  </span>
                )}
                {recommendation.evidence === 'weak' && <span className="block text-ink-muted">{t('insights.evidence.weak')}</span>}
                {/* Nur hier zusätzlich die Zahl: die übrigen Empfehlungen nennen sie schon im Satz oder im Kennsatz. */}
                {recommendation.kind === 'retest_stale' && typeof recommendation.values.measurements === 'number' && (
                  <span className="block text-ink-muted">{t('insights.basedOn', { count: recommendation.values.measurements })}</span>
                )}
              </li>
            ))}
          </ol>
          <p className="mt-2 text-[12px] print:text-[11px] leading-relaxed text-ink-muted">
            {t('emphasis.disclaimer')}
          </p>
        </Section>
      )}

      {planned.length > 0 && (
        <Section no={++sectionNo} title={t('retest.listTitle')}>
          <ul className="space-y-1 text-[12px]" data-testid="report-retests">
            {planned.map((d) => (
              <li key={d.slug} className="flex justify-between gap-3">
                <span>{pick(getTest(d.slug)?.name, locale) ?? d.slug}</span>
                <span className="num">{formatDate(d.dueOn, locale)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Trainingsschwerpunkte.
          Der Satz des Trainers steht wörtlich da und wird nicht ausgewertet;
          daneben steht die GEMESSENE Antwort mit dem typischen Fehler, nicht
          eine Einschätzung. Ein Schwerpunkt ohne Nachmessung sagt das auch —
          er wird nicht als Erfolg gezeigt, nur weil er gesetzt wurde. */}
      {openFocuses.length > 0 && (
        <Section no={++sectionNo} title={t('focus.reportTitle')}>
          <p className="mb-2 text-[12px] print:text-[11px] leading-relaxed text-ink-muted">{t('focus.reportIntro')}</p>
          <div tabIndex={0} className="overflow-x-auto print:overflow-visible">
          <table role="table" className="report-stack report-table text-[12px] print:text-[11px] leading-relaxed">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">{t('focus.priorityLabel')}</th>
                <th role="columnheader" scope="col">{t('focus.axis')}</th>
                <th role="columnheader" scope="col">{t('focus.note')}</th>
                <th role="columnheader" scope="col" className="py-1 font-medium">{t('focus.reviewAt')}</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {openFocuses.map((focus) => {
                const outcome = focusOutcome(focus, data.results, ratingContextOf(data.profile))
                const change = outcome.change
                const measured =
                  !focus.dimension
                    ? t('focus.noTests')
                    : !outcome.result || !change
                      ? t('focus.notYetMeasured')
                      : change.verdict === 'first'
                        ? t('focus.firstMeasure', {
                            date: formatDate(outcome.result.performedAt, locale),
                          })
                        : t(`focus.verdict.${change.verdict}`, {
                            change: formatChange(outcome.result.testSlug, change, locale, { signed: false }),
                            date: formatDate(outcome.result.performedAt, locale),
                          })
                return (
                  <tr role="row" key={focus.id}>
                    <td role="cell" data-label={t('focus.priorityLabel')} className="whitespace-nowrap">
                      {t(`focus.priority.${focus.priority}`)}
                    </td>
                    <td role="cell" data-label={t('focus.axis')}>{axisLabel(focus.axisId, t, locale)}</td>
                    <td role="cell" data-label={t('focus.note')}>
                      <span className="whitespace-pre-wrap">{focus.note}</span>
                      <span className="mt-0.5 block text-ink-muted">{measured}</span>
                    </td>
                    <td role="cell" data-label={t('focus.reviewAt')} className="num">
                      {focus.reviewAt ? formatDate(focus.reviewAt, locale) : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          </div>
          <p className="mt-2 text-[12px] print:text-[10px] leading-relaxed text-ink-muted">
            {t('focus.notATrainingPlan')}
          </p>
        </Section>
      )}

      {(assessment?.notes || athleteNotes) && (
        <Section no={++sectionNo} title={t('notes.title')}>
          {assessment?.notes && (
            <p className="text-[12px] leading-relaxed whitespace-pre-wrap">{assessment.notes}</p>
          )}
          {athleteNotes && (
            <p className="mt-2 text-[12px] leading-relaxed whitespace-pre-wrap">{athleteNotes}</p>
          )}
        </Section>
      )}

      <Section no={++sectionNo} title={t('report.method')}>
        <ul className="space-y-1 text-[12px] print:text-[11px] leading-relaxed text-ink-secondary">
          <li>{t('basis.rules')}</li>
          <li>{t('report.methodNorms')}</li>
          <li>{t('report.methodDerived')}</li>
        </ul>
      </Section>

      {/* Herkunft jeder gerechneten Zahl, die in diesem Bericht vorkommt.
          Aufgeführt wird nur, was tatsächlich verwendet wurde — ein Register
          fremder Formeln unter einem Bericht wäre Beiwerk, das Beleglage
          vortäuscht. Vorläufige Rechnungen stehen mit dem Vermerk da, was
          sie ersetzen müsste (§81). */}
      {usedFormulas.length > 0 && (
        <Section no={++sectionNo} title={t('report.formulas')}>
          <ul className="space-y-1.5 text-[12px] print:text-[11px] leading-relaxed text-ink-secondary">
            {usedFormulas.map((f) => (
              <li key={f.metricKey}>
                <span className="font-semibold text-ink">{t(`metrics.${f.metricKey}`)}</span>{' '}
                — {t(`formulaText.${f.metricKey}.formula`, { defaultValue: f.formula })}.{' '}
                {f.reference
                  ? t('report.formulaSource', { source: t(`formulaText.${f.metricKey}.reference`, { defaultValue: f.reference }) })
                  : t('report.formulaProvisional')}
                {i18n.exists(`formulaText.${f.metricKey}.note`) && <span className="block text-ink-muted">{t(`formulaText.${f.metricKey}.note`)}</span>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Zusammenhalten: das Wortzeichen steht nie allein auf einer letzten Seite. */}
      <footer className="mt-7 break-inside-avoid border-t border-line pt-3 text-[12px] print:text-[10px] leading-relaxed text-ink-muted">
        <p>{t('assessments.disclaimer')}</p>
        {data.branding.footer && <p className="mt-1">{data.branding.footer}</p>}
        {/* Das Wortzeichen schliesst das Dokument, wie es die Landeseite tut —
            leise, in der Farbe der Linien, ohne Werbeanspruch. */}
        <p
          aria-hidden
          className="font-display mt-4 text-center text-[8vw] leading-none font-semibold whitespace-nowrap text-ink/10 select-none sm:text-[52px]"
        >
          {t('app.name')}
        </p>
      </footer>
    </div>
  )
}

/**
 * Abschnitt mit nummeriertem Kopf.
 *
 * Die Nummer ist keine Zierde: ein Bericht über mehrere Seiten wird
 * besprochen («zu Punkt 3»), und dafür braucht es etwas, worauf man zeigen
 * kann. Sie wird beim Rendern durchgezählt, damit ein weggelassener
 * Abschnitt keine Lücke in der Reihe hinterlässt.
 */
function Section({
  title,
  no,
  children,
}: {
  title: string
  no?: number
  children: React.ReactNode
}) {
  return (
    <section className="report-section mt-7">
      <div className="report-head mb-2.5">
        {no != null && <span className="report-head-no">{String(no).padStart(2, '0')}</span>}
        <h2 className="font-display text-[12px] font-semibold">
          {title}
        </h2>
        <span className="report-head-line" aria-hidden />
      </div>
      {children}
    </section>
  )
}

function CoverField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="label-tag">{label}</dt>
      <dd className="readout mt-1 text-[15px]">{value}</dd>
    </div>
  )
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="report-figure">
      <dt className="label-tag">{label}</dt>
      <dd className="report-figure-value mt-1">{value}</dd>
    </div>
  )
}
