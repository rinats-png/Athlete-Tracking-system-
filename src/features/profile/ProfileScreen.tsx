import { SportHero } from '@/components/ui/SportHero'
import { cn } from '@/lib/utils'
import { lazy, Suspense, useState } from 'react'
import { AthleteContext } from './AthleteContext'
import { SportsPanel } from './SportsPanel'
import { GoalPanel } from './GoalPanel'
import { Link } from 'react-router-dom'
import { BodyCompositionPanel } from './BodyCompositionPanel'
import { BrandingSettings } from './BrandingSettings'
import { AthleteNotes } from '@/features/coach/AthleteNotes'
import { TrainingFocuses } from '@/features/coach/TrainingFocuses'
import { CoachSettings } from '@/features/coach/CoachSettings'
import { CoachPlanPanel } from '@/features/billing/CoachPlanPanel'
import { TeamPanel } from '@/features/coach/TeamPanel'
import { AccountPanel } from '@/features/auth/AccountPanel'
import { SyncPanel } from './SyncPanel'
import { TrainingSettings } from './TrainingSettings'
import { downloadFile } from '@/lib/export/csv'
import { useTranslation } from 'react-i18next'
import { Download, ShieldCheck, Trash2, Upload, User, Dumbbell } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { NumberField } from '@/components/ui/NumberField'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { LanguageToggle } from '@/components/ui/LanguageToggle'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { AnalyticsConsentSetting } from '@/features/shared/AnalyticsConsent'
import { AiConsentSetting } from '@/features/shared/AiConsent'
import { SensitiveConsentSetting } from '@/features/shared/SensitiveConsent'
import { AdminLink } from '@/features/admin/AdminLink'
import { CoachPushPanel } from '@/features/push/CoachPushPanel'
import { provisionalFormulas } from '@/domain/formulaRegistry'
import { useAppData } from '@/lib/store/AppDataProvider'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { SportArt } from '@/components/signature/SportArt'
import { disciplineById } from '@/data/sportProfiles'
import { pick } from '@/i18n/pick'
import { introEnabled, setIntroEnabled } from '@/features/intro/introPreference'
import { formatAmount, ageFromBirthDate, formatDate, formatNumber } from '@/lib/format'
import type { Sex } from '@/types/domain'
import { useLocale } from '@/features/shared/useLocale'
import { importFileTooBig } from '@/domain/fileLimits'
import { localDay } from '@/domain/diary'
import type { ImportOutcome } from '@/lib/store/localStore'
import { RestoreUndo } from './RestoreUndo'
import type { QuarantineEntry } from '@/lib/store/schema'

const RepairedNotice = lazy(() => import('@/features/dashboard/RepairedNotice').then((m) => ({ default: m.RepairedNotice })))
const RestoreSheet = lazy(() => import('./RestoreSheet').then((m) => ({ default: m.RestoreSheet })))

/** Abschnitte der Seite, in der Reihenfolge des Aufbaus. */
const SECTIONS = [
  { id: 'profil-person', label: 'profile.person' },
  { id: 'profil-sport', label: 'profile.sports' },
  { id: 'profil-team', label: 'nav.short.coachTeam' },
  { id: 'profil-konto', label: 'badges.own' },
  { id: 'profil-darstellung', label: 'profile.appearance' },
  { id: 'profil-daten', label: 'profile.data' },
  { id: 'profil-recht', label: 'profile.legalTitle' },
] as const

/** Ein Sprungziel samt Karten; der Kopf der App bleibt frei (scroll-mt). */
function Section({ id, children }: { id: (typeof SECTIONS)[number]['id']; children: React.ReactNode }) {
  return (
    <div id={id} tabIndex={-1} className="scroll-mt-20 space-y-4 outline-none">
      {children}
    </div>
  )
}

/**
 * Zahl, die beim Tippen gespeichert wird, aber nur innerhalb der Grenzen des
 * Bestands: sonst stünde «1» auf dem Weg zu «180» im Profil, und beim nächsten
 * Start liesse sich der Datensatz nicht lesen.
 */
