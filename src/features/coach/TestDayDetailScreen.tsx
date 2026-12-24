import { useAthleteNames } from './useAthleteNames'
import { teamRoster } from '@/domain/athleteName'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Check, Printer } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { CheckedNumberInput } from '@/components/ui/CheckedNumberInput'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { getTest } from '@/data/testCatalog'
import { attendanceOf, isComplete, MAX_PARTICIPANTS, progressOf, roundWindow, runPlan, stationForGroup, withAttendance } from '@/domain/testDay'
import { ScrollRegion } from '@/components/ui/ScrollRegion'
import { RosterFilter, ShowMore } from './RosterFilter'
import { useRosterFilter } from './useRosterFilter'
import { StationResults } from './StationResults'
import { savedOnly } from './savedOnly'
import { kioskSupported, doneOnDay } from '@/domain/kiosk'
import { heatSensitive, needsEffortConfirmation } from '@/features/tests/preparation'
import { procedureFor } from '@/data/testProcedure'
import { formatDate } from '@/lib/format'
import type { AppLocale } from '@/types/domain'
import type { StoredTestDay } from '@/lib/store/localStore'
import { pick } from '@/i18n/pick'

/** Ab so vielen Personen je Gruppe zeigt der Laufplan die Zahl statt aller Namen. */
const NAMES_OPEN = 8
/** Anwesenheit je Seite. */
const PAGE = 60

/**
 * Ein Testtag in der Durchführung.
 *
 * Drei Dinge, in der Reihenfolge, in der sie gebraucht werden: der Laufplan
 * (wer steht wann wo), die Stationsblätter fürs Klemmbrett, und je Station
 * der Weg in die Erfassung.
 *
 * Die Stationsblätter tragen die Durchführungsvorschrift mit — an der
 * Station steht oft nicht der, der den Test ausgesucht hat, und «drei
 * Versuche mit voller Pause» entscheidet darüber, ob am Ende Schnelligkeit
 * oder Ermüdung gemessen wurde.
 */
