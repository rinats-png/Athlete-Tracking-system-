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
import { Button } from '@/components/ui/Button'
import { TrendChart } from '@/components/charts/TrendChart'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { CoverImage } from '@/components/ui/CoverImage'
import { NEUTRAL_IMAGE } from '@/data/exerciseImages'
import { localDay } from '@/domain/diary'
import { Fold } from './Fold'
import { heatSensitive, matchingReferences, needsEffortConfirmation } from './preparation'
import { RatingScale, RatingWord } from '@/features/shared/RatingScale'
import { DevelopmentBlock } from '@/features/shared/DevelopmentBlock'
import { GoalBlock } from '@/features/shared/GoalBlock'
import { notAborted } from '@/domain/testGoal'
import { ExcludedNote } from '@/features/shared/ExcludedNote'
import { useLocale } from '@/features/shared/useLocale'
import { ratingContextOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { describeTest } from '@/domain/testModel'
import { RuleStatusNote } from '@/features/shared/RuleStatusNote'
import { rateResult } from '@/domain/rating'
import { ProcedurePanel, SafetyNotice } from './ProcedurePanel'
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
  const { data } = useAppData()
  const model = describeTest(slug)
  const context = ratingContextOf(data.profile)

  const history = useMemo(
    () => data.results.filter((r) => r.testSlug === slug && r.score != null).sort((a, b) => b.performedAt.localeCompare(a.performedAt)),
    [data.results, slug],
  )

  const [guide, setGuide] = useState<{ slug: string; open: boolean } | null>(null)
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
  const latest = history[0] ?? null
  // Das Ziel hängt an der jüngsten gültigen Messung, nicht an einem Abbruch danach.
  const goalResult = history.find(notAborted) ?? latest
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
  const eyebrow = [category, dimension !== category ? dimension : null, test.setting === 'lab' ? t('tests.labSetting') : null]
    .filter(Boolean)
    .join(' / ')
  const image = testImageUrl(test.slug)

  const urgent = needsEffortConfirmation(test) || heatSensitive(test)
  // Ohne Messung steht die Anleitung offen; danach zählt, was getippt wurde.
  const inGuide = guide?.slug === test.slug ? guide.open : latest == null

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to="/diagnostik">
          <ArrowLeft size={14} aria-hidden />
          {t('diag.eyebrow')}
        </Link>
      </Button>
      <ScreenHeader eyebrow={eyebrow} title={pick(test.name, locale)} />

      {/* Breit: links der Weg zum Start, rechts Stand und Belege. */}
      <div className="grid items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        <div className="flex flex-col gap-3" data-testid="preparation">
          <Panel className="p-4" data-testid="test-measured">
            <p className="eyebrow">{t('testDetail.measuredHead')}</p>
            <h2 className="mt-1.5 text-[21px] leading-[1.25] font-bold tracking-[-0.025em] hyphens-auto [overflow-wrap:anywhere]">{measured}</h2>
            {ownSummary(test, locale) && <p className="mt-2 text-[14px] leading-relaxed text-ink-secondary">{ownSummary(test, locale)}</p>}
          </Panel>

          {/* Die Hinweise vor der Taste: bei Belastung das Dringende, sonst alles. */}
          <SafetyNotice test={test} part={urgent ? 'urgent' : undefined} field={!urgent} inGuide={inGuide} />

          <div className="text-center">
            <Button asChild variant="primary" size="lg" className="min-h-[52px] w-full">
              <Link to={`/tests/${test.slug}`}>
                {t('testDetail.prepareStart')}
                <ArrowRight size={17} strokeWidth={2.5} aria-hidden />
              </Link>
            </Button>
            <Link to={`/tests/${test.slug}#ergebnis-erfassen`} className="mt-1 inline-flex min-h-11 items-center justify-center text-[15px] font-semibold text-accent-text underline-offset-2 hover:underline">
              {t('prep.enterExisting')}
            </Link>
          </div>

          {/* Schmal nach der Starttaste und fast im Bildformat (sonst schnitte ein
              flacher Streifen die Köpfe an), breit als Kopfbild der Spalte. */}
          {image && image !== NEUTRAL_IMAGE && (
            <div className="photo-card photo-card--plain aspect-[350/200] w-full lg:order-first lg:aspect-[350/173]" data-testid="test-detail-hero">
              <CoverImage src={image} className="photo-card__img" lazy={false} />
            </div>
          )}

          <Panel data-testid="test-need">
            <PreparationPanel test={test} part="short" inGuide={inGuide} />
            {/* Steht die Anleitung offen, nennt sie den Vergleich selbst. */}
            {latest != null && (
              <dl className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-t border-line px-4 py-2.5 text-[13px]">
                <dt className="font-semibold">{t('testDetail.compareRow')}</dt>
                <dd className="min-w-0 flex-1 basis-40 text-right [overflow-wrap:anywhere] max-[359px]:text-left">{compare}</dd>
              </dl>
            )}
          </Panel>

          {urgent && <SafetyNotice test={test} part="rest" field inGuide={inGuide} />}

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
              <ProcedurePanel test={test} bare />
            </div>
          </Fold>
        </div>

        <div className="space-y-3">
          {latest == null && data.results.some((r) => r.testSlug === slug && r.score == null) ? (
            <Panel>
              <PanelHeader title={t('testInfo.standing')} />
              <WithoutValueList results={data.results.filter((r) => r.testSlug === slug)} profile={data.profile} />
            </Panel>
          ) : latest == null ? (
            <p className="px-1 text-[13px] text-ink-secondary">{t('testDetail.noResults')}</p>
          ) : (
            <Panel>
              <PanelHeader title={t('testInfo.standing')} action={rating && <RatingWord level={rating.level} />} />
              <div className="px-[18px] pb-[18px]">
                <p className="readout text-[44px] leading-none font-bold">{formatResultValue(latest, locale)}</p>
                <p className="mt-1 text-[12px] text-ink-muted">{formatDate(latest.performedAt, locale)}</p>
                <OutdatedMark result={latest} />
                <div className="mt-3">
                  <RatingScale level={rating?.level ?? null} />
                </div>
                {rating?.level && <RuleStatusNote result={latest} context={context} />}
                {rating && !rating.level && (
                  <p className="mt-2 text-[12px] text-ink-secondary">{t(`rating.gap.${rating.gap ?? 'no_reference'}`)}</p>
                )}
                <DevelopmentBlock results={data.results} result={latest} chart={false} className="mt-4 border-t border-line pt-3" />
                <Button asChild variant="outline" size="sm" className="mt-3">
                  <Link to={`/ergebnis/${latest.id}`}>{t('testInfo.seeResult')}</Link>
                </Button>
              </div>
              {/* Ziel und Entwicklung stehen hier wie am Ergebnis. */}
              <GoalBlock key={goalResult.testSlug} result={goalResult} />
            </Panel>
          )}

          {points.length >= 2 && (
            <Panel>
              <PanelHeader title={t('testInfo.history')} subtitle={shownUnit} />
              <div className="px-2 py-3">
                {/* Datenfarbe (Reihe 1) statt Aktionsfarbe. */}
                <div style={{ ['--accent' as string]: 'var(--series-1)' }}>
                  <TrendChart points={points} unit={shownUnit} locale={locale} label={pick(test.name, locale)} line={testTrend(data.results, test.slug).line} />
                </div>
                <ExcludedNote results={history} comparable={comparable} className="px-2 pt-2 text-[12px] text-ink-muted" />
              </div>
              <Button asChild variant="ghost" size="sm" className="m-2">
                <Link to={`/verlauf/test/${test.slug}`}>{t('result.toHistory')}</Link>
              </Button>
            </Panel>
          )}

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
    </>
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
