import { ownValues } from '@/domain/goneAthletes'
import { focusUnreadable } from '@/lib/focusUnreadable'
import { useAthleteNames } from './useAthleteNames'
import { variantFixesConditions } from '@/domain/protocolMatch'
import { lastDistance } from '@/domain/distancePrefill'
import { teamRoster } from '@/domain/athleteName'
import { memo, useCallback, useEffect, useMemo, useState, type FocusEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Check } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { NumberField } from '@/components/ui/NumberField'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { consentStatus, type ConsentStatus } from '@/domain/consent'
import { useBilling } from '@/features/billing/BillingProvider'
import { LimitNotice } from '@/features/billing/CoachPlanPanel'
import { TEST_CATALOG, getTest } from '@/data/testCatalog'
import { methodChoicesFor } from '@/data/protocolTexts'
import { crossIssues, hasErrors, valueIssues, type ValidationIssue } from '@/domain/validation'
import { isDay } from '@/domain/inputValidation'
import { DurationField } from '@/components/ui/DurationField'
import { groupStats, MIN_FOR_SPREAD } from '@/domain/groupStats'
import { ExclusionLines } from '@/features/shared/ExclusionLines'
import { kioskSupported, doneOnDay } from '@/domain/kiosk'
import { MaxTestWarning } from '@/features/tests/MaxTestWarning'
import { formatNumber } from '@/lib/format'
import type { AppLocale } from '@/i18n/locales'
import { pick } from '@/i18n/pick'
import { dropDraft, readDraft, readMeta, writeDraft, writeMeta } from './groupDraft'
import type { StoredAthlete } from '@/lib/store/localStore'
import { localDay } from '@/domain/diary'
import { stationState, testDayFor, testDaysFor } from '@/domain/testDay'
import { TestDaySelect } from './TestDaySelect'
import { StationResults } from './StationResults'
import { VariantFields } from '@/features/shared/VariantFields'
import { variantFieldsOf } from '@/domain/testVariants'
import { variantValues } from '@/domain/testVariantEntry'
import { MethodField } from '@/features/shared/MethodField'
import { RosterFilter } from './RosterFilter'
import { useRosterFilter } from './useRosterFilter'
import type { TestDefinition } from '@/data/testCatalog'

