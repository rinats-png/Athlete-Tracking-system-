import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, ArrowRight, Check, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { NumberField } from '@/components/ui/NumberField'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SportList } from './SportList'
import { Atmosphere } from '@/features/auth/Atmosphere'
import { useAppData } from '@/lib/store/AppDataProvider'
import { disciplineById } from '@/data/sportProfiles'
import { getTest } from '@/data/testCatalog'
import { EQUIPMENT_PRESETS, equipmentFor } from '@/data/equipmentPresets'
import { readOwnedEquipment, writeOwnedEquipment } from '@/features/tests/EquipmentFilter'
import { PERFORMANCE_LEVELS, type PerformanceLevel, type Sex } from '@/types/domain'
import { newId } from '@/lib/store/localStore'
import { ageFromBirthDate } from '@/lib/format'
import { ageClass } from '@/domain/ageClass'
import { buildDiagnosticProfile, type RankedTest } from '@/domain/diagnosticProfile'
import { cn } from '@/lib/utils'
import { pick } from '@/i18n/pick'
import { useLocale } from '@/features/shared/useLocale'
import { readAccount } from '@/features/auth/account'
import { chooseRole } from '@/features/auth/roleSync'
import { localDay } from '@/domain/diary'

/**
 * Der Einstieg (Konzept §3).
 *
 * DER LEITGEDANKE: jede Frage sagt, was sie freischaltet. Diese App
 * vergleicht einen Menschen mit benannten Referenzgruppen — ohne Geschlecht
 * passt keine, ohne Geburtsdatum keine Altersklasse, ohne Sportart keine
 * Athletenkohorte. Steht das an der Frage, ist es keine Datensammelei mehr,
 * sondern ein nachvollziehbarer Handel.
 *
 * Die Rolle wird bei der Registrierung gewählt und hier nicht noch einmal
 * gefragt; der erste Schritt erlaubt nur, sie zu wechseln.
 *
 *   testen   Was KYDON ist → Person (Pflicht: Geschlecht, Geburtsdatum) →
 *            Weg (Fitness-Check, Sportdiagnostik, Einzeltest) → Sportart
 *            (nur Sportdiagnostik) → Material und Zeit → Startplan
 *   Team     Was KYDON ist → Athleten → fertig
 *   beides   der eigene Weg, danach die Athleten
 *
 * Alles Weitere (Ziel, Rhythmus, weitere Sportarten, frühere Werte) steht im
 * Profil und wird erst gebraucht, wenn jemand es will.
 *
 * Der Trainer richtet nicht sich selbst ein, sondern seine Athleten. Ihn
 * durch einen Fragebogen über seinen eigenen Körper zu schicken wäre der
 * falsche Fragebogen an die falsche Person.
 *
 * FORTSETZBAR: jeder Schritt schreibt sofort in den Bestand, und der Stand
 * liegt in `profile.onboardingStep`. Wer bei Schritt sechs das Telefon
 * weglegt, steht beim nächsten Öffnen bei Schritt sechs. Der frühere Ablauf
 * hielt alles im Zustand des Bildschirms — ein Neuladen kostete alles.
 *
 * Als abgeschlossen gilt der Einstieg erst, wenn der Startplan verlassen
 * wurde. Stünde der Abschluss schon beim Speichern im Bestand, übernähme die
 * App sofort, und der Plan — der eigentliche Ertrag — erschiene nie.
 */

const SOLO_STEPS = ['intro', 'person', 'way', 'sport', 'equipment', 'plan'] as const
const COACH_STEPS = ['intro', 'athletes', 'plan'] as const
const BOTH_STEPS = ['intro', 'person', 'way', 'sport', 'equipment', 'athletes', 'plan'] as const
type Step = (typeof BOTH_STEPS)[number]

/** Zeitbudget in Minuten → wie viele Tests zum Start vorgeschlagen werden. */
const TIME_OPTIONS = { '15': 1, '30': 2, '60': 3 } as const
type TimeBudget = keyof typeof TIME_OPTIONS

