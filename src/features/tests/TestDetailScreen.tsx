import { testOf } from '@/data/testCatalog'
import { testTrend } from '@/domain/analytics'
import { WithoutValueList } from '@/features/shared/WithoutValueList'
import { comparableResults } from '@/domain/change'
import { useMemo } from 'react'
import { ScrollRegion } from '@/components/ui/ScrollRegion'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Play } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { TrendChart } from '@/components/charts/TrendChart'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { PhotoCard } from '@/components/ui/PhotoCard'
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
import { ProcedurePanel } from './ProcedurePanel'
import { PreparationPanel } from './PreparationPanel'
import { testImageUrl } from '@/data/testImages'
import { formatDate, formatNumber } from '@/lib/format'
import { formatResultValue } from '@/lib/resultView'
import { centerLabel, centerText, DeviationNote, personsText } from '@/features/shared/BenchmarkRow'
import { shownOf } from '@/domain/groupSize'
import { OutdatedMark } from '@/features/shared/OutdatedMark'
import { gapsForTest } from '@/data/referenceGaps'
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

  if (!model) {
    return (
      <Panel className="p-6">
        <p className="text-ink-secondary">{t('tests.notFound')}</p>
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

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to="/diagnostik">
          <ArrowLeft size={14} aria-hidden />
          {t('diag.eyebrow')}
        </Link>
      </Button>
      <ScreenHeader
        eyebrow={`${t(`categories.${test.category}`)} · ${t(`dimensions.${test.dimension}`)}`}
        title={pick(test.name, locale)}
        intro={pick(test.summary, locale)}
      />

      {/* Der Test als Blickfang mit dem nächsten Schritt (Fotokarte der
          Vorlage: Text links unten, Aktion rechts unten). */}
      <PhotoCard image={testImageUrl(test.slug)} className="mb-4 min-h-[188px] gap-3 p-5" data-testid="test-detail-hero">
        <span className="line-clamp-3 max-w-[30ch] text-[17px] leading-snug font-semibold">{pick(test.summary, locale)}</span>
        <Button asChild variant="primary" className="self-start">
          <Link to={`/tests/${test.slug}`}>
            <Play size={14} strokeWidth={2.5} aria-hidden />
            {t('testInfo.run')}
          </Link>
        </Button>
      </PhotoCard>

      <div className="grid gap-4 lg:grid-cols-5 [&>*]:min-w-0">
        <div className="space-y-4 lg:col-span-3">
          <Panel>
            <PanelHeader title={t('prep.title')} />
            <PreparationPanel test={test} />
            <p className="border-t border-line px-4 py-2 text-[13px]">
              <span className="font-semibold">{t('prep.measuredQuestion')}</span>{' '}
              <Link to={`/tests/${test.slug}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
                {t('prep.enterExisting')}
              </Link>
            </p>
          </Panel>

          <Panel>
            <PanelHeader title={t('testInfo.protocol')} />
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 px-4 py-3 text-[13px] sm:grid-cols-3">
              <Fact label={t('testInfo.unit')} value={test.primaryUnit} />
              <Fact label={t('testInfo.direction')} value={t(`testDetail.${test.direction}`)} />
              <Fact label={t('testInfo.mode')} value={t(`testCard.mode.${model.mode}`)} />
            </dl>
            <p className="border-t border-line px-4 py-2 text-[12px] text-ink-muted">{t(`testInfo.modeHint.${model.mode}`)}</p>
            {model.sports.length > 0 && (
              <div className="border-t border-line px-4 py-3">
                <span className="label-tag">{t('testInfo.sports')}</span>
                {/* Umbrechbar: ohne Zwischenraum liefen lange Listen über den Rand. */}
                <p className="mt-1 flex flex-wrap gap-x-2 text-[13px] text-ink-secondary">
                  {model.sports.map((s) => (
                    <Link key={s.disciplineId} to={`/sport/${s.disciplineId}`} className="min-w-0 break-words underline-offset-2 hover:underline">
                      {pick(s.name, locale)}
                    </Link>
                  ))}
                </p>
              </div>
            )}
            {/* «Es gibt keine Norm» und «die Norm gibt es, sie ist nicht
                eingepflegt» sind zwei verschiedene Aussagen. Die zweite führt
                weiter — und sie braucht eine nachprüfbare Quelle. Sie steht
                auch dann da, wenn der Test über eine abgeleitete Kennzahl
                schon eingeordnet werden kann: die Lücke im Test selbst
                bleibt davon unberührt. */}
            {gapsForTest(test.slug).map((gap) => (
              <div key={gap.subject} className="border-t border-line px-4 py-3">
                <span className="label-tag">{t('testInfo.knownGap')}</span>
                <p className="mt-1 text-[13px] font-medium">{gap.subject}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-ink-secondary">{gap.reason}</p>
                {gap.source && (
                  <p className="mt-1.5 text-[12px] text-ink-muted">
                    {gap.source.study} ·{' '}
                    <a
                      href={`https://doi.org/${gap.source.doi}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="underline underline-offset-2"
                    >
                      doi:{gap.source.doi}
                    </a>
                  </p>
                )}
              </div>
            ))}
          </Panel>

          <ProcedurePanel test={test} />

          {/* Getrennt von den Referenzwerten, und zwar ausdrücklich: ein
              NCT-Verweis neben einer Norm würde als wissenschaftliche
              Absicherung gelesen, die er nicht ist. */}
          {evidenceForTest(test.slug).length > 0 && (
            <Panel>
              <PanelHeader title={t('evidence.title')} subtitle={t('evidence.hint')} />
              <ul className="divide-y divide-line">
                {evidenceForTest(test.slug).map((entry) => (
                  <li key={entry.nct} className="px-4 py-3">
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
            </Panel>
          )}

          <Panel>
            <PanelHeader title={t('testInfo.science')} subtitle={t('testInfo.scienceHint')} />
            {model.references.length === 0 ? (
              <p className="px-4 py-3 text-[13px] text-ink-secondary">{t('testInfo.noScience')}</p>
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
          </Panel>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <Panel>
            <PanelHeader title={t('testInfo.standing')} action={rating && <RatingWord level={rating.level} />} />
            {latest == null && data.results.some((r) => r.testSlug === slug && r.score == null) ? (
              <WithoutValueList results={data.results.filter((r) => r.testSlug === slug)} profile={data.profile} />
            ) : latest == null ? (
              <p className="px-4 py-4 text-[13px] text-ink-secondary">{t('testDetail.noResults')}</p>
            ) : (
              <div className="px-4 py-4">
                <p className="readout text-[36px] leading-none">{formatResultValue(latest, locale)}</p>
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
            )}
            {/* Ziel und Entwicklung stehen hier wie am Ergebnis. */}
            {goalResult != null && <GoalBlock key={goalResult.testSlug} result={goalResult} />}
          </Panel>

          {points.length >= 2 && (
            <Panel>
              <PanelHeader title={t('testInfo.history')} subtitle={shownUnit} />
              <div className="px-2 py-3">
                {/* Datenfarbe (Reihe 1) statt Aktionsfarbe. */}
                <div style={{ ['--accent' as string]: 'var(--series-1)' }}>
                  <TrendChart points={points} unit={shownUnit} locale={locale} label={pick(test.name, locale)} line={testTrend(data.results, test.slug).line} />
                </div>
                <ExcludedNote results={history} comparable={comparable} className="px-2 pt-2 text-[11px] text-ink-muted" />
              </div>
              <Button asChild variant="ghost" size="sm" className="m-2">
                <Link to={`/verlauf/test/${test.slug}`}>{t('result.toHistory')}</Link>
              </Button>
            </Panel>
          )}
        </div>
      </div>
    </>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="label-tag">{label}</dt>
      <dd className="mt-0.5 truncate">{value}</dd>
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
        {entry.protocolNote && <span className="mt-1 block text-[11px] text-ink-muted">{pick(entry.protocolNote, locale)}</span>}
      </td>
      <td className="px-3 py-2" title={t(`testInfo.qualityHint.${entry.quality}`)}>
        <span className="label-tag text-ink">{entry.quality}</span>
      </td>
      <td className="px-3 py-2 text-ink-secondary">
        {entry.source.study}
        <span className="block text-[11px] text-ink-muted">{personsText(entry, t)}</span>
        {readByAi(entry) && <span className="block text-[11px] text-ink-muted">{t('result.readByAi')}</span>}
      </td>
    </tr>
  )
}