function SavedNumberField({ value, onSave, min, max, ...rest }: { label: string; unit?: string; value: number | null; onSave: (v: number | null) => void; min: number; max: number; step?: number }) {
  const [state, setState] = useState({ seen: value, typed: value })
  // Von aussen geändert (Abgleich, Gurt): das Feld folgt. Eigenes Tippen bleibt stehen.
  if (state.seen !== value) setState({ seen: value, typed: value })
  return (
    <NumberField
      {...rest}
      min={min}
      max={max}
      value={state.typed}
      onChange={(v) => {
        setState((x) => ({ ...x, typed: v }))
        if (v == null || (v >= min && v <= max)) onSave(v)
      }}
    />
  )
}

/**
 * Geburtsdatum, das erst gespeichert wird, wenn es eines sein kann: beim Tippen
 * der Jahreszahl steht kurz «0019» im Feld. Ein halb geleertes Feld löscht nichts.
 */
function BirthDateField({ value, onSave }: { value: string | null; onSave: (v: string | null) => void }) {
  const [state, setState] = useState({ seen: value, typed: value ?? '' })
  if (state.seen !== value) setState({ seen: value, typed: value ?? '' })
  const min = '1900-01-01'
  const max = localDay()
  const wrong = state.typed !== '' && (state.typed < min || state.typed > max)
  return (
    <>
      <input
        type="date"
        value={state.typed}
        min={min}
        max={max}
        aria-invalid={wrong || undefined}
        data-testid="profile-birth-date"
        onChange={(e) => {
          const typed = e.target.value
          setState((x) => ({ ...x, typed }))
          if (typed === '') {
            if (!e.target.validity.badInput) onSave(null)
          }
          else if (typed >= min && typed <= max) onSave(typed)
        }}
        className={cn('mt-1.5 h-12 w-full min-w-0 rounded-[14px] border bg-surface-raised px-3.5 text-[16px]', wrong ? 'border-critical' : 'border-line-strong')}
      />
      {wrong && <span role="alert" className="mt-1 block text-[12px] text-critical">{min.slice(0, 4)} – {max.slice(0, 4)}</span>}
    </>
  )
}

