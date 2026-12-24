import { testOf } from '@/data/testCatalog'
import { testTrend } from '@/domain/analytics'
import { WithoutValueList } from '@/features/shared/WithoutValueList'
import { comparableResults } from '@/domain/change'
import { useMemo, useRef, useState } from 'react'
import { ScrollRegion } from '@/components/ui/ScrollRegion'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowDownRight, ArrowRight, Info, MapPin, Package, Plus, ShieldCheck, Target, Timer, UserCheck } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { ChangePill } from '@/components/charts/ChangePill'
import { Umbruch } from '@/components/ui/Umbruch'
import { Button } from '@/components/ui/Button'
import { TrendChart } from '@/components/charts/TrendChart'
import { splitTitle } from '@/features/diagnostics/splitTitle'
import { assessPerformance } from '@/domain/performanceAssessment'
import { localDay } from '@/domain/diary'
import { Fold } from './Fold'
import { heatSensitive, matchingReferences, needsEffortConfirmation } from './preparation'
import { heroQuestion, onTrack, usesSpotter } from './detailSummary'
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
import { ProcedurePanel, ProcedurePrepare, ProcedureSteps, SafetyNotice, useOpenSteps } from './ProcedurePanel'
import { timeNeeded } from '@/domain/testPreparation'
import { showSpan } from './timeText'
import { ownSummary, PreparationPanel } from './PreparationPanel'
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
  const safetyRef = useRef<HTMLHeadingElement>(null)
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
  const eyebrow = [category, !category.split(' / ').includes(dimension) ? dimension : null, test.setting === 'lab' ? t('tests.labSetting') : t('testDetail.fieldTest')]
    .filter(Boolean)
    .join(' / ')

  const urgent = needsEffortConfirmation(test) || heatSensitive(test)
  // Vor der ersten Messung steht die Anleitung offen. Wiederholt sie Sätze der
  // Schritte, bleiben diese in der Aufklappkarte: kein Satz zweimal.
  const steps = openSteps && !(latest == null && repeats(openSteps.map((s) => pick(s, locale)), pick(test.instructions, locale))) ? openSteps : null
  // Ohne Messung steht die Anleitung offen; danach zählt, was getippt wurde.
  const inGuide = guide?.slug === test.slug ? guide.open : latest == null

  const [name, note] = splitTitle(pick(test.name, locale))
  const time = timeNeeded(test.slug)
  // Testdauer (in der Bildkarte) und Gesamtdauer (in der Kachel) sind zweierlei.
  const testSpan = time?.parts.find((p) => p.key === 'test')?.span
  const chip = testSpan ? t('prep.time.part.test', { time: showSpan(testSpan, t) }) : category
  // Ein Klammerzusatz, der nur die Dauer nennt, steht in der Bildkarte; vorgelesen wird er weiter mit dem Titel.
  const noteInHero = note != null && testSpan != null && /\d/.test(note)
  const question = heroQuestion(test)
  const total = time?.total
  const spotter = usesSpotter(test)
  const goToSafety = () => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    safetyRef.current?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' })
    safetyRef.current?.focus({ preventScroll: true })
  }
  // Differenz zur letzten vergleichbaren Messung, ohne Urteil.
  const previous = latest ? assessPerformance(data.results, latest, { context, maxAge: coachMaxAge }).previous : null
  const withoutValue = latest == null && data.results.some((r) => r.testSlug === slug && r.score == null)

  return (
    <>
      <header className="mb-4">
        <span className="eyebrow">{eyebrow}</span>
        <h1 className="mt-1 hyphens-auto [overflow-wrap:anywhere] font-display text-[clamp(28px,7.7vw,40px)] leading-[1.1] font-bold">
          <Umbruch text={name} />
          {note && <>{' '}<span className={noteInHero ? 'sr-only' : 'mt-1 block text-[17px] leading-snug font-semibold tracking-normal text-ink-secondary sm:text-[19px]'}>{note}</span></>}
        </h1>
      </header>

      <div className="flex flex-col gap-6 [&_section]:min-w-0" data-testid="preparation">
        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[1.2fr_1fr] lg:items-start lg:gap-[22px]">
          <div className="flex min-w-0 flex-col gap-2.5">
            {/* Kein Motiv, bis Herkunft und Rechte eines Fotos geklärt sind (Bildregister): ruhige Fläche. */}
            <button type="button" onClick={goToSafety} className="measure-hero flex min-h-[156px] w-full flex-col items-start justify-between gap-4 rounded-[23px] p-[18px] text-left lg:min-h-[230px] lg:p-[27px]" data-testid="test-detail-hero">
              <span className="flex w-full items-start justify-between gap-3">
                <span className="hero-chip">{chip}</span>
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-[rgb(17_35_25/0.6)]"><ArrowDownRight size={17} /></span>
              </span>
              <span className="block max-w-[390px] text-[clamp(22px,6.4vw,26px)] leading-[1.08] font-bold tracking-[-0.035em] text-balance hyphens-auto [overflow-wrap:anywhere] lg:text-[35px]">
                {question ? t(`testDetail.question.${question}`) : measured}
              </span>
            </button>

            <dl className="flex flex-wrap items-stretch gap-2.5" data-testid="test-facts">
              {total && (
                <Stat label={t('testDetail.total')}>
                  <span className="readout text-[25px] leading-none font-bold">{total.lo == null || total.lo === total.hi ? total.hi : `${total.lo}–${total.hi}`}</span>{' '}
                  <span className="text-[16px]">{total.unit}</span>
                  {(total.lo == null || time?.atLeast || time?.own || time?.extra.length) ? (
                    <span className="mt-1 block text-[12px] leading-snug text-ink-secondary">
                      {[total.lo == null ? t('prep.time.upTo', { time: showSpan(total, t) }) : null, time.atLeast ? t('prep.time.atLeast', { time: showSpan(total, t) }) : null, time.own ? `+ ${t(`prep.time.own.${time.own}`)}` : null, ...time.extra.map((key) => `+ ${t(`prep.time.extra.${key}`)}`)].filter(Boolean).join(' ')}
                    </span>
                  ) : null}
                </Stat>
              )}
              <Stat label={t(test.primaryMetric === 'distanceM' ? 'testDetail.lastDistance' : 'testDetail.latest')}>
                {latest ? (
                  <Link to={`/ergebnis/${latest.id}`} className="readout inline-flex min-h-11 min-w-11 items-center text-[25px] leading-none font-bold [overflow-wrap:anywhere]">{formatResultValue(latest, locale, data.profile.unitSystem)}</Link>
                ) : (
                  <span className="readout inline-flex min-h-11 items-center text-[25px] leading-none font-bold">–</span>
                )}
              </Stat>
            </dl>
          </div>

          <div className="flex min-w-0 flex-col gap-3">
            <section data-testid="test-need">
              <h2 className="section-title">{t('testDetail.needHead')}</h2>
              <div className="panel mt-2 px-[15px] py-0.5">
                <PreparationPanel
                  test={test}
                  part="short"
                  inGuide={inGuide}
                  rows={{
                    only: ['material', 'duration'],
                    icons: { material: onTrack(test) ? <MapPin size={20} /> : <Package size={20} />, duration: <Timer size={20} /> },
                    labels: { material: onTrack(test) ? t('testDetail.track') : undefined, duration: t('testDetail.schedule') },
                  }}
                />
              </div>
            </section>
            <p className="flex gap-2.5 rounded-[23px] bg-[var(--k-tone-note)] p-[17px] text-[13px] leading-relaxed text-[color:var(--k-tone-note-ink)]" data-testid="prep-note">
              <Info size={18} aria-hidden className="mt-px shrink-0" />
              <span className="min-w-0 hyphens-auto">
                {[heatSensitive(test) ? t('testDetail.noteHeat') : null, spotter ? t('testDetail.noteSpotter') : null, t('testDetail.noteRead')].filter(Boolean).join(' ')}
              </span>
            </p>
            <Button type="button" className="min-h-[49px] w-full rounded-pill text-[14px] font-bold whitespace-normal" onClick={goToSafety}>
              {t('testDetail.safetyAndSteps')}
              <ShieldCheck size={18} aria-hidden />
            </Button>
            <Link to={`/tests/${test.slug}#ergebnis-erfassen`} className="inline-flex min-h-[49px] w-full items-center justify-center gap-2.5 rounded-pill bg-accent-quiet px-4 py-2 text-center text-[14px] font-bold text-accent-text">
              {t('prep.enterExisting')}
              <Plus size={18} aria-hidden className="shrink-0" />
            </Link>
          </div>
        </div>

        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[1.2fr_1fr] lg:items-start lg:gap-[22px]">
          <div className="flex min-w-0 flex-col gap-4">
            {/* Alle Sicherheits- und Abbruchhinweise, offen und gegliedert, vor dem Start. */}
            <section>
              <h2 ref={safetyRef} tabIndex={-1} className="section-title scroll-mt-4">{t('testDetail.safetyAndSteps')}</h2>
              <div className="mt-2 flex flex-col [&>*+*]:rounded-t-none [&>*:has(+*)]:rounded-b-none [&>*+*]:border-t [&>*+*]:border-[color:color-mix(in_srgb,var(--k-tone-note-ink)_25%,transparent)]">
                {urgent && <SafetyNotice test={test} part="urgent" inGuide={inGuide} />}
                <SafetyNotice test={test} part={urgent ? 'rest' : undefined} field inGuide={inGuide} />
              </div>
            </section>

            <div className="panel px-[15px] py-0.5">
              <PreparationPanel
                test={test}
                part="short"
                inGuide={inGuide}
                rows={{
                  only: ['purpose', 'suitability'],
                  icons: { purpose: <Target size={20} />, suitability: <UserCheck size={20} /> },
                  labels: { purpose: t('testDetail.measuredHead') },
                  purposeHead: <span className="block text-[17px] leading-snug font-bold text-ink">{measured}</span>,
                  purposeTail: ownSummary(test, locale) && <span className="block">{ownSummary(test, locale)}</span>,
                }}
              />
            </div>

            {procedureFor(test).procedure.prepare.length > 0 && (
              <Fold title={t('testDetail.warmup')} testId="test-warmup">
                <ProcedurePrepare test={test} />
              </Fold>
            )}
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
                <ProcedurePanel test={test} bare stepsAbove={steps != null} prepareAbove />
              </div>
            </Fold>

            <Button asChild className="min-h-[49px] w-full rounded-pill text-[15px] font-bold whitespace-normal">
              <Link to={`/tests/${test.slug}`}>
                {t('testDetail.prepareStart')}
                <ArrowRight size={18} aria-hidden />
              </Link>
            </Button>
          </div>

          <div className="flex min-w-0 flex-col gap-6">
          <section className="flex flex-col gap-3" data-testid="test-last">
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

          <div className="flex min-w-0 flex-col gap-3">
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

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 flex-[1_1_8rem] rounded-[23px] bg-accent-quiet px-[17px] py-3.5">
      <dt className="text-[13px] leading-snug text-ink-secondary hyphens-auto">{label}</dt>
      <dd className="mt-1.5 min-w-0 [overflow-wrap:anywhere]">{children}</dd>
    </div>
  )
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
