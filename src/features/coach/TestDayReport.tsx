import { PersonNames } from './PersonName'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Printer } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredTestDay } from '@/lib/store/localStore'
import { getTest } from '@/data/testCatalog'
import { groupStats } from '@/domain/groupStats'
import { ExclusionLines } from '@/features/shared/ExclusionLines'
import { progressOf, stationState } from '@/domain/testDay'
import { formatDate, formatNumber } from '@/lib/format'
import { pick } from '@/i18n/pick'
import { ScrollRegion } from '@/components/ui/ScrollRegion'
import { useAthleteNames } from './useAthleteNames'
import { RosterFilter, useSportName } from './RosterFilter'
import { useRosterFilter } from './useRosterFilter'

/**
 * Das Blatt zu einem Testtag. Nenner je Station sind die Anwesenden ohne die
 * Ausgelassenen; Abwesende und Ausgelassene stehen getrennt und namentlich da,
 * damit eine kleine Zahl nicht wie eine vollständige Gruppe aussieht.
 */
export function TestDayReport({ day }: { day: StoredTestDay }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { athletes } = useAppData()
  const nameOf = useAthleteNames()

  const invited = [...day.athleteIds, ...day.absentIds].flatMap((id) => athletes.find((a) => a.id === id) ?? [])
  const filter = useRosterFilter(invited, nameOf)
  const sportName = useSportName()
  const inFilter = new Set(filter.filtered.map((a) => a.id))
  const present = filter.filtered.filter((a) => day.athleteIds.includes(a.id))
  const absent = filter.filtered.filter((a) => day.absentIds.includes(a.id))
  // Stationszahlen gelten für dieselbe Auswahl wie die Namen.
  const shownDay = filter.active ? { ...day, athleteIds: day.athleteIds.filter((id) => inFilter.has(id)) } : day
  const names = (list: { id: string }[]) => <PersonNames names={list.map((a) => nameOf(a.id))} />
  const num = (v: number | null) => (v == null ? '—' : formatNumber(v, locale, 2))

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="no-print mb-3 -ml-2">
        <Link to={`/trainer/testtag/${day.id}`}>
          <ArrowLeft size={14} aria-hidden />
          {t('testDay.title')}
        </Link>
      </Button>
      <ScreenHeader
        eyebrow={formatDate(day.plannedOn, locale)}
        title={day.title || t('testDay.title')}
        intro={t('testDay.reportIntro')}
        action={
          <Button variant="primary" onClick={() => window.print()} className="no-print">
            <Printer size={14} aria-hidden />
            {t('compare.group.print')}
          </Button>
        }
      />

      <RosterFilter filter={filter} className="mb-4" />
      {/* Ein gedrucktes Teilblatt muss sagen, dass es eines ist. */}
      {filter.active && (
        <p className="mb-3 text-[13px] text-ink-secondary" data-testid="report-selection">
          {[filter.sport && sportName(filter.sport), filter.query.trim()].filter(Boolean).join(' · ')} · {t('coach.filter.shown', { shown: filter.filtered.length, total: filter.total })}
        </p>
      )}

      <Panel className="mb-4">
        <PanelHeader title={t('testDay.attendance')} />
        <div className="space-y-1 px-4 py-3 text-[13px]" data-testid="report-attendance">
          <p>{t('testDay.presentCount', { count: present.length })}</p>
          <p className="text-ink-secondary">
            {t('testDay.absentCount', { count: absent.length })}
            {absent.length > 0 && <>: {names(absent)}</>}
          </p>
        </div>
      </Panel>

      <Panel>
        <PanelHeader title={t('testDay.stations')} note={t('testDay.reportHint')} />
        <ScrollRegion label={t('testDay.stations')}>
          {/* Schmal stehen Station, Namen und Werte untereinander statt in sieben Spalten. */}
          <table role="table" className="report-table w-full border-collapse text-[13px] max-sm:block sm:min-w-[620px]">
            <thead role="rowgroup" className="max-sm:sr-only">
              <tr role="row" className="border-b border-line text-left">
                {['testDay.stations', 'testDay.progress', 'testDay.skippedState', 'testDay.openState', 'group.median', 'group.best', 'group.worst'].map((key) => (
                  <th key={key} role="columnheader" scope="col" className="label-tag px-3 py-2 font-semibold">{t(key)}</th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup" className="max-sm:block">
              {progressOf(shownDay, athletes).map((station) => {
                const test = getTest(station.slug)
                const by = (state: string) => present.filter((a) => stationState(day, a, station.slug) === state)
                const skipped = by('skipped')
                const open = by('open')
                const stats = groupStats(present.filter((a) => !skipped.includes(a)), station.slug, day.plannedOn)
                return (
                  <tr key={station.slug} role="row" className="border-b border-line/60 align-top max-sm:grid max-sm:grid-cols-[repeat(auto-fit,minmax(min(100%,5rem),1fr))] max-sm:px-2.5 max-sm:py-2" data-testid={`report-station-${station.slug}`}>
                    <th role="rowheader" scope="row" className="px-3 py-2 text-left font-medium max-sm:col-span-full max-sm:border-0! max-sm:px-0! max-sm:text-[15px]! max-sm:font-bold! max-sm:text-ink!">
                      {pick(test?.name, locale) ?? station.slug}
                      {test && <span className="text-ink-muted"> · {test.primaryUnit}</span>}
                    </th>
                    <td role="cell" className="readout px-3 py-2 max-sm:border-0! max-sm:p-0! max-sm:py-1! max-sm:col-span-full!"><Label>{t('testDay.progress')}</Label>{t('testDay.progressOf', { measured: station.measured, planned: station.planned })}</td>
                    <td role="cell" className="px-3 py-2 [overflow-wrap:anywhere] max-sm:border-0! max-sm:p-0! max-sm:py-1! max-sm:col-span-full!"><Label>{t('testDay.skippedState')}</Label>{skipped.length === 0 ? '—' : <>{skipped.length}: {names(skipped)}</>}</td>
                    <td role="cell" className="px-3 py-2 [overflow-wrap:anywhere] max-sm:border-0! max-sm:p-0! max-sm:py-1! max-sm:col-span-full!"><Label>{t('testDay.openState')}</Label>{open.length === 0 ? '—' : <>{open.length}: {names(open)}</>}</td>
                    <td role="cell" className="readout px-3 py-2 max-sm:border-0! max-sm:p-0! max-sm:py-1!">
                      <Label>{t('group.median')}</Label>
                      {num(stats.median)}
                      {stats.measured > 0 && <span className="block font-sans text-[12px] print:text-[10px] font-normal text-ink-muted">{t('exclusion.used', { count: stats.measured })}</span>}
                      <ExclusionLines excluded={stats.excluded} reasons={['noValue', 'incomparable', 'outdated']} />
                      {stats.rounds != null && (
                        <span className="block font-sans text-[11px] font-normal text-ink-muted">{t('group.forRounds', { count: stats.rounds })}</span>
                      )}
                      {stats.otherMethod > 0 && (
                        <span className="block font-sans text-[11px] font-normal text-ink-muted">{t(station.slug === 'combat_rounds' ? 'group.otherRounds' : 'group.otherMethod')}: {stats.otherMethod}</span>
                      )}
                      {stats.noDistance && <span className="block font-sans text-[11px] font-normal text-ink-muted">{t('compare.gaps.no_distance')}</span>}
                    </td>
                    <td role="cell" className="readout px-3 py-2 max-sm:border-0! max-sm:p-0! max-sm:py-1!"><Label>{t('group.best')}</Label>{num(stats.best)}</td>
                    <td role="cell" className="readout px-3 py-2 max-sm:border-0! max-sm:p-0! max-sm:py-1!"><Label>{t('group.worst')}</Label>{num(stats.worst)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </ScrollRegion>
      </Panel>
    </>
  )
}

/** Spaltenname an der Zelle, wo die Kopfzeile schmal nicht sichtbar ist. */
function Label({ children }: { children: string }) {
  return <span aria-hidden className="label-tag block font-sans sm:hidden">{children}</span>
}
