import { PersonName } from './PersonName'
import { focusUnreadable } from '@/lib/focusUnreadable'
import { useAthleteNames } from './useAthleteNames'
import { useDraftMeta } from './useDraftMeta'
import { SyncParams } from './SyncParams'
import { draftKeyFor, readDraft, readMeta, writeDraftEntry, writeMeta, type DraftMeta } from './groupDraft'
import { hasUnsaved, savedOnly } from './savedOnly'
import { toAppLocale } from '@/i18n/locales'
import { formatResultValue } from '@/lib/resultView'
import { useDraftGuard } from './draftGuard'
import { teamRoster } from '@/domain/athleteName'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useBlocker, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Check, ChevronRight, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useBilling } from '@/features/billing/BillingProvider'
import { consentStatus } from '@/domain/consent'
import { TEST_CATALOG, getTest } from '@/data/testCatalog'
import { isDay } from '@/domain/inputValidation'
import { attemptIssues, bestInputIndex, doneOnDay, kioskResult, kioskSupported, MAX_ATTEMPTS, nextOpen, type AttemptInput } from '@/domain/kiosk'
import { formatInputNumber, formatNumber, readInputNumber } from '@/lib/format'
import { stationState, withSkipped } from '@/domain/testDay'
import { TestDaySelect } from './TestDaySelect'
import { LostDay } from './LostDay'
import { NO_DAY, useStationDay } from './useStationDay'
import { RosterFilter } from './RosterFilter'
import { useRosterFilter } from './useRosterFilter'
import { matchesRoster } from '@/domain/rosterFilter'
import { pick } from '@/i18n/pick'
import { cn } from '@/lib/utils'
import { methodChoicesFor } from '@/data/protocolTexts'
import { VariantFields, VariantMark } from '@/features/shared/VariantFields'
import { variantFieldsOf } from '@/domain/testVariants'
import { variantValues } from '@/domain/testVariantEntry'
import { MethodField } from '@/features/shared/MethodField'
import { testImageUrl } from '@/data/testImages'
import { MaxTestWarning } from '@/features/tests/MaxTestWarning'
import { AREA_IMAGES } from '@/data/visuals'
import { localDay, resultDay } from '@/domain/diary'

/**
 * Kiosk-Modus (Produktdoktrin §16): ein Gerät an der Station.
 *
 * Kein Dashboard, keine Navigation, kein Abmelden je Athlet. Athlet antippen,
 * bis zu drei Versuche, ungültige markieren, der beste gültige zählt, weiter
 * zum nächsten. Läuft ohne Netz; alles bleibt auf dem Gerät. Gespeichert wird
 * mit den Rohversuchen, ungültige bleiben stehen (nichts wird gelöscht).
 */
const blank = () => Array.from({ length: MAX_ATTEMPTS }, () => ({ text: '', valid: true }))

