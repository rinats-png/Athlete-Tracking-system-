import { useMemo, useRef, useState } from 'react'
import { restList } from '@/features/shared/loadGapText'
import { useTranslation } from 'react-i18next'
import { GateNotice } from '@/features/billing/Gate'
import { useBilling } from '@/features/billing/BillingProvider'
import { ArrowRight, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { NumberField } from '@/components/ui/NumberField'
import { TapScale } from '@/components/ui/TapScale'
import { RangeField } from '@/components/ui/RangeField'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { StatTile } from '@/components/ui/StatTile'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { AREA_IMAGES } from '@/data/visuals'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { DIARY_OPTIONAL_FIELDS, type DiaryOptionalField } from '@/lib/store/schema'
import { newId } from '@/lib/store/localStore'
import type { StoredDiarySession } from '@/lib/store/localStore'
import { shownNote } from '@/domain/activeWorkout'
import {
  acuteChronic,
  loadGaps,
  busyDays,
  restDays,
  completeness,
  dayLoad,
  entryOn,
  loadSum,
  localDay,
  rollingMean,
  sessionLoad,
  toDay,
  weightTrend,
} from '@/domain/diary'
import { focusInvalid } from '@/lib/focusUnreadable'
import { formatDate, formatNumber, formatSigned } from '@/lib/format'
import { cn } from '@/lib/utils'
import { DiaryStrip } from './DiaryStrip'
import { ReadinessContextPanel } from '@/features/readiness/ReadinessContextPanel'
import { sessionFueling } from '@/domain/fueling'
import { BuiltInMethodNotes } from '@/features/shared/BuiltInMethodNotes'

const SESSION_KINDS: StoredDiarySession['kind'][] = ['strength', 'endurance', 'sport', 'mobility', 'other']

function shift(day: string, delta: number): string {
  return toDay(new Date(Date.parse(`${day}T00:00:00Z`) + delta * 86_400_000))
}

/** Grenzen der Angaben zur Einheit, wie im Bestand (`diarySessionSchema`). */
const FUEL_LIMITS = { carbsG: [0, 1000, 'g'], fluidMl: [0, 15000, 'ml'], massBeforeKg: [20, 400, 'kg'], massAfterKg: [20, 400, 'kg'] } as const

/** Meldung am Feld, wenn der Wert ausserhalb der Grenzen des Bestands liegt. */
const outside = (field: string, v: number | null | undefined, min: number, max: number, unit: string) =>
  v == null || (v >= min && v <= max)
    ? []
    : [{ field, severity: 'error' as const, messageKey: v < min ? 'validation.min' : 'validation.max', values: (v < min ? { min, unit } : { max, unit }) as Record<string, string | number> }]

/**
 * Das Tagebuch — Schicht S1 (docs/ausbau.md).
 *
 * DER TÄGLICHE GRUND, DIE APP ZU ÖFFNEN. Diagnostik ist periodisch; das
 * Tagebuch ist jeden Abend. Es trägt die Zahlen, die den nächsten Testtag
 * lesbar machen: wie geschlafen, wie belastet, wie schwer.
 *
 * DREI FESTLEGUNGEN:
 *
 *   1. Der Kern ist klein. Gewicht, Schlaf, Energie, Einheiten. Alles andere
 *      schaltet man einzeln dazu («mehr erfassen») und sieht es sonst nicht.
 *      Ein Einsteiger sieht nie vierzig Felder.
 *   2. Nichts wird bewertet. Kein «gut geschlafen», keine Ampel, kein
 *      Vorschlag (§81). Die Zahlen stehen mit ihrem Verlauf da — was daraus
 *      folgt, sagt ein Mensch.
 *   3. Jedes Feld ist freiwillig, und leer heisst leer. Ein Tag ohne Eintrag
 *      ist im Diagramm schraffiert, nicht null (§89).
 *
 * Die Rolle spielt hier keine Rolle: ein Trainer sieht das Tagebuch des
 * gerade aktiven Athleten über denselben Bildschirm — die Umschaltung sitzt
 * in der Kopfzeile, nicht hier.
 */
export function DiaryScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { diary, activities, workouts, saveDiaryEntry, diaryFields, setDiaryFields, role } = useAppData()
  const billing = useBilling()
  const today = localDay()
  // Aus dem Kalender kommt der gewählte Tag mit; Unlesbares und Kommendes zählt nicht.
  const [params] = useSearchParams()
  const [day, setDay] = useState(() => {
    const tag = params.get('tag')
    return tag && /^\d{4}-\d{2}-\d{2}$/.test(tag) && !Number.isNaN(Date.parse(tag)) && tag <= today ? tag : today
  })
  const entry = useMemo(() => entryOn(diary, day), [diary, day])
  const enabled = (field: DiaryOptionalField) => diaryFields.includes(field)

  // Einheit in Arbeit — steht lokal, bis sie hinzugefügt wird.
  const [adding, setAdding] = useState(false)
  const [kind, setKind] = useState<StoredDiarySession['kind']>('strength')
  const [durationMin, setDurationMin] = useState(60)
  const [rpe, setRpe] = useState<number | null>(null)
  // Verpflegung der Einheit — freiwillig, nur mit dem Merkmal Ernährung.
  const [fuelOpen, setFuelOpen] = useState(false)
  const [fuel, setFuel] = useState<Pick<StoredDiarySession, 'carbsG' | 'fluidMl' | 'giScore' | 'massBeforeKg' | 'massAfterKg' | 'energyFeel'>>({})
  const canFuel = billing.can('nutrition')

  const patch = (p: Parameters<typeof saveDiaryEntry>[1]) => saveDiaryEntry(day, p)

  // Gewicht und Schlaf: ein Wert ausserhalb der angegebenen Grenzen wird
  // markiert und NICHT gespeichert (R12.1b). Vorher landeten 30 h Schlaf oder
  // 500 kg im Tagebuch, obwohl das Feld «0 – 24 h» ankündigte — und flossen in
  // die Mittelwerte; das Schema (max 24) lehnt sie beim Abgleich ab.
  const [rejected, setRejected] = useState<Record<string, number>>({})
  const rangedPatch = (field: 'weightKg' | 'sleepHours' | 'steps', v: number | null, min: number, max: number) => {
    const key = `${day}:${field}`
    if (v != null && (v < min || v > max)) {
      setRejected((r) => ({ ...r, [key]: v }))
      return
    }
    setRejected(({ [key]: _gone, ...r }) => r)
    patch({ [field]: v })
  }
  const rangeIssues = (field: 'weightKg' | 'sleepHours' | 'steps', min: number, max: number, unit: string) =>
    outside(field, rejected[`${day}:${field}`], min, max, unit)

  const sessionForm = useRef<HTMLDivElement>(null)
  const fuelIssues = (field: keyof typeof FUEL_LIMITS) => {
    const [min, max, unit] = FUEL_LIMITS[field]
    return outside(field, fuel[field], min, max, unit)
  }
  const addSession = () => {
    if (rpe == null || focusInvalid(sessionForm.current)) return
    // Zugeklappt sieht man die Meldung nicht: dann aufklappen statt speichern.
    if (canFuel && (Object.keys(FUEL_LIMITS) as (keyof typeof FUEL_LIMITS)[]).some((f) => fuelIssues(f).length > 0)) return setFuelOpen(true)
    const session: StoredDiarySession = { id: newId(), kind, durationMin, rpe, note: '', ...(canFuel ? fuel : {}) }
    patch({ sessions: [...(entry?.sessions ?? []), session] })
    setAdding(false)
    setRpe(null)
    setFuel({})
    setFuelOpen(false)
  }
  const removeSession = (id: string) =>
    patch({ sessions: (entry?.sessions ?? []).filter((s) => s.id !== id) })

  const toggleField = (field: DiaryOptionalField) =>
    setDiaryFields(enabled(field) ? diaryFields.filter((f) => f !== field) : [...diaryFields, field])

  // Kennzahlen: beschreibend, nie bewertend.
  const weight7 = rollingMean(diary, 'weightKg', today, 7)
  const sleep7 = rollingMean(diary, 'sleepHours', today, 7)
  const load7 = loadSum(diary, today, 7)
  const trend = weightTrend(diary, today)
  const busy = busyDays(activities, workouts)
  const ratio = acuteChronic(diary, today, busy)
  const gaps = loadGaps(diary, today, busy)
  const restedDays = restDays(diary, today, busy)
  const rest = restedDays.length
  const full = completeness(diary, today, 14)

  return (
    <>
      <ScreenHeader
        eyebrow={t('diary.eyebrow')}
        title={t('diary.title')}
        intro={role === 'coach' ? t('diary.introCoach') : t('diary.intro')}
        image={AREA_IMAGES.diary}
      />

      {/* Die letzten sieben Tage: ein Tipp statt mehrfach blättern. */}
      <div className="mb-3 grid grid-cols-7 gap-1.5" role="group" aria-label={t('diary.title')} data-testid="diary-week">
        {[6, 5, 4, 3, 2, 1, 0].map((back) => {
          const date = shift(today, -back)
          const at = new Date(`${date}T12:00:00Z`)
          return (
            <button
              key={date}
              type="button"
              aria-pressed={day === date}
              aria-label={formatDate(at.toISOString(), locale)}
              onClick={() => setDay(date)}
              className={cn('min-h-11 rounded-[14px] text-[13px] font-semibold', day === date ? 'bg-accent text-accent-ink' : 'bg-surface-raised text-ink')}
            >
              {new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(at).slice(0, 2)}
            </button>
          )
        })}
      </div>

      {/* --- Der Tag -------------------------------------------------- */}
      <Panel float className="mb-4 overflow-hidden">
        {/* Datum als feste Orientierung: groß; darunter die Eingaben in ruhigen Gruppen. */}
        <div className="relative isolate flex items-center justify-between gap-2 border-b border-line px-2 pt-3 pb-4">
          <Button variant="ghost" size="icon" aria-label={t('diary.prevDay')} onClick={() => setDay(shift(day, -1))}>
            <ChevronLeft size={18} aria-hidden />
          </Button>
          <div className="text-center" data-testid="diary-day">
            <p className="text-[21px] leading-tight font-bold tracking-[-0.02em] text-ink">
              {day === today ? t('diary.today') : day === shift(today, -1) ? t('diary.yesterday') : formatDate(`${day}T12:00:00Z`, locale)}
            </p>
            {(day === today || day === shift(today, -1)) && <p className="readout text-[13px] text-ink-secondary">{formatDate(`${day}T12:00:00Z`, locale)}</p>}
            {day !== today && (
              <button type="button" onClick={() => setDay(today)} className="min-h-11 px-2 text-[13px] text-accent-text underline-offset-2 hover:underline">
                {t('diary.backToToday')}
              </button>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('diary.nextDay')}
            disabled={day >= today}
            onClick={() => setDay(shift(day, 1))}
          >
            <ChevronRight size={18} aria-hidden />
          </Button>
        </div>

        <div className="grid gap-4 px-4 py-4 sm:grid-cols-2">
          {/* Die betonte Frage des Tages: wie ist die Energie? Eigene ruhige Fläche, volle Breite. */}
          <div className="sm:col-span-2" data-testid="diary-focus">
            <TapScale
              label={t('diary.fields.energy')}
              value={entry?.energy ?? null}
              onChange={(v) => patch({ energy: v })}
              lowLabel={t('diary.scale.low')}
              highLabel={t('diary.scale.high')}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:col-span-2">
            <NumberField
              label={t('diary.fields.weightKg')}
              unit="kg"
              value={entry?.weightKg ?? null}
              onChange={(v) => rangedPatch('weightKg', v, 20, 400)}
              issues={rangeIssues('weightKg', 20, 400, 'kg')}
              min={20}
              max={400}
              step={0.1}
            />
            <NumberField
              label={t('diary.fields.sleepHours')}
              unit="h"
              value={entry?.sleepHours ?? null}
              onChange={(v) => rangedPatch('sleepHours', v, 0, 24)}
              issues={rangeIssues('sleepHours', 0, 24, 'h')}
              min={0}
              max={24}
              step={0.25}
            />
          </div>
          {enabled('sleepQuality') && (
            <TapScale
              label={t('diary.fields.sleepQuality')}
              value={entry?.sleepQuality ?? null}
              onChange={(v) => patch({ sleepQuality: v })}
              lowLabel={t('diary.scale.poor')}
              highLabel={t('diary.scale.deep')}
            />
          )}
          {enabled('stress') && (
            <TapScale
              label={t('diary.fields.stress')}
              value={entry?.stress ?? null}
              onChange={(v) => patch({ stress: v })}
              lowLabel={t('diary.scale.calm')}
              highLabel={t('diary.scale.tense')}
            />
          )}
          {enabled('soreness') && (
            <TapScale
              label={t('diary.fields.soreness')}
              value={entry?.soreness ?? null}
              onChange={(v) => patch({ soreness: v })}
              lowLabel={t('diary.scale.none')}
              highLabel={t('diary.scale.strong')}
            />
          )}
          {enabled('adherence') && (
            <TapScale
              label={t('diary.fields.adherence')}
              value={entry?.adherence ?? null}
              onChange={(v) => patch({ adherence: v })}
              lowLabel={t('diary.scale.offPlan')}
              highLabel={t('diary.scale.onPlan')}
            />
          )}
          {enabled('steps') && (
            <NumberField
              label={t('diary.fields.steps')}
              value={entry?.steps ?? null}
              onChange={(v) => rangedPatch('steps', v == null ? null : Math.round(v), 0, 200000)}
              issues={rangeIssues('steps', 0, 200000, '')}
              min={0}
              max={200000}
              step={100}
            />
          )}
          {enabled('note') && (
            <label className="text-[13px] sm:col-span-2">
              <span className="label-tag">{t('diary.fields.note')}</span>
              <input
                type="text"
                maxLength={500}
                aria-label={t('diary.fields.note')}
                value={entry?.note ?? ''}
                onChange={(e) => patch({ note: e.target.value })}
                className="mt-1.5 min-h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]"
              />
            </label>
          )}
        </div>

        {/* --- Einheiten ----------------------------------------------- */}
        <div className="border-t border-line px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <span className="label-tag">{t('diary.sessions.title')}</span>
            {(entry?.sessions.length ?? 0) > 0 && (
              <span className="readout text-[13px] text-ink-secondary">
                {t('diary.sessions.dayLoad', { load: formatNumber(dayLoad(entry!), locale, 0) })}
              </span>
            )}
          </div>

          <BuiltInMethodNotes ids={['session_load']} testId="diary-method" className="mt-2" />

          {(entry?.sessions.length ?? 0) > 0 && (
            <ul className="mt-2 flex flex-wrap gap-2" aria-label={t('diary.sessions.title')}>
              {entry!.sessions.map((s) => (
                <li
                  key={s.id}
                  className="inline-flex max-w-full items-center gap-2 rounded-2xl border border-line bg-surface-sunken py-1 pr-1 pl-3 text-[13px]"
                >
                  <span>
                    {t(`diary.sessions.kinds.${s.kind}`)} · {s.durationMin} min ·{' '}
                    {s.rpe == null ? <span data-testid="session-rpe-missing">{t('diary.sessions.rpeNotRecorded')}</span> : `RPE ${s.rpe}`}
                    {s.rpe != null && <span className="readout ml-2 text-ink-muted">{sessionLoad(s)} AU</span>}
                    {s.carbsG != null && (
                      <span className="readout ml-2 text-ink-muted" data-testid="session-carbs">
                        {t('fueling.chip.carbs', { perHour: formatNumber(sessionFueling(s, day).perHourShown, locale, Number.isInteger(sessionFueling(s, day).perHourShown) ? 0 : 1) })}
                      </span>
                    )}
                    {shownNote(s.note) && <span className="block text-[12px] text-ink-secondary [overflow-wrap:anywhere]" data-testid="session-note">{shownNote(s.note)}</span>}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="-my-1 size-11 shrink-0"
                    aria-label={`${t('diary.sessions.remove')}: ${t(`diary.sessions.kinds.${s.kind}`)} ${s.durationMin} min`}
                    onClick={() => removeSession(s.id)}
                  >
                    <Trash2 size={16} aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {adding ? (
            <div ref={sessionForm} className="mt-3 grid gap-4 rounded-[18px] bg-surface-sunken p-4 sm:grid-cols-2">
              <SegmentedControl
                label={t('diary.sessions.kind')}
                value={kind}
                onChange={setKind}
                options={SESSION_KINDS.map((k) => ({ value: k, label: t(`diary.sessions.kinds.${k}`) }))}
                className="sm:col-span-2 flex-wrap"
              />
              <RangeField
                label={t('diary.sessions.duration')}
                value={durationMin}
                onChange={setDurationMin}
                min={5}
                max={240}
                step={5}
                unit="min"
              />
              <TapScale
                label={t('diary.sessions.rpe')}
                value={rpe}
                onChange={setRpe}
                max={10}
                lowLabel={t('diary.scale.easy')}
                highLabel={t('diary.scale.maximal')}
              />
              <p className="text-[12px] text-ink-secondary sm:col-span-2">
                {rpe == null
                  ? t('diary.sessions.rpeHint')
                  : t('diary.sessions.loadPreview', { load: durationMin * rpe })}
              </p>
              {canFuel && (
                <div className="sm:col-span-2" data-testid="session-fueling">
                  <button
                    type="button"
                    aria-expanded={fuelOpen}
                    onClick={() => setFuelOpen((o) => !o)}
                    className="inline-flex min-h-11 items-center text-[14px] font-medium text-accent-text underline-offset-2 hover:underline"
                  >
                    {fuelOpen ? t('fueling.form.hide') : t('fueling.form.show')}
                  </button>
                  {fuelOpen && (
                    <div className="mt-2 grid gap-3 sm:grid-cols-2">
                      <NumberField label={t('fueling.form.carbs')} unit="g" value={fuel.carbsG ?? null} onChange={(v) => setFuel((f) => ({ ...f, carbsG: v }))} issues={fuelIssues('carbsG')} min={0} max={1000} step={5} />
                      <NumberField label={t('fueling.form.fluid')} unit="ml" value={fuel.fluidMl ?? null} onChange={(v) => setFuel((f) => ({ ...f, fluidMl: v }))} issues={fuelIssues('fluidMl')} min={0} max={15000} step={50} />
                      <NumberField label={t('fueling.form.massBefore')} unit="kg" value={fuel.massBeforeKg ?? null} onChange={(v) => setFuel((f) => ({ ...f, massBeforeKg: v }))} issues={fuelIssues('massBeforeKg')} min={20} max={400} step={0.1} />
                      <NumberField label={t('fueling.form.massAfter')} unit="kg" value={fuel.massAfterKg ?? null} onChange={(v) => setFuel((f) => ({ ...f, massAfterKg: v }))} issues={fuelIssues('massAfterKg')} min={20} max={400} step={0.1} />
                      <TapScale
                        label={t('fueling.form.gi')}
                        value={fuel.giScore ?? null}
                        onChange={(v) => setFuel((f) => ({ ...f, giScore: v }))}
                        min={0}
                        max={3}
                        lowLabel={t('fueling.form.giNone')}
                        highLabel={t('fueling.form.giStrong')}
                        className="sm:col-span-2"
                      />
                      <TapScale
                        label={t('fueling.form.feel')}
                        value={fuel.energyFeel ?? null}
                        onChange={(v) => setFuel((f) => ({ ...f, energyFeel: v }))}
                        min={1}
                        max={5}
                        lowLabel={t('fueling.form.feelLow')}
                        highLabel={t('fueling.form.feelHigh')}
                        className="sm:col-span-2"
                      />
                      <p className="text-[12px] text-ink-muted sm:col-span-2">{t('fueling.form.why')}</p>
                    </div>
                  )}
                </div>
              )}
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <Button variant="primary" size="sm" disabled={rpe == null} onClick={addSession}>
                  <Plus size={14} aria-hidden />
                  {t('diary.sessions.add')}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setAdding(false)}>
                  {t('actions.cancel')}
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="outline" size="sm" className="mt-2" onClick={() => setAdding(true)} disabled={(entry?.sessions.length ?? 0) >= 6}>
              <Plus size={14} aria-hidden />
              {t('diary.sessions.new')}
            </Button>
          )}
        </div>

        {/* --- Mehr erfassen ------------------------------------------- */}
        <div className="border-t border-line px-4 py-3">
          <span className="label-tag">{t('diary.more.title')}</span>
          <p className="mt-1 text-[12px] text-ink-secondary">{t('diary.more.why')}</p>
          <Button asChild variant="ghost" size="sm" className="mt-1 -ml-3">
            <Link to="/training">
              {t('diary.sessions.toTraining')}
              <ArrowRight size={14} aria-hidden />
            </Link>
          </Button>
          {!billing.can('diaryFull') && (
            <div className="mt-2">
              <GateNotice feature="diaryFull" compact />
            </div>
          )}
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={t('diary.more.title')}>
            {DIARY_OPTIONAL_FIELDS.filter((field) => billing.can('diaryFull') || enabled(field)).map((field) => (
              <button
                key={field}
                type="button"
                aria-pressed={enabled(field)}
                onClick={() => toggleField(field)}
                className={cn(
                  'min-h-11 rounded-pill border px-3.5 text-[13px] font-medium transition-colors',
                  enabled(field) ? 'border-accent bg-accent-quiet text-ink' : 'border-line text-ink-muted hover:text-ink',
                )}
              >
                {t(`diary.fields.${field}`)}
              </button>
            ))}
          </div>
        </div>
      </Panel>

      {/* --- Tageskontext: heute gegen die eigene Bandbreite ---------- */}
      <ReadinessContextPanel className="mb-4" hideRestDays />

      {/* --- Vierzehn Tage ------------------------------------------- */}
      <Panel className="mb-4">
        <PanelHeader title={t('diary.strip.title')} subtitle={t('diary.strip.why')} />
        <div className="grid gap-4 px-4 py-4 sm:grid-cols-2">
          {(['weightKg', 'sleepHours', 'energy', 'load'] as const).map((metric) => (
            // min-w-0: sonst weitet die vorläufige Diagrammbreite (320 px) die Rasterspalte
            // auf und das Messen bleibt dort hängen — bei 320 px ragte der Streifen 36 px hinaus
            <div key={metric} className="min-w-0">
              <span className="label-tag">{t(`diary.metrics.${metric}`)}</span>
              <div className="mt-1">
                <DiaryStrip entries={diary} endDay={today} metric={metric} locale={locale} />
              </div>
            </div>
          ))}
        </div>
      </Panel>

      {/* --- Kennzahlen ------------------------------------------------ */}
      <Panel>
        <PanelHeader title={t('diary.stats.title')} note={t('diary.stats.why')} />
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8em),1fr))] divide-x divide-y divide-line sm:grid-cols-4 sm:divide-y-0">
          <StatTile
            label={t('diary.stats.weight7')}
            value={formatNumber(weight7.mean, locale, 1)}
            unit="kg"
            meta={weight7.n > 0 ? t('diary.stats.onDays', { n: weight7.n }) : t('diary.stats.noData')}
          />
          <StatTile
            label={t('diary.stats.trend')}
            value={trend == null ? '—' : `${formatSigned(trend, locale, 1)}`}
            unit={trend == null ? undefined : 'kg'}
            meta={trend == null ? t('diary.stats.trendNeeds') : t('diary.stats.trendMeta')}
          />
          <StatTile
            label={t('diary.stats.sleep7')}
            value={formatNumber(sleep7.mean, locale, 1)}
            unit="h"
            meta={sleep7.n > 0 ? t('diary.stats.onDays', { n: sleep7.n }) : t('diary.stats.noData')}
          />
          <StatTile
            label={t('diary.stats.load7')}
            value={formatNumber(load7, locale, 0)}
            unit="AU"
            meta={
              ratio == null
                ? gaps.days > 0 ? t('load.gapsShort', gaps) : t('diary.stats.ratioNeeds')
                : `${t('diary.stats.ratio', { ratio: formatNumber(ratio, locale, 2) })}${rest > 0 ? ` · ${t('load.restCount', { n: rest })}` : ''}`
            }
          />
        </div>
        {rest > 0 && (
          <p className="border-t border-line px-4 py-3 text-[13px] leading-snug text-ink-secondary" data-testid="load-rest-days">
            {t('load.restDays', { weeks: 4, list: restList(restedDays, locale) })}
          </p>
        )}
        <p className="border-t border-line px-4 py-3 text-[13px] leading-snug text-ink-muted">
          {t('diary.stats.completeness', { pct: Math.round(full * 100) })} · {t('diary.stats.noJudgement')}
        </p>
        <div className="border-t border-line px-4 py-3">
          <Button asChild variant="ghost" size="sm" className="-ml-3">
            <Link to="/belastung">
              {t('load.eyebrow')}
              <ArrowRight size={14} aria-hidden />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link to="/cockpit">
              {t('cockpit.title')}
              <ArrowRight size={14} aria-hidden />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link to="/ernaehrung">
              {t('nutrition.title')}
              <ArrowRight size={14} aria-hidden />
            </Link>
          </Button>
        </div>
      </Panel>
    </>
  )
}
