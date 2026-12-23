import { PersonName } from './PersonName'
import { resultDay } from '@/domain/diary'
import { useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredAthlete, StoredTestDay } from '@/lib/store/localStore'
import { stationState, withAttendance, withSkipped } from '@/domain/testDay'
import { formatResultValue } from '@/lib/resultView'
import { OutdatedMark } from '@/features/shared/OutdatedMark'
import { cn } from '@/lib/utils'
import { useAthleteNames } from './useAthleteNames'
import { RosterFilter, ShowMore } from './RosterFilter'
import { useRosterFilter } from './useRosterFilter'
import { useDraftGuard } from './draftGuard'
import { hasUnsaved, savedOnly } from './savedOnly'

const ACTION = 'min-h-11 min-w-11 rounded-pill px-1 text-left text-[14px] leading-tight font-semibold text-accent-text hover:underline underline-offset-4 disabled:opacity-40'
const CHIP = {
  saved: 'bg-[var(--k-tone-ok)] text-[color:var(--k-tone-ok-ink)]',
  open: 'bg-[var(--k-tone-note)] text-[color:var(--k-tone-note-ink)]',
  skipped: 'bg-surface-sunken text-ink-secondary',
  absent: 'bg-surface-sunken text-ink-secondary',
}
// Schmal: Name und Wert oben, Status und Aktionen in einer Zeile darunter. Ab 40 rem (Container)
// eine Tabelle; die Zeilen übernehmen die Spalten (subgrid), damit sie untereinander stehen.
const TABLE = '@[40rem]:grid @[40rem]:grid-cols-[minmax(0,1fr)_minmax(4rem,max-content)_max-content_auto] @[40rem]:gap-x-3'
const ROW = '@[40rem]:col-span-full @[40rem]:grid-cols-subgrid'

/**
 * Was an einer Station gemessen wurde, Person für Person — mit dem Weg zur
 * Korrektur. Korrigiert wird im Ergebnisbildschirm der Person; dafür wird sie
 * zur aktiven. Am Testtag lässt sich die Station hier auch auslassen.
 */
export function StationResults({
  athletes,
  testSlug,
  day,
  testDay,
  selectedId,
  onEnter,
  onDiscard,
}: {
  athletes: StoredAthlete[]
  testSlug: string
  /** YYYY-MM-DD */
  day: string
  testDay?: StoredTestDay
  selectedId?: string | null
  /** Offene Person zur Eingabe wählen (nur dort, wo es eine Eingabekarte gibt). */
  onEnter?: (athleteId: string) => void
  /** Der Entwurf dieser Person wurde nach Rückfrage verworfen. */
  onDiscard?: (athleteId: string) => void
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const navigate = useNavigate()
  const { switchAthlete, saveTestDay, unsavedResults } = useAppData()
  const confirmDraftLoss = useDraftGuard()
  const nameOf = useAthleteNames()
  const id = useId()
  const filter = useRosterFilter(athletes, nameOf)
  const [limit, setLimit] = useState(30)
  const open = (athleteId: string, resultId: string) => {
    switchAthlete(athleteId)
    navigate(`/ergebnis/${resultId}`)
  }

  return (
    <div className="@container">
      <RosterFilter filter={filter} className="mt-2" />
      <div className={cn('mt-2', TABLE)}>
        <div aria-hidden className={cn('hidden border-b border-line px-3 pb-2 text-[12px] font-bold tracking-[0.04em] text-ink-muted uppercase @[40rem]:grid', ROW)}>
          <span>{t('testDay.colPerson')}</span>
          <span>{t('testDay.colValue')}</span>
          <span>{t('testDay.colStatus')}</span>
        </div>
        <ul className={cn('divide-y divide-line @[40rem]:grid', ROW)} data-testid={`station-results-${testSlug}`}>
          {filter.filtered.slice(0, limit).map((athlete) => {
            const results = athlete.results.filter((r) => r.testSlug === testSlug && resultDay(r.performedAt) === day)
            const absent = !!testDay?.absentIds.includes(athlete.id)
            const unsaved = hasUnsaved(athlete, testSlug, day, unsavedResults)
            const kept = savedOnly([athlete], unsavedResults)[0]
            const state = absent ? 'absent' : testDay ? stationState(testDay, kept, testSlug) : results.length && !unsaved ? 'measured' : 'open'
            const nameId = `${id}-${athlete.id}`
            return (
              // Rundung innen: am Listeneintrag bögen sich die Trennlinien mit.
              <li key={athlete.id} className={cn('grid py-0.5', ROW)}>
                <div className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 rounded-[14px] px-3 py-2', ROW, selectedId === athlete.id && 'bg-accent-quiet')}>
                  <span id={nameId} className="min-w-0 text-[15px] font-semibold [overflow-wrap:anywhere]"><PersonName name={nameOf(athlete.id)} /></span>
                  <span className="readout flex flex-col items-end text-[15px] @[40rem]:items-start">
                    {results.length === 0 ? <span className="text-ink-muted">—</span> : results.map((result) => (
                      <span key={result.id}>{formatResultValue(result, locale)}<OutdatedMark result={result} /></span>
                    ))}
                  </span>
                  <span className="col-span-2 flex flex-wrap items-center justify-between gap-x-3 @[40rem]:contents">
                    <span>
                      <span className={cn('inline-block rounded-pill px-3 py-1 text-[12px] font-semibold', CHIP[unsaved ? 'absent' : state === 'measured' ? 'saved' : state])}>
                        {t(unsaved ? 'testDay.unsavedState' : state === 'measured' ? 'testDay.savedState' : state === 'skipped' ? 'testDay.skippedState' : state === 'absent' ? 'testDay.absent' : 'testDay.openState')}
                      </span>
                    </span>
                    <span className="ml-auto flex flex-wrap items-center justify-end gap-x-3 @[40rem]:ml-0 @[40rem]:justify-start">
                      {results.map((result) => (
                        <button key={result.id} type="button" className={ACTION} aria-describedby={nameId} onClick={() => open(athlete.id, result.id)}>
                          {t('testDay.correct')}
                        </button>
                      ))}
                      {onEnter && state === 'open' && (
                        <button type="button" className={ACTION} aria-describedby={nameId} aria-pressed={selectedId === athlete.id} onClick={() => onEnter(athlete.id)}>
                          {t('testDay.enter')}
                        </button>
                      )}
                      {testDay && state === 'absent' && (
                        <button type="button" className={ACTION} aria-describedby={nameId} onClick={() => saveTestDay(withAttendance(testDay, athlete.id, 'present'))}>
                          {t('testDay.change')}
                        </button>
                      )}
                      {testDay && (state === 'open' || state === 'skipped') && (
                        <button type="button" className={cn(ACTION, 'font-medium text-ink-secondary')} aria-describedby={nameId} onClick={() => {
                          if (state !== 'skipped') {
                            if (!confirmDraftLoss(day, [testSlug], athlete.id, testDay.id)) return
                            onDiscard?.(athlete.id)
                          }
                          saveTestDay(withSkipped(testDay, athlete.id, testSlug, state !== 'skipped'))
                        }}>
                          {t(state === 'skipped' ? 'testDay.unskip' : 'testDay.skip')}
                        </button>
                      )}
                    </span>
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
      <ShowMore rest={filter.filtered.length - limit} onMore={() => setLimit((n) => n + 30)} />
    </div>
  )
}