interface Draft {
  sex: Sex | null
  birthDate: string
  heightCm: number | null
  weightKg: number | null
  trainingAgeYears: number | null
  sessionsPerWeek: number | null
  performanceLevel: PerformanceLevel | null
  disciplineId: string | null
  presets: string[]
  time: TimeBudget
  athleteNames: string[]
}

/** Eingetragen, aber ausserhalb der Grenzen des Bestands (Schema): der Datensatz wäre danach nicht lesbar. */
const outside = (v: number | null, min: number, max: number) => v != null && (v < min || v > max)

export function OnboardingFlow({ onDone }: { onDone: (path: string) => void }) {
  const { t } = useTranslation()
  const lang = useLocale()
  const { data, role, setRole, addAthlete, saveProfile, saveBiometric } = useAppData()
  const [tests, setTests] = useState(() => readAccount()?.tests === true)
  const steps: readonly Step[] = role !== 'coach' ? SOLO_STEPS : tests ? BOTH_STEPS : COACH_STEPS

  const [index, setIndex] = useState(() => {
    const stored = data.profile.onboardingStep
    // Ein Schrittstand aus einem früheren Ablauf darf nicht an den
    // Pflichtangaben vorbeiführen.
    const person = steps.indexOf('person')
    if (person >= 0 && (data.profile.sex == null || !data.profile.birthDate)) {
      return Math.min(stored, person)
    }
    return stored
  })
  const [draft, setDraft] = useState<Draft>(() => ({
    sex: data.profile.sex,
    birthDate: data.profile.birthDate ?? '',
    heightCm: data.profile.heightCm,
    weightKg: data.biometrics.find((b) => b.bodyWeightKg != null)?.bodyWeightKg ?? null,
    trainingAgeYears: data.profile.trainingAgeYears,
    sessionsPerWeek: data.profile.sessionsPerWeek,
    performanceLevel: data.profile.performanceLevel,
    disciplineId: data.profile.disciplineId,
    presets: [],
    time: '60',
    athleteNames: [],
  }))
  const patch = (next: Partial<Draft>) => setDraft((d) => ({ ...d, ...next }))

  const clamped = Math.min(index, steps.length - 1)
  const step: Step = steps[clamped]

  // Nach jedem Schrittwechsel auf die neue Überschrift (Tastatur, Vorleser).
  const heading = useRef<HTMLHeadingElement>(null)
  const shown = useRef(step)
  useEffect(() => {
    if (shown.current === step) return
    shown.current = step
    window.scrollTo(0, 0)
    heading.current?.focus()
  }, [step])

  const missing = [
    draft.sex == null && t('profile.sex'),
    (!draft.birthDate || draft.birthDate > localDay() || draft.birthDate < '1900') && t('profile.birthDate'),
    outside(draft.heightCm, 80, 260) && t('profile.height'),
    outside(draft.weightKg, 20, 400) && t('onboarding.profile.weight'),
    outside(draft.trainingAgeYears, 0, 70) && t('onboarding.profile.trainingYears'),
    outside(draft.sessionsPerWeek, 0, 21) && t('onboarding.profile.sessionsPerWeek'),
  ].filter((x): x is string => typeof x === 'string')

  const canContinue =
    step === 'person' ? missing.length === 0 : step === 'sport' ? draft.disciplineId != null : true

  /** Was der Schritt gesammelt hat, sofort in den Bestand. */
  const persist = (nextIndex: number) => {
    if (step === 'person') {
      saveProfile({
        sex: draft.sex,
        birthDate: draft.birthDate || null,
        heightCm: draft.heightCm,
        trainingAgeYears: draft.trainingAgeYears,
        sessionsPerWeek: draft.sessionsPerWeek,
        performanceLevel: draft.performanceLevel,
        onboardingStep: nextIndex,
      })
      // Nur ein geändertes Gewicht ist eine Messung von heute; das vorbelegte ist womöglich alt.
      // Was heute schon gemessen wurde, bleibt daneben stehen.
      if (draft.weightKg != null && draft.weightKg !== data.biometrics.find((b) => b.bodyWeightKg != null)?.bodyWeightKg) {
        const today = data.biometrics.find((b) => b.measuredOn === localDay())
        saveBiometric({
          measuredOn: localDay(),
          bodyWeightKg: draft.weightKg,
          bodyFatPercent: today?.bodyFatPercent ?? null,
          restingHr: today?.restingHr ?? null,
        })
      }
      return
    }
    // Die Ausrüstung gehört zum Ort, nicht zur Person (§50) — sie liegt
    // deshalb neben dem Bestand und nicht im Profil.
    if (step === 'equipment') writeOwnedEquipment(new Set(equipmentFor(draft.presets)))
    saveProfile({ onboardingStep: nextIndex })
  }

  const goTo = (target: number, extra: Parameters<typeof saveProfile>[0] = {}) => {
    saveProfile({ ...extra, onboardingStep: target })
    setIndex(target)
  }

  const chooseSport = (id: string, target: Step) => {
    const discipline = disciplineById(id)
    patch({ disciplineId: id })
    goTo(steps.indexOf(target), {
      disciplineId: discipline?.id ?? null,
      sportCategoryId: discipline?.categoryId ?? null,
    })
  }

  const chooseWay = (way: 'check' | 'sport' | 'single') => {
    if (way === 'check') return chooseSport('general_fitness', 'equipment')
    if (way === 'sport') {
      // Die Allgemeine Fitness aus dem Check ist keine Sportartwahl.
      if (draft.disciplineId === 'general_fitness') patch({ disciplineId: null })
      return goTo(steps.indexOf('sport'))
    }
    // Einzeltest: keine Empfehlung, also auch keine Fragen nach Zeit und Material.
    if (steps.includes('athletes')) return goTo(steps.indexOf('athletes'))
    saveProfile({ onboardingCompletedAt: new Date().toISOString(), onboardingStep: 0 })
    onDone('/tests')
  }

  /** Rolle wechseln, ohne sie ein zweites Mal abzufragen. */
  const switchRole = () => {
    const coach = role !== 'coach'
    setRole(coach ? 'coach' : 'solo')
    setTests(false)
    void chooseRole(coach ? 'coach' : 'athlete', false)
  }

  const next = () => {
    const nextIndex = Math.min(clamped + 1, steps.length - 1)
    persist(nextIndex)
    setIndex(nextIndex)
  }
  const back = () => {
    let prev = Math.max(0, clamped - 1)
    // Der Fitness-Check hat die Sportliste übersprungen.
    if (steps[prev] === 'sport' && draft.disciplineId === 'general_fitness') prev -= 1
    goTo(prev)
  }

  if (step === 'plan') {
    return (
      <PlanStep
        draft={draft}
        onDone={onDone}
        onBack={back}
        coach={role === 'coach' && !tests}
        team={role === 'coach'}
      />
    )
  }

  return (
    <main className="relative isolate mx-auto flex min-h-dvh max-w-2xl flex-col overflow-x-clip px-[var(--k-gutter)] pt-[max(1.75rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6">
      <Atmosphere className="h-[300px]" />
      <header className="shrink-0 pb-2">
        <div className="flex items-center gap-3">
          <span className="label-tag">
            {t('onboarding.stepOf', { step: clamped + 1, total: steps.length })}
          </span>
          <span aria-hidden className="h-1 max-w-28 flex-1 overflow-hidden rounded-pill bg-[var(--k-progress-track)]">
            <span className="block h-full rounded-pill bg-[var(--k-progress)]" style={{ width: `${((clamped + 1) / steps.length) * 100}%` }} />
          </span>
        </div>
        <h1 ref={heading} tabIndex={-1} className="mt-2 font-display text-[32px] leading-[1.12] font-bold break-words text-ink sm:text-[40px]">
          {t(`onboarding.${step}.title`)}
        </h1>
        <p className="mt-2.5 max-w-[56ch] text-[15px] leading-relaxed text-ink-secondary">
          {t(`onboarding.${step}.body`)}
        </p>
      </header>

      <div className="mt-4 flex min-h-0 flex-1 flex-col">
        {step === 'intro' && (
          <div className="space-y-3">
            <IntroStep />
            <Button variant="ghost" onClick={switchRole}>
              {t(role === 'coach' ? 'auth.role.athlete' : 'auth.role.coach')}
            </Button>
          </div>
        )}

        {step === 'way' && (
          <ul className="grid gap-2">
            {(['check', 'sport', 'single'] as const).map((way) => (
              <li key={way}>
                <button
                  type="button"
                  onClick={() => chooseWay(way)}
                  className="flex min-h-20 w-full flex-col items-start justify-center gap-1 rounded-[20px] border border-line bg-surface-raised px-[18px] py-4 text-left transition-colors hover:bg-accent-quiet"
                >
                  <span className="text-[17px] font-bold tracking-[-0.015em]">{t(`onboarding.way.options.${way}.label`)}</span>
                  <span className="text-[13px] leading-snug text-ink-secondary">
                    {t(`onboarding.way.options.${way}.hint`)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {step === 'person' && (
          <ProfileStep draft={draft} patch={patch} age={ageFromBirthDate(draft.birthDate || null)} missing={missing} />
        )}

        {step === 'sport' && (
          // Die Wahl führt direkt weiter; weitere Sportarten stehen im Profil.
          <SportList
            selected={draft.disciplineId ? [draft.disciplineId] : []}
            onToggle={(id) => chooseSport(id, 'equipment')}
          />
        )}

        {step === 'equipment' && (
          <div className="space-y-3">
            <ul className="grid gap-2 sm:grid-cols-2">
              {EQUIPMENT_PRESETS.map((preset) => {
                const active = draft.presets.includes(preset.id)
                return (
                  <li key={preset.id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        patch({
                          presets: active
                            ? draft.presets.filter((x) => x !== preset.id)
                            : [...draft.presets, preset.id],
                        })
                      }
                      className={cn(
                        'flex min-h-20 w-full flex-col items-start gap-1 rounded-[20px] border px-[18px] py-4 text-left transition-colors',
                        active
                          ? 'border-accent bg-accent-quiet'
                          : 'border-line bg-surface-raised hover:bg-accent-quiet',
                      )}
                    >
                      <span className="text-[16px] font-semibold tracking-[-0.01em]">{pick(preset.name, lang)}</span>
                      <span className="text-[13px] leading-snug text-ink-secondary">
                        {pick(preset.hint, lang)}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <p className="text-[13px] leading-snug text-ink-muted">
              {t('onboarding.equipment.hint')}
            </p>
            <div>
              <span className="label-tag">{t('onboarding.time.label')}</span>
              <div className="mt-1.5">
                <SegmentedControl<TimeBudget>
                  label={t('onboarding.time.label')}
                  value={draft.time}
                  onChange={(time) => patch({ time })}
                  options={(Object.keys(TIME_OPTIONS) as TimeBudget[]).map((value) => ({
                    value,
                    label: t(`onboarding.time.options.${value}`),
                  }))}
                />
              </div>
              <p className="mt-1.5 text-[13px] leading-snug text-ink-muted">{t('onboarding.time.hint')}</p>
            </div>
          </div>
        )}

        {step === 'athletes' && (
          <AthletesStep
            names={draft.athleteNames}
            onChange={(athleteNames) => patch({ athleteNames })}
            onCreate={addAthlete}
            existing={data.profile.firstName ? 1 : 0}
          />
        )}
      </div>

      {/* «Weiter» in eigener Zeile über die volle Breite: drei Knöpfe
          nebeneinander liefen auf schmalen Telefonen aus dem Fenster. */}
      <footer className="sticky bottom-0 -mx-[var(--k-gutter)] mt-5 flex shrink-0 flex-col gap-1 bg-plane px-[var(--k-gutter)] pt-2 pb-[env(safe-area-inset-bottom)] sm:-mx-6 sm:px-6">
        {step !== 'way' && (step !== 'sport' || draft.disciplineId != null) && (
          <Button variant="primary" size="lg" className="w-full" onClick={next} disabled={!canContinue}>
            {t('onboarding.next')}
            <ArrowRight size={15} aria-hidden />
          </Button>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button variant="ghost" onClick={back} disabled={clamped === 0}>
            <ArrowLeft size={15} aria-hidden />
            {t('onboarding.back')}
          </Button>
          {step === 'equipment' && (
            <Button variant="ghost" onClick={next}>
              {t('onboarding.skip')}
            </Button>
          )}
        </div>
      </footer>
    </main>
  )
}

/** Was die App ist, was sie nicht ist (§81, §82), und wo die Daten liegen. */
function IntroStep() {
  const { t } = useTranslation()
  return (
    <ul className="panel divide-y divide-line overflow-hidden">
      {(['measures', 'compares', 'plan', 'notMedical', 'data'] as const).map((key) => (
        <li key={key} className="flex gap-3 px-[18px] py-3.5">
          <Check size={16} className="mt-[3px] shrink-0 text-accent-text" aria-hidden />
          <span className="text-[15px] leading-relaxed">{t(`onboarding.intro.points.${key}`)}</span>
        </li>
      ))}
    </ul>
  )
}

/** Der Trainer legt seine Athleten an, statt sich selbst einzurichten. */
function AthletesStep({
  names,
  onChange,
  onCreate,
  existing,
}: {
  names: string[]
  onChange: (names: string[]) => void
  onCreate: (name: string, options?: { activate?: boolean }) => string
  existing: number
}) {
  const { t } = useTranslation()
  const [value, setValue] = useState('')

  const add = () => {
    const name = value.trim()
    if (!name) return
    // Nicht aktivieren: der Einstieg läuft auf dem Bestand des Trainers, und
    // ein Wechsel mitten im Ablauf zöge ihm den Boden weg.
    onCreate(name, { activate: false })
    onChange([...names, name])
    setValue('')
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1">
          <span className="label-tag">{t('onboarding.athletes.name')}</span>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add()
              }
            }}
            className="mt-1.5 h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]"
          />
        </label>
        <Button variant="outline" onClick={add} disabled={value.trim() === ''}>
          <Plus size={15} aria-hidden />
          {t('onboarding.athletes.add')}
        </Button>
      </div>

      {names.length === 0 ? (
        <p className="text-[13px] text-ink-secondary">{t('onboarding.athletes.none')}</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-md)] border border-glass-border bg-surface-raised">
          {names.map((name, i) => (
            <li key={`${name}-${i}`} className="flex items-center gap-3 px-4 py-2.5 text-[14px]">
              <Check size={15} className="shrink-0 text-accent-text" aria-hidden />
              {name}
            </li>
          ))}
        </ul>
      )}
      {existing > 0 && (
        <p className="flex items-start gap-2 text-[13px] leading-snug text-ink-muted">
          <X size={14} className="mt-0.5 shrink-0" aria-hidden />
          {t('onboarding.athletes.firstIsYou')}
        </p>
      )}
      <p className="text-[13px] leading-snug text-ink-muted">{t('onboarding.athletes.hint')}</p>
    </div>
  )
}

function ProfileStep({
  draft,
  patch,
  age,
  missing,
}: {
  draft: Draft
  patch: (next: Partial<Draft>) => void
  age: number | null
  missing: string[]
}) {
  const { t } = useTranslation()
  const klass = ageClass(age)
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <section className="space-y-4">
        <h2 className="section-title">{t('onboarding.profile.required')}</h2>
        <div>
          <span className="label-tag">{t('profile.sex')}</span>
          <div className="mt-1.5">
            <SegmentedControl<Sex>
              label={t('profile.sex')}
              value={draft.sex ?? ('' as Sex)}
              onChange={(sex) => patch({ sex })}
              options={[
                { value: 'male', label: t('profile.male') },
                { value: 'female', label: t('profile.female') },
                { value: 'other', label: t('profile.otherSex') },
              ]}
            />
          </div>
          <p className="mt-1.5 text-[13px] leading-snug text-ink-muted">{t('profile.sexHint')}</p>
        </div>
        <label className="block">
          <span className="label-tag">{t('profile.birthDate')}</span>
          <input
            type="date"
            value={draft.birthDate}
            max={localDay()}
            onChange={(e) => patch({ birthDate: e.target.value })}
            className="mt-1.5 h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]"
          />
          <span className="mt-1 block text-[13px] leading-snug text-ink-muted">
            {age != null
              ? `${t('onboarding.profile.age')}: ${age} ${t('onboarding.profile.years')}${klass ? ` · ${t('onboarding.profile.ageClass')}: ${t(`ageClass.${klass}`)}` : ''}`
              : t('onboarding.profile.birthDateWhy')}
          </span>
        </label>
        {missing.length > 0 && (
          <p className="text-[12px] text-ink-muted" role="status">
            {t('onboarding.profile.missing', { fields: missing.join(', ') })}
          </p>
        )}
      </section>
      <section className="space-y-4">
        <h2 className="section-title">{t('onboarding.profile.optional')}</h2>
        <NumberField label={t('profile.height')} unit="cm" value={draft.heightCm} onChange={(v) => patch({ heightCm: v })} min={80} max={260} step={1} />
        <NumberField label={t('onboarding.profile.weight')} unit="kg" value={draft.weightKg} onChange={(v) => patch({ weightKg: v })} min={20} max={400} step={0.1} />
        <p className="text-[13px] leading-snug text-ink-muted">
          {t('onboarding.profile.weightWhy')}
        </p>
        <NumberField label={t('onboarding.profile.trainingYears')} value={draft.trainingAgeYears} onChange={(v) => patch({ trainingAgeYears: v })} min={0} max={70} step={1} />
        <NumberField label={t('onboarding.profile.sessionsPerWeek')} value={draft.sessionsPerWeek} onChange={(v) => patch({ sessionsPerWeek: v })} min={0} max={21} step={1} />
        <label className="block">
          <span className="label-tag">{t('onboarding.profile.level')}</span>
          <select
            value={draft.performanceLevel ?? ''}
            onChange={(e) => patch({ performanceLevel: (e.target.value || null) as PerformanceLevel | null })}
            className="mt-1.5 h-12 w-full min-w-0 rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]"
          >
            <option value="">{t('onboarding.profile.levelNone')}</option>
            {PERFORMANCE_LEVELS.map((level) => (
              <option key={level} value={level}>
                {t(`profile.level.${level}`)}
              </option>
            ))}
          </select>
        </label>
      </section>
    </div>
  )
}

/**
 * Der Startplan — und der erste Termin.
 *
 * Der Einstieg endet nicht in einer leeren Übersicht, sondern mit einer
 * angelegten Diagnostik. Wer hier ankommt, hat etwas vor sich.
 */
function PlanStep({
  draft,
  onDone,
  onBack,
  coach,
  team,
}: {
  draft: Draft
  onDone: (path: string) => void
  onBack: () => void
  coach: boolean
  team: boolean
}) {
  const { t } = useTranslation()
  const lang = useLocale()
  const { data, saveProfile, saveAssessment } = useAppData()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    heading.current?.focus()
  }, [])
  const discipline = draft.disciplineId ? disciplineById(draft.disciplineId) : undefined

  const profile = buildDiagnosticProfile({
    disciplineId: draft.disciplineId,
    sex: draft.sex,
    birthDate: draft.birthDate || null,
    results: data.results,
    owned: readOwnedEquipment(),
    count: TIME_OPTIONS[draft.time],
  })

  const leave = (path: string) => {
    // Der Schrittstand geht zurück auf null: ein erneuter Durchlauf soll
    // wieder am Anfang beginnen, nicht am Ende hängen bleiben.
    saveProfile({ onboardingCompletedAt: new Date().toISOString(), onboardingStep: 0 })
    onDone(path)
  }

  const startAssessment = () => {
    const id = newId()
    const today = localDay()
    saveAssessment({
      id,
      title: discipline ? pick(discipline.name, lang) : t('onboarding.plan.firstTitle'),
      batterySlug: null,
      performedOn: today,
      status: 'in_progress',
      plannedTestSlugs: profile.recommendedStart.map((entry) => entry.slug),
      readiness: null,
      nextAssessmentOn: null,
      createdAt: new Date().toISOString(),
      completedAt: null,
    })
    leave(`/diagnostik/${id}`)
  }

  const row = (entry: RankedTest, position?: number) => {
    const test = getTest(entry.slug)
    if (!test) return null
    return (
      <li key={entry.slug} className="flex items-start gap-3 border-b border-line px-[18px] py-3.5 last:border-0">
        {position != null && (
          <span className="readout w-6 shrink-0 text-[20px] leading-none text-accent-text">{position}</span>
        )}
        <div className="min-w-0">
          <p className="text-[16px] font-semibold tracking-[-0.01em]">{pick(test.name, lang)}</p>
          <p className="mt-0.5 text-[13px] leading-snug text-ink-secondary">
            {entry.reasons.map((r) => t(`onboarding.result.reasons.${r}`)).join(' · ')}
          </p>
        </div>
      </li>
    )
  }

  return (
    <main className="relative isolate mx-auto flex min-h-dvh max-w-2xl flex-col overflow-x-clip px-[var(--k-gutter)] pt-[max(1.75rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6">
      <Atmosphere className="h-[300px]" />
      <header className="shrink-0 pb-2">
        <span className="label-tag">{t('onboarding.result.eyebrow')}</span>
        <h1 ref={heading} tabIndex={-1} className="mt-2 font-display text-[32px] leading-[1.12] font-bold break-words text-ink sm:text-[40px]">
          {discipline
            ? t('onboarding.result.title', { sport: pick(discipline.name, lang) })
            : t('onboarding.result.titleGeneral')}
        </h1>
        <p className="mt-2.5 text-[14px] text-ink-secondary">
          {coach
            ? t('onboarding.plan.coachBody')
            : t('onboarding.result.found', { count: profile.ranked.length })}
        </p>
      </header>

      <div className="mt-4 space-y-4">
        {!coach && (
          <>
            <section className="panel overflow-hidden">
              <h2 className="section-title border-b border-line px-[18px] py-3.5">{t('onboarding.result.start')}</h2>
              <ul>{profile.recommendedStart.map((entry, i) => row(entry, i + 1))}</ul>
            </section>
            {profile.further.length > 0 && (
              <section className="panel">
                <h2 className="section-title border-b border-line px-[18px] py-3.5">{t('onboarding.result.further')}</h2>
                <ul>{profile.further.map((entry) => row(entry))}</ul>
              </section>
            )}
          </>
        )}
        <p className="text-[13px] leading-relaxed text-ink-secondary">
          {coach ? t('onboarding.plan.coachHint') : t('onboarding.result.body')}
        </p>
      </div>

      <footer className="mt-6 flex shrink-0 flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft size={15} aria-hidden />
          {t('onboarding.back')}
        </Button>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" onClick={() => leave('/')}>
            {t('onboarding.toOverview')}
          </Button>
          {team && !coach && (
            <Button variant="outline" onClick={() => leave('/trainer')}>
              {t('onboarding.plan.toCoach')}
            </Button>
          )}
          {coach ? (
            <Button variant="primary" onClick={() => leave('/trainer')}>
              {t('onboarding.plan.toCoach')}
              <ArrowRight size={15} aria-hidden />
            </Button>
          ) : (
            <Button
              variant="primary"
              onClick={startAssessment}
              disabled={profile.recommendedStart.length === 0}
            >
              {t('onboarding.plan.startFirst')}
              <ArrowRight size={15} aria-hidden />
            </Button>
          )}
        </div>
      </footer>
    </main>
  )
}
