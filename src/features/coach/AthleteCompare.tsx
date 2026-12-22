import { useAthleteNames } from './useAthleteNames'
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
import { compareOnAxes, compareOnTest, comparableTests } from '@/domain/groupCompare'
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
  const comparisons = useMemo(
    () =>
      enough
        ? comparableTests(selected)
            .map((slug) => compareOnTest(slug, selected))
            .filter((c): c is TestComparison => c != null)
        : [],
    [enough, selected],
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
                            <span className="text-[12px] text-ink-muted">{t('compare.notMeasured')}</span>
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

          {comparisons.length === 0 ? (
            <EmptyState title={t('compare.tests')} body={t('compare.noCommon')} />
          ) : (
            <div className="space-y-4">
              {comparisons.map((comparison) => (
                <TestBlock key={comparison.slug} comparison={comparison} locale={locale} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  )
}

function TestBlock({ comparison, locale }: { comparison: TestComparison; locale: AppLocale }) {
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
      <ScrollRegion label={pick(test.name, locale)}>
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
          {[comparison, ...comparison.others].map((group) => (
            <tbody key={group.entries[0].athleteId}>
              {comparison.others.length > 0 && (
                <tr className="border-b border-line">
                  <th colSpan={4} scope="rowgroup" className="label-tag px-3 py-2 text-left font-semibold">
                    {group.method == null ? t('protocol.methodUnstated') : t(`protocol.methods.${group.method}`)}
                  </th>
                </tr>
              )}
              {group.entries.map((entry) => {
                const shown = formatMeasurement(entry.value, test.primaryUnit, locale)
                // Wer allein so gemessen hat, hat keinen Rang und keinen Anteil am Besten.
                const alone = comparison.others.length > 0 && group.entries.length < 2
                return (
                  <tr key={entry.athleteId} className="border-b border-line/60">
                    <td className="px-3 py-2">
                      <span className="readout mr-2">{alone ? '—' : entry.rank}</span>
                      {nameOf(entry.athleteId)}
                    </td>
                    <td className="readout px-3 py-2">
                      {shown.value}
                      {shown.unit ? ` ${shown.unit}` : ''}
                    </td>
                    <td className="px-3 py-2">
                      {alone ? (
                        <span className="text-[12px] text-ink-muted">—</span>
                      ) : (
                        <>
                          <span
                            className="coverage-bar mr-2 align-middle"
                            style={{ '--coverage': `${entry.shareOfBest}%` } as React.CSSProperties}
                            aria-hidden
                          />
                          <span className="readout text-[12px]">{entry.shareOfBest}</span>
                        </>
                      )}
                    </td>
                    <td className="px-3 py-2 text-ink-secondary">
                      {formatDate(entry.performedAt, locale)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          ))}
        </table>
      </ScrollRegion>
      {comparison.gaps.length > 0 && (
        <div className="border-t border-line px-4 py-3">
          <span className="label-tag">{t('compare.gapsTitle')}</span>
          <ul className="mt-1 space-y-1 text-[12px] text-ink-secondary">
            {comparison.gaps.map((gap) => (
              <li key={gap}>{t(`compare.gaps.${gap}`, { days: comparison.spreadDays })}</li>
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
