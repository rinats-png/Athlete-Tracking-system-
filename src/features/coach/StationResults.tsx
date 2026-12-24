import { resultDay } from '@/domain/diary'
import { useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredAthlete, StoredTestDay } from '@/lib/store/localStore'
import { stationState, withSkipped } from '@/domain/testDay'
import { formatResultValue } from '@/lib/resultView'
import { OutdatedMark } from '@/features/shared/OutdatedMark'
import { useAthleteNames } from './useAthleteNames'
import { RosterFilter, ShowMore } from './RosterFilter'
import { useRosterFilter } from './useRosterFilter'
import { savedOnly } from './savedOnly'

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
}: {
  athletes: StoredAthlete[]
  testSlug: string
  /** YYYY-MM-DD */
  day: string
  testDay?: StoredTestDay
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const navigate = useNavigate()
  const { switchAthlete, saveTestDay, unsavedResults } = useAppData()
  const nameOf = useAthleteNames()
  const id = useId()
  const filter = useRosterFilter(athletes, nameOf)
  const [limit, setLimit] = useState(30)

  const open = (athleteId: string, resultId: string) => {
    switchAthlete(athleteId)
    navigate(`/ergebnis/${resultId}`)
  }

  return (
    <>
    <RosterFilter filter={filter} className="mt-2" />
    <ul className="divide-y divide-line border-t border-line" data-testid={`station-results-${testSlug}`}>
      {filter.filtered.slice(0, limit).map((athlete) => {
        const results = athlete.results.filter((r) => r.testSlug === testSlug && resultDay(r.performedAt) === day)
        const saved = results.filter((r) => !unsavedResults.has(r.id))
        const state = testDay ? stationState(testDay, savedOnly([athlete], unsavedResults)[0], testSlug) : saved.length ? 'measured' : 'open'
        const nameId = `${id}-${athlete.id}`
        return (
          <li key={athlete.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
            <span id={nameId} className="min-w-0 flex-1 basis-32 [overflow-wrap:anywhere] text-[14px]">{nameOf(athlete.id)}</span>
            {results.map((result) => (
              <span key={result.id} className="flex items-center gap-2">
                <span className="readout text-[14px]">{formatResultValue(result, locale)}<OutdatedMark result={result} /></span>
                {unsavedResults.has(result.id) && <span className="text-[13px] text-critical">{t('testDay.unsavedState')}</span>}
                <Button variant="outline" size="sm" aria-describedby={nameId} onClick={() => open(athlete.id, result.id)}>
                  {t('testDay.correct')}
                </Button>
              </span>
            ))}
            {state !== 'measured' && results.length === 0 && (
              <span className="text-[13px] text-ink-muted">{t(state === 'skipped' ? 'testDay.skippedState' : 'testDay.openState')}</span>
            )}
            {testDay && state !== 'measured' && results.length === 0 && (
              <Button variant="ghost" size="sm" aria-describedby={nameId} onClick={() => saveTestDay(withSkipped(testDay, athlete.id, testSlug, state !== 'skipped'))}>
                {t(state === 'skipped' ? 'testDay.unskip' : 'testDay.skip')}
              </Button>
            )}
          </li>
        )
      })}
    </ul>
    <ShowMore rest={filter.filtered.length - limit} onMore={() => setLimit((n) => n + 30)} />
    </>
  )
}
