import type { StoredAthlete } from '@/lib/store/localStore'
import { useAthleteNames } from './useAthleteNames'
import { isUnratedAxis } from '@/lib/scoring'
import { teamRoster } from '@/domain/athleteName'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { getTest } from '@/data/testCatalog'
import { compareOnAxes, compareOnTest, comparableTests, coverageOnTest } from '@/domain/groupCompare'
import { ExclusionLines } from '@/features/shared/ExclusionLines'
import { Currency, PeriodSelect } from '@/features/shared/RankPeriod'
import type { TestComparison } from '@/domain/groupCompare'
import { axisLabel } from '@/data/profileAxes'
import { formatDate, formatMeasurement } from '@/lib/format'
import type { AppLocale } from '@/types/domain'
import { pick } from '@/i18n/pick'
import { ScrollRegion } from '@/components/ui/ScrollRegion'
import { RosterFilter } from './RosterFilter'
import { useRosterFilter } from './useRosterFilter'
import { commonDiscipline, hasMixedDisciplines } from '@/domain/rosterFilter'

/**
 * Athleten nebeneinander (§37, §38).
 *
 * DER GRUND, WARUM ES DIESEN BILDSCHIRM GIBT: ein Trainer wird gefragt, wer
 * im Kader der schnellste ist. Bisher musste er dafür zwölf Profile öffnen
 * und die Zahlen im Kopf behalten.
 *
 * Der teuerste Fehler wäre eine Rangliste, die es nicht gibt: zwei
 * Sprintzeiten von verschiedenem Untergrund, mit verschiedener Zeitnahme,
 * aus verschiedenen Jahreszeiten. Deshalb steht neben jedem Vergleich, wie
 * viele der Ausgewählten den Test überhaupt haben, und darunter, wo die
 * festgehaltenen Bedingungen auseinandergehen.
 */
