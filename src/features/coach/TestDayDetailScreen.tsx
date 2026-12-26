import { resultDay } from '@/domain/diary'
import { formatResultValue } from '@/lib/resultView'
import { PersonName, PersonNames } from './PersonName'
import { useAthleteNames } from './useAthleteNames'
import { teamRoster } from '@/domain/athleteName'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, ArrowRight, Check, ChevronDown, Printer } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { RowThumb } from '@/components/ui/Row'
import { testThumbImage } from '@/data/testImages'
import { Button } from '@/components/ui/Button'
import { CheckedNumberInput } from '@/components/ui/CheckedNumberInput'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { getTest } from '@/data/testCatalog'
import { attendanceOf, isComplete, MAX_PARTICIPANTS, progressOf, roundWindow, runPlan, stationForGroup, stationState, withAttendance } from '@/domain/testDay'
import { ScrollRegion } from '@/components/ui/ScrollRegion'
import { RosterFilter, ShowMore } from './RosterFilter'
import { useRosterFilter } from './useRosterFilter'
import { StationResults } from './StationResults'
import { StationProgress } from './StationProgress'
import { StationEntryCard } from './StationEntryCard'
import { rawFieldsOf } from './rawFields'
import { useStationSave } from './useStationSave'
import { useDraftMeta } from './useDraftMeta'
import { draftKeyFor, readDraft, writeDraftEntry } from './groupDraft'
import { OpenElsewhere } from './OpenElsewhere'
import { LostDrafts } from './LostDrafts'
import { hasUnsaved, savedOnly } from './savedOnly'
import { MaxTestWarning } from '@/features/tests/MaxTestWarning'
import { SyncParams } from './SyncParams'
import { useDraftGuard } from './draftGuard'
import { consentStatus } from '@/domain/consent'
import { LimitNotice } from '@/features/billing/CoachPlanPanel'
import { useSportName } from './RosterFilter'
import { kioskSupported, doneOnDay } from '@/domain/kiosk'
import { heatKey, needsEffortConfirmation } from '@/features/tests/preparation'
import { procedureFor } from '@/data/testProcedure'
import { formatDate } from '@/lib/format'
import type { AppLocale } from '@/types/domain'
import type { StoredTestDay } from '@/lib/store/localStore'
import { pick } from '@/i18n/pick'

/** Ab so vielen Personen je Gruppe zeigt der Laufplan die Zahl statt aller Namen. */
const NAMES_OPEN = 8
/** Anwesenheit je Seite. */
const PAGE = 60
const STATION_LINK = 'inline-flex min-h-11 min-w-11 items-center text-[13px] font-semibold text-accent-text underline-offset-4 hover:underline'

/** Ab 1024 px stehen Bericht und Druck neben dem Titel, darunter nach der Durchführung. */
const HOLD_MS = 800
const WIDE = '(min-width: 64rem)'
const useWide = () =>
  useSyncExternalStore(
    (notify) => {
      const query = matchMedia(WIDE)
      query.addEventListener('change', notify)
      return () => query.removeEventListener('change', notify)
    },
    () => matchMedia(WIDE).matches,
  )

/**
 * Zur Eingabekarte: unter die klebende Kopfzeile rücken (`scroll-mt` an der
 * Karte) und ins Wertfeld; ist niemand mehr offen, auf den Hinweis.
 */
