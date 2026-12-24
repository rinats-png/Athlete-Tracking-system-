import { testThumbImage } from '@/data/testImages'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { SportHero } from '@/components/ui/SportHero'
import { unvaluedAxis } from '@/domain/uncounted'
import { useMemo } from 'react'
import { judgedChange } from '@/domain/performanceAssessment'
import { JudgedLimit } from '@/features/shared/JudgedLimit'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Printer } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { comparedToText } from '@/features/shared/comparedTo'
import { useLocale } from '@/features/shared/useLocale'
import { RuleStatusNote } from '@/features/shared/RuleStatusNote'
import { ratingContextOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { radarProfile } from '@/lib/scoring'
import { isPendingAxis, axisLabel } from '@/data/profileAxes'
import { basisSummary } from '@/domain/performanceView'
import { basisLine } from '@/features/shared/basisLine'
import { rateResult } from '@/domain/rating'
import { athleteNames } from '@/domain/athleteName'
import { getTest } from '@/data/testCatalog'
import { disciplineById } from '@/data/sportProfiles'
import { formatDate, formatNumber } from '@/lib/format'
import { heldText } from '@/features/shared/situationText'
import { formatChange, formatResultValue } from '@/lib/resultView'
import type { StoredResult } from '@/lib/store/localStore'
import { pick } from '@/i18n/pick'
import { comparableByProtocol } from '@/domain/protocolRevision'
import { OutdatedMark } from '@/features/shared/OutdatedMark'
import { ExclusionLines } from '@/features/shared/ExclusionLines'
import { WithoutValueList } from '@/features/shared/WithoutValueList'
import { latestComparable } from '@/domain/protocolMatch'
import { nothingExcluded, unusableReason } from '@/domain/resultCoverage'

/** So viele Messwerte passen auf eine Seite, ohne dass sie zwei wird. */
const MAX_ROWS = 8

/**
 * Der Einseiter.
 *
 * DER GRUND, WARUM ES DIESEN BILDSCHIRM GIBT: der vollständige Bericht hat
 * vier A4-Seiten. Was tatsächlich weitergereicht wird — an Eltern, an einen
 * Vereinsvorstand, an den nächsten Trainer — ist eine Seite. Ein Bericht,
 * den niemand weitergibt, erzeugt auch keine Nachfrage.
 *
 * Er ist deshalb kein gekürzter Bericht, sondern eine eigene Auswahl: Profil,
 * die jüngsten Messwerte mit Einordnung, ein Satz zur Veränderung, und der
 * Hinweis darauf, was das hier NICHT ist. Der vollständige Bericht bleibt
 * daneben bestehen — nichts wird ersetzt (§89).
 */
export function OnePagerScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, coachMaxAge, athletes, activeAthleteId } = useAppData()

  const context = ratingContextOf(data.profile)
  const discipline = data.profile.disciplineId ? disciplineById(data.profile.disciplineId) : null

  const axes = useMemo(
    () => radarProfile(comparableByProtocol(data.results), 'personal_best', new Date(), data.profile.disciplineId, ratingContextOf(data.profile)),
    [data.results, data.profile],
  )
  const basis = useMemo(() => basisSummary(data.profile.disciplineId, data.results, ratingContextOf(data.profile), new Date(), coachMaxAge), [data.results, data.profile, coachMaxAge])

  /** Die jüngste Messung je Test — nicht die beste: der Einseiter ist ein Stand. */
  const latest = useMemo(() => {
    const byTest = new Map<string, StoredResult[]>()
    for (const result of [...data.results].sort((a, b) => a.performedAt.localeCompare(b.performedAt))) {
      if (result.score == null) continue
      byTest.set(result.testSlug, [...(byTest.get(result.testSlug) ?? []), result])
    }
    // Eine nicht vergleichbare Messung verdrängt die gültige ältere nicht.
    return [...byTest.values()]
      .map((series) => latestComparable(series)!)
      .sort((a, b) => b.performedAt.localeCompare(a.performedAt))
      .slice(0, MAX_ROWS)
  }, [data.results])

  const excluded = nothingExcluded()
  for (const result of data.results) {
    const reason = unusableReason(result)
    if (reason) excluded[reason]++
  }

  if (data.results.length === 0) {
    return (
      <>
        <BackLink />
        <EmptyState title={t('onePager.title')} body={t('onePager.noData')} />
      </>
    )
  }

  const name = athleteNames(athletes).get(activeAthleteId) || t('onePager.for')
  const covered = axes.filter((a) => a.hasData).length

  return (
    <>
      <div className="no-print mb-3">
        <SportHero testId="onepager-hero" disciplineId={data.profile.disciplineId} categoryId={data.profile.sportCategoryId} chip={t('onePager.title')} title={name} titleAs="p" sub={pick(discipline?.name, locale)} />
      </div>
      <RowGroup className="no-print mb-4" title={t('onePager.latest')} testId="onepager-latest">
        {latest.slice(0, 3).map((r) => (
          <Row key={r.id} to={`/ergebnis/${r.id}`} lead={<RowThumb image={testThumbImage(r.testSlug)} />} title={pick(getTest(r.testSlug)?.name, locale) ?? r.testSlug} sub={formatDate(r.performedAt, locale)} value={formatResultValue(r, locale)} />
        ))}
      </RowGroup>
      <div className="no-print mb-3 flex flex-wrap items-center gap-2">
        <BackLink />
        <Button variant="primary" size="sm" onClick={() => window.print()}>
          <Printer size={14} aria-hidden />
          {t('onePager.print')}
        </Button>
        <span className="text-[12px] text-ink-muted">{t('onePager.intro')}</span>
      </div>

      <article className="report-sheet onepager-sheet mx-auto max-w-[820px] rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:p-6 print:rounded-none print:border-0 print:p-0">
        {/* --- Kopf ------------------------------------------------------ */}
        <header className="border-b border-line pb-3">
          <p className="text-[12px] font-medium text-ink-muted">
            KYDON · {t('onePager.title')}
          </p>
          <h1 data-title={t('onePager.title')} className="report-name font-display mt-1 text-[30px] leading-none font-semibold">{name}</h1>
          <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-[12px] sm:grid-cols-3">
            <Fact label={t('onePager.date')} value={formatDate(new Date().toISOString(), locale)} />
            <Fact label={t('onePager.discipline')} value={pick(discipline?.name, locale) ?? '—'} />
            <Fact label={t('onePager.by')} value={data.branding.organisation || '—'} />
          </dl>
        </header>

        {/* --- Kurz gefasst ---------------------------------------------- */}
        <p className="mt-3 text-[13px] leading-relaxed">
          <span className="label-tag mr-2">{t('onePager.summary')}</span>
          {t('onePager.summaryLine', {
            measured: covered,
            planned: axes.length,
          })}{' '}
          {basisLine(t, basis)}{' '}
          {/* Womit gezählt wird: /performance zählt voreingestellt gegen Referenzen. */}
          <span data-testid="onepager-basis">({t('radar.modePersonalBest')})</span>
        </p>

        {/* --- Profil ----------------------------------------------------- */}
        <section className="mt-4">
          <h2 className="label-tag">{t('onePager.profile')}</h2>
          <div tabIndex={0} className="overflow-x-auto print:overflow-visible">
          <table role="table" className="report-stack report-table mt-1 w-full border-collapse text-[12px] [&_th]:hyphens-auto [&_th]:[overflow-wrap:anywhere]">
            <thead role="rowgroup">
              <tr role="row" className="border-b border-line text-left">
                <th role="columnheader" className="py-1 pr-2 font-semibold">{t('onePager.axis')}</th>
                <th role="columnheader" className="py-1 pr-2 font-semibold sm:w-32">{t('onePager.valueOfBest')}</th>
                <th role="columnheader" className="py-1 font-semibold sm:w-28">{t('onePager.coverage')}</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {axes.map((axis) => (
                <tr role="row" key={axis.axisId} className="border-b border-line/50">
                  <td role="cell" className="py-1 pr-2">{axisLabel(axis.axisId, t, locale)}</td>
                  <td role="cell" data-label={t('onePager.valueOfBest')} className="readout py-1 pr-2">{axis.hasData ? (axis.score != null ? `${formatNumber(axis.score, locale, 0)} %` : '—') : t(isPendingAxis(axis.axisId) ? 'performance.dimensions.pending' : unvaluedAxis(data.results, axis.axisId) ? 'performance.dimensions.unvalued' : 'performance.status.unmeasured')}</td>
                  <td role="cell" data-label={t('onePager.coverage')} className="py-1">
                    <span
                      className="coverage-bar align-middle"
                      style={
                        { '--coverage': axis.hasData ? '100%' : '0%' } as React.CSSProperties
                      }
                      aria-hidden
                    />
                    <span className="ml-2 text-[12px] text-ink-muted">
                      {axis.hasData ? axis.testCount : 0}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </section>

        {/* --- Messwerte -------------------------------------------------- */}
        <section className="mt-4">
          <h2 className="label-tag">{t('onePager.measured')}</h2>
          <div tabIndex={0} className="overflow-x-auto print:overflow-visible">
          <table role="table" className="report-stack report-table mt-1 w-full border-collapse text-[12px] [&_th]:hyphens-auto [&_th]:[overflow-wrap:anywhere]">
            <thead role="rowgroup">
              <tr role="row" className="border-b border-line text-left">
                <th role="columnheader" className="py-1 pr-2 font-semibold sm:w-[22%]">{t('onePager.measured')}</th>
                <th role="columnheader" className="py-1 pr-2 font-semibold sm:w-[11%]">{t('onePager.value')}</th>
                <th role="columnheader" className="py-1 pr-2 font-semibold sm:w-[30%]">{t('onePager.rating')}</th>
                <th role="columnheader" className="py-1 !text-right font-semibold sm:w-[37%]">{t('onePager.change')}</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {latest.map((result) => {
                const test = getTest(result.testSlug)
                const rating = rateResult(result, context)
                const change = judgedChange(data.results, result, context)
                const unusable = unusableReason(result) != null
                return (
                  <tr role="row" key={result.id} className="border-b border-line/50">
                    <td role="cell" className="py-1 pr-2 hyphens-auto max-sm:font-semibold max-sm:[overflow-wrap:anywhere]">{pick(test?.name, locale) ?? result.testSlug}</td>
                    <td role="cell" data-label={t('onePager.value')} className="readout py-1 pr-2 sm:whitespace-nowrap">
                      {formatResultValue(result, locale, data.profile.unitSystem)}
                      <OutdatedMark result={result} />
                    </td>
                    <td role="cell" data-label={t('onePager.rating')} className="py-1 pr-2">
                      {rating.level ? t(`rating.levels.${rating.level}`) : '—'}
                      <span className="block text-[12px] text-ink-muted hyphens-auto [overflow-wrap:anywhere]" data-testid={`onepager-group-${result.testSlug}`}>
                        {rating.comparison ? pick(rating.comparison.entry.cohortLabel, locale) : t('report.selfOnly')}
                      </span>
                      <RuleStatusNote result={result} context={context} />
                    </td>
                    <td role="cell" data-label={t('onePager.change')} className="py-1 text-right text-ink-secondary max-sm:text-left">
                      {unusable
                        ? t('protocol.notComparableShort')
                        : change.verdict === 'first'
                        ? t(change.otherProtocol > 0 ? 'onePager.noChangeConditions' : 'onePager.noChange')
                        : `${formatChange(result.testSlug, change, locale)} ${comparedToText(t, change)} · ${t(`athleteToday.changes.verdict.${change.verdict}`)}`}
                      {!unusable && change.held && <span className="block text-[11px]">{heldText(result.testSlug, change.held, t, locale)}</span>}
                      {!unusable && change.verdict !== 'first' && <JudgedLimit result={result} judged={change} short />}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          </div>
          {latest.some((r) => judgedChange(data.results, r, context).detectable != null) && <p className="mt-1 text-[12px] text-ink-muted">{t('development.limit.shortNote')}</p>}
        </section>

        {excluded.noValue + excluded.incomparable > 0 && (
          <section className="mt-4" data-testid="onepager-excluded">
            <h2 className="label-tag">{t('exclusion.title')}</h2>
            <ExclusionLines excluded={excluded} />
            <WithoutValueList results={data.results} profile={data.profile} />
          </section>
        )}

        {/* --- Was das hier nicht ist ------------------------------------- */}
        <footer className="mt-4 border-t border-line pt-2">
          <p className="text-[12px] leading-relaxed text-ink-muted">{t('onePager.disclaimer')}</p>
          <p className="mt-1 text-[12px] text-ink-muted">
            {t('onePager.generated', { date: formatDate(new Date().toISOString(), locale) })}
          </p>
        </footer>
      </article>
    </>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="label-tag">{label}</dt>
      <dd className="mt-0.5">{value}</dd>
    </div>
  )
}

function BackLink() {
  const { t } = useTranslation()
  return (
    <Button asChild variant="ghost" size="sm" className="-ml-2">
      <Link to="/bericht">
        <ArrowLeft size={14} aria-hidden />
        {t('report.open')}
      </Link>
    </Button>
  )
}
