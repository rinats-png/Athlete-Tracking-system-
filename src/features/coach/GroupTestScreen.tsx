import { PersonName } from './PersonName'
import { useAthleteNames } from './useAthleteNames'
import { teamRoster } from '@/domain/athleteName'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Check } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { NumberField } from '@/components/ui/NumberField'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { consentStatus, type ConsentStatus } from '@/domain/consent'
import { useBilling } from '@/features/billing/BillingProvider'
import { draftKeyFor, draftKeys, readDraft, readMeta, writeDraft, writeMeta } from './groupDraft'
import { NO_DAY, useStationDay } from './useStationDay'
import { LostDay } from './LostDay'
import { useDeviceText } from './useDeviceText'
import { VariantFields } from '@/features/shared/VariantFields'
import { variantFieldsOf } from '@/domain/testVariants'
import { LimitNotice } from '@/features/billing/CoachPlanPanel'
import { TEST_CATALOG, getTest } from '@/data/testCatalog'
import { methodChoicesFor } from '@/data/protocolV1'
import { hasErrors, isDay, valueIssues } from '@/domain/validation'
import { DurationField } from '@/components/ui/DurationField'
import { rawFieldsOf, rawIssues } from './rawFields'
import { hasUnsaved, savedOnly } from './savedOnly'
import { groupStats, MIN_FOR_SPREAD } from '@/domain/groupStats'
import { kioskSupported } from '@/domain/kiosk'
import { MaxTestWarning } from '@/features/tests/MaxTestWarning'
import { formatNumber } from '@/lib/format'
import type { AppLocale } from '@/i18n/locales'
import { pick } from '@/i18n/pick'
import { cn } from '@/lib/utils'
import { localDay } from '@/domain/diary'
import { stationState } from '@/domain/testDay'
import { TestDaySelect } from './TestDaySelect'
import { StationResults } from './StationResults'
import { StationProgress } from './StationProgress'
import { SyncParams } from './SyncParams'
import { NumberHint } from './NumberHint'
import { formatResultValue } from '@/lib/resultView'
import type { StoredResult } from '@/lib/store/localStore'
import { useStationSave } from './useStationSave'
import { useSportName } from './RosterFilter'
import { formatDate } from '@/lib/format'
import { MethodField } from '@/features/shared/MethodField'
import { RosterFilter } from './RosterFilter'
import { useRosterFilter } from './useRosterFilter'
import type { TestDefinition } from '@/data/testCatalog'

const FIELD = 'mt-1 min-h-11 w-full rounded-[14px] border border-line bg-surface px-3 text-[16px]'
/** Zu wem ein Feld gehört: `id` oder `id|Rohwert`. */
const personOf = (key: string): string => key.split('|')[0]

/**
 * Ein Test, alle Athleten nacheinander (Konzept §37).
 *
 * DER GRUND, WARUM ES DIESEN BILDSCHIRM GIBT: ein Trainer testet fünfzehn
 * Leute an einer Station, mit dem Klemmbrett in der Hand. Müsste er dafür je
 * Athlet die App umschalten, macht er es nicht — er schreibt auf Papier und
 * tippt es abends in Excel. Genau dort bleibt er dann auch.
 *
 * Deshalb: Station wählen, dann eine Zeile je Person, ein Feld, weiter. Kein
 * Wechsel des aktiven Athleten, kein Formular je Person, kein Termin je
 * Person. Erst am Ende ein einziger Schreibvorgang — und danach steht die
 * Gruppenauswertung da.
 */
/** Werte, Verfahren und Variante gehören zusammen und zu EINEM Schlüssel: nie einzeln halten. */
type Station = { key: string; values: ReturnType<typeof readDraft> } & ReturnType<typeof readMeta>
const load = (key: string): Station => ({ key, values: readDraft(key), ...readMeta(key) })

