import { PersonName } from './PersonName'
import { useAthleteNames } from './useAthleteNames'
import { CheckedNumberInput } from '@/components/ui/CheckedNumberInput'
import { teamRoster } from '@/domain/athleteName'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Plus, X } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { RowThumb } from '@/components/ui/Row'
import { PhotoCard } from '@/components/ui/PhotoCard'
import { testThumbImage } from '@/data/testImages'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { newId } from '@/lib/store/localStore'
import { TEST_BATTERIES } from '@/data/testBatteries'
import { getTest, TEST_CATALOG } from '@/data/testCatalog'
import { MAX_PARTICIPANTS, runPlan } from '@/domain/testDay'
import { formatDate } from '@/lib/format'
import { pick } from '@/i18n/pick'
import { isDay } from '@/domain/inputValidation'
import { localDay } from '@/domain/diary'
import { RosterFilter } from './RosterFilter'
import { useRosterFilter } from './useRosterFilter'

/**
 * Testtage anlegen und wiederfinden.
 *
 * DER GRUND, WARUM ES DIESEN BILDSCHIRM GIBT: der schwierigste Teil eines
 * Testtags ist nicht das Messen, sondern die Organisation davor — fünfzehn
 * Leute, fünf Stationen, zwei Stunden Hallenzeit. Wer das auf Papier plant,
 * pflegt danach zwei Wahrheiten.
 */