export function TestDayDetailScreen() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const locale = useLocale()
  const { role, athletes, testDays, saveTestDay, deleteTestDay, unsavedResults } = useAppData()

  const day = testDays.find((d) => d.id === id) ?? null
  // Wer inzwischen gelöscht wurde, steht sonst als «ohne Namen» im Laufplan.
  const plan = useMemo(() => {
    if (!day) return null
    const known = new Set(athletes.map((a) => a.id))
    return runPlan({ ...day, athleteIds: day.athleteIds.filter((id) => known.has(id)) })
  }, [day, athletes])
  const saved = useMemo(() => savedOnly(athletes, unsavedResults), [athletes, unsavedResults])
  const progress = useMemo(() => (day ? progressOf(day, saved) : []), [day, saved])

  const nameOf = useAthleteNames()
  const [openStation, setOpenStation] = useState<string | null>(null)

  // Team plus alle, die schon eingetragen sind (auch inzwischen Archivierte).
  const invitable = athletes.filter((a) => day?.athleteIds.includes(a.id) || day?.absentIds.includes(a.id) || teamRoster([a]).length > 0)
  const present = invitable.filter((a) => day?.athleteIds.includes(a.id))
  const absentCount = invitable.filter((a) => day?.absentIds.includes(a.id)).length
  const filter = useRosterFilter(invitable, nameOf)
  const [limit, setLimit] = useState(PAGE)
  const [showNames, setShowNames] = useState(false)

  if (role !== 'coach' || !day || !plan) {
    return (
      <>
        <BackLink />
        <EmptyState title={t('testDay.title')} body={t('testDay.notFound')} />
      </>
    )
  }

  return (
    <>
      <div className="no-print">
        <BackLink />
      </div>
      <ScreenHeader
        eyebrow={formatDate(day.plannedOn, locale)}
        title={day.title || t('testDay.title')}
        intro={t('testDay.duration', { minutes: plan.totalMinutes })}
        action={
          <Button variant="primary" className="no-print" onClick={() => window.print()}>
            <Printer size={14} aria-hidden />
            {t('testDay.sheets')}
          </Button>
        }
      />

      {/* --- Laufplan ------------------------------------------------- */}
      <Panel className="mb-4">
        <PanelHeader title={t('testDay.plan')} note={t('testDay.planHint')} />
        {plan.groups.some((g) => g.length > NAMES_OPEN) && (
          <div className="no-print px-3 py-2">
            <Button variant="ghost" size="sm" aria-expanded={showNames} onClick={() => setShowNames((v) => !v)} data-testid="plan-names">
              {t(showNames ? 'coach.filter.hideNames' : 'coach.filter.showNames')}
            </Button>
          </div>
        )}
        <ScrollRegion label={t('testDay.plan')}>
          <table className="w-full min-w-[520px] border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-line text-left">
                <th className="label-tag px-3 py-2 font-semibold">{t('testDay.round')}</th>
                {plan.groups.map((group, i) => (
                  <th key={i} className="label-tag px-3 py-2 font-semibold">
                    {t('testDay.group', { n: i + 1 })}
                    {group.length > NAMES_OPEN && !showNames && (
                      <span className="no-print mt-0.5 block text-[11px] font-normal text-ink-muted">{t('coach.filter.people', { count: group.length })}</span>
                    )}
                    {/* Im Druck stehen die Namen immer: das Blatt sagt, wer wo anfängt. */}
                    <span className={`mt-0.5 text-[11px] font-normal text-ink-muted ${group.length > NAMES_OPEN && !showNames ? 'hidden print:block' : 'block'}`}>
                      {group.map(nameOf).join(', ') || '—'}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {plan.stations.map((_, roundIndex) => {
                const round = roundIndex + 1
                return (
                  <tr key={round} className="border-b border-line/60">
                    <td className="px-3 py-2">
                      <span className="readout">{round}</span>
                      <span className="ml-2 text-[11px] text-ink-muted" data-testid={`round-window-${round}`}>
                        {(() => {
                          const w = roundWindow(day, round)
                          return w ? t('testDay.window', { start: w.start, end: w.end }) : t('testDay.fromMinute', { minutes: roundIndex * (day.stationMinutes + (day.breakMinutes ?? 0)) })
                        })()}
                      </span>
                    </td>
                    {plan.groups.map((_, groupIndex) => {
                      const station = stationForGroup(plan, groupIndex + 1, round)
                      return (
                        <td key={groupIndex} className="px-3 py-2">
                          {station ? pick(getTest(station.slug)?.shortName, locale) ?? station.slug : '—'}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </ScrollRegion>
      </Panel>

      {/* --- Bedingungen des Tages ------------------------------------- */}
      <Panel className="mb-4 no-print">
        <PanelHeader title={t('testDay.conditions')} note={t('testDay.conditionsHint')} />
        <div className="grid gap-3 px-4 py-3 sm:grid-cols-3">
          <label className="text-[13px]">
            <span className="label-tag">{t('testDay.surface')}</span>
            <input
              type="text"
              value={day.conditions.surface}
              onChange={(e) =>
                saveTestDay({ ...day, conditions: { ...day.conditions, surface: e.target.value } })
              }
              className="mt-1 min-h-11 w-full border border-line bg-transparent px-3 text-[14px]"
            />
          </label>
          <label className="text-[13px]">
            <span className="label-tag">{t('testDay.temperature')}</span>
            <CheckedNumberInput
              strict
              unit="°C"
              min={-30}
              max={55}
              value={day.conditions.temperatureC}
              onValue={(temperatureC) =>
                saveTestDay({
                  ...day,
                  conditions: {
                    ...day.conditions,
                    temperatureC,
                  },
                })
              }
              className="mt-1 min-h-11 w-full border border-line bg-transparent px-3 text-[14px]"
            />
          </label>
          <label className="text-[13px]">
            <span className="label-tag">{t('testDay.equipmentField')}</span>
            <input
              type="text"
              value={day.conditions.equipment}
              onChange={(e) =>
                saveTestDay({ ...day, conditions: { ...day.conditions, equipment: e.target.value } })
              }
              className="mt-1 min-h-11 w-full border border-line bg-transparent px-3 text-[14px]"
            />
          </label>
        </div>
        <p className="border-t border-line px-4 py-2 text-[12px] text-ink-muted">
          {day.conditions.surface || day.conditions.equipment || day.conditions.temperatureC != null
            ? t('testDay.conditionsApplied')
            : t('testDay.conditionsMissing')}
        </p>
      </Panel>

      {/* --- Wer mitmacht ---------------------------------------------- */}
      <Panel className="mb-4 no-print">
        <PanelHeader title={t('testDay.attendance')} note={t('testDay.attendanceHint')} />
        <div className="px-4 py-3">
          <p className="text-[13px] text-ink-secondary">
            <span data-testid="testday-present">{t('testDay.presentOf', { present: present.length, total: invitable.length })}</span>
            {absentCount > 0 && <span data-testid="testday-absent"> · {t('testDay.absentCount', { count: absentCount })}</span>}
          </p>
          <RosterFilter filter={filter} className="mt-2" />
          <div className="mt-2 flex flex-wrap gap-2">
            {filter.filtered.slice(0, limit).map((athlete) => {
              const attendance = attendanceOf(day, athlete.id)
              const on = attendance === 'present'
              // Wer an diesem Tag schon einen Wert hat, war da.
              const measured = day.testSlugs.some((slug) => doneOnDay([athlete], slug, day.plannedOn).size > 0)
              return (
                <div key={athlete.id} className={`flex max-w-full items-stretch border ${on ? 'border-[var(--line-strong)]' : 'border-line text-ink-secondary'}`}>
                  <label className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 px-3 text-[13px]">
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={!on && day.athleteIds.length >= MAX_PARTICIPANTS}
                      onChange={() => saveTestDay(withAttendance(day, athlete.id, on ? 'out' : 'present'))}
                    />
                    <span className="min-w-0 [overflow-wrap:anywhere]">{nameOf(athlete.id)}</span>
                  </label>
                  <button
                    type="button"
                    aria-pressed={attendance === 'absent'}
                    aria-label={t('testDay.absentFor', { name: nameOf(athlete.id) })}
                    disabled={measured}
                    onClick={() => saveTestDay(withAttendance(day, athlete.id, attendance === 'absent' ? 'present' : 'absent'))}
                    className={`min-h-11 border-l border-line px-2 text-[12px] disabled:opacity-40 ${attendance === 'absent' ? 'bg-warning/15 text-ink' : ''}`}
                  >
                    {t('testDay.absent')}
                  </button>
                </div>
              )
            })}
          </div>
          <ShowMore rest={filter.filtered.length - limit} onMore={() => setLimit((n) => n + PAGE)} />
        </div>
      </Panel>

      {/* --- Stationen mit Fortschritt --------------------------------- */}
      <Panel className="mb-4 no-print">
        <PanelHeader title={t('testDay.stations')} note={t('testDay.sheetsHint')} />
        <ul className="divide-y divide-line">
          {plan.stations.map((station) => {
            const state = progress.find((p) => p.slug === station.slug)
            const done = state != null && state.planned + state.skipped > 0 && state.measured === state.planned
            const expanded = openStation === station.slug
            return (
              <li key={station.slug} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                {/* Auf dem Telefon rutschen die Knöpfe unter den Namen, statt die Zeile zu sprengen. */}
                <div className="min-w-0 flex-1 basis-48">
                  <p className="text-[14px] font-medium">
                    <span className="readout mr-2">{station.number}</span>
                    {pick(getTest(station.slug)?.name, locale) ?? station.slug}
                  </p>
                  <p className="text-[12px] text-ink-muted">
                    {t('testDay.progress')}:{' '}
                    {t('testDay.progressOf', {
                      measured: state?.measured ?? 0,
                      planned: state?.planned ?? 0,
                    })}
                    {!!state?.skipped && ` · ${t('testDay.skippedCount', { count: state.skipped })}`}
                  </p>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <Button variant="ghost" size="sm" aria-expanded={expanded} onClick={() => setOpenStation(expanded ? null : station.slug)} data-testid={`station-toggle-${station.slug}`}>
                    {t('testDay.values')}
                  </Button>
                  {kioskSupported(station.slug) && (
                    <Button asChild variant="primary" size="sm">
                      <Link to={`/trainer/kiosk?test=${station.slug}&tag=${day.plannedOn}&testtag=${day.id}`} data-testid={`kiosk-link-${station.slug}`}>
                        {t('testDay.kiosk')}
                      </Link>
                    </Button>
                  )}
                  <Button asChild variant={done ? 'ghost' : 'outline'} size="sm">
                    <Link to={`/trainer/gruppentest?test=${station.slug}&tag=${day.plannedOn}&testtag=${day.id}`}>
                      {done && <Check size={14} aria-hidden />}
                      {t('testDay.capture')}
                    </Link>
                  </Button>
                </div>
                {expanded && (
                  <div className="basis-full">
                    <StationResults athletes={present} testSlug={station.slug} day={day.plannedOn} testDay={day} />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
        <div className="border-t border-line px-4 py-3">
          <Button asChild variant="outline" size="sm">
            <Link to={`/trainer/gruppenbericht?testtag=${day.id}`} data-testid="testday-report">{t('testDay.report')}</Link>
          </Button>
        </div>
        <div className="border-t border-line px-4 py-3">
          {day.completedAt ? (
            <p className="text-[13px] text-ink-secondary">
              {t('testDay.completed', { date: formatDate(day.completedAt, locale) })}
            </p>
          ) : (
            <>
              {!isComplete(day, saved) && <p className="text-[12px] text-ink-muted">{t('testDay.incomplete')}</p>}
              <Button
                variant="primary"
                size="sm"
                className="mt-2"
                onClick={() => saveTestDay({ ...day, completedAt: new Date().toISOString() })}
              >
                {t('testDay.complete')}
              </Button>
            </>
          )}
        </div>
        <div className="border-t border-line px-4 py-3">
          <p className="text-[12px] text-ink-muted">{t('testDay.deleteHint')}</p>
          <Button
            variant="ghost"
            size="sm"
            className="mt-1 min-w-11 justify-center"
            onClick={() => deleteTestDay(day.id)}
          >
            {t('testDay.delete')}
          </Button>
        </div>
      </Panel>

      {/* --- Stationsblätter, nur im Druck ----------------------------- */}
      <div className="hidden print:block">
        {plan.stations.map((station) => (
          <StationSheet
            key={station.slug}
            day={day}
            number={station.number}
            slug={station.slug}
            names={day.athleteIds.filter((id) => athletes.some((a) => a.id === id)).map(nameOf)}
            locale={locale}
          />
        ))}
      </div>
    </>
  )
}

/**
 * Ein Blatt je Station, für das Klemmbrett.
 *
 * Mit der Durchführungsvorschrift auf dem Blatt: an der Station steht oft
 * nicht derjenige, der den Test ausgewählt hat.
 */
function StationSheet({
  day,
  number,
  slug,
  names,
  locale,
}: {
  day: StoredTestDay
  number: number
  slug: string
  names: string[]
  locale: AppLocale
}) {
  const { t } = useTranslation()
  const test = getTest(slug)
  if (!test) return null
  const { procedure } = procedureFor(test)

  return (
    <section className="break-after-page px-2 py-4" data-testid="station-sheet">
      <p className="readout text-[11px] font-medium">
        {day.title || t('testDay.title')} · {day.plannedOn}
      </p>
      <h2 className="font-display mt-1 text-[22px] font-semibold">
        {t('testDay.sheetTitle', { n: number, test: pick(test.name, locale) })}
      </h2>
      <p className="mt-1 text-[12px]">{pick(test.equipment, locale)}</p>

      <dl className="mt-3 border-t border-line pt-2 text-[11px] leading-relaxed">
        {procedure.attempts && (
          <>
            <dt className="font-semibold">{t('procedure.attempts')}</dt>
            <dd className="mb-1">{pick(procedure.attempts, locale)}</dd>
          </>
        )}
        <dt className="font-semibold">{t('procedure.valid')}</dt>
        <dd>{procedure.valid.map((v) => pick(v, locale)).join(' ')}</dd>
        <dt className="mt-1 font-semibold">{t('prep.abort')}</dt>
        <dd>{procedure.abort.map((a) => pick(a, locale)).join(' ')}</dd>
        {needsEffortConfirmation(test) && <dd className="mt-1 font-semibold">{t('prep.groupWarning')}</dd>}
        {heatSensitive(test) && <dd className="font-semibold">{t('prep.heat')}</dd>}
      </dl>
      <p className="mt-1 text-[10px]">{t('procedure.houseRule')}</p>

      <table className="mt-4 w-full border-collapse text-[12px]">
        <thead>
          <tr className="border-b border-current/60 text-left">
            <th className="py-1.5 pr-2">{t('testDay.participants')}</th>
            <th className="w-32 py-1.5 pr-2">
              {t('testDay.sheetValue')} ({test.primaryUnit})
            </th>
            <th className="py-1.5">{t('testDay.sheetNote')}</th>
          </tr>
        </thead>
        <tbody>
          {names.map((name, i) => (
            <tr key={i} className="border-b border-current/20">
              <td className="py-3 pr-2">{name}</td>
              <td className="py-3 pr-2" />
              <td className="py-3" />
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function BackLink() {
  const { t } = useTranslation()
  return (
    <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
      <Link to="/trainer/testtag">
        <ArrowLeft size={14} aria-hidden />
        {t('testDay.plural')}
      </Link>
    </Button>
  )
}