export function GroupTestScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { role, athletes, testDays, data, unsavedResults, discardUnsaved, gone, foreign, refused, refusedGone } = useAppData()
  const stationSave = useStationSave()
  const deviceText = useDeviceText()
  const sportName = useSportName()

  // Aus dem Testtag heraus stehen Station und Termin schon fest. Wer an der
  // Station steht, soll sie nicht noch einmal aus zwei Listen heraussuchen —
  // dabei greift man daneben, und die Messung landet am falschen Test.
  const [params] = useSearchParams()
  const [slug, setSlug] = useState(() => {
    const wanted = params.get('test')
    return wanted && getTest(wanted) ? wanted : ''
  })
  const [day, setDay] = useState(
    () => params.get('tag') ?? localDay(),
  )
  // Angefangene Werte überstehen Weg-und-zurück und Neuladen (./groupDraft.ts).
  // Gehört die Station zu einem Testtag, gilt sein Entwurf (./useStationDay.ts).
  const { home, setHome, follow, dayPlan, dayPlans, lost, draftKey } = useStationDay(testDays, slug, day, params.get('testtag'))
  const [held, setStation] = useState(() => load(draftKey))
  // Am Schlüssel geprüft: wechselt er, auf welchem Weg auch immer, wird alles neu gelesen.
  const station = held.key === draftKey ? held : load(draftKey)
  if (station !== held) setStation(station)
  const { values: entries, method, variant } = station
  const change = useCallback(
    (patch: (base: Station) => Partial<Station>) =>
      setStation((current) => {
        const base = current.key === draftKey ? current : load(draftKey)
        const next = { ...base, ...patch(base) }
        if (next.values !== base.values) writeDraft(draftKey, next.values)
        if (next.method !== base.method || next.variant !== base.variant) writeMeta(draftKey, { method: next.method, variant: next.variant })
        return next
      }),
    [draftKey],
  )
  // Abgewiesen und als Sicherung abgelegt: dann hat der Wert dort ausgedient, wo er
  // getippt wurde — auch wenn inzwischen ein anderer Entwurf offen ist.
  const [waiting, setWaiting] = useState<{ key: string; ids: string[] }>({ key: '', ids: [] })
  const drop = useCallback(
    (key: string, ids: string[]) => {
      const without = (values: Station['values']) => Object.fromEntries(Object.entries(values).filter(([entry]) => !ids.includes(personOf(entry))))
      if (key === draftKey) change((base) => ({ values: without(base.values) }))
      else writeDraft(key, without(readDraft(key)))
    },
    [draftKey, change],
  )
  useEffect(() => {
    if (waiting.ids.length === 0 || (foreign ? refused : refusedGone) == null) return
    if ((foreign ? refused : refusedGone) === 'kept') drop(waiting.key, waiting.ids)
    setWaiting({ key: '', ids: [] })
  }, [waiting, foreign, refused, refusedGone, drop])
  /** Ein Messverfahren für die ganze Station; ohne Wahl bleibt es unbekannt. */
  const setMethod = (next: string | null) => change(() => ({ method: next }))
  /** Eine Messvariante für die ganze Station; ohne Wahl bleibt sie unbekannt. */
  const setVariant = (changed: Record<string, number | null>) => change((base) => ({ variant: { ...base.variant, ...changed } }))
  // Nach dem Sprung zu einem liegengebliebenen Entwurf: dorthin, wo es weitergeht.
  const root = useRef<HTMLDivElement>(null)
  const [jumped, setJumped] = useState(0)
  useEffect(() => {
    if (!jumped || !root.current) return
    const open = [...root.current.querySelectorAll<HTMLInputElement>('ul input:not([disabled])')].find((input) => !input.value)
    ;(open ?? root.current.querySelector<HTMLElement>('[data-station-title]'))?.focus()
  }, [jumped])
  const [written, setWritten] = useState<number | null>(null)
  const [showValues, setShowValues] = useState(false)

  const test = slug ? getTest(slug) : undefined
  // Gehört die Station zu einem Testtag, stehen nur dessen Teilnehmende in
  // der Liste (abwesende nicht); sonst das Team ohne Archivierte und Eigenprofil.
  const team = useMemo(() => {
    return dayPlan ? dayPlan.athleteIds.flatMap((id) => athletes.find((a) => a.id === id && !a.archived) ?? []) : teamRoster(athletes)
  }, [athletes, dayPlan])
  // Wer nicht (mehr) in der Liste steht, behält die Zeile, solange etwas eingetippt ist: aus dem
  // Testtag genommen, archiviert oder auf einem anderen Gerät gelöscht (`domain/goneAthletes.ts`).
  const typedFor = Object.keys(entries).map(personOf).join()
  const active = useMemo(() => {
    const typed = new Set(lost ? [] : typedFor.split(','))
    const known = [...athletes, ...gone.people.filter((p) => !athletes.some((a) => a.id === p.id))]
    const strays = known.filter((a) => typed.has(a.id) && !team.some((m) => m.id === a.id))
    return strays.length ? [...team, ...strays] : team
  }, [athletes, gone.people, team, typedFor, lost])
  const inTeam = new Set(team.map((a) => a.id))
  const nameOf = useAthleteNames()
  const filter = useRosterFilter(active, nameOf)
  const setEntry = useCallback(
    (id: string, value: number | null) => {
      // Ein geleertes Feld verwirft auch den nicht gesicherten Wert.
      if (value == null) discardUnsaved(id.split('|')[0], slug, day)
      change((base) => ({ values: { ...base.values, [id]: value } }))
    },
    [change, slug, day, discardUnsaved],
  )
  // Ausgelassene (ohne Wert) gehören nicht in den Nenner der Station.
  const skipped = new Set(dayPlan ? active.filter((a) => stationState(dayPlan, a, slug) === 'skipped').map((a) => a.id) : [])
  // Am vollen Speicher Gescheitertes zählt nicht als gemessen.
  const stored = savedOnly(active, unsavedResults)
  const stats = written != null && slug ? groupStats(stored.filter((a) => !skipped.has(a.id)), slug, day) : null
  const recorded = slug && active.some((a) => a.results.some((r) => r.testSlug === slug && r.performedAt.slice(0, 10) === day))

  // Ohne Einwilligung oder über der Stufe wird nicht geschrieben. Dann darf es
  // auch kein Feld geben, dessen Wert beim Speichern still verfällt.
  // Gemerkt: bei 250 Personen nicht bei jedem Tastendruck neu.
  const billing = useBilling()
  const { mayMeasure } = billing
  const locked = useMemo(() => new Set(active.filter((a) => !consentStatus(a).mayRecord || !mayMeasure(a)).map((a) => a.id)), [active, mayMeasure])

  // Wer an diesem Tag schon einen Wert hat: ein zweiter entsteht nur bewusst.
  const [again, setAgain] = useState(false)
  const saveFailed = active.some((a) => hasUnsaved(a, slug, day, unsavedResults))
  const measuredValue = new Map(
    stored.flatMap((a) => {
      const results = a.results.filter((r) => r.testSlug === slug && r.performedAt.slice(0, 10) === day)
      return results.length ? [[a.id, results.map((r) => formatResultValue(r, locale)).join(' · ')] as const] : []
    }),
  )
  const [from] = useState(() => params.get('testtag'))

  if (role !== 'coach') {
    return (
      <EmptyState
        title={t('group.soloTitle')}
        body={t('group.soloBody')}
        action={
          <Button asChild variant="primary" size="md">
            <Link to="/profil">{t('coachDash.switchMode')}</Link>
          </Button>
        }
      />
    )
  }

  // Errechneter Leitwert (1RM, W/kg, Index …): erfasst werden die Rohwerte wie im Einzeltest.
  const rawFields = test ? rawFieldsOf(test) : null
  const entryOf = (id: string): number | Record<string, number> | null => {
    if (!test) return null
    if (!rawFields) return entries[id] ?? null
    if (hasErrors(rawIssues(test, rawFields, rawFields.map((f) => entries[`${id}|${f.key}`] ?? null)))) return null
    const got = rawFields.flatMap((f) => (entries[`${id}|${f.key}`] == null ? [] : [[f.key, entries[`${id}|${f.key}`] as number]]))
    return got.length > 0 ? Object.fromEntries(got) : null
  }
  const started = (id: string) => (rawFields ? rawFields.some((f) => entries[`${id}|${f.key}`] != null) : entries[id] != null)
  const typedIds = active.filter((a) => !locked.has(a.id) && entryOf(a.id) != null).map((a) => a.id)
  const repeats = typedIds.filter((id) => measuredValue.has(id)).length
  const filled = typedIds.length
  const toSave = again ? filled : filled - repeats

  const issuesOf = (athleteId: string) =>
    !test ? [] : rawFields ? rawIssues(test, rawFields, rawFields.map((f) => entries[`${athleteId}|${f.key}`] ?? null)) : valueIssues(test, test.primaryMetric, entries[athleteId])
  const implausible = active.some((a) => !locked.has(a.id) && hasErrors(issuesOf(a.id)))
  // Ein Feld mit Fehler sperrt das Speichern — dann darf der Filter es nicht verstecken.
  const inFilter = new Set(filter.filtered.map((a) => a.id))
  const rows = active.filter((a) => inFilter.has(a.id) || !inTeam.has(a.id) || (!locked.has(a.id) && hasErrors(issuesOf(a.id))))

  const switchTestDay = (id: string) => {
    // Zwischen zwei Testtagen wandert nichts.
    setHome(id)
    setWritten(null)
    setAgain(false)
  }

  const date = (value: string) => formatDate(`${value}T12:00:00Z`, locale)
  // Was anderswo (Testtag oder Datum) noch ungespeichert liegt, soll nicht für verloren gelten.
  const elsewhere = (slug ? draftKeys(slug) : [])
    .flatMap((key) => {
      if (key === draftKey) return []
      const [, on, id] = key.split('|')
      const plan = testDays.find((d) => d.id === id)
      const people = new Set(Object.keys(readDraft(key)).map((entry) => entry.split('|')[0]))
      const count = [...people].filter((person) => [...gone.people, ...athletes].some((a) => a.id === person)).length
      if (count === 0) return []
      const nth = testDays.filter((d) => d.plannedOn === on && d.testSlugs.includes(slug)).findIndex((d) => d.id === id) + 1
      const name = plan ? plan.title || `${date(on)} (${nth || 1})` : id ? t('group.deletedDay') : t('group.withoutDay')
      return [{ key, on, id: id ?? NO_DAY, count, title: on === day || name.includes(date(on)) ? name : `${name}, ${date(on)}` }]
  })
    // Erst was an diesem Datum liegt, dann das jüngste.
    .sort((a, b) => Number(b.on === day) - Number(a.on === day) || b.on.localeCompare(a.on))
  const newest = lost ? undefined : elsewhere[0]
  const goTo = (other: { on: string; id: string }) => {
    setDay(other.on)
    switchTestDay(other.id)
    setJumped((n) => n + 1)
  }

  /** Offene Werte je Person als Text. */
  const openText = (values: Station['values']) =>
    !test ? [] : [...athletes, ...gone.people.filter((p) => !athletes.some((a) => a.id === p.id))].flatMap((a) => {
      const mine = Object.entries(values).filter(([key, v]) => v != null && key.split('|')[0] === a.id)
    const text = mine.map(([key, v]) => {
      const field = key.split('|')[1]
      const unit = field ? (test.fields.find((f) => f.key === field)?.unit ?? '') : test.primaryUnit
        const value = `${formatNumber(v!, locale, 2)} ${unit}`.trim()
        return field ? t('group.labelled', { label: t(`fields.${field}`), value, interpolation: { escapeValue: false } }) : value
    }).join(', ')
    return mine.length ? [{ id: a.id, name: nameOf(a.id), text }] : []
  })

  // «Hierher übernehmen»: nur Personen dieser Liste, nur in freie Felder, nie zu einem anderen Gerät.
  const source = newest && !lost && test && written == null ? { values: readDraft(newest.key), meta: readMeta(newest.key) } : null
  const unset = (m: typeof variant, chosen: string | null) => chosen == null && Object.values(m).every((v) => v == null)
  const movable =
    source && (sameMeta(station, source.meta) || (unset(variant, method) && Object.values(entries).every((v) => v == null)))
      ? Object.entries(source.values).filter(([key, v]) => v != null && inTeam.has(key.split('|')[0]))
      : []
  const clash = movable.some(([key]) => Object.keys(entries).some((own) => entries[own] != null && own.split('|')[0] === key.split('|')[0]))
  const takeHere = () => {
    if (!source || !newest) return
    const moving = Object.fromEntries(movable)
    const ask = t('group.takeHereAsk', {
      values: openText(moving).map((row) => `${row.name} ${row.text}`).join('; '),
      device: deviceText(slug, source.meta) || t('protocol.methodUnstated'),
      surface: dayPlan?.conditions.surface || t('group.surfaceUnstated'),
      interpolation: { escapeValue: false },
    })
    if (!window.confirm(ask)) return
    // Nicht Gesichertes gehört zum neuen Platz, nicht mehr zum alten.
    for (const key of Object.keys(moving)) discardUnsaved(key.split('|')[0], slug, newest.on)
    const values = { ...entries, ...moving }
    writeMeta(draftKey, source.meta)
    writeDraft(draftKey, values)
    writeDraft(newest.key, Object.fromEntries(Object.entries(source.values).filter(([key]) => !(key in moving))))
    setStation({ key: draftKey, values, ...source.meta })
    setJumped((n) => n + 1)
  }

  // Der Testtag ist weg: was offen ist, je Person.
  const openRows = lost ? openText(entries) : []
  const plainKey = draftKeyFor(slug, day)
  // Ohne Testtag übernehmen nur in einen freien Platz: nichts überschreiben, kein anderes Gerät.
  const plainMeta = lost ? readMeta(plainKey) : null
  const canMove = !!plainMeta && Object.keys(readDraft(plainKey)).length === 0 && ((plainMeta.method == null && Object.values(plainMeta.variant).every((v) => v == null)) || sameMeta(plainMeta, station))
  const keep = () => {
    if (canMove && openRows.length > 0) {
      writeMeta(plainKey, { method, variant })
      writeDraft(plainKey, entries)
      writeDraft(draftKey, {})
      setStation({ key: plainKey, values: entries, method, variant })
    }
    switchTestDay(NO_DAY)
    setJumped((n) => n + 1)
  }
  const discardLost = () => {
    if (!window.confirm(t('group.lostDiscardAsk'))) return
    for (const row of openRows) discardUnsaved(row.id, slug, day)
    writeDraft(draftKey, {})
    setStation({ ...station, values: {} })
    setHome(null)
    setJumped((n) => n + 1)
  }

  const save = () => {
    if (!test || lost || implausible || !isDay(day)) return
    const chosen = active.filter((a) => again || !measuredValue.has(a.id))
    const ready = chosen.filter((a) => entryOf(a.id) != null && !locked.has(a.id))
    const count = stationSave.save(ready, test, day, Object.fromEntries(ready.map((a) => [a.id, entryOf(a.id)])), dayPlan, method, variant)
    const ids = ready.map((athlete) => athlete.id)
    // Fremder Bestand oder Person verschwunden: angenommen wird nicht, es entsteht eine Sicherung.
    const open = foreign ? ids : ids.filter((id) => gone.people.some((p) => p.id === id))
    // Nichts geschrieben (Speicher voll): Felder und Entwurf bleiben.
    if (count === 0 && open.length === 0) return
    if (count > 0) {
      setWritten(count)
      setAgain(false)
    }
    // Gespeichert ist gespeichert: die Felder leeren, damit «nächste Station»
    // oder ein zweites Tippen dieselben Werte nicht noch einmal anlegt. Was der
    // Bestand nicht annimmt, bleibt stehen, bis es als Sicherung daliegt; was
    // nicht geschrieben wurde (anderer Testtag am selben Tag), bleibt ohnehin.
    if (count > 0) drop(draftKey, ids.filter((id) => !open.includes(id)))
    setWaiting({ key: draftKey, ids: open })
  }

  // Kennung als Brotkrumen: Organisation (falls gesetzt), gemeinsame Sportart, Termin.
  const sports = new Set(active.map((a) => a.profile.disciplineId).filter(Boolean))
  const crumbs = [data.branding.organisation, sports.size === 1 ? sportName([...sports][0]!) : '', isDay(day) ? formatDate(`${day}T12:00:00Z`, locale) : ''].filter(Boolean).join(' / ')
  const measured = test ? stored.filter((a) => a.results.some((r) => r.testSlug === slug && r.performedAt.slice(0, 10) === day)).length : 0
  const openCount = stored.filter((a) => !skipped.has(a.id) && !a.results.some((r) => r.testSlug === slug && r.performedAt.slice(0, 10) === day)).length
  const entering = test && !lost && active.length > 0 && written == null

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to={from && testDays.some((d) => d.id === from) ? `/trainer/testtag/${from}${slug ? `?station=${slug}` : ''}` : '/trainer'}>
          <ArrowLeft size={14} aria-hidden />
          {t(from && testDays.some((d) => d.id === from) ? 'testDay.title' : 'coachDash.title')}
        </Link>
      </Button>
      <SyncParams values={{ test: slug || null, tag: isDay(day) ? day : null, testtag: home }} />
      <ScreenHeader
        eyebrow={crumbs}
        title={t('group.title')}
        intro={t('group.intro')}
        action={
          dayPlan && (
            <Button asChild variant="outline" size="md" className="w-full sm:w-auto">
              <Link to={`/trainer/gruppenbericht?testtag=${dayPlan.id}`}>{t('testDay.report')}</Link>
            </Button>
          )
        }
      />
      {stationSave.limit && (
        <div className="mb-4">
          <LimitNotice limit={stationSave.limit} compact />
        </div>
      )}

      <MaxTestWarning test={test} />

      <div ref={root} className={cn('grid gap-3', entering && 'lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] lg:items-start lg:gap-x-5')}>
        <div className="flex min-w-0 flex-col gap-3">
          <Panel className="p-[18px]">
            <h2 className="section-title" tabIndex={-1} data-station-title>{test ? pick(test.name, locale) : t('group.station')}</h2>
            <p className="mt-1 text-[13px] leading-snug text-ink-secondary">
              {test ? [pick(test.equipment, locale), ...(lost ? [] : [t('coach.filter.people', { count: active.length })])].join(' · ') : t('group.stationHint')}
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="label-tag">{t('table.test')}</span>
                <select
                  className={FIELD}
                  value={slug}
                  onChange={(e) => {
                    follow(e.target.value, day)
                    setSlug(e.target.value)
                    setWritten(null)
                  }}
                >
                  <option value="">{t('group.chooseTest')}</option>
                  {TEST_CATALOG.map((entry) => (
                    <option key={entry.slug} value={entry.slug}>
                      {pick(entry.name, locale)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="label-tag">{t('group.day')}</span>
                <input
                  type="date"
                  className={FIELD}
                  value={day}
                  onChange={(e) => {
                    // Die Werte bleiben, wo sie getippt wurden; die Hinweiszeile bietet sie an.
                    follow(slug, e.target.value)
                    setDay(e.target.value)
                    setWritten(null)
                    setAgain(false)
                  }}
                />
                {!isDay(day) && <span role="alert" className="mt-1 block text-[11px] text-critical">{t('validation.date')}</span>}
              </label>
              {!lost && (dayPlans.length > 1 || (dayPlans.length === 1 && !dayPlan)) && (
                <TestDaySelect days={dayPlans} value={dayPlan?.id ?? NO_DAY} onChange={switchTestDay} />
              )}
              {newest && (
                <div role="status" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-[13px] text-ink-secondary sm:col-span-2">
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {t('group.openElsewhere', { count: newest.count, day: newest.title })}
                    {elsewhere.length > 1 && ` ${t('group.openElsewhereMore', { count: elsewhere.length - 1 })}`}
                  </span>
                  <Button variant="outline" size="sm" className="min-h-11 max-w-full whitespace-normal [overflow-wrap:anywhere]" onClick={() => goTo(newest)}>
                    {t('group.openElsewhereGo', { day: newest.title })}
                  </Button>
                  {movable.length > 0 && !clash && (
                    <Button variant="outline" size="sm" className="min-h-11 max-w-full whitespace-normal" onClick={takeHere} data-testid="group-take-here">
                      {t('group.takeHere')}
                    </Button>
                  )}
                </div>
              )}
            </div>
            {test && !lost && active.length > 0 && (
              <div className="mt-4">
                <StationProgress measured={measured} open={openCount} skipped={active.length - measured - openCount} absent={0} />
              </div>
            )}
          </Panel>

          {lost && (
            <LostDay
              slug={slug}
              deleted={!testDays.some((d) => d.id === home)}
              open={openRows}
              meta={station}
              others={dayPlans}
              onChoose={(id) => {
                switchTestDay(id)
                setJumped((n) => n + 1)
              }}
              keepLabel={t(openRows.length === 0 ? 'group.lostGo' : canMove ? 'group.lostKeep' : 'group.lostOpen')}
              onKeep={keep}
              onDiscard={openRows.length > 0 ? discardLost : undefined}
            />
          )}

          {test && !lost && active.length === 0 && (
            <Panel className="p-[18px]">
              <p className="text-[14px] text-ink-secondary">{t(dayPlan ? 'testDay.noParticipants' : 'group.noAthletes')}</p>
            </Panel>
          )}

          {entering && (
            <Panel className="p-[18px]">
              <h2 className="section-title">{`${pick(test.name, locale)} · ${test.primaryUnit}`}</h2>
              <p className="mt-1 text-[13px] leading-snug text-ink-secondary">{t('group.rowHint')}</p>
              {methodChoicesFor(slug).length > 0 && (
                <div className="mt-3">
                  <MethodField slug={slug} value={method} onChange={setMethod} />
                </div>
              )}
              {variantFieldsOf(slug).length > 0 && (
                <div className="mt-3">
                  <VariantFields slug={slug} values={variant} onChange={(changed) => setVariant({ ...variant, ...changed })} />
                </div>
              )}
              <RosterFilter filter={filter} className="mt-3" />
              <ul className="mt-2 divide-y divide-line">
                {rows.map((athlete) => (
                  <EntryRow
                    key={athlete.id}
                    id={athlete.id}
                    name={nameOf(athlete.id)}
                    test={test}
                    value={entries[athlete.id] ?? null}
                    raw={rawFields ? JSON.stringify(rawFields.map((f) => entries[`${athlete.id}|${f.key}`] ?? null)) : undefined}
                    skipped={skipped.has(athlete.id)}
                    note={inTeam.has(athlete.id) || gone.people.some((p) => p.id === athlete.id) ? null : t(dayPlan ? 'group.notInDay' : 'group.notInTeam')}
                    locked={locked.has(athlete.id) ? consentStatus(athlete) : null}
                    measured={measuredValue.get(athlete.id) ?? null}
                    onChange={setEntry}
                  />
                ))}
              </ul>
            </Panel>
          )}

          {!lost && written != null && stats && (
            <Panel className="p-[18px]">
              <h2 className="section-title">{t('group.result')}</h2>
              <p className="mt-1 text-[13px] leading-snug text-ink-secondary">{t('group.resultHint')}</p>
              <p role="status" className="mt-3 rounded-[14px] bg-[var(--k-tone-ok)] px-3 py-2 text-[14px] font-semibold text-[color:var(--k-tone-ok-ink)]">
                {t('group.written', { count: written })}
              </p>
              <dl className="mt-3 divide-y divide-line text-[15px]">
                <Row label={stats.rounds == null ? t('group.median') : `${t('group.median')} ${t('group.forRounds', { count: stats.rounds })}`} value={fmt(stats.median, locale)} />
                <Row label={t('group.best')} value={fmt(stats.best, locale)} />
                <Row label={t('group.worst')} value={fmt(stats.worst, locale)} />
                <Row
                  label={t('group.spread')}
                  value={
                    stats.q1 == null || stats.q3 == null
                      ? t('group.spreadTooFew', { count: MIN_FOR_SPREAD })
                      : `${fmt(stats.q1, locale)} – ${fmt(stats.q3, locale)}`
                  }
                />
                <Row
                  label={t('group.measured')}
                  value={t('group.ofTotal', { measured: stats.measured, total: stats.total })}
                />
                {stats.otherMethod > 0 && <Row label={t(slug === 'combat_rounds' ? 'group.otherRounds' : 'group.otherMethod')} value={String(stats.otherMethod)} />}
                {skipped.size > 0 && <Row label={t('testDay.skippedState')} value={String(skipped.size)} />}
              </dl>
              <p className="mt-3 text-[12px] leading-relaxed text-ink-muted">{t('group.caveat')}</p>
              <Button variant="primary" size="md" className="mt-3 w-full sm:w-auto" onClick={() => setWritten(null)}>
                {t('group.nextStation')}
              </Button>
            </Panel>
          )}

          {test && !lost && recorded && (
            <Panel className="p-[18px]">
              <Button variant="outline" size="sm" aria-expanded={showValues} onClick={() => setShowValues((v) => !v)} data-testid="group-values">
                {t('testDay.values')}
              </Button>
              {showValues && (
                <div className="mt-2">
                  <StationResults athletes={active} testSlug={slug} day={day} testDay={dayPlan} onDiscard={() => setStation(load(draftKey))} />
                </div>
              )}
            </Panel>
          )}
        </div>

        {entering && (
          <div className="deep-card min-w-0 p-5 sm:p-6 lg:sticky lg:top-24" data-testid="group-save-card">
            <p className="eyebrow">{t('testDay.entry')}</p>
            <p className="mt-2 text-[24px] leading-tight font-bold [overflow-wrap:anywhere] hyphens-auto">{pick(test.shortName, locale)}</p>
            <p className="readout mt-3 text-[15px] text-[color:var(--k-deep-soft)]">
              {t('group.progress', { filled, total: active.filter((a) => !locked.has(a.id) && (!skipped.has(a.id) || started(a.id))).length })}
            </p>
            {implausible && <p role="status" className="mt-2 text-[13px] font-semibold text-[#FFD9A0]">{t('tests.fixErrors')}</p>}
            {repeats > 0 && (
              <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 text-[13px] leading-snug">
                <input type="checkbox" className="size-5 shrink-0" checked={again} onChange={(e) => setAgain(e.target.checked)} data-testid="group-again" />
                {t(day === localDay() ? 'group.again' : 'group.againDay', { count: repeats })}
              </label>
            )}
            {saveFailed && (
              <p role="alert" className="mt-3 text-[14px] font-semibold text-critical" data-testid="group-save-failed">{t('testDay.notSaved')}</p>
            )}
            <Button variant="primary" size="lg" className="mt-4 w-full" onClick={save} disabled={toSave === 0 || implausible || !isDay(day)}>
              <Check size={16} aria-hidden />
              {t('group.save', { count: toSave })}
            </Button>
            {isDay(day) && kioskSupported(slug) && (
              <Link
                to={`/trainer/kiosk?test=${slug}&tag=${day}${home ? `&testtag=${home}` : ''}`}
                data-testid="group-to-kiosk"
                className="mt-2 flex min-h-11 items-center justify-center text-center text-[15px] underline-offset-4 hover:underline"
              >
                {t('group.toKiosk')}
              </Link>
            )}
          </div>
        )}
      </div>
    </>
  )
}

const sameMeta = (a: { method: string | null; variant: Record<string, number | null> }, b: typeof a) =>
  a.method === b.method && Object.keys({ ...a.variant, ...b.variant }).every((k) => (a.variant[k] ?? null) === (b.variant[k] ?? null))

/**
 * Eine Person, ein Feld. Gemerkt, damit ein Tastendruck nur diese Zeile neu
 * zeichnet und nicht alle 250.
 */
const EntryRow = memo(function EntryRow({
  id,
  name,
  test,
  value,
  raw,
  skipped,
  note,
  locked,
  measured,
  onChange,
}: {
  note: string | null
  id: string
  name: string
  test: TestDefinition
  value: number | null
  /** Rohwerte dieser Person als JSON-Liste (Text, damit `memo` greift). */
  raw?: string
  skipped: boolean
  /** Gesperrt (Einwilligung oder Stufe): statt des Felds der Grund und der Weg. */
  locked: ConsentStatus | null
  /** Schon gespeicherter Wert dieses Tages. */
  measured: string | null
  onChange: (id: string, value: number | null) => void
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { switchAthlete } = useAppData()
  const locale = useLocale()
  if (locked) {
    return (
      <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2" data-testid={`group-locked-${id}`}>
        <span className="w-2/5 min-w-0 text-[15px] font-semibold [overflow-wrap:anywhere]"><PersonName name={name} /></span>
        <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12px] text-ink-secondary">
          <span>
            {t('kiosk.blocked')}
            {!locked.mayRecord && ` · ${t(`consent.state.${locked.state}`)}`}
          </span>
          {!locked.mayRecord && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                switchAthlete(id)
                navigate('/profil')
              }}
            >
              {t('consent.grant')}
            </Button>
          )}
        </span>
      </li>
    )
  }
  const fields = raw != null ? rawFieldsOf(test) : null
  if (fields) {
    const values = JSON.parse(raw as string) as (number | null)[]
    const all = rawIssues(test, fields, values)
    // Fehlende Felder stehen in EINER, immer vorhandenen Zeile: fünfzehn Meldungen auf einmal verschöben die ganze Liste.
    const missing = all.filter((x) => x.messageKey === 'validation.required').length
    const issues = all.filter((x) => x.messageKey !== 'validation.required')
    return (
      <li className="py-2 [contain-intrinsic-size:auto_160px] [content-visibility:auto]" data-testid={`group-row-${id}`}>
        <span className="block text-[15px] font-semibold [overflow-wrap:anywhere]">
          <PersonName name={name} />
          {skipped && <span className="ml-2 text-[11px] text-ink-muted">{t('testDay.skippedState')}</span>}
          {measured && <span className="block text-[12px] font-normal text-ink-secondary">{t('group.measuredValue', { value: measured })}</span>}
        </span>
        <span data-testid={`group-open-${id}`} className="block min-h-4 text-[12px] leading-4 text-critical">
          {missing > 0 ? t('group.openFields', { count: missing }) : ''}
        </span>
        <div className="group/row mt-1 grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-2">
          {fields.map((field, i) => {
            const shared = {
              label: t(`fields.${field.key}`),
              value: values[i],
              onChange: (next: number | null) => onChange(`${id}|${field.key}`, next),
              issues: issues.filter((x) => x.field === field.key),
            }
            return field.type === 'duration' ? (
              <DurationField key={field.key} {...shared} />
            ) : (
              <NumberField key={field.key} {...shared} unit={field.unit} step={field.step ?? (field.type === 'integer' ? 1 : 0.1)} />
            )
          })}
          <NumberHint className="col-span-full group-has-[[data-number-state=invalid]]/row:block text-critical" />
        </div>
      </li>
    )
  }
  return (
    // Zeilen ausserhalb des Bildschirms rechnet der Browser nicht bei jedem Tastendruck neu aus.
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 [contain-intrinsic-size:auto_60px] [content-visibility:auto]">
      <span className="w-2/5 min-w-0 text-[15px] font-semibold [overflow-wrap:anywhere]">
        <PersonName name={name} />
 {skipped && <span className="block text-[11px] text-ink-muted">{t('testDay.skippedState')}</span>}
        {note && <span className="block text-[12px] font-semibold text-ink-secondary" data-testid="group-stray">{note}</span>}
        {measured && <span className="block text-[12px] font-normal text-ink-secondary">{t('group.measuredValue', { value: measured })}</span>}
        {measured && value != null && !measured.split(' · ').includes(formatResultValue({ testSlug: test.slug, score: value } as StoredResult, locale)) && (
          <span className="block text-[12px] font-normal">{t('group.typedValue', { value: formatResultValue({ testSlug: test.slug, score: value } as StoredResult, locale) })}</span>
        )}
      </span>
      <div className="group/row min-w-0 flex-1 basis-[8rem] [&_label]:sr-only [&_label+div]:mt-0 [&_label+div]:rounded-[14px]">
        <NumberField
          label={name}
          unit={test.primaryUnit}
          value={value}
          onChange={(next) => onChange(id, next)}
          step={0.1}
          issues={valueIssues(test, test.primaryMetric, value)}
        />
        <NumberHint className="group-has-[[data-number-state=invalid]]/row:block text-critical" />
      </div>
    </li>
  )
})

const fmt = (value: number | null, locale: AppLocale) =>
  value == null ? '—' : formatNumber(value, locale, 2)

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 py-2">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="readout text-right">{value}</dd>
    </div>
  )
}