export function TestDayScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { role, athletes, testDays, saveTestDay } = useAppData()

  const roster = useMemo(() => teamRoster(athletes), [athletes])
  const nameOf = useAthleteNames()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [plannedOn, setPlannedOn] = useState(() => localDay())
  const [batterySlug, setBatterySlug] = useState('')
  const [picked, setPicked] = useState<string[]>(() => roster.map((a) => a.id))
  const filter = useRosterFilter(roster, nameOf)
  const [stationMinutes, setStationMinutes] = useState<number | null>(20)
  const [startTime, setStartTime] = useState('')
  const [breakMinutes, setBreakMinutes] = useState<number | null>(0)

  // Ohne Batterie werden die Stationen einzeln gewählt.
  const [own, setOwn] = useState<string[]>([])
  const battery = TEST_BATTERIES.find((b) => b.slug === batterySlug) ?? null
  const stations = battery?.testSlugs ?? own
  // Mehr nimmt der Speicher nicht an: ein grösserer Testtag ginge beim nächsten Laden verloren.
  const tooMany = picked.length > MAX_PARTICIPANTS
  // Dieselben Grenzen wie im Speicher (schema.ts): sonst fehlt der Testtag nach dem Neuladen.
  const rangeProblem = (value: number | null, min: number, max: number) =>
    value == null ? t('validation.required') : !Number.isInteger(value) ? t('validation.integer') : value < min ? t('validation.min', { min, unit: 'min' }) : value > max ? t('validation.max', { max, unit: 'min' }) : null
  const stationProblem = rangeProblem(stationMinutes, 5, 120)
  const breakProblem = rangeProblem(breakMinutes, 0, 60)
  const canCreate = stations.length > 0 && stations.length <= 20 && picked.length > 0 && !tooMany && isDay(plannedOn) && !stationProblem && !breakProblem

  const create = () => {
    if (!canCreate || stationMinutes == null || breakMinutes == null) return
    const id = newId()
    saveTestDay({
      id,
      title: title.trim(),
      plannedOn,
      batterySlug: battery?.slug ?? null,
      testSlugs: stations,
      athleteIds: picked,
      absentIds: [],
      skipped: [],
      stationMinutes,
      startTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) ? startTime : null,
      breakMinutes,
      conditions: { surface: '', temperatureC: null, equipment: '' },
      createdAt: new Date().toISOString(),
      completedAt: null,
    })
    setOpen(false)
    setTitle('')
    setOwn([])
  }

  if (role !== 'coach') {
    return (
      <>
        <BackLink />
        <EmptyState title={t('testDay.plural')} body={t('testDay.needCoach')} />
      </>
    )
  }

  return (
    <>
      <BackLink />
      <ScreenHeader
        eyebrow={t('coachDash.title')}
        title={t('testDay.plural')}
        intro={t('testDay.intro')}
        action={
          // Ohne Testtage trägt der Leerzustand die eine Taste.
          (testDays.length > 0 || open) && (
            <Button variant={open ? 'outline' : 'primary'} className="w-full sm:w-auto" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
              <Plus size={16} aria-hidden />
              {t('testDay.new')}
            </Button>
          )
        }
      />

      {open && (
        <Panel className="mb-4">
          <PanelHeader title={t('testDay.new')} />
          <div className="grid gap-3 px-4 py-3 sm:grid-cols-2">
            <label className="text-[13px]">
              <span className="label-tag">{t('testDay.name')}</span>
              <input
                type="text"
                value={title}
                maxLength={120}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-[14px] border border-line bg-surface px-3 text-[16px]"
              />
            </label>
            <label className="text-[13px]">
              <span className="label-tag">{t('testDay.date')}</span>
              <input
                type="date"
                value={plannedOn}
                onChange={(e) => setPlannedOn(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-[14px] border border-line bg-surface px-3 text-[16px]"
              />
              {!isDay(plannedOn) && <span role="alert" className="mt-1 block text-[12px] text-critical">{t('validation.date')}</span>}
            </label>
            <label className="text-[13px]">
              <span className="label-tag">{t('testDay.battery')}</span>
              <select
                value={batterySlug}
                onChange={(e) => setBatterySlug(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-[14px] border border-line bg-surface px-3 text-[16px]"
              >
                <option value="">{t('testDay.batteryFree')}</option>
                {TEST_BATTERIES.map((b) => (
                  <option key={b.slug} value={b.slug}>
                    {pick(b.name, locale)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[13px]">
              <span className="label-tag">{t('testDay.stationMinutes')}</span>
              <CheckedNumberInput
                whole
                report={false}
                min={5}
                max={120}
                value={stationMinutes}
                onValue={setStationMinutes}
                data-testid="testday-station-minutes"
                className="mt-1 min-h-11 w-full rounded-[14px] border border-line bg-surface px-3 text-[16px]"
              />
              {stationProblem && <span role="alert" className="mt-1 block text-[12px] text-critical">{stationProblem}</span>}
            </label>
            <label className="text-[13px]">
              <span className="label-tag">{t('testDay.startTime')}</span>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                data-testid="testday-start-time"
                className="mt-1 min-h-11 w-full rounded-[14px] border border-line bg-surface px-3 text-[16px]"
              />
            </label>
            <label className="text-[13px]">
              <span className="label-tag">{t('testDay.breakMinutes')}</span>
              <CheckedNumberInput
                whole
                report={false}
                min={0}
                max={60}
                value={breakMinutes}
                onValue={setBreakMinutes}
                data-testid="testday-break"
                className="mt-1 min-h-11 w-full rounded-[14px] border border-line bg-surface px-3 text-[16px]"
              />
              {breakProblem && <span role="alert" className="mt-1 block text-[12px] text-critical">{breakProblem}</span>}
            </label>
          </div>

          <div className="border-t border-line px-4 py-3">
            <span className="label-tag">{t('testDay.participants')}</span>
            <RosterFilter filter={filter} className="mt-2" />
            {(filter.showSearch || filter.showSport) && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setPicked(filter.filtered.map((a) => a.id))} data-testid="pick-shown">
                  {t('coach.filter.onlyShown')}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setPicked((prev) => prev.filter((id) => !filter.filtered.some((a) => a.id === id)))} data-testid="unpick-shown">
                  {t('coach.filter.removeShown')}
                </Button>
                <span role="status" className="text-[12px] text-ink-muted">{t('compare.selected', { count: picked.length })}</span>
              </div>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              {filter.filtered.map((athlete) => {
                const on = picked.includes(athlete.id)
                return (
                  <label
                    key={athlete.id}
                    className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-pill border px-3.5 text-[13px] ${on ? 'border-[var(--line-strong)]' : 'border-line text-ink-secondary'}`}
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
                    <PersonName name={nameOf(athlete.id)} />
                  </label>
                )
              })}
            </div>
          </div>

          <div className="border-t border-line px-4 py-3">
            {!battery && (
              <div className="mb-2">
                <label className="block text-[13px]">
                  <span className="label-tag">{t('testDay.addStation')}</span>
                  <select
                    value=""
                    // Der Speicher fasst 20 Stationen je Testtag (schema.ts).
                    disabled={own.length >= 20}
                    onChange={(e) => e.target.value && setOwn((list) => [...list, e.target.value])}
                    data-testid="testday-add-station"
                    className="mt-1 min-h-11 w-full border border-line bg-transparent px-3 text-[14px]"
                  >
                    <option value="">{t('group.chooseTest')}</option>
                    {TEST_CATALOG.filter((entry) => !own.includes(entry.slug)).map((entry) => (
                      <option key={entry.slug} value={entry.slug}>{pick(entry.name, locale)}</option>
                    ))}
                  </select>
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {own.map((slug) => (
                    <Button key={slug} variant="outline" size="sm" onClick={() => setOwn((list) => list.filter((s) => s !== slug))} data-testid={`testday-remove-${slug}`} aria-label={t('testDay.removeStation', { name: pick(getTest(slug)?.name, locale) ?? slug })}>
                      {pick(getTest(slug)?.shortName, locale) ?? slug}
                      <X size={14} aria-hidden />
                    </Button>
                  ))}
                </div>
              </div>
            )}
            {stations.length === 0 ? (
              <p className="text-[12px] text-ink-muted">{t('testDay.needStations')}</p>
            ) : (
              <p className="text-[12px] text-ink-secondary">
                {stations.map((slug) => pick(getTest(slug)?.shortName, locale) ?? slug).join(' · ')}
              </p>
            )}
            {picked.length === 0 && (
              <p className="mt-1 text-[12px] text-ink-muted">{t('testDay.needParticipants')}</p>
            )}
            {tooMany && (
              <p role="alert" className="mt-1 text-[12px] text-critical">{t('testDay.tooMany', { max: MAX_PARTICIPANTS })}</p>
            )}
            <Button variant="primary" className="mt-3" disabled={!canCreate} onClick={create}>
              {t('testDay.create')}
            </Button>
          </div>
        </Panel>
      )}

      {testDays.length === 0 ? (
        !open && (
          <div className="mx-auto w-full max-w-[720px]">
            <PhotoCard image={testThumbImage('repeated_sprint_bike')} className="min-h-[200px] justify-end gap-1 p-5">
              <h2 className="text-[26px] leading-tight font-bold tracking-[-0.03em] hyphens-auto [overflow-wrap:anywhere]">{t('testDay.emptyTitle')}</h2>
              <p className="text-[14px] leading-snug opacity-85">{t('testDay.none')}</p>
              <button type="button" onClick={() => setOpen(true)} className="k-action mt-2 inline-flex min-h-12 w-fit items-center gap-2 rounded-pill px-6 text-[15px] font-bold">
                <Plus size={16} aria-hidden />
                {t('testDay.new')}
              </button>
            </PhotoCard>
            <h2 className="section-title mt-4 mb-2">{t('testDay.steps.title')}</h2>
            <p className="mb-2 text-[13px] leading-snug text-ink-secondary">{t('testDay.intro')}</p>
            <ol className="panel divide-y divide-line px-4">
              {(['day', 'people', 'stations'] as const).map((step, n) => (
                <li key={step} className="flex min-h-14 items-center gap-3 py-3">
                  <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-accent-quiet text-[15px] font-bold text-accent-text tabular-nums">{n + 1}</span>
                  <span className="min-w-0 text-[16px] font-semibold hyphens-auto [overflow-wrap:anywhere]">{t(`testDay.steps.${step}`)}</span>
                </li>
              ))}
            </ol>
          </div>
        )
      ) : (
          <ul className="divide-y divide-line border-b border-line">
            {[...testDays]
              .sort((a, b) => b.plannedOn.localeCompare(a.plannedOn))
              .map((day) => {
                const plan = runPlan(day)
                return (
                  <li key={day.id} className="flex items-center justify-between gap-3 py-3">
                    <RowThumb image={testThumbImage(day.testSlugs[0])} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[16px] leading-snug font-semibold [overflow-wrap:anywhere]">
                        {day.title || formatDate(day.plannedOn, locale)}
                      </p>
                      <p className="mt-0.5 text-[13px] leading-snug text-ink-secondary">
                        {formatDate(day.plannedOn, locale)} ·{' '}
                        {t('testDay.stations')}: {plan.stations.length} ·{' '}
                        {t('testDay.participants')}: {day.athleteIds.filter((id) => athletes.some((a) => a.id === id)).length}
                        {day.completedAt
                          ? ` · ${t('testDay.completed', { date: formatDate(day.completedAt, locale) })}`
                          : ''}
                      </p>
                    </div>
                    <Button asChild variant="outline" size="sm">
                      <Link to={`/trainer/testtag/${day.id}`}>{t('testDay.open')}</Link>
                    </Button>
                  </li>
                )
              })}
          </ul>
      )}
    </>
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