function focusEntry() {
  const entry = document.querySelector<HTMLElement>('[data-testid="station-entry"], [data-testid="station-entry-done"]')
  if (!entry) return
  const box = entry.getBoundingClientRect()
  if (box.top < 96 || box.bottom > innerHeight) entry.scrollIntoView({ block: 'start' })
  ;(entry.querySelector<HTMLElement>('input:not(:disabled)') ?? entry).focus({ preventScroll: true })
}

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
  const { role, athletes, testDays, saveTestDay, deleteTestDay, data, unsavedResults, discardUnsaved } = useAppData()
  const confirmDraftLoss = useDraftGuard()
  const sportName = useSportName()
  const stationSave = useStationSave()

  const day = testDays.find((d) => d.id === id) ?? null
  // Wer inzwischen gelöscht wurde, steht sonst als «ohne Namen» im Laufplan.
  const plan = useMemo(() => {
    if (!day) return null
    const known = new Set(athletes.map((a) => a.id))
    return runPlan({ ...day, athleteIds: day.athleteIds.filter((id) => known.has(id)) })
  }, [day, athletes])
  const stored = useMemo(() => savedOnly(athletes, unsavedResults), [athletes, unsavedResults])
  const progress = useMemo(() => (day ? progressOf(day, stored) : []), [day, stored])

  const nameOf = useAthleteNames()
  // Station und Person stehen in der Adresse (SyncParams).
  const [params] = useSearchParams()
  const [chosenStation, setStation] = useState<string | null>(() => params.get('station'))
  const [chosenPerson, setPerson] = useState<string | null>(() => params.get('person'))
  /** Nach dem Weiterspringen kurz nichts annehmen: ein Doppeltipp träfe schon die nächste Person. */
  const [holdUntil, setHoldUntil] = useState(0)
  const [shownOpen, setShownOpen] = useState('')
  const [saved, setSaved] = useState('')
  /** Zählt «hierher übernehmen»: die Karte liest ihren Entwurf nur beim Aufbau. */
  const [taken, setTaken] = useState(0)
  /** Aus dem Testtag genommen, während ihr Wert offen war: sie bleibt in der Karte. */
  const [kept, setKept] = useState('')
  /** Zählt Erledigtes und das Verlassen des Wertfelds: beides prüft und zeichnet neu. */
  const [checks, redraw] = useState(0)
  const navigate = useNavigate()
  const { switchAthlete } = useAppData()
  const wide = useWide()

  // Team plus alle, die schon eingetragen sind (auch inzwischen Archivierte).
  const invitable = athletes.filter((a) => day?.athleteIds.includes(a.id) || day?.absentIds.includes(a.id) || teamRoster([a]).length > 0)
  // Reihenfolge der Meldeliste, nicht die des Teams.
  const listed = (ids: string[]) => ids.flatMap((id) => athletes.find((a) => a.id === id) ?? [])
  const present = listed(day?.athleteIds ?? [])
  const absent = listed(day?.absentIds ?? [])
  const absentCount = absent.length
  const filter = useRosterFilter(invitable, nameOf)
  const [limit, setLimit] = useState(PAGE)
  const [showNames, setShowNames] = useState(false)
  // Messverfahren und Variante der gezeigten Station; der Schlüssel folgt erst nach dem Ausstieg unten.
  const known = plan?.stations.find((x) => x.slug === chosenStation)
  const [meta, setMeta] = useDraftMeta(draftKeyFor(known?.slug, day?.plannedOn, day?.id))

  // Gleicht der Entwurf dem, was (inzwischen) gesichert ist, ist er erledigt. Solange
  // das Wertfeld den Fokus hat, bleibt alles stehen: «40» kann der Weg zu «40,5» sein.
  useEffect(() => {
    const test = chosenStation ? getTest(chosenStation) : undefined
    if (!day || !test) return
    if (document.activeElement?.matches('[data-testid="station-entry"] input')) return
    const key = draftKeyFor(test.slug, day.plannedOn, day.id)
    for (const athlete of savedOnly(athletes, unsavedResults)) {
      const value = readDraft(key)[athlete.id]
      if (value == null || !athlete.results.some((r) => r.testSlug === test.slug && resultDay(r.performedAt) === day.plannedOn && r.values[test.primaryMetric] === value)) continue
      writeDraftEntry(key, athlete.id, null)
      if (athlete.id === chosenPerson) {
        setPerson(null)
        setShownOpen('')
        // Die Karte wechselt: ein schon begonnener Tipp darf nicht die nächste Person treffen.
        setHoldUntil(Date.now() + HOLD_MS)
      }
      redraw((n) => n + 1)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [athletes, unsavedResults, chosenStation, checks])

  if (role !== 'coach' || !day || !plan) {
    return (
      <>
        <BackLink />
        <EmptyState title={t('testDay.title')} body={t('testDay.notFound')} />
        {role === 'coach' && !day && <LostDrafts testDayId={id} />}
      </>
    )
  }

  const isDone = (slug: string) => {
    const p = progress.find((x) => x.slug === slug)
    return p != null && p.planned + p.skipped > 0 && p.measured === p.planned
  }
  const current = plan.stations.find((x) => x.slug === chosenStation) ?? plan.stations.find((x) => !isDone(x.slug)) ?? plan.stations[0]
  // Einmal gezeigt, bleibt die Station stehen — auch wenn dort niemand mehr offen ist.
  if (current && current.slug !== chosenStation) setStation(current.slug)
  const test = current ? getTest(current.slug) : undefined
  const counts = progress.find((p) => p.slug === current?.slug)
  // Wer gerade in der Karte steht, bleibt stehen, auch wenn inzwischen (anderes Fenster) ein Wert vorliegt.
  const stateAt = (a: (typeof athletes)[number]) => stationState(day, savedOnly([a], unsavedResults)[0], current.slug)
  // Ein angefangener Wert neben einem gesicherten bleibt sichtbar, bis bewusst entschieden ist.
  const draftKey = draftKeyFor(current?.slug, day.plannedOn, day.id)
  const drafted = (id: string) => readDraft(draftKey)[id] != null
  const openPeople = current ? present.filter((a) => stateAt(a) === 'open' || (stateAt(a) === 'measured' && (drafted(a.id) || (a.id === chosenPerson && shownOpen === `${current.slug}|${a.id}`)))) : []
  // Ohne Wahl die erste offene Person, die gemessen werden darf; Gesperrte nur, wenn sonst niemand offen ist.
  // Im anderen Fenster herausgenommen (oder abwesend gemeldet), während der Wert offen ist:
  // nicht zur nächsten Person springen.
  const removed = current && chosenPerson && !day.athleteIds.includes(chosenPerson) ? athletes.find((a) => a.id === chosenPerson) : undefined
  const held = !!removed && (kept === removed.id || drafted(removed.id))
  if (held && removed && kept !== removed.id) setKept(removed.id)
  const person = (held ? removed : undefined) ?? openPeople.find((a) => a.id === chosenPerson) ?? openPeople.find((a) => !stationSave.blocked(a)) ?? openPeople[0] ?? null
  // Festhalten, wer offen in der Karte steht (zwei Fenster: nicht unter den Fingern wegspringen).
  if (person && current && (stateAt(person) === 'open' || drafted(person.id))) {
    if (person.id !== chosenPerson) setPerson(person.id)
    if (shownOpen !== `${current.slug}|${person.id}`) setShownOpen(`${current.slug}|${person.id}`)
  }
  const existing = person
    ? savedOnly([person], unsavedResults)[0]
        .results.filter((r) => r.testSlug === current?.slug && resultDay(r.performedAt) === day.plannedOn)
        .map((r) => formatResultValue(r, locale))
        .join(' · ')
    : ''
  /** Die nächste offene, nicht gesperrte Person nach der jetzigen. */
  const nextAfter = (athleteId: string) => {
    const at = openPeople.findIndex((a) => a.id === athleteId)
    return [...openPeople.slice(at + 1), ...openPeople.slice(0, at)].find((a) => !stationSave.blocked(a))?.id ?? null
  }
  // Kennung als Brotkrumen: Organisation, gemeinsame Sportart, Termin.
  const sports = new Set(present.map((a) => a.profile.disciplineId).filter(Boolean))
  const crumbs = [data.branding.organisation, sports.size === 1 ? sportName([...sports][0]!) : '', formatDate(day.plannedOn, locale)].filter(Boolean).join(' / ')
  const label = (slug: string) => pick(getTest(slug)?.shortName, locale) ?? slug
  const choose = (slug: string) => {
    setStation(slug)
    setPerson(null)
    setSaved('')
  }

  const removeDay = () => {
    const found = day.athleteIds.flatMap((athleteId) => confirmDraftLoss.openInputs(day.plannedOn, day.testSlugs, athleteId, day.id).map((text) => `${nameOf(athleteId)} – ${text}`))
    const question = [t('testDay.deleteConfirm'), ...(found.length ? [t('testDay.deleteLoses', { values: found.join('; ') })] : [])].join(' ')
    if (!window.confirm(question)) return
    for (const athleteId of day.athleteIds) confirmDraftLoss.drop(day.plannedOn, day.testSlugs, athleteId, day.id)
    deleteTestDay(day.id)
  }

  const saveValue = (value: number) => {
    if (!test || !person) return
    const written = stationSave.save([person], test, day.plannedOn, { [person.id]: value }, day, meta.method, meta.variant)
    if (written === 0) {
      setPerson(person.id)
      setSaved('')
      return
    }
    writeDraftEntry(draftKey, person.id, null)
    setHoldUntil(Date.now() + HOLD_MS)
    setSaved(t('testDay.savedFor', { name: nameOf(person.id) }))
    setPerson(nextAfter(person.id))
    requestAnimationFrame(focusEntry)
  }

  const actions = (
    <>
      <Button asChild variant="primary" size="lg" className="no-print w-full sm:w-auto">
        <Link to={`/trainer/gruppenbericht?testtag=${day.id}`} data-testid="testday-report">
          {t('testDay.report')}
          <ArrowRight size={18} aria-hidden />
        </Link>
      </Button>
      <Button variant="ghost" className="no-print w-full sm:w-auto" onClick={() => window.print()}>
        <Printer size={14} aria-hidden />
        {t('testDay.sheets')}
      </Button>
    </>
  )

  return (
    <>
      <SyncParams values={{ station: current?.slug ?? null, person: person?.id ?? null }} />
      <div className="no-print">
        <BackLink />
      </div>
      <ScreenHeader
        eyebrow={crumbs}
        title={day.title || t('testDay.title')}
        intro={t('testDay.duration', { minutes: plan.totalMinutes })}
        action={wide ? actions : undefined}
        className="max-[359px]:mb-2"
      />

      {stationSave.limit && (
        <div className="no-print mb-4">
          <LimitNotice limit={stationSave.limit} compact />
        </div>
      )}

      {/* --- Durchführung: Eingabe zuerst (Telefon), breit zweispaltig ---- */}
      {current && test && (
        <div className="no-print mb-6 grid gap-3 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-5">
          <div className="min-w-0 lg:col-start-2 lg:row-start-1">
            {/* Sicherheitshinweis offen vor der Eingabe, wie in Gruppentest und Kiosk. */}
            <MaxTestWarning test={test} />
            {person ? (
              <div
                className="contents"
                onBlur={(e) => {
                  // Wer die Karte mit dem Wertfeld verlässt, hat fertig getippt.
                  if (e.target instanceof HTMLInputElement && !e.currentTarget.contains(e.relatedTarget)) redraw((n) => n + 1)
                }}
              >
                <StationEntryCard
                  key={`${current.slug}-${person.id}-${taken}`}
                  draftKey={draftKey}
                  athleteId={person.id}
                  name={nameOf(person.id)}
                  stationLabel={`${t('testDay.stationN', { n: current.number })} · ${label(current.slug)}`}
                  test={test}
                  locked={stationSave.blocked(person) ? consentStatus(person) : null}
                  onGrant={() => {
                    switchAthlete(person.id)
                    navigate('/profil')
                  }}
                  method={meta.method}
                  onMethod={(m) => setMeta({ ...meta, method: m })}
                  variant={meta.variant}
                  onVariant={(changed) => setMeta({ ...meta, variant: { ...meta.variant, ...changed } })}
                  onSave={saveValue}
                  onClear={() => discardUnsaved(person.id, current.slug, day.plannedOn)}
                  holdUntil={holdUntil}
                  failed={hasUnsaved(person, current.slug, day.plannedOn, unsavedResults)}
                  existing={existing}
                  groupHref={rawFieldsOf(test) ? `/trainer/gruppentest?test=${current.slug}&tag=${day.plannedOn}&testtag=${day.id}` : undefined}
                  note={day.athleteIds.includes(person.id) ? undefined : t('group.notInDay')}
                  onAbsent={!day.athleteIds.includes(person.id) || savedOnly([person], unsavedResults)[0].results.some((r) => day.testSlugs.includes(r.testSlug) && resultDay(r.performedAt) === day.plannedOn) ? undefined : () => {
                    if (Date.now() < holdUntil || !confirmDraftLoss(day.plannedOn, day.testSlugs, person.id, day.id)) return
                    setPerson(nextAfter(person.id))
                    setHoldUntil(Date.now() + HOLD_MS)
                    saveTestDay(withAttendance(day, person.id, 'absent'))
                    requestAnimationFrame(focusEntry)
                  }}
                />
              </div>
            ) : (
              <div className="deep-card scroll-mt-24 p-5 sm:p-6" tabIndex={-1} data-testid="station-entry-done">
                <p className="eyebrow">{t('testDay.stationN', { n: current.number })}</p>
                <p className="mt-2 text-[22px] leading-tight font-bold">{t(present.length === 0 ? 'testDay.noParticipants' : 'testDay.noneOpen')}</p>
              </div>
            )}
            <p role="status" className="mt-2 min-h-5 text-[13px] text-accent-text">{saved}</p>
          </div>

          <div className="flex min-w-0 flex-col gap-3 lg:col-start-1 lg:row-span-2 lg:row-start-1">
            <Panel className="p-[18px]" data-testid="station-card">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <h2 className="section-title min-w-0">{t('testDay.stationN', { n: current.number })} · {label(current.slug)}</h2>
                {plan.stations.length > 1 && (
                  <label className="relative inline-flex min-h-11 items-center gap-1.5 text-[14px] font-semibold text-accent-text focus-within:outline-3 focus-within:outline-[var(--focus)]">
                    <span aria-hidden>{t('testDay.switchStation')}</span>
                    <ChevronDown size={16} aria-hidden />
                    <select aria-label={t('testDay.switchStation')} value={current.slug} onChange={(e) => choose(e.target.value)} className="absolute inset-0 w-full cursor-pointer text-[16px] opacity-0" data-testid="station-switch">
                      {plan.stations.map((x) => (
                        <option key={x.slug} value={x.slug}>{x.number} · {label(x.slug)}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              <p className="mt-1 mb-4 text-[13px] leading-snug text-ink-secondary">
                {[pick(test.name, locale), pick(test.equipment, locale), t('coach.filter.people', { count: present.length })].join(' · ')}
              </p>
              <OpenElsewhere
                slug={current.slug}
                day={day.plannedOn}
                draftKey={draftKey}
                entries={readDraft(draftKey)}
                meta={meta}
                dayPlan={day}
                people={new Set(day.athleteIds)}
                onGo={(other) => navigate(`/trainer/gruppentest?test=${current.slug}&tag=${other.on}&testtag=${other.id}`)}
                onTaken={(_, next) => {
                  setMeta(next)
                  setTaken((n) => n + 1)
                  requestAnimationFrame(focusEntry)
                }}
                className="mb-4"
              />
              <StationProgress
                measured={counts?.measured ?? 0}
                open={(counts?.planned ?? 0) - (counts?.measured ?? 0)}
                skipped={counts?.skipped ?? 0}
                absent={absentCount}
              />
            </Panel>

            <Panel className="p-[18px]">
              <h2 className="section-title">{t('testDay.results')}</h2>
              <StationResults
                key={current.slug}
                athletes={[...present, ...absent]}
                testSlug={current.slug}
                day={day.plannedOn}
                testDay={day}
                selectedId={person?.id}
                onEnter={(id) => {
                  setPerson(id)
                  setSaved('')
                  requestAnimationFrame(focusEntry)
                }}
              />
            </Panel>
          </div>

          <Panel className="min-w-0 p-[18px] lg:col-start-2 lg:row-start-2">
            <h2 className="section-title">{t('testDay.stations')}</h2>
            <ul className="mt-2 divide-y divide-line">
              {plan.stations.map((station) => {
                const state = progress.find((p) => p.slug === station.slug)
                const done = isDone(station.slug)
                const active = station.slug === current.slug
                return (
                  <li key={station.slug} className="py-2">
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => choose(station.slug)}
                      data-testid={`station-toggle-${station.slug}`}
                      className={`flex min-h-14 w-full items-center gap-3 rounded-[18px] p-1.5 text-left ${active ? 'bg-accent-quiet' : 'hover:bg-surface-sunken'}`}
                    >
                      <RowThumb image={testThumbImage(station.slug)} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] leading-snug font-semibold [overflow-wrap:anywhere] hyphens-auto">{pick(getTest(station.slug)?.name, locale) ?? station.slug}</span>
                        <span className="mt-0.5 block text-[13px] leading-snug text-ink-secondary">
                          {t('testDay.progress')}: {t('testDay.progressOf', { measured: state?.measured ?? 0, planned: state?.planned ?? 0 })}
                          {!!state?.skipped && ` · ${t('testDay.skippedCount', { count: state.skipped })}`}
                        </span>
                      </span>
                      {done && <Check size={18} aria-hidden className="shrink-0 text-accent-text" />}
                    </button>
                    <div className="flex flex-wrap gap-x-4 px-1.5">
                      {kioskSupported(station.slug) && (
                        <Link to={`/trainer/kiosk?test=${station.slug}&tag=${day.plannedOn}&testtag=${day.id}`} data-testid={`kiosk-link-${station.slug}`} className={STATION_LINK}>
                          {t('testDay.kiosk')}
                        </Link>
                      )}
                      <Link to={`/trainer/gruppentest?test=${station.slug}&tag=${day.plannedOn}&testtag=${day.id}`} className={STATION_LINK}>
                        {t('testDay.capture')}
                      </Link>
                    </div>
                  </li>
                )
              })}
            </ul>
          </Panel>
        </div>
      )}

      {!wide && <div className="no-print mb-6 flex flex-wrap gap-2">{actions}</div>}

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
                      <span className="no-print mt-0.5 block text-[12px] font-normal text-ink-muted">{t('coach.filter.people', { count: group.length })}</span>
                    )}
                    {/* Im Druck stehen die Namen immer: das Blatt sagt, wer wo anfängt. */}
                    <span className={`mt-0.5 text-[12px] font-normal text-ink-muted ${group.length > NAMES_OPEN && !showNames ? 'hidden print:block' : 'block'}`}>
                      {group.length > 0 ? <PersonNames names={group.map(nameOf)} /> : '—'}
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
                      <span className="ml-2 text-[12px] text-ink-muted" data-testid={`round-window-${round}`}>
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
              className="mt-1 min-h-11 w-full rounded-[14px] border border-line bg-surface px-3 text-[16px]"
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
              className="mt-1 min-h-11 w-full rounded-[14px] border border-line bg-surface px-3 text-[16px]"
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
              className="mt-1 min-h-11 w-full rounded-[14px] border border-line bg-surface px-3 text-[16px]"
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
              const measured = day.testSlugs.some((slug) => doneOnDay(savedOnly([athlete], unsavedResults), slug, day.plannedOn).size > 0)
              return (
                <div key={athlete.id} className={`flex max-w-full items-stretch overflow-hidden rounded-pill border ${on ? 'border-[var(--line-strong)]' : 'border-line text-ink-secondary'}`}>
                  <label className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 px-3 text-[13px]">
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={!on && day.athleteIds.length >= MAX_PARTICIPANTS}
                      onChange={() => {
                        if (on && !confirmDraftLoss(day.plannedOn, day.testSlugs, athlete.id, day.id)) return
                        saveTestDay(withAttendance(day, athlete.id, on ? 'out' : 'present'))
                      }}
                    />
                    <span className="min-w-0 [overflow-wrap:anywhere]"><PersonName name={nameOf(athlete.id)} /></span>
                  </label>
                  <button
                    type="button"
                    aria-pressed={attendance === 'absent'}
                    aria-label={t('testDay.absentFor', { name: nameOf(athlete.id) })}
                    disabled={measured}
                    onClick={() => {
                      if (attendance !== 'absent' && !confirmDraftLoss(day.plannedOn, day.testSlugs, athlete.id, day.id)) return
                      saveTestDay(withAttendance(day, athlete.id, attendance === 'absent' ? 'present' : 'absent'))
                    }}
                    className={`min-h-11 border-l border-line pr-3 pl-2 text-[12px] disabled:opacity-40 ${attendance === 'absent' ? 'bg-warning/15 text-ink' : ''}`}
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

      {/* --- Abschluss -------------------------------------------------- */}
      <Panel className="mb-4 no-print p-[18px]">
          {day.completedAt ? (
          <p className="text-[14px] text-ink-secondary">{t('testDay.completed', { date: formatDate(day.completedAt, locale) })}</p>
          ) : (
            <>
            {!isComplete(day, athletes) && <p className="text-[13px] text-ink-muted">{t('testDay.incomplete')}</p>}
            <Button variant="outline" className="mt-2" onClick={() => saveTestDay({ ...day, completedAt: new Date().toISOString() })}>
                {t('testDay.complete')}
              </Button>
            </>
          )}
        <div className="mt-4 border-t border-line pt-3">
          <p className="text-[12px] text-ink-muted">{t('testDay.deleteHint')}</p>
          <Button variant="ghost" size="sm" className="mt-1 -ml-4 min-w-11" onClick={removeDay}>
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
  const heat = heatKey(test)

  return (
    <section className="break-after-page px-2 py-4" data-testid="station-sheet">
      <p className="readout text-[12px] font-medium">
        {day.title || t('testDay.title')} · {day.plannedOn}
      </p>
      <h2 className="font-display mt-1 text-[22px] font-semibold">
        {t('testDay.sheetTitle', { n: number, test: pick(test.name, locale) })}
      </h2>
      <p className="mt-1 text-[12px]">{pick(test.equipment, locale)}</p>

      <dl className="mt-3 border-t border-line pt-2 text-[12px] leading-relaxed">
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
        {heat && <dd className="font-semibold">{t(heat)}</dd>}
      </dl>
      <p className="mt-1 text-[12px]">{t('procedure.houseRule')}</p>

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
    <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2 max-[359px]:mb-0">
      <Link to="/trainer/testtag">
        <ArrowLeft size={14} aria-hidden />
        {t('testDay.plural')}
      </Link>
    </Button>
  )
}
