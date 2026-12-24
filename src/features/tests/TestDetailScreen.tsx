import { testOf } from '@/data/testCatalog'
import { testTrend } from '@/domain/analytics'
import { WithoutValueList } from '@/features/shared/WithoutValueList'
import { comparableResults } from '@/domain/change'
import { useMemo, useState } from 'react'
import { ScrollRegion } from '@/components/ui/ScrollRegion'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { ChangePill } from '@/components/charts/ChangePill'
import { Umbruch } from '@/components/ui/Umbruch'
import { Button } from '@/components/ui/Button'
import { TrendChart } from '@/components/charts/TrendChart'
import { splitTitle } from '@/features/diagnostics/splitTitle'
import { assessPerformance } from '@/domain/performanceAssessment'
import { CoverImage } from '@/components/ui/CoverImage'
import { NEUTRAL_IMAGE } from '@/data/exerciseImages'
import { localDay } from '@/domain/diary'
import { Fold } from './Fold'
import { heatSensitive, matchingReferences, needsEffortConfirmation } from './preparation'
import { RatingScale, RatingWord } from '@/features/shared/RatingScale'
import { DevelopmentBlock } from '@/features/shared/DevelopmentBlock'
import { GoalBlock } from '@/features/shared/GoalBlock'
import { latestStand } from '@/domain/protocolMatch'
import { ExcludedNote } from '@/features/shared/ExcludedNote'
import { useLocale } from '@/features/shared/useLocale'
import { ratingContextOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { describeTest } from '@/domain/testModel'
import { RuleStatusNote } from '@/features/shared/RuleStatusNote'
import { rateResult } from '@/domain/rating'
import { ProcedurePanel, ProcedureSteps, SafetyNotice, useOpenSteps } from './ProcedurePanel'
import { timeNeeded } from '@/domain/testPreparation'
import { timeSummary } from './timeText'
import { ownSummary, PreparationPanel } from './PreparationPanel'
import { testImageUrl } from '@/data/testImages'
import { formatDate, formatNumber } from '@/lib/format'
import { formatResultValue } from '@/lib/resultView'
import { centerLabel, centerText, DeviationNote, personsText } from '@/features/shared/BenchmarkRow'
import { shownOf } from '@/domain/groupSize'
import { OutdatedMark } from '@/features/shared/OutdatedMark'
import { gapsForTest } from '@/data/references'
import { readByAi } from '@/data/referencesBase'
import { evidenceForTest } from '@/data/methodEvidence'
import type { ReferenceEntry } from '@/data/references'
import { pick } from '@/i18n/pick'

/**
 * Die Testdetailseite (Konzept §12).
 *
 * In dieser Reihenfolge: Was wird gemessen? Protokoll, Dauer, Equipment,
 * Einheit. Dann die wissenschaftliche Grundlage — jede Referenzgruppe als
 * Zeile mit Geschlecht, Alter, Werten, Datenqualität und Quelle. Dann der
 * eigene Stand mit Einordnung und Verlauf. Und der Knopf, der den Test
 * startet.
 */
export function TestDetailScreen() {
  const { slug = '' } = useParams()
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, coachMaxAge } = useAppData()
  const model = describeTest(slug)
  const context = ratingContextOf(data.profile)

  const history = useMemo(
    () => data.results.filter((r) => r.testSlug === slug && r.score != null).sort((a, b) => b.performedAt.localeCompare(a.performedAt)),
    [data.results, slug],
  )

  const [guide, setGuide] = useState<{ slug: string; open: boolean } | null>(null)
  const openSteps = useOpenSteps(model?.test)
  if (!model) {
    return (
      <Panel className="p-6">
        <h1 className="section-title">{t('tests.notFound')}</h1>
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link to="/tests">{t('actions.backToCatalog')}</Link>
        </Button>
      </Panel>
    )
  }
  const { test } = model
  // Ein Abbruch ist kein Stand: davor steht die jüngste gültige Messung.
  const latest = latestStand(history) ?? null
  const rating = latest ? rateResult(latest, context) : null
  const comparable = comparableResults(data.results, slug ?? '')
  // Alte Messungen behalten die Einheit ihrer Fassung.
  const shownUnit = testOf(test.slug, comparable[0]?.values)?.primaryUnit ?? test.primaryUnit
  const points = comparable.map((r) => ({ performedAt: r.performedAt, value: r.score as number }))

  const day = localDay()
  const person = context
  const matching = matchingReferences(model.references, person, day)
  const groups = [...new Set(matching.map((entry) => pick(entry.cohortLabel, locale)))]
  const compare =
    groups.length === 0 ? t('testDetail.ownMeasurements') : `${groups.slice(0, 3).join(' · ')}${groups.length > 3 ? ` (+${groups.length - 3})` : ''}`
  // Überschrift ist die Messgrösse mit Einheit: nicht jeder erste Satz der
  // Beschreibung sagt, was gemessen wird.
  const quantity = t([`metrics.${test.primaryMetric}`, `fields.${test.primaryMetric}`])
  const unit = test.primaryUnit
  const measured = unit.length > 2 && quantity.toLowerCase().includes(unit.toLowerCase()) ? quantity : `${quantity} · ${unit}`
  const category = t(`categories.${test.category}`)
  const dimension = t(`dimensions.${test.dimension}`)
  // Kennung «Bereich / Ort», nie zweimal dasselbe Wort.
  const eyebrow = [category, !category.split(' / ').includes(dimension) ? dimension : null, test.setting === 'lab' ? t('tests.labSetting') : null]
    .filter(Boolean)
    .join(' / ')
  const image = testImageUrl(test.slug)
  const hasImage = image != null && image !== NEUTRAL_IMAGE

  const urgent = needsEffortConfirmation(test) || heatSensitive(test)
  // Vor der ersten Messung steht die Anleitung offen. Wiederholt sie Sätze der
  // Schritte, bleiben diese in der Aufklappkarte: kein Satz zweimal.
  const steps = openSteps && !(latest == null && repeats(openSteps.map((s) => pick(s, locale)), pick(test.instructions, locale))) ? openSteps : null
  // Ohne Messung steht die Anleitung offen; danach zählt, was getippt wurde.
  const inGuide = guide?.slug === test.slug ? guide.open : latest == null

  const [name, note] = splitTitle(pick(test.name, locale))
  // In der Pille nur eine Dauer, die für sich stimmt: ohne «+ Aufwärmen», «+ deine Zeit».
  // Die ganze Angabe samt Herkunft steht unter «Das brauchst du».
  const time = timeNeeded(test.slug)
  const clock = time?.total && !time.own && time.extra.length === 0 ? timeSummary(time, t) : null
  // Differenz zur letzten vergleichbaren Messung, ohne Urteil.
  const previous = latest ? assessPerformance(data.results, latest, { context, maxAge: coachMaxAge }).previous : null
  const withoutValue = latest == null && data.results.some((r) => r.testSlug === slug && r.score == null)

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to="/diagnostik">
          <ArrowLeft size={14} aria-hidden />
          {t('diag.eyebrow')}
        </Link>
      </Button>
      <header className="mb-4">
        <span className="eyebrow">{eyebrow}</span>
        <h1 className="mt-1 hyphens-auto [overflow-wrap:anywhere] font-display text-[clamp(28px,7.7vw,40px)] leading-[1.1] font-bold">
          <Umbruch text={name} />
          {/* Klammerzusatz (Gerät, Dauer) als Unterzeile, wie auf der Ergebnisseite. */}
          {note && <>{' '}<span className="mt-1 block text-[17px] leading-snug font-semibold tracking-normal text-ink-secondary sm:text-[19px]">{note}</span></>}
        </h1>
      </header>

      {/* Schmal in der Reihenfolge der Fragen (`order`), breit links der Weg zum
          Start, rechts Material, Stand und Belege. */}
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start [&_section]:min-w-0" data-testid="preparation">
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
          <div className="order-1 flex min-w-0 flex-col gap-3">
            {/* Die Hinweise vor der Taste: bei Belastung das Dringende, sonst alles. */}
            <SafetyNotice test={test} part={urgent ? 'urgent' : undefined} field={!urgent} inGuide={inGuide} />

            <div className="measure-hero flex flex-col items-start justify-between gap-6 p-[18px] sm:p-6 before:!bg-[linear-gradient(90deg,rgb(10_36_27/0.88),rgb(10_36_27/0.68)_55%,rgb(10_36_27/0.12))]" data-testid={hasImage ? 'test-detail-hero' : undefined}>
              {/* Motiv nach rechts gerückt und aufgehellt: links steht die Schrift. */}
              {hasImage && <CoverImage src={image} className="measure-hero__img !left-[18%] !w-[82%] !object-center !brightness-150 [mask-image:linear-gradient(90deg,transparent,#000_45%)]" lazy={false} />}
              <p className="hero-chip">{clock ?? t('testDetail.measuredHead')}</p>
              <div className="w-full">
                <div className="max-w-[30rem] [text-shadow:0_0_8px_rgb(10_36_27),0_0_16px_rgb(10_36_27)]" data-testid="test-measured">
                  {clock && <p className="text-[13px] font-semibold text-ink-secondary">{t('testDetail.measuredHead')}</p>}
                  <h2 className="text-[clamp(26px,7.4vw,32px)] leading-[1.08] font-bold tracking-[-0.035em] text-balance hyphens-auto [overflow-wrap:anywhere]">{measured}</h2>
                  {ownSummary(test, locale) && <p className="mt-1.5 text-[14px] leading-snug text-ink-secondary">{ownSummary(test, locale)}</p>}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
                  <Link to={`/tests/${test.slug}`} className="k-action inline-flex min-h-[46px] max-w-full items-center gap-2.5 rounded-pill px-5 py-2 text-[15px] leading-tight font-bold">
                    {t('testDetail.prepareStart')}
                    <ArrowRight size={18} aria-hidden className="shrink-0" />
                  </Link>
                  <Link to={`/tests/${test.slug}#ergebnis-erfassen`} className="inline-flex min-h-11 items-center text-[15px] font-semibold text-ink-secondary underline-offset-4 hover:underline">
                    {t('prep.enterExisting')}
                  </Link>
                </div>
              </div>
            </div>

            {urgent && <SafetyNotice test={test} part="rest" field inGuide={inGuide} />}
          </div>

          <div className="order-3 flex min-w-0 flex-col gap-4">
            {steps && <ProcedureSteps test={test} steps={steps} />}
            <Fold
              title={t('testDetail.guide')}
              hint={t('testDetail.guideHint')}
              open={t('testDetail.guideOpen')}
              key={test.slug}
              defaultOpen={latest == null}
              onToggle={(open) => setGuide({ slug: test.slug, open })}
              testId="test-guide"
            >
              <PreparationPanel test={test} part="more" inGuide={inGuide} />
              <div className="border-t border-line">
                <ProcedurePanel test={test} bare stepsAbove={steps != null} />
              </div>
            </Fold>
          </div>
        </div>

        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
          <section className="order-2" data-testid="test-need">
            <h2 className="section-title">{t('testDetail.needHead')}</h2>
            {/* Ruhige Zeilen direkt auf dem Grund; der Zweck folgt dem Greifbaren. */}
            <div className="panel mt-2 px-4 [&_dl]:flex [&_dl]:flex-col [&_dl>div]:!border-0 [&_dl>div]:!border-b [&_dl>div]:!border-solid [&_dl>div:last-child]:!border-b-0 [&_dl>div]:!border-line [&_dl>div]:px-0 [&_[data-field=purpose]]:order-last">
              <PreparationPanel test={test} part="short" inGuide={inGuide} />
            </div>
          </section>

          <Button
            variant="primary"
            size="md"
            className="order-2 w-full"
            onClick={() => {
              const guide = document.querySelector<HTMLDetailsElement>('[data-testid="test-guide"]')
              if (!guide) return
              guide.open = true
              guide.scrollIntoView({ block: 'start' })
              guide.querySelector('summary')?.focus({ preventScroll: true })
            }}
          >
            {t('testDetail.openGuide')}
            <ArrowRight size={16} aria-hidden />
          </Button>

          <section className="order-4 flex flex-col gap-3" data-testid="test-last">
            <h2 className="section-title -mb-1">{t('testDetail.lastHead')}</h2>
            {withoutValue ? (
              <Panel>
                <PanelHeader title={t('testInfo.standing')} />
                <WithoutValueList results={data.results.filter((r) => r.testSlug === slug)} profile={data.profile} />
              </Panel>
            ) : latest == null ? (
              <p className="text-[13px] text-ink-secondary">{t('testDetail.noResults')}</p>
            ) : (
              <>
                <Panel className="p-[18px]">
                  <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
                    <p className="readout text-[44px] leading-none font-bold">{formatResultValue(latest, locale, data.profile.unitSystem)}</p>
                    {previous?.score != null && latest.score != null && (
                      <ChangePill slug={test.slug} diff={latest.score - previous.score} near={previous.score} locale={locale} units={data.profile.unitSystem} reference={t('result.refPrevious')} testId="test-last-diff" />
                    )}
                  </div>
                  <p className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 text-[13px] text-ink-muted">
                    <span>{formatDate(latest.performedAt, locale)}</span>
                    {rating?.level && <RatingWord level={rating.level} />}
                  </p>
                  <OutdatedMark result={latest} />
                  {rating?.level && (
                    <div className="mt-3">
                      <RatingScale level={rating.level} />
                      <RuleStatusNote result={latest} context={context} />
                    </div>
                  )}
                  {rating && !rating.level && (
                    <p className="mt-2 text-[13px] leading-relaxed text-ink-secondary">{t(`rating.gap.${rating.gap ?? 'no_reference'}`)}</p>
                  )}
                  <ExcludedNote results={history} comparable={comparable} className="mt-2 text-[12px] text-ink-muted" />
                  <dl className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-t border-line pt-3 text-[13px]">
                    <dt className="font-semibold">{t('testDetail.compareRow')}</dt>
                    <dd className="min-w-0 flex-1 basis-40 text-right [overflow-wrap:anywhere] max-[359px]:text-left">{compare}</dd>
                  </dl>
                  <div className="mt-2 flex flex-wrap gap-x-5">
                    <Link to={`/ergebnis/${latest.id}`} className={LINK}>{t('testInfo.seeResult')}</Link>
                    <Link to={`/verlauf/test/${test.slug}`} className={LINK}>{t('result.toHistory')}</Link>
                  </div>
                </Panel>

                {/* Ziel steht hier wie am Ergebnis. */}
                <Panel className="empty:hidden [&>*]:border-t-0">
                  <GoalBlock key={latest.testSlug} result={latest} />
                </Panel>

                {/* Die lange Auswertung gehört zum Ergebnis; hier einen Tipp weit weg. */}
                <Fold title={t('testDetail.historyFold')} testId="test-development">
                  <DevelopmentBlock results={data.results} result={latest} chart={false} className="px-[18px] py-3" />
                  {points.length >= 2 && (
                    <div className="border-t border-line px-2 py-3">
                      <p className="px-2 pb-1 text-[12px] text-ink-muted">{t('testInfo.history')} · {shownUnit}</p>
                      {/* Datenfarbe (Reihe 1) statt Aktionsfarbe. */}
                      <div style={{ ['--accent' as string]: 'var(--series-1)' }}>
                        <TrendChart points={points} unit={shownUnit} locale={locale} label={pick(test.name, locale)} line={testTrend(data.results, test.slug).line} />
                      </div>
                    </div>
                  )}
                </Fold>
              </>
            )}
          </section>

          <div className="order-5 flex min-w-0 flex-col gap-3">
          <Fold title={t('testInfo.protocol')} testId="test-protocol">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 px-[18px] py-3 text-[13px] sm:grid-cols-3">
              <Fact label={t('testInfo.unit')} value={test.primaryUnit} />
              <Fact label={t('testInfo.direction')} value={t(`testDetail.${test.direction}`)} />
              <Fact label={t('testInfo.mode')} value={t(`testCard.mode.${model.mode}`)} />
            </dl>
            <p className="border-t border-line px-[18px] py-2 text-[12px] text-ink-muted">{t(`testInfo.modeHint.${model.mode}`)}</p>
            {model.sports.length > 0 && (
              <div className="border-t border-line px-[18px] py-3">
                <span className="label-tag">{t('testInfo.sports')}</span>
                {/* Umbrechbar: ohne Zwischenraum liefen lange Listen über den Rand. */}
                <p className="mt-1 flex flex-wrap gap-x-1 text-[13px] text-ink-secondary">
                  {model.sports.map((s) => (
                    <Link key={s.disciplineId} to={`/sport/${s.disciplineId}`} className="inline-flex min-h-11 min-w-11 items-center break-words pr-2 underline underline-offset-2">
                      {pick(s.name, locale)}
                    </Link>
                  ))}
                </p>
              </div>
            )}
          </Fold>

          {/* «Es gibt keine Norm» und «die Norm gibt es, sie ist nicht
              eingepflegt» sind zwei verschiedene Aussagen. Die zweite führt
              weiter — und sie braucht eine nachprüfbare Quelle. Sie steht
              auch dann da, wenn der Test über eine abgeleitete Kennzahl
              schon eingeordnet werden kann: die Lücke im Test selbst
              bleibt davon unberührt. */}
          {gapsForTest(test.slug).length > 0 && (
            <Fold title={t('testInfo.knownGap')} testId="test-gaps">
              {gapsForTest(test.slug).map((gap) => (
                <div key={gap.subject} className="border-t border-line px-[18px] py-3 first:border-t-0">
                  <p className="text-[13px] font-medium">{gap.subject}</p>
                  <p className="mt-1 text-[12px] leading-relaxed text-ink-secondary">{gap.reason}</p>
                  {gap.source && (
                    <p className="mt-1.5 text-[12px] text-ink-muted">
                      {gap.source.study} ·{' '}
                      <a
                        href={`https://doi.org/${gap.source.doi}`}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex min-h-11 items-center underline underline-offset-2 [overflow-wrap:anywhere]"
                      >
                        doi:{gap.source.doi}
                      </a>
                    </p>
                  )}
                </div>
              ))}
            </Fold>
          )}

          {/* Getrennt von den Referenzwerten, und zwar ausdrücklich: ein
              NCT-Verweis neben einer Norm würde als wissenschaftliche
              Absicherung gelesen, die er nicht ist. */}
          {evidenceForTest(test.slug).length > 0 && (
            <Fold title={t('evidence.title')} hint={t('evidence.hint')} testId="test-evidence">
              <ul className="divide-y divide-line">
                {evidenceForTest(test.slug).map((entry) => (
                  <li key={entry.nct} className="px-[18px] py-3">
                    <p className="text-[13px] font-medium">{pick(entry.study, locale)}</p>
                    <p className="mt-1 text-[12px] leading-relaxed text-ink-secondary">
                      <span className="label-tag mr-1">{t('evidence.outcomes')}</span>
                      {pick(entry.outcomes, locale)}
                    </p>
                    <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
                      <span className="label-tag mr-1">{t('evidence.caveat')}</span>
                      {pick(entry.caveat, locale)}
                    </p>
                    <a
                      href={`https://clinicaltrials.gov/study/${entry.nct}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="mt-1.5 inline-flex min-h-11 items-center text-[12px] underline underline-offset-2"
                    >
                      {entry.nct} · {t('evidence.open')}
                    </a>
                  </li>
                ))}
              </ul>
            </Fold>
          )}

          <Fold title={t('testInfo.science')} hint={t('testInfo.scienceHint')} testId="test-science">
            {model.references.length === 0 ? (
              <p className="px-[18px] py-3 text-[13px] text-ink-secondary">{t('testInfo.noScience')}</p>
            ) : (
              <ScrollRegion label={t('testInfo.science')}>
                <table className="w-full min-w-[640px] border-collapse text-[12px]">
                  <thead>
                    <tr className="border-b border-line text-left">
                      {(['group', 'sex', 'age', 'values', 'quality', 'source'] as const).map((col) => (
                        <th key={col} className="label-tag px-3 py-2 font-semibold">{t(`testInfo.cols.${col}`)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {model.references.map((entry, i) => (
                      <ReferenceRow key={i} entry={entry} />
                    ))}
                  </tbody>
                </table>
              </ScrollRegion>
            )}
          </Fold>
          </div>
        </div>
      </div>
    </>
  )
}

const LINK = 'inline-flex min-h-11 items-center text-[14px] font-semibold text-accent-text underline-offset-4 hover:underline'

/** Steht ein ganzer Satz der Schritte auch in der Anleitung? Kurze Sätze zählen nicht. */
function repeats(steps: string[], instructions = ''): boolean {
  return steps.some((step) => step.split(/(?<=[.!?])\s+/).some((s) => {
    const sentence = s.trim().replace(/[.!?]$/, '')
    return sentence.length >= 25 && instructions.includes(sentence)
  }))
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="label-tag">{label}</dt>
      <dd className="mt-0.5 [overflow-wrap:anywhere]">{value}</dd>
    </div>
  )
}

function ReferenceRow({ entry }: { entry: ReferenceEntry }) {
  const { t } = useTranslation()
  const locale = useLocale()
  // Nur, was die Grösse der Gruppe trägt (`groupSize.ts`).
  const shown = shownOf(entry)
  const own = shown?.percentiles.map(({ p }) => p) ?? []
  // Eine gesperrte Zelle steht als «–» an ihrer Stelle, sonst rutschte die Reihe.
  const anchors = [...own, ...(entry.withheldAnchors ?? []).filter((p) => p > own[0] && p < own[own.length - 1])].sort((a, b) => a - b)
  // Kleine Zahlen (Sprungweite in Metern, Kraft je Kilogramm) unterscheiden sich erst in der zweiten Stelle.
  const digits = Math.max(...(entry.values ?? [entry.mean ?? 0])) < 10 ? 2 : 1
  const values =
    shown?.tier === 'orientation' && shown.center
      ? t('result.smallSample', { center: centerLabel(shown.center.kind, t), value: centerText(entry, shown.center.value, t, locale), n: shown.persons })
      : entry.method === 'mean_sd' || entry.method === 'mean'
      ? t('testInfo.meanSd', { mean: formatNumber(entry.mean ?? 0, locale, digits), sd: formatNumber(entry.sd ?? 0, locale, digits) })
      : shown?.bands.length
        ? t('testInfo.bands', { bands: shown.bands.map((b) => `${pick(b.label, locale)}${b.upTo != null ? ` ≤ ${formatNumber(b.upTo, locale, 2)}` : ''}`).join(' · ') })
        : entry.method === 'anchor'
          ? t('testInfo.anchor', { anchor: formatNumber(entry.anchor ?? 0, locale, 1) })
          : !own.length
            ? `${t('result.groupMedian')}: ${shown?.center ? centerText(entry, shown.center.value, t, locale) : '–'}`
            : t('testInfo.percentiles', { from: anchors[0], to: anchors.at(-1), values: anchors.map((p) => (own.includes(p) ? formatNumber(shown!.percentiles[own.indexOf(p)].value, locale, digits) : '–')).join(' / ') })
  return (
    <tr className="border-b border-line align-top last:border-0">
      <td className="px-3 py-2">
        <span className="block">{pick(entry.cohortLabel, locale)}</span>
        <span className="label-tag">{t(`result.groups.${entry.cohort}`)}</span>
      </td>
      <td className="px-3 py-2">{entry.sex === 'all' ? t('testInfo.sexAll') : t(`profile.${entry.sex}`)}</td>
      <td className="readout px-3 py-2">{entry.ageMin}–{entry.ageMax >= 120 ? '' : entry.ageMax}</td>
      <td className="px-3 py-2">
        {values}
        <DeviationNote entry={entry} />
        {entry.protocolNote && <span className="mt-1 block text-[12px] text-ink-muted">{pick(entry.protocolNote, locale)}</span>}
      </td>
      <td className="px-3 py-2" title={t(`testInfo.qualityHint.${entry.quality}`)}>
        <span className="label-tag text-ink">{entry.quality}</span>
      </td>
      <td className="px-3 py-2 text-ink-secondary">
        {entry.source.study}
        <span className="block text-[12px] text-ink-muted">{personsText(entry, t)}</span>
        {readByAi(entry) && <span className="block text-[12px] text-ink-muted">{t('result.readByAi')}</span>}
      </td>
    </tr>
  )
}