const NO_STRAYS: StoredAthlete[] = []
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
export function GroupTestScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { role, athletes, recordForGroup, testDays, gone, foreign, refused, refusedGone } = useAppData()
  const billing = useBilling()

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
  const [draft, setDraft] = useState(() => ({ key: `${slug}|${day}`, values: readDraft(`${slug}|${day}`) }))
  const draftKey = `${slug}|${day}`
  /** Wer inzwischen eine neue Kennung hat, behält seine Werte. */
  const valuesOf = useCallback((from: typeof draft) => ownValues(gone, from.key === draftKey ? from.values : readDraft(draftKey)), [gone, draftKey])
  const entries = useMemo(() => valuesOf(draft), [valuesOf, draft])
  /** Werte wegnehmen, die ihren Platz gefunden haben; der Rest bleibt stehen. */
  const drop = useCallback(
    (ids: string[]) =>
      setDraft((current) => {
        const values = Object.fromEntries(Object.entries(valuesOf(current)).filter(([key]) => !ids.includes(personOf(key))))
        writeDraft(draftKey, values)
        return { key: draftKey, values }
      }),
    [draftKey, valuesOf],
  )
  // Abgewiesen und als Sicherung abgelegt: dann hat der Wert hier ausgedient.
  const [waiting, setWaiting] = useState<string[]>([])
  useEffect(() => {
    if (waiting.length === 0 || (foreign ? refused : refusedGone) == null) return
    if ((foreign ? refused : refusedGone) === 'kept') drop(waiting)
    setWaiting([])
  }, [waiting, foreign, refused, refusedGone, drop])
  /** Ein Messverfahren für die ganze Station; ohne Wahl bleibt es unbekannt. */
  const [method, setMethodState] = useState<string | null>(() => readMeta(`${slug}|${day}`).method)
  /** Eine Messvariante für die ganze Station; ohne Wahl bleibt sie unbekannt. */
  const [variant, setVariantState] = useState<Record<string, number | null>>(() => readMeta(`${slug}|${day}`).variant)
  const setMethod = (next: string | null) => {
    setMethodState(next)
    writeMeta(draftKey, { method: next, variant })
  }
  const setVariant = (next: Record<string, number | null>) => {
    setVariantState(next)
    writeMeta(draftKey, { method, variant: next })
  }
  /** Personen mit unlesbarem Text im Feld («55kg»): nach aussen gilt es als leer, ausgefiltert wäre der Text still weg. */
  const [unread, setUnread] = useState<ReadonlySet<string>>(new Set())
  const markUnread = useCallback((id: string, on: boolean) => setUnread((s) => (s.has(id) === on ? s : new Set(on ? [...s, id] : [...s].filter((x) => x !== id)))), [])
  const [written, setWritten] = useState<number | null>(null)
  const [showValues, setShowValues] = useState(false)

  const test = slug ? getTest(slug) : undefined
  // Gehört die Station zu einem Testtag, stehen nur dessen Teilnehmende in
  // der Liste (abwesende nicht); sonst das Team ohne Archivierte und Eigenprofil.
  const [testDayId, setTestDayId] = useState(() => params.get('testtag'))
  const dayPlans = testDaysFor(testDays, day, slug)
  const dayPlan = testDayFor(testDays, day, slug, testDayId)
  const team = useMemo(() => {
    return dayPlan ? athletes.filter((a) => !a.archived && dayPlan.athleteIds.includes(a.id)) : teamRoster(athletes)
  }, [athletes, dayPlan])
  // Auf einem anderen Gerät gelöscht, während hier ihr Wert steht: die Zeile
  // bleibt, der Wert fällt nicht still weg (`domain/goneAthletes.ts`).
  const strays = useMemo(() => {
    const list = gone.people.filter((p) => Object.entries(entries).some(([key, v]) => v != null && personOf(key) === p.id) && !team.some((a) => a.id === p.id))
    return list.length > 0 ? list : NO_STRAYS
  }, [gone.people, entries, team])
  const active = useMemo(() => (strays.length > 0 ? [...team, ...strays] : team), [team, strays])
  const nameOf = useAthleteNames()
  const filter = useRosterFilter(active, nameOf)
  const setEntry = useCallback(
    (id: string, value: number | null) =>
      setDraft((current) => {
        const values = { ...valuesOf(current), [id]: value }
        writeDraft(draftKey, values)
        return { key: draftKey, values }
      }),
    [draftKey, valuesOf],
  )
  // Ausgelassene (ohne Wert) gehören nicht in den Nenner der Station.
  const skipped = new Set(dayPlan ? active.filter((a) => stationState(dayPlan, a, slug) === 'skipped').map((a) => a.id) : [])
  const stats = written != null && slug ? groupStats(active.filter((a) => !skipped.has(a.id)), slug, day) : null
  const recorded = slug && doneOnDay(active, slug, day).size > 0

  // Ohne Einwilligung oder über der Stufe wird nicht geschrieben. Dann darf es
  // auch kein Feld geben, dessen Wert beim Speichern still verfällt.
  // Gemerkt: bei 250 Personen nicht bei jedem Tastendruck neu.
  const { mayMeasure } = billing
  const locked = useMemo(() => new Set(active.filter((a) => !consentStatus(a).mayRecord || !mayMeasure(a)).map((a) => a.id)), [active, mayMeasure])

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
  const rawFields = test ? rawFieldsOf(test, variant) : null
  // Die Strecke der letzten Messung steht vorbelegt da, sobald die Zeile begonnen ist: vorher begänne sie jede Zeile.
  const lastFor = (id: string) => lastDistance(active.find((a) => a.id === id)?.results ?? [], slug, variant)
  const cells = (id: string): (number | null)[] => {
    const typed = (rawFields ?? []).map((f) => entries[`${id}|${f.key}`] ?? null)
    if (!rawFields || typed.every((v) => v == null) || `${id}|distanceM` in entries) return typed
    const last = lastFor(id)
    return rawFields.map((f, i) => (f.key === 'distanceM' ? last : typed[i]))
  }
  const entryOf = (id: string): Record<string, number> | null => {
    if (!test) return null
    if (!rawFields) return entries[id] == null ? null : { [test.primaryMetric]: entries[id] as number }
    const values = cells(id)
    if (hasErrors(rawIssues(test, rawFields, values))) return null
    const got = rawFields.flatMap((f, i) => (values[i] == null ? [] : [[f.key, values[i] as number]]))
    return got.length > 0 ? Object.fromEntries(got) : null
  }
  const started = (id: string) => (rawFields ? rawFields.some((f) => entries[`${id}|${f.key}`] != null) : entries[id] != null)
  const filled = active.filter((a) => !locked.has(a.id) && entryOf(a.id) != null).length

  const issuesOf = (athleteId: string) =>
    !test ? [] : rawFields ? rawIssues(test, rawFields, cells(athleteId)) : valueIssues(test, test.primaryMetric, entries[athleteId])
  const implausible = active.some((a) => !locked.has(a.id) && hasErrors(issuesOf(a.id)))
  // Ein Feld mit Fehler sperrt das Speichern — dann darf der Filter es nicht verstecken.
  const inFilter = new Set(filter.filtered.map((a) => a.id))
  const rows = active.filter((a) => inFilter.has(a.id) || (!locked.has(a.id) && (unread.has(a.id) || hasErrors(issuesOf(a.id)))))

  const save = () => {
    if (focusUnreadable()) return
    if (!test || implausible || !isDay(day)) return
    const performedAt = new Date(`${day}T12:00:00`).toISOString()
    // Die Werte stehen je Personen-ID — die Aktion schreibt sie in EINEM Vorgang.
    const values: Record<string, Record<string, number>> = {}
    for (const athlete of active) {
      const entry = entryOf(athlete.id)
      if (entry == null || locked.has(athlete.id)) continue
      values[athlete.id] = { ...entry, ...variantValues(test.slug, variant) }
    }
    // Die Bedingungen des Testtags gelten für jeden Wert dieses Tages. Ohne
    // sie stünde später an jedem Vergleich «Bedingungen unbekannt», obwohl
    // sie einmal erfasst wurden.
    setWritten(recordForGroup(test.slug, performedAt, values, dayPlan?.conditions, method))
    // Gespeichert ist gespeichert: die Felder leeren, damit «nächste Station»
    // oder ein zweites Tippen dieselben Werte nicht noch einmal anlegt. Was der
    // Bestand nicht annimmt, bleibt stehen, bis es als Sicherung daliegt; was
    // nicht geschrieben wurde (anderer Testtag am selben Tag), bleibt ohnehin.
    const open = foreign ? Object.keys(values) : Object.keys(values).filter((id) => gone.people.some((p) => p.id === id))
    drop(Object.keys(values).filter((id) => !open.includes(id)))
    setWaiting(open)
  }

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to="/trainer">
          <ArrowLeft size={14} aria-hidden />
          {t('coachDash.title')}
        </Link>
      </Button>
      <ScreenHeader eyebrow={t('coachDash.title')} title={t('group.title')} intro={t('group.intro')} />
      {billing.limit && (
        <div className="mb-4">
          <LimitNotice limit={billing.limit} compact />
        </div>
      )}

      <MaxTestWarning test={test} />

      <Panel>
        <PanelHeader title={t('group.station')} note={t('group.stationHint')} />
        <div className="grid gap-3 px-4 py-4 sm:grid-cols-2">
          <label className="block">
            <span className="label-tag">{t('table.test')}</span>
            <select
              className="mt-1 min-h-11 w-full border border-line bg-surface px-2 text-[14px]"
              value={slug}
              onChange={(e) => {
                setSlug(e.target.value)
                const meta = readMeta(`${e.target.value}|${day}`)
                setMethodState(meta.method)
                setVariantState(meta.variant)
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
              className="mt-1 min-h-11 w-full border border-line bg-surface px-2 text-[16px]"
              value={day}
              onChange={(e) => {
                // Wer nach dem Eintippen das Datum berichtigt, behält die Werte.
                const next = `${slug}|${e.target.value}`
                if (Object.keys(readDraft(next)).length > 0) {
                  // Der andere Tag hat eigene Werte: dann gelten auch dessen Verfahren und Variante.
                  const meta = readMeta(next)
                  setMethodState(meta.method)
                  setVariantState(meta.variant)
                } else {
                  writeMeta(next, { method, variant })
                  if (filled > 0) {
                    writeDraft(next, entries)
                    setDraft({ key: next, values: entries })
                    dropDraft(draftKey)
                  }
                }
                setDay(e.target.value)
                setWritten(null)
              }}
            />
            {!isDay(day) && <span role="alert" className="mt-1 block text-[11px] text-critical">{t('validation.date')}</span>}
          </label>
          {dayPlans.length > 1 && (
            <TestDaySelect
              days={dayPlans}
              value={dayPlan!.id}
              onChange={(id) => {
                setTestDayId(id)
                setWritten(null)
              }}
            />
          )}
        </div>
      </Panel>

      {test && active.length === 0 && (
        <Panel className="mt-4">
          <p className="px-4 py-6 text-[14px] text-ink-secondary">{t('group.noAthletes')}</p>
        </Panel>
      )}

      {test && isDay(day) && kioskSupported(slug) && active.length > 0 && written == null && (
        <Button asChild variant="outline" size="md" className="mt-4">
          <Link to={`/trainer/kiosk?test=${slug}&tag=${day}${dayPlan ? `&testtag=${dayPlan.id}` : ''}`} data-testid="group-to-kiosk">{t('group.toKiosk')}</Link>
        </Button>
      )}

      {test && active.length > 0 && written == null && (
        <Panel className="mt-4">
          <PanelHeader
            title={`${pick(test.name, locale)} · ${test.primaryUnit}`}
            subtitle={t('group.rowHint')}
          />
          {methodChoicesFor(slug).length > 0 && (
            <div className="border-b border-line px-4 pb-3">
              <MethodField slug={slug} value={method} onChange={setMethod} />
            </div>
          )}
          {variantFieldsOf(slug).length > 0 && (
            <div className="border-b border-line px-4 py-3">
              <VariantFields slug={slug} values={variant} onChange={(changed) => setVariant({ ...variant, ...changed })} />
            </div>
          )}
          <RosterFilter filter={filter} className="border-b border-line px-4 py-3" />
          <ul className="divide-y divide-line">
            {rows.map((athlete) => (
              <EntryRow
                key={athlete.id}
                id={athlete.id}
                name={nameOf(athlete.id)}
                test={test}
                value={entries[athlete.id] ?? null}
                raw={rawFields ? JSON.stringify(cells(athlete.id)) : undefined}
                variant={variant}
                prefilled={rawFields?.some((f) => f.key === 'distanceM') === true && !(`${athlete.id}|distanceM` in entries) && lastFor(athlete.id) != null}
                skipped={skipped.has(athlete.id)}
                locked={locked.has(athlete.id) ? consentStatus(athlete) : null}
                onChange={setEntry}
                onUnread={markUnread}
              />
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3">
            <Button onClick={save} disabled={filled === 0 || implausible || !isDay(day)}>
              <Check size={15} aria-hidden />
              {t('group.save', { count: filled })}
            </Button>
            <span className="text-[13px] text-ink-muted">
              {implausible && <span role="status">{t('tests.fixErrors')} </span>}
              {t('group.progress', { filled, total: active.filter((a) => !locked.has(a.id) && (!skipped.has(a.id) || started(a.id))).length })}
            </span>
          </div>
        </Panel>
      )}

      {written != null && stats && (
        <Panel className="mt-4">
          <PanelHeader title={t('group.result')} note={t('group.resultHint')} />
          <div className="px-4 py-4">
            <p role="status" className="text-[14px] text-good">
              {t('group.written', { count: written })}
            </p>
            <dl className="mt-3 space-y-1 text-[14px]">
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
              <ExclusionLines excluded={stats.excluded} reasons={['noValue', 'incomparable', 'outdated']} />
              {skipped.size > 0 && <Row label={t('testDay.skippedState')} value={String(skipped.size)} />}
            </dl>
            <p className="mt-3 text-[12px] leading-relaxed text-ink-muted">{t('group.caveat')}</p>
            {/* Ein Doppeltipp auf «Speichern» trifft quer diesen Knopf: der zweite Tipp zählt nicht. */}
            <Button variant="outline" size="sm" className="mt-3" onClick={(e) => { if (e.detail < 2) setWritten(null) }}>
              {t('group.nextStation')}
            </Button>
          </div>
        </Panel>
      )}

      {test && recorded && (
        <Panel className="mt-4 px-4 py-3">
          <Button variant="outline" size="sm" aria-expanded={showValues} onClick={() => setShowValues((v) => !v)} data-testid="group-values">
            {t('testDay.values')}
          </Button>
          {showValues && (
            <div className="mt-2">
              <StationResults athletes={active} testSlug={slug} day={day} testDay={dayPlan} />
            </div>
          )}
        </Panel>
      )}
    </>
  )
}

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
  variant,
  prefilled,
  skipped,
  locked,
  onChange,
  onUnread,
}: {
  id: string
  name: string
  test: TestDefinition
  value: number | null
  /** Rohwerte dieser Person als JSON-Liste (Text, damit `memo` greift). */
  raw?: string
  variant: Record<string, number | null>
  /** Die Strecke stammt aus der letzten Messung, nicht aus dieser Eingabe. */
  prefilled?: boolean
  skipped: boolean
  /** Gesperrt (Einwilligung oder Stufe): statt des Felds der Grund und der Weg. */
  locked: ConsentStatus | null
  onChange: (id: string, value: number | null) => void
  /** Beim Verlassen eines Felds: steht in der Zeile noch Unlesbares? */
  onUnread: (id: string, on: boolean) => void
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { switchAthlete } = useAppData()
  const left = (e: FocusEvent<HTMLLIElement>) => onUnread(id, e.currentTarget.querySelector('[data-unreadable]') != null)
  if (locked) {
    return (
      <li className="flex items-center gap-3 px-4 py-2" data-testid={`group-locked-${id}`}>
        <span className="w-2/5 min-w-0 [overflow-wrap:anywhere] text-[14px]">{name}</span>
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
  const fields = raw != null ? rawFieldsOf(test, variant) : null
  if (fields) {
    const values = JSON.parse(raw as string) as (number | null)[]
    const all = rawIssues(test, fields, values)
    // Fehlende Felder stehen in EINER, immer vorhandenen Zeile: fünfzehn Meldungen auf einmal verschöben die ganze Liste.
    const missing = all.filter((x) => x.messageKey === 'validation.required').length
    const issues = all.filter((x) => x.messageKey !== 'validation.required')
    return (
      <li onBlur={left} className="px-4 py-2 [contain-intrinsic-size:auto_160px] [content-visibility:auto]" data-testid={`group-row-${id}`}>
        <span className="block [overflow-wrap:anywhere] text-[14px]">
          {name}
          {skipped && <span className="ml-2 text-[11px] text-ink-muted">{t('testDay.skippedState')}</span>}
        </span>
        <span data-testid={`group-open-${id}`} className="block min-h-4 text-[12px] leading-4 text-critical">
          {missing > 0 ? t('group.openFields', { count: missing }) : ''}
        </span>
        <div className="mt-1 grid grid-cols-2 gap-2">
          {fields.map((field, i) => {
            const shared = {
              label: t(`fields.${field.labelKey ?? field.key}`),
              value: values[i],
              onChange: (next: number | null) => onChange(`${id}|${field.key}`, next),
              issues: issues.filter((x) => x.field === field.key),
            }
            return field.type === 'duration' ? (
              <DurationField key={field.key} {...shared} />
            ) : (
              <div key={field.key}>
                <NumberField {...shared} unit={field.unit} step={field.step ?? (field.type === 'integer' ? 1 : 0.1)} />
                {prefilled && field.key === 'distanceM' && values[i] != null && <p className="mt-1 text-[12px] text-ink-muted">{t('tests.fromLast')}</p>}
              </div>
            )
          })}
        </div>
      </li>
    )
  }
  return (
    // Zeilen ausserhalb des Bildschirms rechnet der Browser nicht bei jedem Tastendruck neu aus.
    <li onBlur={left} className="flex items-center gap-3 px-4 py-2 [contain-intrinsic-size:auto_92px] [content-visibility:auto]">
      <span className="w-2/5 min-w-0 [overflow-wrap:anywhere] text-[14px]">
        {name}
        {skipped && <span className="block text-[11px] text-ink-muted">{t('testDay.skippedState')}</span>}
      </span>
      <div className="flex-1">
        <NumberField
          label={name}
          unit={test.primaryUnit}
          value={value}
          onChange={(next) => onChange(id, next)}
          step={0.1}
          issues={valueIssues(test, test.primaryMetric, value)}
        />
      </div>
    </li>
  )
})

/**
 * Pflichtfelder, wenn der Leitwert errechnet wird oder ohne weitere Angaben
 * nichts bedeutet (Last, Strecke, Radzeit …); sonst `null` (Leitwert direkt).
 * Ohne diese Angaben gälten zwei verschiedene Lasten als dieselbe Messung.
 */
function rawFieldsOf(test: TestDefinition, variant: Record<string, number | null>) {
  // Die feste Vorschrift des Tragetests nennt die Strecke schon.
  const fixed = variantFixesConditions({ testSlug: test.slug, values: variant as Record<string, number> })
  const needed = test.fields.filter((f) => f.type !== 'choice' && (f.required || EITHER[test.slug]?.includes(f.key)) && !(fixed && f.key === 'distanceM'))
  return needed.length === 1 && needed[0].key === test.primaryMetric ? null : needed
}

/** Wahlfelder, von denen eines gebraucht wird, weil sonst kein Leitwert entsteht. */
const EITHER: Record<string, string[]> = { drop_jump_rsi: ['flightTimeMs', 'reboundHeightCm'] }

/** Fehler einer Zeile mit Rohwerten. Angefangen und nicht fertig sperrt: sonst ginge die Person still leer aus. */
function rawIssues(test: TestDefinition, fields: TestDefinition['fields'], values: (number | null)[]): ValidationIssue[] {
  if (values.every((v) => v == null)) return []
  const got = Object.fromEntries(fields.map((f, i) => [f.key, values[i]]))
  const either = EITHER[test.slug] ?? []
  const none = !either.some((key) => got[key] != null)
  return [
    ...fields.flatMap((f, i) =>
      values[i] != null ? valueIssues(test, f.key, values[i])
        : f.required || (none && f.key === either[0]) ? [{ field: f.key, severity: 'error' as const, messageKey: 'validation.required' }] : [],
    ),
    ...crossIssues(got, test.slug),
  ]
}

const fmt = (value: number | null, locale: AppLocale) =>
  value == null ? '—' : formatNumber(value, locale, 2)

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="readout text-right">{value}</dd>
    </div>
  )
}