export function ProfileScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, saveProfile, saveBiometric, resetAll, loadDemo, exportJson, mode, backupDue, markExported, recoveredAt, athletes, activeAthleteId } =
    useAppData()
  // Beim Trainer steht der Name auch dann im Kopf, wenn nur die Athletenliste ihn kennt.
  const athleteName = athletes.find((a) => a.id === activeAthleteId)?.name.trim()

  const latestWeight = data.biometrics.find((b) => b.bodyWeightKg != null)
  // Eingaben gehören Person und Tag; unberührt zeigen die Felder den Bestand. Ein
  // Körperfettwert gilt nur für den Tag seiner Messung.
  const owner = `${activeAthleteId}|${localDay()}`
  // Das Profil stellt die Person selbst zur Auswahl: Suche und Liste bleiben stehen
  // (screenKeyFor), was zur Person gehört, beginnt mit ihr neu.
  const person = activeAthleteId
  const [weightInput, setWeightInput] = useState<{ owner: string; value: number | null } | null>(null)
  const [fatInput, setFatInput] = useState<{ owner: string; value: number | null } | null>(null)
  const todaysFat = data.biometrics.find((b) => b.measuredOn === localDay())?.bodyFatPercent ?? null
  const weight = weightInput?.owner === owner ? weightInput.value : (latestWeight?.bodyWeightKg ?? null)
  const bodyFat = fatInput?.owner === owner ? fatInput.value : todaysFat
  const [confirmReset, setConfirmReset] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const [intro, setIntro] = useState(() => introEnabled())

  const age = ageFromBirthDate(data.profile.birthDate)
  const profileDiscipline = disciplineById(data.profile.disciplineId)

  const [restoring, setRestoring] = useState<ImportOutcome | null>(null)
  const [restored, setRestored] = useState(0)
  const [repaired, setRepaired] = useState<QuarantineEntry[]>([])

  const download = () => {
    downloadFile(
      `kydon-export-${localDay()}.json`,
      exportJson(),
      'application/json',
    )
    // Erst nach dem Erzeugen der Datei — sonst zählte ein abgebrochener
    // Klick als Sicherung.
    markExported()
  }

  const upload = (file: File) => {
    if (importFileTooBig(file.size)) return setImportError('file.err.too_big')
    void Promise.all([file.text(), import('@/lib/store/localStore')]).then(([text, { importData }]) => {
      // Nur lesen und prüfen; was davon zurückkommt, wählt die Vorschau.
      const outcome = importData(text)
      setImportError(outcome.ok ? null : `profile.importError.${outcome.error ?? 'unknown'}`)
      setRestoring(outcome.ok ? outcome : null)
    })
  }

  return (
    <>
      <ScreenHeader
        eyebrow={profileDiscipline ? `${t('nav.profile')} · ${pick(profileDiscipline.name, locale)}` : t('nav.profile')}
        title={data.profile.firstName || athleteName || t('profile.title')}
        art={profileDiscipline && <SportArt disciplineId={profileDiscipline.id} categoryId={profileDiscipline.categoryId} className="size-16 shrink-0 overflow-hidden rounded-[20px]" />}
      />

      {/* Sprungmarken: die Seite ist lang, jeder Abschnitt ist einen Tipp entfernt. */}
      <nav aria-label={t('profile.title')} data-testid="profile-jump" className="mb-5">
        <ul className="flex flex-wrap gap-2">
          {SECTIONS.map(({ id, label }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                onClick={(e) => {
                  e.preventDefault()
                  const target = document.getElementById(id)
                  target?.scrollIntoView({ block: 'start' })
                  target?.focus({ preventScroll: true })
                }}
                className="inline-flex min-h-11 items-center rounded-pill border border-line bg-surface-raised px-4 text-[14px] font-semibold text-ink hover:bg-accent-quiet"
              >
                {t(label)}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {/* Seit dem Dock mit fünf Positionen führt das Profil direkt zu allen
          weiteren Bereichen (Mehr). */}
      {profileDiscipline && (
        <SportHero className="mb-4" testId="profile-hero" disciplineId={profileDiscipline.id} categoryId={profileDiscipline.categoryId} chip={pick(profileDiscipline.name, locale)} title={t('diag.sports')} />
      )}
      {profileDiscipline && (
        <RowGroup className="mb-4" testId="profile-sports">
          {[data.profile.disciplineId, ...data.profile.additionalDisciplineIds].map((id) => disciplineById(id)).filter((d) => d != null).map((d) => (
            <Row key={d.id} onClick={() => document.getElementById('profil-sport')?.scrollIntoView({ block: 'start' })} lead={<RowThumb><Dumbbell aria-hidden /></RowThumb>} title={pick(d.name, locale)} sub={t(d.id === data.profile.disciplineId ? 'sport.isMain' : 'sport.isAdditional')} />
          ))}
        </RowGroup>
      )}
      <RowGroup className="mb-4" testId="profile-account" title={t('profile.account')}>
        <Row onClick={() => document.getElementById('profil-person')?.scrollIntoView({ block: 'start' })} lead={<RowThumb><User aria-hidden /></RowThumb>} title={t('profile.details')} />
        <Row to="/profil/import" lead={<RowThumb><Download aria-hidden /></RowThumb>} title={t('profile.importData')} />
        <Row onClick={() => document.getElementById('profil-recht')?.scrollIntoView({ block: 'start' })} lead={<RowThumb><ShieldCheck aria-hidden /></RowThumb>} title={t('profile.privacyShares')} />
      </RowGroup>

      <div className="mb-4">
        <RowGroup testId="profile-more">
          <Row to="/mehr" title={t('nav.athleteMore')} />
        </RowGroup>
      </div>

      {/* grid-cols-1 = minmax(0,1fr): bei großer Systemschrift darf die Karte
          nicht auf die Mindestbreite des Datumsfelds wachsen (R7, 200 % Text). */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Section key={`person-${person}`} id="profil-person">
        <Panel>
          <PanelHeader title={t('profile.person')} subtitle={t('profile.personHint')} />
          <div className="space-y-4 px-4 py-4">
            <label className="block">
              <span className="label-tag">{t('profile.firstName')}</span>
              <input
                value={data.profile.firstName}
                onChange={(e) => saveProfile({ firstName: e.target.value })}
                autoComplete="off"
                className="mt-1.5 h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px] outline-none focus:border-accent"
              />
            </label>

            <div>
              <span className="label-tag">{t('profile.sex')}</span>
              <div className="mt-1.5">
                <SegmentedControl<Sex>
                  label={t('profile.sex')}
                  value={data.profile.sex ?? 'other'}
                  onChange={(sex) => saveProfile({ sex })}
                  options={[
                    { value: 'male', label: t('profile.male') },
                    { value: 'female', label: t('profile.female') },
                    { value: 'other', label: t('profile.otherSex') },
                  ]}
                />
              </div>
              <p className="mt-1.5 text-[12px] leading-snug text-ink-muted">
                {t('profile.sexHint')}
              </p>
            </div>

            <label className="block">
              <span className="label-tag">{t('profile.birthDate')}</span>
              <BirthDateField value={data.profile.birthDate ?? null} onSave={(birthDate) => saveProfile({ birthDate })} />
              {age != null && (
                <span className="mt-1 block text-[12px] text-ink-muted">
                  {age} {t('dashboard.years')}
                </span>
              )}
            </label>

            <SavedNumberField
              key={`height-${activeAthleteId}`}
              label={t('profile.height')}
              unit="cm"
              value={data.profile.heightCm}
              onSave={(v) => saveProfile({ heightCm: v })}
              min={80}
              max={260}
              step={1}
            />
            <SavedNumberField
              key={`rest-${activeAthleteId}`}
              label={t('dashboard.restingHr')}
              unit="bpm"
              value={data.profile.restingHr}
              onSave={(v) => saveProfile({ restingHr: v })}
              min={20}
              max={120}
              step={1}
            />
            <SavedNumberField
              key={`max-${activeAthleteId}`}
              label={t('dashboard.maxHr')}
              unit="bpm"
              value={data.profile.maxHr}
              onSave={(v) => saveProfile({ maxHr: v })}
              min={100}
              max={240}
              step={1}
            />
          </div>
        </Panel>

          <Panel>
            <PanelHeader title={t('profile.bodyWeight')} note={t('profile.bodyWeightHint')} />
            <div className="space-y-3 px-4 py-4">
              <NumberField
                label={t('dashboard.bodyWeight')}
                unit="kg"
                value={weight}
                onChange={(value) => setWeightInput({ owner, value })}
                min={20}
                max={400}
                step={0.1}
              />
              {/* Ohne Körperfett gibt es keine fettfreie Masse — und ohne die
                  weder Fettmasse noch Energieverfügbarkeit. Bisher liess sich
                  der Wert nirgends eintragen. Grenzen wie im Schema (0–70 %). */}
              <NumberField
                label={t('profile.bodyFat')}
                unit="%"
                value={bodyFat}
                onChange={(value) => setFatInput({ owner, value })}
                min={0}
                max={70}
                step={0.1}
              />
              <Button
                variant="primary"
                size="md"
                className="w-full"
                disabled={weight == null || weight < 20 || weight > 400 || (bodyFat != null && (bodyFat < 0 || bodyFat > 70))}
                onClick={() => {
                  if (weight == null) return
                  const day = localDay()
                  saveBiometric({
                    measuredOn: day,
                    bodyWeightKg: weight,
                    // Über Mitternacht offen: das Feld von gestern gilt nicht für heute.
                    bodyFatPercent: owner.endsWith(day) ? bodyFat : (data.biometrics.find((b) => b.measuredOn === day)?.bodyFatPercent ?? null),
                    restingHr: data.profile.restingHr,
                  })
                }}
              >
                {t('profile.saveWeight')}
              </Button>

              {data.biometrics.length > 0 && (
                <ul className="border-t border-line pt-2">
                  {data.biometrics.slice(0, 5).map((entry) => (
                    <li key={entry.id} className="flex justify-between py-1 text-[13px]">
                      <span className="text-ink-secondary">
                        {formatDate(entry.measuredOn, locale)}
                      </span>
                      <span className="readout">
                        {formatAmount(entry.bodyWeightKg, locale)} kg
                        {entry.bodyFatPercent != null && ` · ${formatNumber(entry.bodyFatPercent, locale, 1)} %`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Panel>

          <BodyCompositionPanel locale={locale} />
          </Section>
          <Section key={`sport-${person}`} id="profil-sport">
          <SportsPanel />

          <GoalPanel />

          <Panel data-testid="competition-settings">
            <PanelHeader title={t('profile.competition.title')} note={t('profile.competition.hint')} />
            <div className="grid grid-cols-[minmax(0,1fr)] gap-3 px-4 py-4 sm:grid-cols-2">
              <label className="block">
                <span className="label-tag">{t('profile.competition.name')}</span>
                <input
                  type="text"
                  value={data.profile.competition?.name ?? ''}
                  placeholder={t('profile.competition.namePlaceholder')}
                  maxLength={80}
                  disabled={!data.profile.competition}
                  onChange={(e) =>
                    data.profile.competition &&
                    saveProfile({ competition: { ...data.profile.competition, name: e.target.value } })
                  }
                  className="mt-1.5 h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px] disabled:opacity-50"
                />
              </label>
              <label className="block">
                <span className="label-tag">{t('profile.competition.date')}</span>
                <input
                  type="date"
                  value={data.profile.competition?.on ?? ''}
                  onChange={(e) =>
                    saveProfile({
                      competition: e.target.value
                        ? { name: data.profile.competition?.name ?? '', on: e.target.value }
                        : null,
                    })
                  }
                  className="mt-1.5 h-12 w-full min-w-0 rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]"
                />
              </label>
            </div>
            {data.profile.competition && (
              <div className="border-t border-line px-4 py-3">
                <Button variant="ghost" size="sm" onClick={() => saveProfile({ competition: null })}>
                  {t('profile.competition.clear')}
                </Button>
              </div>
            )}
          </Panel>

          <Panel data-testid="weekly-target-settings">
            <PanelHeader title={t('profile.weeklyTarget.title')} note={t('profile.weeklyTarget.hint')} />
            <div className="grid grid-cols-[minmax(0,1fr)] gap-3 px-4 py-4 sm:grid-cols-2">
              <NumberField
                label={t('profile.weeklyTarget.sessions')}
                value={data.profile.weeklyTarget.sessions}
                min={0}
                max={21}
                step={1}
                onChange={(v) => saveProfile({ weeklyTarget: { ...data.profile.weeklyTarget, sessions: v == null ? null : Math.round(v) } })}
              />
              <NumberField
                label={t('profile.weeklyTarget.load')}
                unit="AU"
                value={data.profile.weeklyTarget.loadAU}
                min={0}
                max={5000}
                step={10}
                onChange={(v) => saveProfile({ weeklyTarget: { ...data.profile.weeklyTarget, loadAU: v } })}
              />
            </div>
          </Panel>

          <Panel>
            <PanelHeader title={t('historyHome.reminders')} />
            <div className="flex flex-wrap gap-2 px-4 py-3">
              <Button asChild variant="outline" size="sm">
                <Link to="/verlauf/erinnerungen">{t('profile.remindersLink')}</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link to="/trainer">{t('profile.coachLink')}</Link>
              </Button>
            </div>
          </Panel>

          <AthleteContext />

          <TrainingFocuses locale={locale} />

          <AthleteNotes locale={locale} />
          </Section>
        </div>
        <div className="space-y-4">
          <Section id="profil-team">
          <CoachSettings locale={locale} />

          <CoachPlanPanel />

          <TeamPanel />

          <CoachPushPanel />

          <BrandingSettings />
          </Section>
          <Section id="profil-konto">
          <AccountPanel />

          <SyncPanel />

          <AdminLink />
          </Section>
          <Section id="profil-darstellung">
          <Panel>
            <PanelHeader title={t('profile.appearance')} />
            <div className="flex flex-wrap items-center gap-3 px-4 py-4">
              <ThemeToggle />
              <LanguageToggle />
            </div>
          </Panel>

          <TrainingSettings />
          </Section>
          <Section id="profil-daten">
          <Panel>
            <PanelHeader title={t('profile.data')} />
            <div className="space-y-3 px-4 py-4">
              <AnalyticsConsentSetting />
              <AiConsentSetting />
              <SensitiveConsentSetting key={person} />
              <p className="flex gap-2 text-[13px] leading-relaxed text-ink-secondary">
                <ShieldCheck size={16} className="mt-px shrink-0 text-accent-text" aria-hidden />
                <span>{t('profile.privacy')}</span>
              </p>

              <label className="flex min-h-11 items-start gap-3 text-[13px]">
                <input
                  type="checkbox"
                  className="mt-0.5 size-5 shrink-0"
                  checked={intro}
                  onChange={(e) => {
                    setIntroEnabled(e.target.checked)
                    setIntro(e.target.checked)
                  }}
                />
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {t('intro.setting')}
                  <span className="mt-1 block text-[13px] leading-snug text-ink-muted">
                    {t('intro.settingHint')}
                  </span>
                </span>
              </label>

              <p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="-ml-2"
                  onClick={() => saveProfile({ onboardingCompletedAt: null, onboardingStep: 0 })}
                >
                  {t('profile.redoOnboarding')}
                </Button>
                <span className="block text-[13px] leading-snug text-ink-muted">
                  {t('profile.redoOnboardingHint')}
                </span>
              </p>

              <p>
                <Link
                  to="/profil/import"
                  className="-mx-2 inline-flex min-h-11 items-center px-2 text-[13px] underline underline-offset-2"
                >
                  {t('csvImport.title')}
                </Link>
              </p>

              <p>
                <Link
                  to="/preise"
                  className="-mx-2 inline-flex min-h-11 items-center px-2 text-[13px] underline underline-offset-2"
                >
                  {t('pricing.title')}
                </Link>
              </p>

              {recoveredAt != null && (
                <p
                  className="rounded-[var(--radius-sm)] border border-line bg-surface-sunken px-3 py-2 text-[13px] leading-relaxed"
                  role="status"
                >
                  {t('profile.recovered', { date: formatDate(recoveredAt, locale) })}
                </p>
              )}

              {backupDue.due && (
                <p
                  className="rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-3 py-2 text-[13px] leading-relaxed"
                  role="status"
                >
                  {t(`profile.backupDue.${backupDue.reason}`, {
                    count: backupDue.unsavedResults,
                    days: backupDue.daysSinceExport ?? 0,
                  })}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={download}>
                  <Download size={14} aria-hidden />
                  {t('profile.export')}
                </Button>

                <label className="inline-flex">
                  <span className="sr-only">{t('profile.import')}</span>
                  <input
                    type="file"
                    accept="application/json"
                    aria-label={t('profile.import')}
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) upload(file)
                      // Dieselbe Datei noch einmal wählen können.
                      e.target.value = ''
                    }}
                  />
                  {/* min-h-11 = 44 px: dieselbe Trefferfläche wie jeder
                      Knopf. Als <span> im <label> entgeht das Element sonst
                      der Messung. */}
                  <span className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill border border-line bg-surface-raised px-4 text-[14px] font-semibold text-ink hover:bg-accent-quiet">
                    <Upload size={14} aria-hidden />
                    {t('profile.import')}
                  </span>
                </label>

                {mode === 'own' && data.results.length === 0 && (
                  <Button variant="ghost" size="sm" onClick={loadDemo}>
                    {t('profile.loadDemo')}
                  </Button>
                )}
              </div>

              <Suspense fallback={null}>
                <RestoreUndo version={restored} />
                {restoring && (
                  <RestoreSheet
                    file={restoring}
                    onClose={(done, changed = []) => {
                      setRestoring(null)
                      if (!done) return
                      setRestored((n) => n + 1)
                      setRepaired(changed)
                    }}
                  />
                )}
                {repaired.length > 0 && (
                  <div role="status" className="border-l-2 border-critical bg-critical/10 px-3 py-2 text-[13px] text-ink-secondary">
                    <RepairedNotice entries={repaired} onConfirm={() => setRepaired([])} />
                  </div>
                )}
              </Suspense>

              {importError && (
                <p role="alert" className="text-[12px] text-critical">
                  {t(importError)}
                </p>
              )}

              <div className="border-t border-line pt-3">
                {confirmReset ? (
                  <div role="alert" className="rounded-[14px] bg-[var(--k-tone-note)] px-4 py-3 text-[14px] leading-snug text-[var(--k-tone-note-ink)]">
                    <p className="font-semibold">{t('profile.resetConfirm')}</p>
                    <p className="mt-1">{t('profile.resetWhat')}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        resetAll()
                        setConfirmReset(false)
                      }}
                    >
                      {t('profile.resetYes')}
                    </Button>
                    {/* Der Fokus landet auf dem ungefährlichen Weg, nicht auf dem Seitenanfang. */}
                    <Button autoFocus variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>
                      {t('actions.cancel')}
                    </Button>
                    </div>
                  </div>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => setConfirmReset(true)}>
                    <Trash2 size={14} aria-hidden />
                    {t('profile.reset')}
                  </Button>
                )}
              </div>
            </div>
          </Panel>
          </Section>
          <Section id="profil-recht">
          {/* Rechtliches gehört an eine Stelle, die man findet, ohne zu
              suchen — und in die Fusszeile der Landeseite. */}
          <Panel>
            <PanelHeader title={t('profile.legalTitle')} subtitle={t('profile.legalBody')} />
            <div className="flex flex-wrap gap-2 px-4 py-4">
              <Button asChild size="sm" variant="outline">
                <Link to="/impressum">{t('legal.imprint.title')}</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/datenschutz">{t('legal.privacy.title')}</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/nutzungsbedingungen">{t('legal.terms.title')}</Link>
              </Button>
            </div>
          </Panel>

          {/* Offenlegung, welche Zahlen dieser App noch auf einer eigenen
              Festlegung beruhen. Sie steht sichtbar in der App und nicht nur
              im Code: eine gesetzte Zahl sieht sonst aus wie eine belegte
              (§81). */}
          <Panel>
            <PanelHeader
              title={t('profile.provisionalTitle')}
              subtitle={t('profile.provisionalHint')}
            />
            <ul className="space-y-2.5 px-4 py-4">
              {provisionalFormulas().map((f) => (
                <li key={f.metricKey} className="text-[13px] leading-relaxed">
                  <span className="font-semibold">{t(`metrics.${f.metricKey}`)}</span>
                  <span className="block text-ink-secondary">{t(`formulaText.${f.metricKey}.formula`, { defaultValue: f.formula })}.</span>
                  <span className="block text-[12px] text-ink-muted">{t(`formulaText.${f.metricKey}.note`, { defaultValue: f.note })}</span>
                </li>
              ))}
              <li className="border-t border-line pt-2.5 text-[13px] leading-snug text-ink-muted">
                {t('profile.provisionalWeights')}
              </li>
            </ul>
          </Panel>
          </Section>
          {/* Echtgeräte-Prüfmodus (R12.17): bewusst unauffällig, nur für Entwicklung und Abnahme. */}
          <Link to="/profil/pruefmodus" data-testid="profile-devicecheck" className="inline-flex min-h-11 items-center px-1 text-[12px] text-ink-muted">{t('deviceCheck.entry')}</Link>
        </div>
      </div>
    </>
  )
}