export function KioskScreen() {
  const { t, i18n } = useTranslation()
  const locale = useLocale()
  const navigate = useNavigate()
  const { role, athletes, testDays, recordKioskResult, saveTestDay, storageBlocked, unsavedResults, unsavedOf, discardUnsaved, gone, refusedGone } = useAppData()
  const confirmDraftLoss = useDraftGuard()
  const billing = useBilling()
  const [params] = useSearchParams()
  const [slug, setSlug] = useState(() => {
    const wanted = params.get('test')
    return wanted && getTest(wanted) ? wanted : ''
  })
  const [day, setDay] = useState(() => {
    const wanted = params.get('tag') ?? ''
    return isDay(wanted) ? wanted : localDay()
  })
  const [chosen, setSelected] = useState<string | null>(null)
  // Bekam sie inzwischen eine neue Kennung, ist es noch dieselbe Person.
  const selected = chosen && (gone.renamed[chosen] ?? chosen)
  const [fields, setFields] = useState(blank)
  const { home, setHome, follow, dayPlan, dayPlans, lost, draftKey } = useStationDay(testDays, slug, day, params.get('testtag'))
  /** Einmal je Station gewählt, gilt für alle — auch die Wahl vom Testtag; ohne Wahl unbekannt. */
  const [{ method, variant }, setMeta] = useDraftMeta(draftKey)
  const setMethod = (next: string | null) => setMeta({ method: next, variant })
  const [flash, setFlash] = useState<string | null>(null)
  const nameOf = useAthleteNames()
  const heading = useRef<HTMLHeadingElement>(null)
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (left) heading.current?.focus()
  }, [left])

  const test = slug ? getTest(slug) : undefined
  const roster = useMemo(() => {
    return dayPlan ? dayPlan.athleteIds.flatMap((id) => athletes.find((a) => a.id === id && !a.archived) ?? []) : teamRoster(athletes)
  }, [athletes, dayPlan])
  const filter = useRosterFilter(roster, nameOf)
  const done = useMemo(() => doneOnDay(savedOnly(roster, unsavedResults), slug, day), [roster, slug, day, unsavedResults])
  const [skipHeld, setSkipHeld] = useState(false)
  // Zurück-Taste und Neuladen: Angefangenes geht nur nach Rückfrage.
  const dirty = useRef(false)
  const leave = useRef(() => {})
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty.current && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    if (blocker.state !== 'blocked') return
    if (window.confirm(t('kiosk.discard'))) {
      leave.current()
      blocker.proceed()
    } else blocker.reset()
  }, [blocker, t])
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty.current) event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])
  // Ein vorhandener Wert dieser Person (auch aus einem anderen Fenster) wird genannt.
  const [seen, setSeen] = useState({ id: '', value: '' })
  const [saveHeld, setSaveHeld] = useState(false)
  useEffect(() => {
    if (!saveHeld) return
    const timer = setTimeout(() => setSaveHeld(false), 800)
    return () => clearTimeout(timer)
  }, [saveHeld])
  const order = useMemo(() => roster.map((a) => a.id), [roster])
  // Auf einem anderen Gerät gelöscht, während sie hier an der Reihe ist: die
  // Versuche bleiben stehen, bis jemand weitergeht (`domain/goneAthletes.ts`).
  const stray = gone.people.find((p) => p.id === selected && !order.includes(p.id)) ?? null
  const listed = roster.find((a) => a.id === selected)
  // Wird die Person im anderen Fenster herausgenommen, bleibt die Karte, solange etwas offen ist.
  const open = !!selected && (fields.some((f) => f.text.trim() !== '') || unsavedOf(selected, slug, day).length > 0)
  // Einmal so gezeigt, bleibt sie bis zu einer Wahl — auch mit geleertem Feld.
  const [kept, setKept] = useState<string | null>(null)
  if (selected && !listed && open && kept !== selected) setKept(selected)
  const selectedAthlete = listed ?? stray ?? (open || (!!selected && kept === selected) ? (athletes.find((a) => a.id === selected) ?? null) : null)
  const existing = selectedAthlete
    ? savedOnly([selectedAthlete], unsavedResults)[0]
        .results.filter((r) => r.testSlug === slug && resultDay(r.performedAt) === day)
        .map((r) => formatResultValue(r, locale))
        .join(' · ')
    : ''
  if (seen.id !== (selectedAthlete?.id ?? '') || seen.value !== existing) {
    // Erscheint er unter den Fingern, ist die Taste kurz gesperrt.
    if (seen.id === selectedAthlete?.id && !seen.value && existing) setSaveHeld(true)
    setSeen({ id: selectedAthlete?.id ?? '', value: existing })
  }
  // Ausgelassene zählen nicht zum Nenner und werden nicht als nächste aufgerufen.
  const skipped = new Set(dayPlan ? roster.filter((a) => stationState(dayPlan, a, slug) === 'skipped').map((a) => a.id) : [])

  if (role !== 'coach') {
    return <EmptyState title={t('group.soloTitle')} body={t('group.soloBody')} action={<Button asChild variant="primary" size="md"><Link to="/profil">{t('coachDash.switchMode')}</Link></Button>} />
  }

  // Dieselbe Prüfung wie das Zahlenfeld: nie still umdeuten, nie still weglassen.
  const locale2 = toAppLocale(i18n.resolvedLanguage)
  const read = fields.map((f) => readInputNumber(f.text, locale2).value)
  const unreadable = fields.map((f, i) => f.text.trim() !== '' && read[i] == null)
  const inputs: AttemptInput[] = fields.map((f, i) => ({ value: read[i], valid: f.valid }))
  // Für jemanden, den es hier nicht mehr gibt, liegt genau das schon in der Sicherung: dann ist nichts mehr zu verwerfen.
  const [handed, setHanded] = useState<string | null>(null)
  const typedNow = JSON.stringify([selected, slug, day, fields])
  const started = fields.some((f) => f.text.trim() !== '') && !(stray && refusedGone === 'kept' && handed === typedNow)
  const discard = () => {
    if (selectedAthlete) discardUnsaved(selectedAthlete.id, slug, day)
  }
  const confirmDiscard = () => {
    const open = !!selectedAthlete && (started || unsavedOf(selectedAthlete.id, slug, day).length > 0)
    if (open && !window.confirm(t('kiosk.discard'))) return false
    discard()
    dirty.current = false
    return true
  }
  dirty.current = !!selectedAthlete && (started || hasUnsaved(selectedAthlete, slug, day, unsavedResults))
  leave.current = discard
  const preview = slug ? kioskResult(slug, inputs) : null
  const bestIdx = slug ? bestInputIndex(slug, inputs) : -1
  const blocked = (a: (typeof roster)[number]) => !consentStatus(a).mayRecord || !billing.mayMeasure(a)
  // Gesperrte können keinen Wert bekommen: sie zählen nicht zum Nenner, sonst
  // käme «alle gemessen» nie und «nächste offene» liefe ins Leere.
  const locked = roster.filter((a) => blocked(a) && !done.has(a.id) && !skipped.has(a.id)).length
  const settled = done.size + skipped.size + locked
  const planned = roster.length - skipped.size - locked
  // Wer nach Sportart filtert, arbeitet diese Gruppe ab: «nächste offene» bleibt darin.
  const inSport = new Set(filter.sport ? roster.filter((a) => matchesRoster(a, '', '', filter.sport)).map((a) => a.id) : order)
  const callable = () => order.filter((id) => inSport.has(id) && !blocked(roster.find((a) => a.id === id)!))

  const hasNext = callable().some((id) => !done.has(id) && !skipped.has(id))

  const pick1 = (id: string) => {
    setSelected(id)
    setFields(blank())
    setFlash(null)
  }

  // Der Testtag ist weg: was getippt ist, bleibt stehen, bis jemand entscheidet.
  const typed = fields.map((f) => f.text.trim()).filter(Boolean).join(' · ')
  const plainKey = draftKeyFor(slug, day)
  const plain = lost ? readMeta(plainKey) : null
  const unset = (m: DraftMeta) => m.method == null && Object.values(m.variant).every((v) => v == null)
  const canKeep = !!plain && ((unset(plain) && Object.keys(readDraft(plainKey)).length === 0) || (plain.method === method && Object.keys({ ...plain.variant, ...variant }).every((k) => (plain.variant[k] ?? null) === (variant[k] ?? null))))
  const leaveFor = (id: string | null) => {
    setFields(blank())
    setSelected(null)
    setFlash(null)
    setHome(id)
    setLeft((n) => n + 1)
  }

  const save = () => {
    if (focusUnreadable()) return
    if (!test || !selectedAthlete || !preview || unreadable.some(Boolean)) return
    const performedAt = new Date(`${day}T12:00:00`).toISOString()
    const measured = { ...preview, values: { ...preview.values, ...variantValues(slug, variant) } }
    const ok = recordKioskResult(selectedAthlete.id, slug, performedAt, measured, dayPlan?.conditions, method)
    if (!ok) return setHanded(typedNow)
    // Der angefangene Wert aus Testtag oder Gruppentest ist damit überholt.
    writeDraftEntry(draftKeyFor(slug, day, dayPlan?.id), selectedAthlete.id, null)
    const value = Object.values(preview.values)[0]
    setFlash(t('kiosk.saved', { name: nameOf(selectedAthlete.id), value: formatNumber(value, locale, 2), unit: test.primaryUnit }))
    const nowDone = new Set([...done, ...skipped]).add(selectedAthlete.id)
    const next = nextOpen(callable(), nowDone, selectedAthlete.id)
    setFields(blank())
    setSelected(next)
    // Die Namenssuche galt dieser Person; die nächste beginnt ohne sie.
    filter.setQuery('')
  }

  const toggleSkip = () => {
    if (!dayPlan || !selectedAthlete) return
    const skip = !skipped.has(selectedAthlete.id)
    if (skip) {
      // Einmal fragen: nach Feldern und Ungesichertem zusammen, sonst nach dem Entwurf.
      const open = started || unsavedOf(selectedAthlete.id, slug, day).length > 0
      if (open && !window.confirm(t('kiosk.discard'))) return
      if (!confirmDraftLoss(day, [slug], selectedAthlete.id, dayPlan.id, open)) return
    }
    saveTestDay(withSkipped(dayPlan, selectedAthlete.id, slug, skip))
    // Ein Doppeltipp träfe schon die nächste Person oder die umbenannte Taste.
    setSkipHeld(true)
    setTimeout(() => setSkipHeld(false), 800)
    if (!skip) return
    setSelected(nextOpen(callable(), new Set([...done, ...skipped]).add(selectedAthlete.id), selectedAthlete.id))
    setFields(blank())
    setFlash(null)
  }

  const exit = () => confirmDiscard() && navigate(dayPlan ? `/trainer/testtag/${dayPlan.id}${slug ? `?station=${slug}` : ''}` : '/trainer/testtag')

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 pb-8 pt-[max(1rem,env(safe-area-inset-top))]" data-testid="kiosk">
      <header className="flex items-center justify-between gap-3 py-3">
        <div className="min-w-0">
          <p className="eyebrow">{t('kiosk.title')}</p>
          <h1 ref={heading} tabIndex={-1} className="font-display text-[22px] leading-tight font-bold [overflow-wrap:anywhere] hyphens-auto">{test ? `${pick(test.name, locale)} · ${test.primaryUnit}` : t('kiosk.chooseTest')}</h1>
        </div>
        <Button variant="outline" size="md" onClick={exit} data-testid="kiosk-exit">
          <X size={16} aria-hidden />
          {t('kiosk.exit')}
        </Button>
      </header>

      <SyncParams values={{ test: slug || null, tag: isDay(day) ? day : null, testtag: home }} />
      {storageBlocked && (
        <p role="alert" data-testid="storage-blocked" className="mb-3 rounded-[14px] bg-critical/10 px-3 py-2 text-[14px]">
          {t('storage.blocked')}
        </p>
      )}

      {!test && (
        <div className="space-y-3" data-testid="kiosk-setup">
          <label className="block">
            <span className="label-tag">{t('table.test')}</span>
            <select className="mt-1 h-14 rounded-[14px] border border-line-strong! bg-surface-raised px-3.5 text-[16px] w-full" value={slug} disabled={!isDay(day)} onChange={(e) => {
              follow(e.target.value, day)
              setSlug(e.target.value)
            }} data-testid="kiosk-test">
              <option value="">{t('group.chooseTest')}</option>
              {TEST_CATALOG.filter((e) => kioskSupported(e.slug)).map((e) => (
                <option key={e.slug} value={e.slug}>{pick(e.name, locale)}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label-tag">{t('group.day')}</span>
            <input type="date" className="mt-1 h-14 rounded-[14px] border border-line-strong! bg-surface-raised px-3.5 text-[16px] w-full" value={day} onChange={(e) => {
              follow(slug, e.target.value)
              setDay(e.target.value)
            }} />
            {!isDay(day) && <span role="alert" className="mt-1 block text-[13px] text-critical">{t('validation.date')}</span>}
          </label>
          <p className="text-[12px] text-ink-muted">{t('kiosk.supportedNote')}</p>
        </div>
      )}

      {test && !kioskSupported(slug) && (
        <EmptyState heading="h2" title={t('kiosk.unsupportedTitle')} body={t('kiosk.unsupportedBody')} action={<Button asChild variant="primary" size="md"><Link to={`/trainer/gruppentest?test=${slug}&tag=${day}${dayPlan ? `&testtag=${dayPlan.id}` : ''}`}>{t('group.title')}</Link></Button>} />
      )}

      {test && lost && (
        <>
          <LostDay
            slug={slug}
            deleted={!testDays.some((d) => d.id === home)}
            open={typed && selectedAthlete ? [{ id: selectedAthlete.id, name: nameOf(selectedAthlete.id), text: `${typed} ${test.primaryUnit}` }] : []}
            meta={{ method, variant }}
            others={dayPlans}
            onChoose={(id) => confirmDiscard() && leaveFor(id)}
            keepLabel={t(!typed ? 'group.lostGo' : canKeep ? 'group.lostKeep' : 'group.lostOpen')}
            onKeep={() => {
              if (canKeep) {
                writeMeta(plainKey, { method, variant })
                setHome(NO_DAY)
                setLeft((n) => n + 1)
              } else if (confirmDiscard()) leaveFor(NO_DAY)
            }}
            onDiscard={typed ? () => {
              if (!window.confirm(t('kiosk.discard'))) return
              discard()
              leaveFor(null)
            } : undefined}
          />
          {Object.keys(readDraft(draftKey)).length > 0 && (
            <Button asChild variant="ghost" size="sm" className="mt-3 min-h-11">
              <Link to={`/trainer/gruppentest?test=${slug}&tag=${day}&testtag=${home}`}>{t('group.title')}</Link>
            </Button>
          )}
        </>
      )}

      {test && !lost && kioskSupported(slug) && (
        <>
          {/* Das Testbild als Band: erkennbar aus der Distanz, ohne Text. */}
          <div className="relative mb-3 h-28 overflow-hidden rounded-[24px]" aria-hidden data-testid="kiosk-photo">
            <img src={testImageUrl(slug) ?? AREA_IMAGES.testDay} alt="" decoding="async" className="size-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[color-mix(in_oklab,var(--k-ink)_55%,transparent)] to-transparent" />
          </div>
          <div className="mb-3" aria-live="polite">
            <div className="flex items-center justify-between text-[13px] text-ink-secondary">
              <span data-testid="kiosk-progress">{t('kiosk.progress', { done: done.size, total: planned })}</span>
              {flash && <span role="status" className="text-accent-text" data-testid="kiosk-flash">{flash}</span>}
            </div>
            <div className="mt-1.5 h-2 rounded-pill bg-surface-sunken" aria-hidden>
              <i className="block h-full rounded-pill bg-[var(--k-green)]" style={{ width: `${planned === 0 ? 0 : Math.min(100, (done.size / planned) * 100)}%` }} />
            </div>
          </div>

          <MaxTestWarning test={test} />

          {!selectedAthlete && (dayPlans.length > 1 || (dayPlans.length === 1 && !dayPlan)) && (
            <div className="mb-3">
              <TestDaySelect days={dayPlans} value={dayPlan?.id ?? NO_DAY} onChange={setHome} />
            </div>
          )}

          {roster.length === 0 && <p className="py-6 text-[15px] text-ink-secondary">{t('group.noAthletes')}</p>}

          {!selectedAthlete && roster.length > 0 && settled === roster.length && locked < roster.length && (
            <div className="deep-card p-6 text-center" data-testid="kiosk-all-done">
              <p className="font-display text-[26px] font-semibold">{t('kiosk.allDone')}</p>
              <p className="mt-1 text-[14px] text-[color:var(--k-deep-soft)]">{locked > 0 ? t('kiosk.allDoneLocked', { count: locked }) : t('kiosk.allDoneBody')}</p>
              <Button asChild variant="primary" size="lg" className="mt-4"><Link to={dayPlan ? `/trainer/gruppenbericht?testtag=${dayPlan.id}` : '/trainer/gruppenbericht'}>{t('kiosk.report')}</Link></Button>
            </div>
          )}

          {!selectedAthlete && roster.length > 0 && methodChoicesFor(slug).length > 0 && (
            <div className="my-3">
              <MethodField slug={slug} value={method} onChange={setMethod} />
            </div>
          )}

          {!selectedAthlete && roster.length > 0 && variantFieldsOf(slug).length > 0 && (
            <div className="my-3">
              <VariantFields slug={slug} values={variant} onChange={(changed) => setMeta({ method, variant: { ...variant, ...changed } })} />
            </div>
          )}

          {/* Die Liste bleibt auch nach dem letzten Wert: so ist ein bewusster Neuversuch möglich. */}
          {/* Nach «Speichern» steht sie, wo eben der Knopf war: der zweite Tipp eines Doppeltipps (detail ≥ 2) wählt niemanden. */}
          {!selectedAthlete && roster.length > 0 && (
            <>
              <RosterFilter filter={filter} className="mb-3" />
              {hasNext && (
              <Button variant="primary" size="lg" className="mb-3 min-h-16 w-full text-[18px]" onClick={(e) => { const n = nextOpen(callable(), new Set([...done, ...skipped]), null); if (n && e.detail < 2) pick1(n) }} data-testid="kiosk-next-open">
                {t('kiosk.nextOpen')}
                <ChevronRight size={20} aria-hidden />
              </Button>
              )}
              <ul className={cn('grid gap-2 sm:grid-cols-2', settled === roster.length && 'mt-3')} data-testid="kiosk-list">
                {filter.filtered.map((a) => {
                  const isDone = done.has(a.id)
                  const isBlocked = blocked(a)
                  return (
                    <li key={a.id}>
                      <button
                        type="button"
                        disabled={isBlocked}
                        onClick={(e) => { if (e.detail < 2) pick1(a.id) }}
                        data-testid={`kiosk-athlete-${a.id}`}
                        className={cn('flex min-h-16 w-full items-center gap-3 rounded-[18px] border px-4 text-left text-[17px]', isDone ? 'border-accent bg-accent-quiet' : 'border-line bg-surface', isBlocked && 'opacity-50')}
                      >
                        <span className="min-w-0 flex-1 py-1 [overflow-wrap:anywhere]"><PersonName name={nameOf(a.id)} /></span>
                        {isDone && <Check size={20} aria-hidden className="text-accent-text" />}
                        {isBlocked && <span className="text-[12px] text-ink-muted">{t('kiosk.blocked')}</span>}
                        {skipped.has(a.id) && <span className="text-[12px] text-ink-muted">{t('testDay.skippedState')}</span>}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          )}

          {selectedAthlete && (
            <section data-testid="kiosk-entry" aria-label={nameOf(selectedAthlete.id)}>
              <p className="font-display text-[34px] leading-tight font-semibold [overflow-wrap:anywhere]" data-testid="kiosk-athlete-name"><PersonName name={nameOf(selectedAthlete.id)} /></p>
              {!listed && (
                <p role="status" className="mt-1 text-[14px] font-semibold" data-testid="kiosk-stray">{t(selectedAthlete.archived ? 'coach.archived' : dayPlan ? 'group.notInDay' : 'group.notInTeam')}</p>
              )}
              {methodChoicesFor(slug).length > 0 && (
                <p className="mt-1 text-[14px] text-ink-secondary" data-testid="kiosk-method">
                  {t('protocol.method')}: {t(method ? `protocol.methods.${method}` : 'protocol.methodUnstated')}
                </p>
              )}
              {variantFieldsOf(slug).length > 0 && (
                <p className="mt-1 text-[14px] text-ink-secondary" data-testid="kiosk-variant">
                  {t('variants.title')}<VariantMark result={{ testSlug: slug, values: variantValues(slug, variant) }} />
                </p>
              )}
              <ul className="mt-3 space-y-3">
                {fields.map((f, i) => {
                  const isBest = bestIdx === i
                  const invalid = !f.valid
                  const issues = unreadable[i]
                    ? [{ messageKey: 'validation.notANumber', values: { example: formatInputNumber(92.5, locale2) } }]
                    : attemptIssues(slug, inputs[i])
                  return (
                    <li key={i} className={cn('rounded-[20px] border p-3', isBest ? 'border-accent bg-accent-quiet' : 'border-line')} data-testid={`kiosk-attempt-${i + 1}`}>
                      <div className="flex items-center justify-between">
                        <span className="label-tag">{t('kiosk.attempt', { n: i + 1 })}</span>
                        {isBest && <span className="inline-flex items-center gap-1 text-[12px] font-medium text-accent-text" data-testid="kiosk-best"><Check size={14} aria-hidden />{t('kiosk.best')}</span>}
                        {invalid && <span className="text-[12px] text-ink-muted">{t('kiosk.invalid')}</span>}
                      </div>
                      <div className="mt-2 flex items-stretch gap-2">
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label={`${t('kiosk.attempt', { n: i + 1 })} (${test.primaryUnit})`}
                          value={f.text}
                          aria-invalid={issues.length > 0 || undefined}
                          data-unreadable={unreadable[i] || undefined}
                          aria-describedby={issues.length > 0 ? `kiosk-fehler-${i + 1}` : undefined}
                          onChange={(e) => {
                            const next = fields.map((x, j) => (j === i ? { ...x, text: e.target.value } : x))
                            setFields(next)
                            // Alles geleert: ein nicht gesicherter Wert ist verworfen.
                            if (next.every((x) => x.text.trim() === '')) discard()
                          }}
                          className={cn('min-h-16 w-full min-w-0 flex-1 rounded-[14px] border border-line-strong! bg-surface-raised px-3.5 text-[30px] readout', invalid && 'line-through opacity-60')}
                          data-testid={`kiosk-input-${i + 1}`}
                        />
                        <button
                          type="button"
                          aria-pressed={invalid}
                          onClick={() => setFields((cur) => cur.map((x, j) => (j === i ? { ...x, valid: !x.valid } : x)))}
                          className={cn('min-h-16 min-w-24 rounded-[14px] border px-3 text-[14px]', invalid ? 'border-ink-secondary bg-surface-sunken' : 'border-line')}
                          data-testid={`kiosk-invalid-${i + 1}`}
                        >
                          {t('kiosk.markInvalid')}
                        </button>
                      </div>
                      {issues.length > 0 && (
                        <p id={`kiosk-fehler-${i + 1}`} role="alert" className="mt-2 text-[13px] text-critical">
                          {issues.map((issue) => t(issue.messageKey, issue.values)).join(' · ')}
                        </p>
                      )}
                    </li>
                  )
                })}
              </ul>
              {hasUnsaved(selectedAthlete, slug, day, unsavedResults) && (
                <p role="alert" className="mt-3 text-[15px] font-semibold text-critical" data-testid="kiosk-save-failed">{t('testDay.notSaved')}</p>
              )}
              {existing && (
                <p role="status" className="mt-3 text-[15px] font-semibold" data-testid="kiosk-existing">{t('kiosk.existing', { value: existing })}</p>
              )}
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <Button variant="primary" size="lg" className="min-h-16 text-[18px]" disabled={!preview || saveHeld || unreadable.some(Boolean)} onClick={save} data-testid="kiosk-save">
                  {t(existing ? 'testDay.saveAgain' : 'kiosk.saveNext')}
                </Button>
                <Button variant="outline" size="lg" className="min-h-16" onClick={() => confirmDiscard() && setSelected(null)} data-testid="kiosk-back">
                  {t('kiosk.backToList')}
                </Button>
              </div>
              {dayPlan && listed && !done.has(selectedAthlete.id) && (
                <Button variant="ghost" size="lg" className="mt-2 min-h-16 w-full" onClick={toggleSkip} disabled={skipHeld} data-testid="kiosk-skip">
                  {t(skipped.has(selectedAthlete.id) ? 'testDay.unskip' : 'testDay.skip')}
                </Button>
              )}
              <p className="mt-3 text-[12px] text-ink-muted">{t('kiosk.rule')}</p>
            </section>
          )}
        </>
      )}

      <p className="mt-auto pt-6 text-[12px] text-ink-muted">{t('kiosk.offline')}</p>
    </div>
  )
}