export function AthleteCompare() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { role, athletes } = useAppData()

  const roster = useMemo(() => teamRoster(athletes), [athletes])
  const nameOf = useAthleteNames()
  const [picked, setPicked] = useState<string[]>(() => roster.slice(0, 2).map((a) => a.id))

  const filter = useRosterFilter(roster, nameOf)

  const selected = useMemo(() => roster.filter((a) => picked.includes(a.id)), [roster, picked])
  const enough = selected.length >= 2

  // Die Achsen kommen von den Verglichenen, nicht von der zufällig aktiven Person.
  const axes = useMemo(
    () => (enough ? compareOnAxes(selected, commonDiscipline(selected)) : []),
    [enough, selected],
  )
  const [sinceDays, setSinceDays] = useState<number | null>(null)
  const comparisons = useMemo(
    () =>
      enough
        ? comparableTests(selected)
            .map((slug) => compareOnTest(slug, selected, undefined, { sinceDays }))
            .filter((c): c is TestComparison => c != null)
        : [],
    [enough, selected, sinceDays],
  )

  if (role !== 'coach' || roster.length < 2) {
    return (
      <>
        <BackLink />
        <EmptyState title={t('compare.title')} body={t('compare.needTwo')} />
      </>
    )
  }

  return (
    <>
      <BackLink />
      <ScreenHeader
        eyebrow={t('coachDash.title')}
        title={t('compare.title')}
        intro={t('compare.intro')}
      />

      <Panel className="mb-4">
        <PanelHeader
          title={t('compare.select')}
          subtitle={t('compare.selected', { count: selected.length })}
        />
        <RosterFilter filter={filter} className="px-4 pt-3" />
        <div className="flex flex-wrap gap-2 px-4 py-3">
          {filter.filtered.map((athlete) => {
            const on = picked.includes(athlete.id)
            return (
              <label
                key={athlete.id}
                className={`flex min-h-11 cursor-pointer items-center gap-2 border px-3 text-[13px] ${on ? 'border-[var(--line-strong)]' : 'border-line text-ink-secondary'}`}
              >
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() =>
                    setPicked((prev) =>
                      prev.includes(athlete.id)
                        ? prev.filter((id) => id !== athlete.id)
                        : [...prev, athlete.id],
                    )
                  }
                />
                {nameOf(athlete.id)}
              </label>
            )
          })}
        </div>
      </Panel>

      {!enough ? (
        <EmptyState title={t('compare.title')} body={t('compare.needTwo')} />
      ) : (
        <>
          <Panel className="mb-4">
            <PanelHeader title={t('compare.axes')} subtitle={t('compare.axesHint')} />
            {hasMixedDisciplines(selected) && (
              <p className="px-4 py-2 text-[12px] text-ink-secondary" data-testid="compare-mixed">{t('coach.filter.mixedAxes')}</p>
            )}
            <ScrollRegion label={t('compare.axes')}>
              <table className="w-full min-w-[520px] border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-line text-left">
                    <th className="label-tag px-3 py-2 font-semibold">{t('compare.axes')}</th>
                    {selected.map((a) => (
                      <th key={a.id} className="label-tag px-3 py-2 font-semibold">
                        {nameOf(a.id)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {axes.map((axis) => (
                    <tr key={axis.axisId} className="border-b border-line/60">
                      <td className="px-3 py-2">{axisLabel(axis.axisId, t, locale)}</td>
                      {axis.scores.map((s) => (
                        <td key={s.athleteId} className="px-3 py-2">
                          {s.score == null ? (
                            <span className="text-[12px] text-ink-muted">{t(s.unused ? 'exclusion.unused' : !s.measured ? 'compare.notMeasured' : isUnratedAxis(axis.axisId) ? 'rating.none' : 'compare.noValue')}</span>
                          ) : (
                            <span className="readout">{s.score}</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollRegion>
          </Panel>

          <div className="mb-4">
            <PeriodSelect value={sinceDays} onChange={setSinceDays} />
          </div>

          <UnusedTests selected={selected} shown={comparisons.map((c) => c.slug)} sinceDays={sinceDays} />

          {comparisons.length === 0 ? (
            <EmptyState title={t('compare.tests')} body={t('compare.noCommon')} />
          ) : (
            <div className="space-y-4">
              {comparisons.map((comparison) => (
                <TestBlock key={comparison.slug} comparison={comparison} coverage={coverageOnTest(comparison.slug, selected, undefined, { sinceDays })} locale={locale} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  )
}

/** Tests ohne eigenen Vergleichsblock, in denen Ergebnisse nicht einfliessen. */
function UnusedTests({ selected, shown, sinceDays }: { selected: StoredAthlete[]; shown: string[]; sinceDays: number | null }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const slugs = [...new Set(selected.flatMap((a) => a.results.map((r) => r.testSlug)))].filter((slug) => !shown.includes(slug))
  const rows = slugs
    .map((slug) => ({ slug, ...coverageOnTest(slug, selected, undefined, { sinceDays }) }))
    .filter(({ excluded, outside }) => outside + excluded.noValue + excluded.incomparable + excluded.outdated > 0)
  if (rows.length === 0) return null
  return (
    <Panel className="mb-4">
      <PanelHeader title={t('exclusion.title')} />
      <ul className="space-y-2 px-4 py-3 text-[13px]" data-testid="compare-unused">
        {rows.map(({ slug, excluded, outside }) => (
          <li key={slug}>
            {pick(getTest(slug)?.name, locale) ?? slug}
            <ExclusionLines excluded={excluded} reasons={['noValue', 'incomparable', 'outdated']} />
            {outside > 0 && <span className="block text-[11px] text-ink-muted">{t('compare.period.outside', { count: outside })}</span>}
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function TestBlock({ comparison, coverage, locale }: { comparison: TestComparison; coverage: ReturnType<typeof coverageOnTest>; locale: AppLocale }) {
  const gaps = comparison.gaps.filter((gap) => gap !== 'method' || coverage.excluded.method > 0)
  const { t } = useTranslation()
  const test = getTest(comparison.slug)
  const nameOf = useAthleteNames()
  if (!test) return null

  return (
    <Panel>
      <PanelHeader
        title={pick(test.name, locale)}
        subtitle={t('compare.coverage', {
          covered: comparison.covered,
          selected: comparison.selected,
        })}
      />
      {comparison.covered > 1 && <ScrollRegion label={pick(test.name, locale)}>
        <table className="w-full min-w-[520px] border-collapse text-[13px]">
          <thead>
            <tr className="border-b border-line text-left">
              {(['rank', 'value', 'shareOfBest', 'date'] as const).map((col) => (
                <th key={col} className="label-tag px-3 py-2 font-semibold">
                  {col === 'rank' ? t('compare.rank') : t(`compare.${col}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {comparison.entries.map((entry) => {
              const shown = formatMeasurement(entry.value, test.primaryUnit, locale)
              return (
                <tr key={entry.athleteId} className="border-b border-line/60">
                  <td className="px-3 py-2">
                    <span className="readout mr-2">{entry.rank}</span>
                    {nameOf(entry.athleteId)}
                  </td>
                  <td className="readout px-3 py-2">
                    {shown.value}
                    {shown.unit ? ` ${shown.unit}` : ''}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className="coverage-bar mr-2 align-middle"
                      style={{ '--coverage': `${entry.shareOfBest}%` } as React.CSSProperties}
                      aria-hidden
                    />
                    <span className="readout text-[12px]">{entry.shareOfBest}</span>
                  </td>
                  <td className="px-3 py-2 text-ink-secondary">
                    {formatDate(entry.performedAt, locale)}
                    <Currency entry={entry} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </ScrollRegion>}
      <div className="px-4 pb-2 empty:hidden">
        {coverage.outside > 0 && <span className="block text-[11px] text-ink-muted">{t('compare.period.outside', { count: coverage.outside })}</span>}
        {/* «anders gemessen» erklärt der Satz darunter; doppelt stünde dieselbe Person zweimal da. */}
        <ExclusionLines excluded={coverage.excluded} older={coverage.older} reasons={['noValue', 'incomparable', 'outdated']} />
      </div>
      {gaps.length > 0 && (
        <div className="border-t border-line px-4 py-3">
          <span className="label-tag">{t('compare.gapsTitle')}</span>
          <ul className="mt-1 space-y-1 text-[12px] text-ink-secondary">
            {gaps.map((gap) => (
              <li key={gap}>{t(`compare.gaps.${gap}`, { days: comparison.spreadDays, count: coverage.excluded.method })}</li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  )
}

function BackLink() {
  const { t } = useTranslation()
  return (
    <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
      <Link to="/trainer">
        <ArrowLeft size={14} aria-hidden />
        {t('coachDash.title')}
      </Link>
    </Button>
  )
}
