import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { exerciseByKey, MUSCLES, type Muscle } from '../src/data/exercises'
import { getTest } from '../src/data/testCatalog'
import { REGISTRY_TO_LEGACY } from '../src/data/library/legacyExerciseMap'
import { PROGRESSION_RULES } from '../src/data/progressionRules'
import type { LibraryExercise, MethodRule, PlanHead, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { applyAdjustment, proposeAdjustment, reviewFeedback } from '../src/domain/adaptation'
import { changeReport } from '../src/domain/change'
import { developmentOf } from '../src/domain/development'
import { acuteChronic, dayLoad, loadSum, localDay, toDay, weightTrend } from '../src/domain/diary'
import { personalBests } from '../src/domain/historyQuery'
import { materializePlan, nextMonday } from '../src/domain/library'
import { loadSummary } from '../src/domain/load'
import { progressionBlockers, recentLastSets, suggestsIncrease, targetRepsOf } from '../src/domain/progression'
import { consistency, weekStart as runWeekStart, weeklyVolume } from '../src/domain/runMetrics'
import { setVolumeKg, workoutFromSets, type SetLogEntry } from '../src/domain/setLog'
import { blockCompare, e1rm, e1rmHistory, exerciseSummary, setsPerMuscle, workoutSetCount, workoutVolume } from '../src/domain/training'
import { studentT975At } from '../src/domain/studentT'
import { blockReport, blockWeek, missedOccurrences, mondayOf as blockMondayOf, occurrences, openSessionsOn, plannedTotal, weekChecks } from '../src/domain/trainingBlock'
import { mondayOf as stripMondayOf, weekStrip } from '../src/domain/weekStrip'
import { summarizeSession } from '../src/domain/workoutSummary'
import { yearReview } from '../src/domain/yearReview'
import { readInputNumber } from '../src/lib/format'
import { parseStoredData, emptyData } from '../src/lib/store/schema'
import type { StoredActivity, StoredDiaryEntry, StoredPlanCompletion, StoredResult, StoredTrainingBlock, StoredWorkout } from '../src/lib/store/localStore'

/**
 * R11.5 — Langzeitsimulation realistischer Nutzer (docs/r11/langzeitsimulation.md).
 *
 * Geprüft wird die SOFTWARELOGIK über 6 und 12 Monate, kein physiologischer
 * Erfolg. 24 Profile erzeugen mit festem Startwert (mulberry32) ein Jahr
 * Training: Trainingslog, Tagebuch mit Last und Körpergewicht, Bibliotheks-
 * pläne mit Rückmeldung und Anpassung, Testergebnisse, Läufe. Dazu Pausen,
 * Urlaub, Planwechsel, Gerätewechsel, abgebrochene Einheiten, Fehleingaben,
 * Korrekturen, Doppelbuchungen, Sommer-/Winterzeit, Jahreswechsel mit KW 53
 * und Reisen Berlin → New York → Tokio.
 *
 * Alle Erwartungswerte rechnet dieser Prüffall SELBST aus seinem eigenen
 * Ereignisprotokoll (Kalender nach Hinnant, eigene Wochen- und Zeitzonen-
 * rechnung über `longOffset`), nie mit der geprüften Funktion. Reine Logik,
 * kein Browser.
 */

// ---------------------------------------------------------------------------
// Unabhängige Hilfen: Zufall, Kalender, Zeitzonen
// ---------------------------------------------------------------------------

/** mulberry32: kleiner, deterministischer Zufallsgenerator. */
function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pad = (n: number) => String(n).padStart(2, '0')
/** Tage seit 1970-01-01 → «JJJJ-MM-TT» (Hinnant, ohne Date). */
function civil(n: number): string {
  const z = n + 719468
  const era = Math.floor(z / 146097)
  const doe = z - era * 146097
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365)
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100))
  const mp = Math.floor((5 * doy + 2) / 153)
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1
  const m = mp < 10 ? mp + 3 : mp - 9
  return `${yoe + era * 400 + (m <= 2 ? 1 : 0)}-${pad(m)}-${pad(d)}`
}
/** «JJJJ-MM-TT» → Tage seit 1970-01-01 (Hinnant, ohne Date). */
function dayNo(s: string): number {
  const [y, m, d] = s.split('-').map(Number)
  const yy = m <= 2 ? y - 1 : y
  const era = Math.floor(yy / 400)
  const yoe = yy - era * 400
  const doy = Math.floor((153 * ((m + 9) % 12) + 2) / 5) + d - 1
  return era * 146097 + yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy - 719468
}
const plus = (s: string, n: number) => civil(dayNo(s) + n)
/** Montag der ISO-Woche: 1970-01-01 war ein Donnerstag. */
const isoMonday = (s: string) => civil(dayNo(s) - ((dayNo(s) + 3) % 7))
/** ISO-Kalenderwoche (Jahr der Woche, Nummer) über den Donnerstag der Woche. */
function isoWeek(s: string): { year: number; week: number } {
  const thu = dayNo(isoMonday(s)) + 3
  const year = Number(civil(thu).slice(0, 4))
  return { year, week: Math.floor((thu - dayNo(`${year}-01-01`)) / 7) + 1 }
}

/** Versatz einer Zeitzone in Minuten über `longOffset` — ein anderer Weg als in activityImport.ts. */
const offsetFormats = new Map<string, Intl.DateTimeFormat>()
function offsetMin(ms: number, tz: string): number {
  if (!offsetFormats.has(tz)) offsetFormats.set(tz, new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }))
  const name = offsetFormats.get(tz)!.formatToParts(new Date(ms)).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT'
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(name)
  return m ? (m[1] === '+' ? 1 : -1) * (Number(m[2]) * 60 + Number(m[3])) : 0
}
/** Ortszeit (Tag, Minuten nach Mitternacht) in der Zone → UTC-Millisekunden. */
function wallToUtc(day: string, minutes: number, tz: string): number {
  const naive = dayNo(day) * 86_400_000 + minutes * 60_000
  let g = naive - offsetMin(naive, tz) * 60_000
  g = naive - offsetMin(g, tz) * 60_000
  return g
}
/** Kalendertag eines Zeitpunkts in der Zone (unabhängig gerechnet). */
const zoneDay = (ms: number, tz: string) => civil(Math.floor((ms + offsetMin(ms, tz) * 60_000) / 86_400_000))

const round1 = (x: number) => Math.round(x * 10) / 10
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

// ---------------------------------------------------------------------------
// Bibliothek (echte Pläne aus src/data/library)
// ---------------------------------------------------------------------------

const libDir = new URL('../src/data/library/', import.meta.url)
const INDEX = JSON.parse(readFileSync(new URL('programIndex.json', libDir), 'utf8')) as ProgramIndex
const REGISTRY = JSON.parse(readFileSync(new URL('exerciseRegistry.json', libDir), 'utf8')) as LibraryExercise[]
const planWeeks = (id: string) => JSON.parse(readFileSync(new URL(`plans/${id}.json`, libDir), 'utf8')) as PlanWeek[]
const planHead = (id: string) => INDEX.plans.find((p) => p.plan_id === id) as PlanHead
const RULES = new Map<string, MethodRule>(INDEX.methodRules.map((r) => [r.rule_id, r]))
const REG = new Map(REGISTRY.map((e) => [e.id, e]))
const LOADED_GEAR = ['eq_barbell', 'eq_dumbbell', 'eq_kettlebell', 'eq_machine', 'eq_cable', 'eq_trap_bar', 'eq_sled']
const isLoaded = (id: string | null) => !!id && (REG.get(id)?.equipment ?? []).some((g) => LOADED_GEAR.includes(g))
const legacyOf = (id: string) => REGISTRY_TO_LEGACY[id]

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

type Tz = 'Europe/Berlin' | 'America/New_York' | 'Asia/Tokyo'
interface Profile {
  id: string
  label: string
  seed: number
  start: string
  days: number
  /** Einheiten je Woche im Mittel; `swing`: Woche für Woche zufällig 0 … 2·Mittel. */
  perWeek: number
  swing?: boolean
  /** Uhrzeiten in Minuten nach Mitternacht (Ortszeit). */
  hours: number[]
  /** Zeitzonen ab Tag n (Reise). */
  tz: { from: number; tz: Tz }[]
  /** Freies Training (Trainingslog) und/oder Bibliothekspläne nacheinander. */
  free?: string[]
  /** Übungen nach Gerätewechsel ab Tag n. */
  freeAfter?: { from: number; keys: string[] }
  plans?: string[]
  /** Planwechsel mitten im Block (Zieländerung) an Tag n. */
  switchAt?: number[]
  runs?: boolean
  pauses?: [number, number][]
  /** Leistungsänderung je Woche (relativ), nach Tag n ein anderer Wert. */
  trend: number
  trendAfter?: { from: number; trend: number }
  bodyWeight: number
  bodyWeightTrend: number
  abortRate: number
  errorRate: number
  correctRate: number
  dupRate: number
  painRate: number
  /** Rückmeldung 1–5 im Mittel. */
  feel: number
}

const B: Tz = 'Europe/Berlin'
const P = (p: Partial<Profile> & Pick<Profile, 'id' | 'label' | 'seed'>): Profile => ({
  start: '2026-06-01',
  days: 365,
  perWeek: 3,
  hours: [18 * 60],
  tz: [{ from: 0, tz: B }],
  trend: 0.004,
  bodyWeight: 78,
  bodyWeightTrend: 0,
  abortRate: 0.03,
  errorRate: 0.01,
  correctRate: 0.02,
  dupRate: 0.01,
  painRate: 0,
  feel: 3,
  ...p,
})

const FULL = ['back_squat', 'bench_press', 'barbell_row', 'overhead_press', 'deadlift', 'romanian_deadlift', 'hip_thrust', 'barbell_curl', 'lateral_raise']
const HOME = ['db_bench_press', 'db_row', 'db_shoulder_press', 'bulgarian_split_squat', 'db_curl', 'hammer_curl']

const PROFILES: Profile[] = [
  P({ id: 'anfaenger_plan', label: 'Anfänger, Pläne nacheinander', seed: 101, perWeek: 3, plans: ['PLN_GENFIT_FOUNDATION_8W', 'PLN_STR_BASE_8W', 'PLN_HYP_GK_8W'], trend: 0.012, trendAfter: { from: 180, trend: 0.004 }, feel: 2.4 }),
  P({ id: 'anfaenger_frei', label: 'Anfänger, freies Training, unregelmässig', seed: 102, perWeek: 2, swing: true, free: FULL.slice(0, 5), trend: 0.01, errorRate: 0.04, bodyWeight: 92, bodyWeightTrend: -0.08 }),
  P({ id: 'fortgeschritten_ppl', label: 'Fortgeschritten, Hypertrophie PPL', seed: 103, perWeek: 5, plans: ['PLN_HYP_PPL_12W', 'PLN_HYP_PPL_12W', 'PLN_HYP_PPL_12W', 'PLN_HYP_PPL_12W', 'PLN_HYP_PPL_12W'], trend: 0.002, feel: 3.2 }),
  P({ id: 'fortgeschritten_ul', label: 'Fortgeschritten, Kraft Ober/Unter', seed: 104, perWeek: 4, plans: ['PLN_STR_UL_10W', 'PLN_STR_UL_10W', 'PLN_STR_UL_10W', 'PLN_STR_UL_10W', 'PLN_STR_UL_10W', 'PLN_STR_UL_10W'], trend: 0.003, hours: [6 * 60 + 30] }),
  P({ id: 'powerlifter', label: 'Kraftdreikampf mit Plateau', seed: 105, perWeek: 4, plans: ['PLN_PL_OFFSEASON_10W', 'PLN_PL_PEAK_8W', 'PLN_PL_OFFSEASON_10W', 'PLN_PL_PEAK_8W', 'PLN_PL_OFFSEASON_10W', 'PLN_PL_PEAK_8W'], trend: 0.002, trendAfter: { from: 120, trend: 0 }, bodyWeight: 105, feel: 3.6 }),
  P({ id: 'leistung_hyrox', label: 'Leistungsathlet Hyrox', seed: 106, perWeek: 5.5, plans: ['PLN_HYROX_BASE_8W', 'PLN_HYROX_PERF_12W', 'PLN_HYROX_PERF_12W', 'PLN_HYROX_PERF_12W', 'PLN_HYROX_PERF_12W'], runs: true, trend: 0.003, feel: 3.8, painRate: 0.02 }),
  P({ id: 'leistung_grappling', label: 'Leistungsathlet Ringen/BJJ', seed: 107, perWeek: 4, plans: ['PLN_COMBAT_GRAPPLING_BASE_8W', 'PLN_COMBAT_GRAPPLING_BASE_8W', 'PLN_COMBAT_GRAPPLING_BASE_8W', 'PLN_COMBAT_GRAPPLING_BASE_8W', 'PLN_COMBAT_GRAPPLING_BASE_8W', 'PLN_COMBAT_GRAPPLING_BASE_8W', 'PLN_COMBAT_GRAPPLING_BASE_8W'], bodyWeight: 74, bodyWeightTrend: -0.05, painRate: 0.03, feel: 3.7 }),
  P({ id: 'freizeit_allround', label: 'Freizeitsportler mit Urlaub', seed: 108, perWeek: 2, plans: ['PLN_GENFIT_ALLROUND_12W', 'PLN_GENFIT_ALLROUND_12W', 'PLN_GENFIT_ALLROUND_12W', 'PLN_GENFIT_ALLROUND_12W', 'PLN_GENFIT_ALLROUND_12W'], pauses: [[60, 14], [200, 21], [300, 10]], feel: 2.8 }),
  P({ id: 'laeufer_5k', label: 'Läufer 5 km, Plan', seed: 109, perWeek: 3, plans: ['PLN_RUN5K_BASE_8W', 'PLN_RUN5K_PERF_8W', 'PLN_RUN5K_BASE_8W', 'PLN_RUN5K_PERF_8W', 'PLN_RUN5K_BASE_8W', 'PLN_RUN5K_PERF_8W', 'PLN_RUN5K_BASE_8W'], runs: true, hours: [7 * 60] }),
  P({ id: 'laeufer_10k', label: 'Läufer 10 km, Plan', seed: 110, perWeek: 4, plans: ['PLN_RUN10K_BASE_10W', 'PLN_RUN10K_THRESHOLD_10W', 'PLN_RUN10K_BASE_10W', 'PLN_RUN10K_THRESHOLD_10W', 'PLN_RUN10K_BASE_10W', 'PLN_RUN10K_THRESHOLD_10W'], runs: true }),
  P({ id: 'laeufer_volumen', label: 'Läufer, nur Läufe, hoher Umfang', seed: 111, perWeek: 6, runs: true, hours: [6 * 60, 19 * 60] }),
  P({ id: 'hybrid', label: 'Hybrid: Kraft frei + Läufe', seed: 112, perWeek: 5, free: FULL, runs: true }),
  P({ id: 'schicht', label: 'Unregelmässige Arbeitszeiten (Nacht)', seed: 113, perWeek: 3, swing: true, free: FULL.slice(0, 6), hours: [3 * 60, 23 * 60 + 30, 14 * 60, 0 * 60 + 40] }),
  P({ id: 'wenig_zeit', label: 'Wenig Zeit, kurze Einheiten', seed: 114, perWeek: 1.5, free: ['back_squat', 'bench_press', 'barbell_row'], hours: [12 * 60 + 15] }),
  P({ id: 'geraetewechsel', label: 'Gerätewechsel Studio → Zuhause', seed: 115, perWeek: 3, free: FULL.slice(0, 6), freeAfter: { from: 150, keys: HOME } }),
  P({ id: 'lange_pause', label: 'Lange Pause (Verletzung) mitten im Plan', seed: 116, perWeek: 3, plans: ['PLN_STR_UL_10W', 'PLN_STR_UL_10W', 'PLN_STR_UL_10W', 'PLN_STR_UL_10W', 'PLN_STR_UL_10W'], pauses: [[100, 63]], painRate: 0.05 }),
  P({ id: 'stagnation', label: 'Stagnation über Monate', seed: 117, perWeek: 3, free: FULL.slice(0, 5), trend: 0 }),
  P({ id: 'schwankend', label: 'Stark schwankende Häufigkeit', seed: 118, perWeek: 3.5, swing: true, free: FULL, pauses: [[40, 9], [220, 12]] }),
  P({ id: 'reisender', label: 'Reisender: Berlin → New York → Tokio', seed: 119, perWeek: 3, free: FULL.slice(0, 6), hours: [7 * 60 + 30, 20 * 60 + 30], tz: [{ from: 0, tz: B }, { from: 120, tz: 'America/New_York' }, { from: 200, tz: 'Asia/Tokyo' }, { from: 290, tz: B }] }),
  P({ id: 'rueckgang', label: 'Leistungsrückgang', seed: 120, perWeek: 3, free: FULL.slice(0, 6), trend: -0.004, bodyWeightTrend: 0.05 }),
  P({ id: 'fehleingaben', label: 'Viele Fehleingaben, Korrekturen, Doppelbuchungen', seed: 121, perWeek: 3, free: FULL, errorRate: 0.15, correctRate: 0.2, dupRate: 0.15 }),
  P({ id: 'nachtberlin', label: 'Training über Mitternacht (Berlin, DST)', seed: 122, perWeek: 3, free: FULL.slice(0, 6), hours: [23 * 60 + 45, 0 * 60 + 30, 1 * 60 + 30] }),
  P({ id: 'jahreswechsel', label: 'Dicht über Jahreswechsel und KW 53, 6 Monate', seed: 123, start: '2026-09-07', days: 182, perWeek: 6, free: FULL, hours: [10 * 60, 23 * 60 + 15] }),
  P({ id: 'striking', label: 'Kickboxen mit Gewichtmachen, 6 Monate', seed: 124, start: '2026-03-02', days: 182, perWeek: 4, plans: ['PLN_COMBAT_STRIKING_COND_8W', 'PLN_COMBAT_STRIKING_COND_8W', 'PLN_COMBAT_STRIKING_COND_8W', 'PLN_COMBAT_STRIKING_COND_8W'], bodyWeight: 71, bodyWeightTrend: -0.12, switchAt: [70], painRate: 0.02 }),
]

// ---------------------------------------------------------------------------
// Simulation: was ein Mensch tut, und was die App speichert
// ---------------------------------------------------------------------------

/** Wie die App den Tag einer Eingabe bestimmt: Ortszeit des Geräts (`localDay`). */
const appDay = (ms: number, tz: Tz) => localDay(new Date(ms), tz)

interface LedgerSet { weightKg: number; reps: number | null; rir: number | null; warmup: boolean }
interface LedgerWorkout { id: string; day: string; ex: { key: string; sets: LedgerSet[] }[] }

interface SimEvent { kind: string; day: string; detail?: string }

interface Sim {
  profile: Profile
  workouts: StoredWorkout[]
  diary: StoredDiaryEntry[]
  blocks: StoredTrainingBlock[]
  results: StoredResult[]
  activities: StoredActivity[]
  /** Eigenes Protokoll: was gespeichert wurde (Grundlage aller Erwartungswerte). */
  ledger: Map<string, LedgerWorkout>
  /** Tageslast je Tag, unabhängig mitgeführt. */
  loadByDay: Map<string, number>
  weightByDay: Map<string, number>
  events: SimEvent[]
  /** Ortstag gegen App-Tag je Eingabe. */
  dayChecks: { local: string; app: string; tz: Tz; minutes: number }[]
  /** Anpassungen mit Grenzen, wie übernommen. */
  adjustments: { day: string; pct: number; blocked: boolean; changes: number; atLimit: number; outOfBounds: number; painRecent: boolean }[]
  /** Widersprüche: Steigerungshinweis trotz Entlastungswoche, Schmerz, Pause oder Rücknahmewunsch. */
  contradictions: { day: string; reason: string }[]
  progressionHints: number
  /** Hinweise, die die Regel gegeben hätte, aber eine Sperre verhindert (je Grund) — vor R11.5 wären das Widersprüche gewesen. */
  blockedHints: Record<string, number>
  /** Rückkehr nach langer Pause: was die Engine zeigt. */
  returns: { day: string; pauseDays: number; week: number | 'before' | 'after'; missed: number; dosePre: number | null; doseNow: number | null; hints: number }[]
  clampedTypos: number
  last: string
}

function simulate(p: Profile): Sim {
  const rnd = mulberry32(p.seed)
  const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)]
  let idn = 0
  const newId = () => `${p.id}-${(++idn).toString(36)}`
  const sim: Sim = { profile: p, workouts: [], diary: [], blocks: [], results: [], activities: [], ledger: new Map(), loadByDay: new Map(), weightByDay: new Map(), events: [], dayChecks: [], adjustments: [], contradictions: [], progressionHints: 0, blockedHints: {}, returns: [], clampedTypos: 0, last: plus(p.start, p.days - 1) }
  const strength = new Map<string, number>()
  const oneRm = (key: string) => {
    if (!strength.has(key)) strength.set(key, 40 + rnd() * 80)
    return strength.get(key) as number
  }
  const tzAt = (d: number): Tz => [...p.tz].reverse().find((t) => d >= t.from)?.tz ?? B
  const inPause = (d: number) => (p.pauses ?? []).some(([s, l]) => d >= s && d < s + l)
  let bw = p.bodyWeight
  let planIdx = 0
  let block: StoredTrainingBlock | null = null
  let weekTarget = p.perWeek

  const diaryEntry = (day: string): StoredDiaryEntry => {
    let e = sim.diary.find((x) => x.day === day)
    if (!e) {
      e = { id: newId(), day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: `${day}T08:00:00.000Z`, updatedAt: `${day}T08:00:00.000Z` }
      sim.diary.push(e)
    }
    return e
  }
  const addLoad = (day: string, durationMin: number, rpe: number, kind: 'strength' | 'endurance' | 'sport') => {
    const e = diaryEntry(day)
    if (e.sessions.length >= 6) return null
    const id = newId()
    e.sessions.push({ id, kind, durationMin, rpe, note: '' })
    sim.loadByDay.set(day, (sim.loadByDay.get(day) ?? 0) + durationMin * rpe)
    return id
  }
  /** Speichern wie AppDataProvider.saveWorkout: gleiche Kennung ersetzt (idempotent). */
  const saveWorkout = (w: StoredWorkout) => {
    sim.workouts = [...sim.workouts.filter((x) => x.id !== w.id), w]
    sim.ledger.set(w.id, { id: w.id, day: w.day, ex: w.exercises.map((e) => ({ key: e.exerciseKey === 'custom' ? `custom:${e.customName}` : e.exerciseKey, sets: e.sets.map((s) => ({ weightKg: s.weightKg!, reps: s.reps, rir: s.rir, warmup: s.kind === 'warmup' })) })) })
  }
  /** Gewicht aus einer getippten Eingabe, wie der Editor es übernimmt (readInputNumber + Klemme 0–1000). */
  const typed = (raw: string) => Math.min(1000, Math.max(0, readInputNumber(raw, 'de').value ?? 0))

  const startBlock = (today: string, dayIdx: number) => {
    const planId = p.plans?.[planIdx++]
    if (!planId) return null
    const b = materializePlan(planHead(planId), planWeeks(planId), INDEX, REGISTRY, { id: newId(), startDay: nextMonday(today), now: `${today}T10:00:00.000Z`, disciplineId: null })
    sim.blocks.push(b)
    sim.events.push({ kind: 'plan_start', day: b.startDay, detail: planId })
    void dayIdx
    return b
  }
  const replaceBlock = (b: StoredTrainingBlock) => {
    sim.blocks = sim.blocks.map((x) => (x.id === b.id ? b : x))
    block = b
  }

  let pauseStart: number | null = null
  for (let d = 0; d < p.days; d++) {
    const today = plus(p.start, d)
    const tz = tzAt(d)
    if (d % 7 === 0) weekTarget = p.swing ? rnd() * 2 * p.perWeek : p.perWeek
    const trend = p.trendAfter && d >= p.trendAfter.from ? p.trendAfter.trend : p.trend
    for (const k of strength.keys()) strength.set(k, Math.max(10, (strength.get(k) as number) * (1 + (inPause(d) ? -0.01 : trend) / 7)))
    bw = Math.min(399, Math.max(21, bw + p.bodyWeightTrend / 7 + (rnd() - 0.5) * 0.3))
    // Körpergewicht morgens (Ortszeit 07:10), an etwa der Hälfte der Tage.
    if (rnd() < 0.5) {
      const day = appDay(wallToUtc(today, 7 * 60 + 10, tz), tz)
      const w = round1(bw)
      diaryEntry(day).weightKg = w
      sim.weightByDay.set(day, w)
    }

    // Plan: Block beginnen, wechseln, abschliessen.
    if (p.plans) {
      if (block && (blockWeek(block, today) === 'after' || p.switchAt?.includes(d))) {
        replaceBlock({ ...block, status: 'closed', updatedAt: `${today}T09:00:00.000Z` })
        sim.events.push({ kind: p.switchAt?.includes(d) ? 'plan_switch' : 'plan_end', day: today })
        block = null
      }
      if (!block) block = startBlock(today, d)
    }

    if (inPause(d)) {
      if (pauseStart == null) pauseStart = d
      continue
    }
    // Rückkehr nach einer Pause von mindestens vier Wochen: was zeigt die Engine?
    if (pauseStart != null) {
      const pauseDays = d - pauseStart
      pauseStart = null
      if (pauseDays >= 28 && block) {
        const wk = blockWeek(block, today)
        const doseOf = (week: number) => {
          const xs = block!.sessions.filter((s) => s.weekFrom === week).flatMap((s) => s.blocks.flatMap((b) => (b.type === 'library_exercise' && b.sets != null ? [b.sets] : [])))
          return xs.length ? sum(xs) : null
        }
        const preWeek = blockWeek(block, plus(today, -pauseDays - 1))
        const hints = block.sessions
          .filter((s) => typeof wk === 'number' && s.weekFrom === wk)
          .flatMap((s) => s.blocks.flatMap((b) => (b.type === 'library_exercise' && suggestsIncrease(PROGRESSION_RULES[0], recentLastSets(b.exerciseId, sim.blocks, 2), targetRepsOf(b.reps)) && progressionBlockers({ today, session: s, blocks: sim.blocks, recent: recentLastSets(b.exerciseId, sim.blocks, 2) }).length === 0 ? [1] : []))).length
        sim.returns.push({ day: today, pauseDays, week: wk, missed: missedOccurrences(block, today).length, dosePre: typeof preWeek === 'number' ? doseOf(preWeek) : null, doseNow: typeof wk === 'number' ? doseOf(wk) : null, hints })
      }
    }

    // Läufe (Aktivitäten-Import: Tag in Ortszeit der Uhr).
    if (p.runs && rnd() < (p.plans ? 0.25 : weekTarget / 7)) {
      const minutes = pick(p.hours) + Math.floor(rnd() * 30)
      const ms = wallToUtc(today, minutes, tz)
      const km = Math.max(3, (p.id === 'laeufer_volumen' ? 8 : 6) + (rnd() - 0.3) * 8)
      const secs = Math.round(km * (300 + rnd() * 60))
      sim.activities.push({ id: newId(), source: 'garmin', startedAt: new Date(ms).toISOString(), day: zoneDay(ms, tz), hour: Math.floor(((ms / 60_000 + offsetMin(ms, tz)) % 1440) / 60), sport: 'run', name: 'Lauf', distanceM: Math.round(km * 1000), movingS: secs, elapsedS: secs + 60, avgHr: 140 + Math.round(rnd() * 20), maxHr: 175, elevM: 20, gear: null, calories: null, cadence: null } as StoredActivity)
    }

    // Trainiert heute?
    const planned = block && block.status === 'active' ? openSessionsOn(block, today) : []
    const trains = block ? planned.length > 0 && rnd() < Math.min(0.97, 0.75 + weekTarget / 40) : rnd() < weekTarget / 7
    if (!trains && !(block && rnd() < 0.08)) continue
    if (!trains && block) {
      // Nachholen: ein verpasster Termin, heute erledigt (planDay = geplanter Tag).
      const missed = missedOccurrences(block, today)
      if (missed.length === 0) continue
      const o = missed[missed.length - 1]
      completePlan(o.session.id, o.planned, today, tz, d, true)
      continue
    }
    if (block) {
      for (const s of planned.slice(0, 1)) completePlan(s.id, today, today, tz, d, false)
    } else if (p.free) {
      freeWorkout(today, tz, d)
    }
  }

  // Korrekturen und Doppelbuchungen gegen bestehende Einträge.
  function freeWorkout(today: string, tz: Tz, d: number) {
    const minutes = pick(p.hours) + Math.floor(rnd() * 20)
    const ms = wallToUtc(today, minutes, tz)
    const day = appDay(ms, tz)
    sim.dayChecks.push({ local: plus(today, Math.floor(minutes / 1440)), app: day, tz, minutes: minutes % 1440 })
    const keys = p.freeAfter && d >= p.freeAfter.from ? p.freeAfter.keys : (p.free as string[])
    const n = Math.min(keys.length, 3 + Math.floor(rnd() * 3))
    const chosen = [...keys].sort(() => rnd() - 0.5).slice(0, n)
    const aborted = rnd() < p.abortRate
    const exercises = chosen.slice(0, aborted ? 1 : n).map((key) => {
      const rm = oneRm(key)
      const reps = pick([3, 5, 6, 8, 10, 12, 15])
      const work = Math.max(2.5, Math.round((rm * (1.0278 - 0.0278 * reps) * (0.92 + rnd() * 0.08)) / 2.5) * 2.5)
      const sets: StoredWorkout['exercises'][number]['sets'] = [{ id: newId(), weightKg: Math.round((work * 0.5) / 2.5) * 2.5, reps: 8, rir: null, kind: 'warmup' }]
      const nWork = aborted ? 1 : 3 + Math.floor(rnd() * 2)
      for (let i = 0; i < nWork; i++) {
        let weightKg = work
        if (rnd() < p.errorRate) {
          // Fehleingabe im Editor: so, wie die App sie übernimmt.
          const raw = pick(['0', '-20', '9999', 'NaN', '', 'abc', '1e309', `${work * 10}`, '12,5'])
          weightKg = typed(raw)
          if (weightKg >= 1000 || (weightKg > work * 3 && weightKg > 0)) sim.clampedTypos++
          sim.events.push({ kind: 'typo', day, detail: `${raw} → ${weightKg}` })
        }
        sets.push({ id: newId(), weightKg, reps: Math.max(1, Math.min(100, reps - Math.floor(rnd() * 2))), rir: rnd() < 0.6 ? Math.floor(rnd() * 4) : null })
        // Doppelbuchung: derselbe Satz zweimal angetippt.
        if (rnd() < p.dupRate) {
          sets.push({ ...sets[sets.length - 1], id: newId() })
          sim.events.push({ kind: 'dup_set', day })
        }
      }
      return { id: newId(), exerciseKey: key, customName: '', sets: sets.slice(0, 20) }
    })
    const durationMin = aborted ? 15 : 45 + Math.floor(rnd() * 40)
    const rpe = Math.max(1, Math.min(10, Math.round(6 + (rnd() - 0.5) * 4)))
    const diarySessionId = addLoad(day, durationMin, rpe, 'strength')
    const w: StoredWorkout = { id: newId(), day, title: aborted ? 'abgebrochen' : '', exercises, durationMin, rpe, diarySessionId, note: '', createdAt: new Date(ms).toISOString(), updatedAt: new Date(ms).toISOString() }
    saveWorkout(w)
    if (aborted) sim.events.push({ kind: 'abort', day })
    // Dieselbe Einheit zweimal gespeichert (Doppeltipp): gleiche Kennung, darf nichts doppeln.
    if (rnd() < p.dupRate) {
      saveWorkout({ ...w })
      sim.events.push({ kind: 'dup_save', day })
    }
    // Nachträgliche Korrektur einer Einheit der letzten zwei Wochen.
    if (rnd() < p.correctRate) {
      const older = sim.workouts.filter((x) => x.day < day && dayNo(day) - dayNo(x.day) <= 14 && x.exercises.length > 0)
      if (older.length > 0) {
        const o = pick(older)
        const fixed: StoredWorkout = { ...o, exercises: o.exercises.map((e, i) => (i === 0 ? { ...e, sets: e.sets.map((s, k) => (k === e.sets.length - 1 && s.kind !== 'warmup' ? { ...s, weightKg: Math.min(1000, Math.max(2.5, s.weightKg! >= 1000 || s.weightKg! === 0 ? Math.round(oneRm(e.exerciseKey) * 0.7) : s.weightKg!)) } : s)).filter((s, k, arr) => k === 0 || s.weightKg! !== arr[k - 1].weightKg || s.reps !== arr[k - 1].reps || s.kind === 'warmup') } : e)), updatedAt: new Date(ms).toISOString() }
        saveWorkout(fixed)
        sim.events.push({ kind: 'correction', day, detail: o.day })
      }
    }
  }

  function completePlan(sessionId: string, plannedDay: string, today: string, tz: Tz, d: number, late: boolean) {
    if (!block) return
    const minutes = pick(p.hours) + Math.floor(rnd() * 20)
    const ms = wallToUtc(today, minutes, tz)
    const day = appDay(ms, tz)
    sim.dayChecks.push({ local: plus(today, Math.floor(minutes / 1440)), app: day, tz, minutes: minutes % 1440 })
    const session = block.sessions.find((s) => s.id === sessionId)
    if (!session) return
    // Wie der Provider: eine Erledigung je Einheit und Plantermin.
    if (block.completions.some((c) => c.sessionId === sessionId && (c.planDay ?? c.day) === plannedDay)) {
      sim.events.push({ kind: 'dup_completion_blocked', day })
      return
    }
    const aborted = rnd() < p.abortRate
    const sets: SetLogEntry[] = []
    session.blocks.forEach((part, i) => {
      if (part.type !== 'library_exercise' || (aborted && i > 0)) return
      const target = targetRepsOf(part.reps)
      const nSets = Math.min(20, part.sets ?? 3)
      for (let k = 1; k <= nSets; k++) {
        const reps = target != null ? Math.max(1, target + Math.round((rnd() - 0.35) * 4)) : null
        const loaded = isLoaded(part.exerciseId) && reps != null
        const pct = 1.0278 - 0.0278 * Math.min(12, reps ?? 8)
        sets.push({ part: i, exerciseId: part.exerciseId, name: part.name, set: k, reps, weightKg: loaded ? Math.round((oneRm(part.exerciseId) * pct * 0.9) / 2.5) * 2.5 : null, rir: reps != null ? Math.floor(rnd() * 3) : null, rpe: null, durationS: reps == null ? 30 : null, distanceM: null })
      }
    })
    // Der Steigerungshinweis (2-für-2) für die Einheit vor dem Training, mit Sperrgründen.
    const fb = Math.max(1, Math.min(5, Math.round(p.feel + (rnd() - 0.5) * 2)))
    const review = reviewFeedback(block, today)
    session.blocks.forEach((part) => {
      if (part.type !== 'library_exercise' || !isLoaded(part.exerciseId)) return
      const recent = recentLastSets(part.exerciseId, sim.blocks, PROGRESSION_RULES[0].consecutiveSessions)
      if (!suggestsIncrease(PROGRESSION_RULES[0], recent, targetRepsOf(part.reps))) return
      const blockers = progressionBlockers({ today, session, blocks: sim.blocks, recent })
      for (const b of blockers) sim.blockedHints[b] = (sim.blockedHints[b] ?? 0) + 1
      if (blockers.length > 0) return
      sim.progressionHints++
      const painRecent = sim.blocks.some((b) => b.completions.some((c) => c.pain && dayNo(today) - dayNo(c.day) <= 14 && c.day <= today))
      if (session.note === 'reduced') sim.contradictions.push({ day: today, reason: 'deload' })
      if (painRecent) sim.contradictions.push({ day: today, reason: 'pain' })
      if (review.suggestedPct != null && review.suggestedPct < 0) sim.contradictions.push({ day: today, reason: 'feedback_down' })
      if (recent.length > 0 && dayNo(today) - dayNo(recent[0].day) > 28) sim.contradictions.push({ day: today, reason: 'pause' })
    })
    const durationMin = aborted ? 20 : Math.max(20, session.plannedDurationMin ?? 60)
    const rpe = Math.max(1, Math.min(10, Math.round(5 + fb * 0.8 + (rnd() - 0.5) * 2)))
    const diarySessionId = addLoad(day, Math.min(600, durationMin), rpe, 'strength')
    const pain = rnd() < p.painRate
    const completion: StoredPlanCompletion = { sessionId, day, durationMin: Math.min(600, durationMin), rpe, diarySessionId, avgHr: null, maxHr: null, feedback: fb, pain, planDay: plannedDay === day ? null : plannedDay, sets: sets.slice(0, 160), swaps: [] }
    if (pain) sim.events.push({ kind: 'pain', day })
    if (late) sim.events.push({ kind: 'catch_up', day, detail: plannedDay })
    const workout = workoutFromSets(completion.sets, { id: newId(), day, title: session.title, diarySessionId: diarySessionId ?? '', now: new Date(ms).toISOString(), newId, legacyOf })
    if (workout) saveWorkout(workout)
    replaceBlock({ ...block, completions: [...block.completions, completion] })
    // Alle zwei Wochen: Rückmeldung prüfen und den Vorschlag übernehmen.
    if (d % 14 === 0) {
      const r = reviewFeedback(block, today)
      if (r.eligible && r.suggestedPct != null) {
        const pct = r.suggestedPct
        const proposal = proposeAdjustment(block, pct, INDEX.methodRules, today)
        const painRecent = block.completions.some((c) => c.pain && dayNo(today) - dayNo(c.day) <= 14)
        let outOfBounds = 0
        for (const c of proposal.changes) {
          const rule = c.ruleId ? RULES.get(c.ruleId) : undefined
          const bnd = rule?.dose_bounds[c.field === 'durationMin' ? 'duration_min' : c.field]
          const to = Number(c.to)
          if (!Number.isFinite(to) || to < 1 || (c.field === 'rpe' && to > 10) || (c.field === 'sets' && to > 20)) outOfBounds++
          if (Array.isArray(bnd) && (to < bnd[0] || to > bnd[1])) outOfBounds++
        }
        sim.adjustments.push({ day: today, pct, blocked: proposal.blocked, changes: proposal.changes.length, atLimit: proposal.atLimit, outOfBounds, painRecent })
        replaceBlock(applyAdjustment(block, proposal, { id: newId(), now: `${today}T21:00:00.000Z`, source: 'feedback' }))
      }
    }
    // Retest am Blockende (letzte Blockwoche): Messung des ersten Retest-Tests.
    if (blockWeek(block, today) === block.weeks && block.retestMetrics.length > 0 && !sim.results.some((r) => r.id === `${block!.id}-retest`)) {
      const slug = block.retestMetrics[0]
      const test = getTest(slug)
      if (test) {
        const prev = sim.results.filter((r) => r.testSlug === slug).at(-1)?.score ?? 100
        const score = round1(prev * (1 + (test.direction === 'lower_is_better' ? -1 : 1) * (trendOf(d) * 6 + (rnd() - 0.5) * 0.06)))
        sim.results.push(result(`${block.id}-retest`, slug, day, Math.max(1, score)))
      }
    }
  }
  function trendOf(d: number) {
    return p.trendAfter && d >= p.trendAfter.from ? p.trendAfter.trend : p.trend
  }

  // Diagnostik ohne Plan: alle sechs Wochen ein Sprungtest (Ortszeit 12:00 wie TestRunScreen).
  for (let d = 10; d < p.days; d += 42) {
    const day = plus(p.start, d)
    const prev = sim.results.filter((r) => r.testSlug === 'standing_broad_jump').at(-1)?.score ?? 210
    sim.results.push(result(`${p.id}-sbj-${d}`, 'standing_broad_jump', day, round1(prev * (1 + p.trend * 4 + (rnd() - 0.5) * 0.05)), tzAt(d)))
  }
  return sim

  function result(id: string, slug: string, day: string, score: number, tz: Tz = B): StoredResult {
    const at = new Date(wallToUtc(day, 12 * 60, tz)).toISOString()
    return { id, testSlug: slug, performedAt: at, createdAt: at, values: {}, metrics: {}, score, bodyWeightKg: null, ageYears: null, sex: null, assessmentId: null, attempts: [], attemptSelection: null, context: {} as StoredResult['context'], protocol: {} as StoredResult['protocol'], photo: null } as StoredResult
  }
}

const t0 = Date.now()
const SIMS = PROFILES.map(simulate)
console.log(`Simulation: ${Date.now() - t0} ms`)
/** Prüfzeitpunkte: alle vier Wochen, dazu 6 und 12 Monate. */
const checkpoints = (s: Sim) => {
  const out = new Set<string>()
  for (let d = 27; d < s.profile.days; d += 28) out.add(plus(s.profile.start, d))
  out.add(plus(s.profile.start, Math.min(s.profile.days, 182) - 1))
  out.add(s.last)
  return [...out].sort()
}
const upTo = <T extends { day: string }>(xs: T[], day: string) => xs.filter((x) => x.day <= day)

// ---------------------------------------------------------------------------
// Unabhängige Erwartungswerte
// ---------------------------------------------------------------------------

const epley = (w: number, r: number | null, rir: number | null) => (((r ?? 0) + (rir ?? 0)) <= 1 ? w : w * (1 + ((r ?? 0) + (rir ?? 0)) / 30))
const ledgerOf = (s: Sim, day: string) => [...s.ledger.values()].filter((w) => w.day <= day)
const workSets = (w: LedgerWorkout) => w.ex.flatMap((e) => e.sets.filter((x) => !x.warmup))

// ---------------------------------------------------------------------------
// Prüffälle
// ---------------------------------------------------------------------------

test.describe('R11.5 Langzeitsimulation: Aufbau', () => {
  test('mindestens 20 Profile, 6 und 12 Monate, alle Ereignisarten kommen vor', () => {
    expect(PROFILES.length).toBeGreaterThanOrEqual(20)
    expect(PROFILES.some((p) => p.days >= 365)).toBe(true)
    expect(PROFILES.some((p) => p.days >= 182 && p.days < 365)).toBe(true)
    const kinds = new Set(SIMS.flatMap((s) => s.events.map((e) => e.kind)))
    for (const k of ['plan_start', 'plan_end', 'plan_switch', 'typo', 'dup_set', 'dup_save', 'correction', 'abort', 'pain', 'catch_up']) expect(kinds, k).toContain(k)
    // Reise und DST tatsächlich durchlaufen.
    expect(SIMS.flatMap((s) => s.dayChecks.map((c) => c.tz))).toEqual(expect.arrayContaining(['Europe/Berlin', 'America/New_York', 'Asia/Tokyo']))
    // Determinismus: derselbe Startwert ergibt denselben Verlauf.
    const again = simulate(PROFILES[0])
    expect(again.workouts.length).toBe(SIMS[0].workouts.length)
    expect(JSON.stringify(again.blocks.map((b) => b.completions.length))).toBe(JSON.stringify(SIMS[0].blocks.map((b) => b.completions.length)))
    for (const k of ['workouts', 'diary', 'blocks', 'results'] as const) expect(JSON.stringify(again[k]), k).toBe(JSON.stringify(SIMS[0][k]))
  })

  test('der Jahresbestand passt ins Speicherformat: nichts abgewiesen, nichts verloren', () => {
    for (const s of SIMS) {
      const data = emptyData()
      data.athletes[0] = { ...data.athletes[0], workouts: s.workouts, diary: s.diary, trainingBlocks: s.blocks, results: s.results, activities: s.activities }
      const raw = JSON.parse(JSON.stringify(data))
      const { data: parsed, report } = parseStoredData(raw)
      expect(report.rejected, s.profile.id).toEqual([])
      const a = parsed!.athletes[0]
      expect([a.workouts.length, a.diary.length, a.trainingBlocks.length, a.results.length, a.activities.length], s.profile.id).toEqual([s.workouts.length, s.diary.length, s.blocks.length, s.results.length, s.activities.length])
      expect(a.trainingBlocks.map((b) => b.completions.length)).toEqual(s.blocks.map((b) => b.completions.length))
      // Ein Jahr bleibt weit unter dem Speicher des Browsers (rund 5 MB je Ursprung).
      expect(JSON.stringify(raw).length, s.profile.id).toBeLessThan(2_500_000)
    }
  })
})

test.describe('R11.5 Langzeitsimulation: Trainingslog', () => {
  test('keine NaN, Unendlich oder negativen Lasten — auch nach Fehleingaben', () => {
    // Verstösse sammeln statt je Satz ein expect: über 100 000 Sätze wäre
    // jeder Einzelaufruf zu langsam.
    const bad: string[] = []
    let sets = 0
    for (const s of SIMS) {
      for (const w of s.workouts) {
        const v = workoutVolume(w)
        if (!(Number.isFinite(v) && v >= 0)) bad.push(`${w.id} Volumen ${v}`)
        for (const e of w.exercises) for (const x of e.sets) {
          sets++
          // Leeres Gewicht ist erlaubt (ab Schema 50); ein erfasstes muss im Bereich liegen.
          if (x.weightKg != null && !(Number.isFinite(x.weightKg) && x.weightKg >= 0 && x.weightKg <= 1000)) bad.push(`${w.id} kg ${x.weightKg}`)
          const r = e1rm(x)
          if (!(Number.isFinite(r) && r >= 0)) bad.push(`${w.id} e1RM ${r}`)
        }
      }
      for (const day of checkpoints(s)) {
        for (const x of exerciseSummary(upTo(s.workouts, day))) if (!(Number.isFinite(x.best) && x.best > 0)) bad.push(`${s.profile.id} ${day} ${x.exerciseKey} ${x.best}`)
      }
    }
    expect(sets).toBeGreaterThan(10_000)
    expect(bad.slice(0, 5)).toEqual([])
  })

  test('Volumen und Satzzahl = Summe der Rohsätze (ohne Aufwärmen), an jedem Prüfzeitpunkt', () => {
    for (const s of SIMS) {
      for (const day of checkpoints(s)) {
        const ws = upTo(s.workouts, day)
        const led = ledgerOf(s, day)
        expect(ws.length, s.profile.id).toBe(led.length)
        const expectedVolume = sum(led.flatMap((w) => workSets(w).map((x) => x.weightKg * (x.reps ?? 0))))
        expect(sum(ws.map(workoutVolume)), `${s.profile.id} ${day}`).toBeCloseTo(expectedVolume, 6)
        expect(sum(ws.map(workoutSetCount))).toBe(sum(led.map((w) => workSets(w).length)))
      }
    }
  })

  /**
   * Fachregel aus R11.4 (docs/r11/sportwissenschaft.md): Ein Satz trägt einen e1RM-Bestwert nur im
   * belegten Bereich, also mit mindestens 1 Wiederholung und Wiederholungen + RIR ≤ 10 (Reynolds 2006).
   * Die Grenze steht hier bewusst als eigene Zahl und nicht als Import, damit die Erwartung unabhängig
   * von der geprüften Funktion bleibt.
   */
  const bestwertTauglich = (x: { reps: number | null; rir?: number | null }) => (x.reps ?? 0) >= 1 && (x.reps ?? 0) + (x.rir ?? 0) <= 10

  test('Rekorde (bester e1RM je Übung) und Verlauf stimmen mit den Rohdaten', () => {
    for (const s of SIMS) {
      for (const day of checkpoints(s)) {
        const led = ledgerOf(s, day)
        const best = new Map<string, { best: number; sessions: number }>()
        for (const w of led) {
          const seen = new Set<string>()
          for (const e of w.ex) {
            const loaded = e.sets.filter((x) => !x.warmup && x.weightKg > 0 && x.reps != null && bestwertTauglich(x))
            if (loaded.length === 0) continue
            const b = Math.max(...loaded.map((x) => epley(x.weightKg, x.reps, x.rir)))
            const cur = best.get(e.key)
            best.set(e.key, { best: Math.max(cur?.best ?? 0, b), sessions: (cur?.sessions ?? 0) + (seen.has(e.key) ? 0 : 1) })
            seen.add(e.key)
          }
        }
        const got = exerciseSummary(upTo(s.workouts, day))
        expect(got.length, `${s.profile.id} ${day}`).toBe(best.size)
        for (const g of got) {
          const key = g.exerciseKey === 'custom' ? `custom:${g.customName}` : g.exerciseKey
          expect(g.best, `${s.profile.id} ${key}`).toBeCloseTo(best.get(key)!.best, 9)
          expect(g.sessions).toBe(best.get(key)!.sessions)
        }
        // Verlauf: je Einheit der beste e1RM, chronologisch, Maximum = Rekord.
        for (const key of [...best.keys()].filter((k) => !k.startsWith('custom:')).slice(0, 4)) {
          const hist = e1rmHistory(upTo(s.workouts, day), key)
          expect(hist.map((h) => h.performedAt)).toEqual([...hist.map((h) => h.performedAt)].sort())
          expect(Math.max(...hist.map((h) => h.value))).toBeCloseTo(best.get(key)!.best, 9)
        }
      }
    }
  })

  test('Sätze je Muskel und Blockvergleich: eigene Rechnung über Wochengrenzen, DST und Jahreswechsel', () => {
    for (const s of SIMS) {
      for (const day of checkpoints(s)) {
        const expected = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>
        for (const w of ledgerOf(s, day)) {
          const age = dayNo(day) - dayNo(w.day)
          if (age < 0 || age >= 7) continue
          for (const e of w.ex) {
            const def = exerciseByKey(e.key)
            if (def) expected[def.muscle] += e.sets.filter((x) => !x.warmup).length
          }
        }
        expect(setsPerMuscle(upTo(s.workouts, day), day, 7), `${s.profile.id} ${day}`).toEqual(expected)
        for (const key of ['back_squat', 'bench_press']) {
          // Trainingstag → bester e1RM des Tages.
          const curDays = new Map<string, number>()
          const prevDays = new Map<string, number>()
          for (const w of ledgerOf(s, day)) {
            const sets = w.ex.filter((e) => e.key === key).flatMap((e) => e.sets).filter((x) => !x.warmup && x.weightKg > 0 && x.reps != null && bestwertTauglich(x))
            if (sets.length === 0) continue
            const b = Math.max(...sets.map((x) => epley(x.weightKg, x.reps, x.rir)))
            const age = dayNo(day) - dayNo(w.day)
            const block = age < 28 ? curDays : age < 56 ? prevDays : null
            block?.set(w.day, Math.max(b, block.get(w.day) ?? 0))
          }
          const cur = [...curDays.values()]
          const prev = [...prevDays].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v)
          const got = blockCompare(upTo(s.workouts, day), key, day)
          if (cur.length < 2 || prev.length < 4) expect(got.verdict).toBe('insufficient')
          else {
            const delta = sum(cur) / cur.length / (sum(prev) / prev.length) - 1
            expect(got.deltaPercent!, `${s.profile.id} ${key} ${day}`).toBeCloseTo(delta * 100, 9)
            // Eigene Rechnung der Nachweisgrenze: grössere Streuung (Folgedifferenzen oder um das Mittel),
            // je Block höchstens vier Tage, mindestens eine Wiederholung.
            const n = prev.length
            const sd = Math.sqrt(sum(prev.slice(1).map((v, i) => (v - prev[i]) ** 2)) / (2 * (n - 1)))
            const t = studentT975At((2 * (n - 1) ** 2) / (3 * n - 4))
            const before = sum(prev) / n
            const plain = Math.sqrt(sum(prev.map((v) => (v - before) ** 2)) / (n - 1))
            const spread = Math.max(t * sd, studentT975At(n - 1) * plain)
            const limit = Math.max(spread * Math.sqrt(1 / Math.min(cur.length, 4) + 1 / 4), before / 30)
            expect(got.verdict).toBe(Math.abs(delta * before) <= limit * (1 + 1e-9) ? 'within_noise' : delta > 0 ? 'up' : 'down')
          }
        }
      }
    }
  })

  test('Doppelspeichern ist idempotent; Korrektur ändert nur die korrigierte Einheit', () => {
    const s = SIMS.find((x) => x.profile.id === 'fehleingaben')!
    expect(s.events.filter((e) => e.kind === 'dup_save').length).toBeGreaterThan(3)
    expect(s.events.filter((e) => e.kind === 'correction').length).toBeGreaterThan(3)
    const before = { v: sum(s.workouts.map(workoutVolume)), x: JSON.stringify(exerciseSummary(s.workouts)) }
    // Alles noch einmal speichern (gleiche Kennungen): nichts darf sich ändern.
    let again = [...s.workouts]
    for (const w of s.workouts) again = [...again.filter((x) => x.id !== w.id), { ...w }]
    expect(again.length).toBe(s.workouts.length)
    expect(sum(again.map(workoutVolume))).toBe(before.v)
    expect(JSON.stringify(exerciseSummary(again))).toBe(before.x)
    // Korrektur: genau eine Einheit ändert sich, alle anderen bleiben.
    const target = s.workouts.find((w) => w.exercises.some((e) => e.sets.some((x) => x.kind !== 'warmup' && x.weightKg! > 0)))!
    const fixed = { ...target, exercises: target.exercises.map((e) => ({ ...e, sets: e.sets.map((x) => ({ ...x, weightKg: x.kind === 'warmup' ? x.weightKg! : x.weightKg! + 2.5 })) })) }
    const after = [...s.workouts.filter((w) => w.id !== target.id), fixed]
    expect(sum(after.map(workoutVolume)) - before.v).toBeCloseTo(workoutVolume(fixed) - workoutVolume(target), 6)
  })

  test('Fehleingaben: was der Editor aus 0, negativ, 9999, NaN, leer übernimmt', () => {
    const take = (raw: string) => Math.min(1000, Math.max(0, readInputNumber(raw, 'de').value ?? 0))
    expect(['0', '-20', '9999', 'NaN', '', 'abc', '1e309', '12,5'].map(take)).toEqual([0, 0, 1000, 0, 0, 0, 0, 12.5])
    // 0 kg ist kein Rekord und kein e1RM (hasLoad), zählt aber als Satz.
    const w: StoredWorkout = { id: 'z', day: '2026-07-01', title: '', exercises: [{ id: 'e', exerciseKey: 'back_squat', customName: '', sets: [{ id: 's', weightKg: 0, reps: 5, rir: null }] }], durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: '2026-07-01T10:00:00.000Z', updatedAt: '2026-07-01T10:00:00.000Z' }
    expect(exerciseSummary([w])).toEqual([])
    expect(workoutSetCount(w)).toBe(1)
    // Befund (dokumentiert): eine vertippte 9999 wird als 1000 kg gespeichert und wird zum Rekord, bis sie korrigiert wird.
    const typos = SIMS.reduce((n, s) => n + s.clampedTypos, 0)
    expect(typos).toBeGreaterThan(0)
  })

  test('Zusammenfassung nach der Einheit rechnet Volumen und Sätze wie das Trainingslog (Aufwärmen zählt nicht)', () => {
    const sets: SetLogEntry[] = [
      { part: 0, exerciseId: 'EX_STR_BAR_001_KNIEBEUGE', name: 'Kniebeuge', set: 1, reps: 8, weightKg: 60, rir: null, rpe: null, durationS: null, distanceM: null, kind: 'warmup' },
      { part: 0, exerciseId: 'EX_STR_BAR_001_KNIEBEUGE', name: 'Kniebeuge', set: 2, reps: 5, weightKg: 100, rir: 2, rpe: null, durationS: null, distanceM: null },
      { part: 0, exerciseId: 'EX_STR_BAR_001_KNIEBEUGE', name: 'Kniebeuge', set: 3, reps: 5, weightKg: 100, rir: 1, rpe: null, durationS: null, distanceM: null },
    ]
    const summary = summarizeSession(sets, [], legacyOf)
    expect(summary.volumeKg).toBe(setVolumeKg(sets))
    expect(summary.volumeKg).toBe(1000)
    expect(summary.sets).toBe(2)
    expect(summary.exercises[0].sets).toBe(2)
    const workout = workoutFromSets(sets, { id: 'w', day: '2026-07-01', title: '', diarySessionId: 'd', now: '2026-07-01T10:00:00.000Z', newId: (() => { let i = 0; return () => `i${++i}` })(), legacyOf })!
    expect(summary.volumeKg).toBe(workoutVolume(workout))
    expect(summary.sets).toBe(workoutSetCount(workout))
  })

  test('Zusammenfassung und Trainingslog: dieselbe e1RM-Grenze (Wdh + RIR ≤ 10)', () => {
    const legacyOf = () => 'squat'
    const set = (n: number, reps: number, weightKg: number, rir: number) => ({ part: 0, exerciseId: 'EX_STR_BAR_001_KNIEBEUGE', name: 'Kniebeuge', set: n, reps, weightKg, rir, rpe: null, durationS: null, distanceM: null })
    // 100 kg × 8 bei RIR 4: Anstrengung 12, ausserhalb des belegten Bereichs —
    // kein e1RM von 140 kg. Es zählt der Satz mit 90 kg × 6 bei RIR 2 (8).
    const summary = summarizeSession([set(1, 8, 100, 4), set(2, 6, 90, 2)], [], legacyOf)
    expect(summary.exercises[0].metric).toBe('e1rm')
    expect(summary.exercises[0].value).toBe(Math.round(e1rm({ weightKg: 90, reps: 6, rir: 2 }) * 10) / 10)
    // Nur Sätze ausserhalb: kein e1RM, sondern Wiederholungen.
    expect(summarizeSession([set(1, 8, 100, 4)], [], legacyOf).exercises[0].metric).toBe('reps')
  })
})

test.describe('R11.5 Langzeitsimulation: Tagebuch, Last, Körpergewicht', () => {
  test('Lastsummen 7/28/90 Tage und zwölf Wochenlasten = eigene Summe der Tageslasten', () => {
    for (const s of SIMS) {
      for (const day of checkpoints(s)) {
        const diary = upTo(s.diary, day)
        const win = (end: string, n: number) => sum(Array.from({ length: n }, (_, i) => s.loadByDay.get(plus(end, -i)) ?? 0))
        // Mindestumfang (metricContract): unter min erfassten Tagen kein Wert.
        // Belegt ist ein Tag mit Einheit oder gesetztem Ruhetag; ein Eintrag bloss mit Gewicht nicht.
        const days = new Set(diary.filter((e) => e.sessions.length > 0 || e.restDay === true).map((e) => e.day))
        const filled = (end: string, n: number) => Array.from({ length: n }, (_, i) => plus(end, -i)).filter((x) => days.has(x)).length
        const expectSum = (n: number, min: number) => (filled(day, n) >= min ? win(day, n) : null)
        const ls = loadSummary(diary, day)
        expect(ls.load7.value, `${s.profile.id} ${day}`).toBe(expectSum(7, 3))
        expect(ls.load28.value).toBe(expectSum(28, 10))
        expect(ls.load90.value).toBe(expectSum(90, 30))
        expect(ls.weeks.map((w) => w.load)).toEqual(Array.from({ length: 12 }, (_, i) => win(plus(day, -7 * (11 - i)), 7)))
        expect(ls.weeks.at(-1)!.end).toBe(day)
        expect(loadSum(diary, day, 28)).toBe(win(day, 28))
        for (const v of [ls.weeklyChangePct.value, ls.monotony.value, ls.strain.value, acuteChronic(diary, day)]) if (v != null) expect(Number.isFinite(v)).toBe(true)
        const typical = ls.typicalWeek
        if (typical != null) expect(typical).toBeGreaterThanOrEqual(0)
        // Tageslast je Eintrag = eigene Summe.
        for (const e of diary.slice(-10)) expect(dayLoad(e)).toBe(s.loadByDay.get(e.day) ?? 0)
      }
    }
  })

  test('Körpergewichtstrend = Mittel der letzten 7 gegen die 7 davor (mindestens drei Wägungen je Fenster)', () => {
    for (const s of SIMS) {
      for (const day of checkpoints(s)) {
        const win = (end: string) => Array.from({ length: 7 }, (_, i) => s.weightByDay.get(plus(end, -i))).filter((x): x is number => x != null)
        const a = win(day)
        const b = win(plus(day, -7))
        const got = weightTrend(upTo(s.diary, day), day)
        if (a.length < 3 || b.length < 3) expect(got).toBeNull()
        else expect(got!, `${s.profile.id} ${day}`).toBeCloseTo(sum(a) / a.length - sum(b) / b.length, 9)
      }
    }
  })
})

test.describe('R11.5 Langzeitsimulation: Pläne, Anpassung, Progression', () => {
  test('Wochenprüfung, Block-Bericht und Langzeitentwicklung zählen jede Erledigung genau einmal', () => {
    for (const s of SIMS.filter((x) => x.blocks.length > 0)) {
      for (const b of s.blocks) {
        const last = b.status === 'closed' ? b.updatedAt.slice(0, 10) : s.last
        const unique = new Set(b.completions.map((c) => `${c.sessionId}|${c.planDay ?? c.day}`))
        expect(unique.size, `${s.profile.id} ${b.id}`).toBe(b.completions.length)
        expect(occurrences(b).length).toBe(plannedTotal(b))
        const checks = weekChecks(b, last)
        for (const c of checks) expect(c.done).toBeLessThanOrEqual(c.planned)
        // Jede Erledigung, deren Plantermin in einer geprüften Woche liegt, zählt dort.
        const weeksChecked = checks.length
        const inChecked = b.completions.filter((c) => {
          const wk = Math.floor((dayNo(c.planDay ?? c.day) - dayNo(b.startDay)) / 7) + 1
          return wk >= 1 && wk <= weeksChecked
        }).length
        expect(sum(checks.map((c) => c.done)), `${s.profile.id} ${b.id}`).toBe(inChecked)
        const rep = blockReport(b, s.results, last)
        expect(rep.done).toBe(unique.size)
        expect(rep.done).toBeLessThanOrEqual(rep.planned)
      }
      const dev = developmentOf(s.blocks, s.results, s.last)
      expect(dev.totalDone).toBe(sum(s.blocks.map((b) => b.completions.length)))
      const thisMonday = isoMonday(s.last)
      expect(dev.weeks.map((w) => w.weekStart)).toEqual(Array.from({ length: 12 }, (_, i) => plus(thisMonday, -7 * (11 - i))))
      for (const w of dev.weeks) expect(w.done, `${s.profile.id} ${w.weekStart}`).toBe(s.blocks.flatMap((b) => b.completions).filter((c) => isoMonday(c.day) === w.weekStart).length)
    }
  })

  test('Doppelte Erledigung (etwa aus einem Abgleich) zählt im Block-Bericht nicht doppelt', () => {
    const s = SIMS.find((x) => x.profile.id === 'fortgeschritten_ul')!
    const b = s.blocks.find((x) => x.completions.length > 3)!
    const doubled: StoredTrainingBlock = { ...b, completions: [...b.completions, ...b.completions.slice(0, 3)] }
    const rep = blockReport(doubled, s.results, s.last)
    expect(rep.done).toBe(blockReport(b, s.results, s.last).done)
    expect(weekChecks(doubled, s.last)).toEqual(weekChecks(b, s.last))
  })

  test('Dosis bleibt in den Grenzen der Methodenregel; keine Steigerung bei Schmerz; nie Steigerung und Rücknahme zugleich', () => {
    const all = SIMS.flatMap((s) => s.adjustments.map((a) => ({ ...a, id: s.profile.id })))
    expect(all.length).toBeGreaterThan(10)
    for (const a of all) {
      expect(a.outOfBounds, `${a.id} ${a.day}`).toBe(0)
      if (a.pct > 0 && a.painRecent) expect(a.blocked || a.changes === 0, `${a.id} ${a.day}`).toBe(true)
    }
    // Endstand aller Blöcke: technische Grenzen und Regelgrenzen in jeder Woche.
    for (const s of SIMS) for (const b of s.blocks) {
      const libBounds = (ruleId: string | null, field: 'rpe' | 'sets') => {
        const v = ruleId ? RULES.get(ruleId)?.dose_bounds[field] : undefined
        return Array.isArray(v) ? v : null
      }
      for (const sess of b.sessions) for (const part of sess.blocks) {
        if (part.type !== 'library_exercise') continue
        if (part.sets != null && !(part.sets >= 1 && part.sets <= 20)) expect(part.sets, sess.id).toBeLessThanOrEqual(20)
        if (part.rpe != null && !(part.rpe >= 1 && part.rpe <= 10)) expect(part.rpe, sess.id).toBeLessThanOrEqual(10)
      }
      // Nur Werte, die eine Anpassung gesetzt hat, müssen in der Regelgrenze liegen; der Seed-Wert ist Sache der Planprüfung.
      for (const adj of b.adjustments) for (const c of adj.changes) {
        if (c.field !== 'rpe' && c.field !== 'sets') continue
        const bnd = libBounds(c.ruleId, c.field)
        if (bnd && !(Number(c.to) >= bnd[0] && Number(c.to) <= bnd[1])) expect(`${s.profile.id} ${c.sessionId} ${c.field}=${c.to}`).toBe('in der Regelgrenze')
      }
      // Je Wunsch genau eine Richtung.
      for (const adj of b.adjustments) {
        const dirs = new Set(adj.changes.filter((c) => c.field !== 'exercise').map((c) => Math.sign(Number(c.to) - Number(c.from))))
        expect(dirs.size, `${s.profile.id} ${adj.id}`).toBeLessThanOrEqual(1)
        if (dirs.size === 1) expect([...dirs][0]).toBe(Math.sign(adj.intentPct))
      }
    }
  })

  test('kein Steigerungshinweis in Entlastungswochen, bei Schmerz, nach langer Pause oder bei Rücknahmewunsch', () => {
    const contradictions = SIMS.flatMap((s) => s.contradictions.map((c) => `${s.profile.id} ${c.day} ${c.reason}`))
    expect(contradictions).toEqual([])
    expect(SIMS.reduce((n, s) => n + s.progressionHints, 0)).toBeGreaterThan(0)
  })

  test('Rückkehr nach langer Pause: verpasste Termine offen, Rückmeldungen zu alt für einen Vorschlag, kein Steigerungshinweis', () => {
    const r = SIMS.flatMap((s) => s.returns)
    expect(r.length).toBeGreaterThan(0)
    for (const x of r) {
      expect(x.hints, x.day).toBe(0)
    }
    // Was die Engine tut (dokumentiert, keine Regel): der Block läuft nach Kalender weiter.
    const s = SIMS.find((x) => x.profile.id === 'lange_pause')!
    const ret = s.returns[0]
    expect(typeof ret.week === 'number' || ret.week === 'after').toBe(true)
    const b = s.blocks.find((x) => x.startDay <= ret.day && x.status !== 'closed') ?? s.blocks.find((x) => x.startDay <= ret.day)!
    const review = reviewFeedback({ ...b, completions: b.completions.filter((c) => c.day < ret.day) }, ret.day)
    expect(review.suggestedPct).toBeNull()
  })

  test('Blockwoche und Plantermine über Sommer-/Winterzeit und Jahreswechsel', () => {
    for (const s of SIMS) for (const b of s.blocks) {
      expect(dayNo(b.startDay) % 7, b.startDay).toBe(dayNo('2026-01-05') % 7)
      for (const o of occurrences(b)) {
        expect(o.week).toBe(Math.floor((dayNo(o.planned) - dayNo(b.startDay)) / 7) + 1)
        expect(((dayNo(o.planned) - dayNo(b.startDay)) % 7) + 1).toBe(o.session.day)
      }
    }
  })
})

test.describe('R11.5 Langzeitsimulation: Zeit', () => {
  test('Wochenbeginn: alle Montagsfunktionen stimmen mit der ISO-Woche überein, auch in KW 53', () => {
    for (let n = dayNo('2025-12-01'); n <= dayNo('2028-01-31'); n++) {
      const d = civil(n)
      const m = isoMonday(d)
      expect(blockMondayOf(d), d).toBe(m)
      expect(stripMondayOf(d), d).toBe(m)
      expect(runWeekStart(d), d).toBe(m)
    }
    expect(isoWeek('2026-12-31')).toEqual({ year: 2026, week: 53 })
    expect(isoWeek('2027-01-03')).toEqual({ year: 2026, week: 53 })
    expect(isoWeek('2027-01-04')).toEqual({ year: 2027, week: 1 })
    expect(isoMonday('2027-01-01')).toBe('2026-12-28')
    // Wochenleiste über den Jahreswechsel: sieben Tage, Montag 28.12.
    const strip = weekStrip('2027-01-02', [{ date: '2026-12-29', done: true }, { date: '2027-01-03', done: false }], ['2026-12-31'])
    expect(strip.days.map((d) => d.date)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
    expect([strip.done, strip.planned]).toEqual([2, 2])
  })

  test('Tag einer Eingabe = Kalendertag der Ortszeit (Berlin mit DST, New York, Tokio, über Mitternacht)', () => {
    const checks = SIMS.flatMap((s) => s.dayChecks)
    expect(checks.length).toBeGreaterThan(2000)
    const wrong = checks.filter((c) => c.app !== c.local)
    expect(wrong.length, JSON.stringify(wrong.slice(0, 3))).toBe(0)
    // Gezielt: die Nacht der Zeitumstellung und die Silvesternacht.
    expect(localDay(new Date(wallToUtc('2026-10-25', 1 * 60 + 30, B)), B)).toBe('2026-10-25')
    expect(localDay(new Date(wallToUtc('2026-03-29', 3 * 60 + 30, B)), B)).toBe('2026-03-29')
    expect(localDay(new Date(wallToUtc('2026-12-31', 23 * 60 + 50, B)), B)).toBe('2026-12-31')
    expect(localDay(new Date(wallToUtc('2027-01-01', 0 * 60 + 20, B)), B)).toBe('2027-01-01')
    expect(localDay(new Date(wallToUtc('2026-11-10', 20 * 60 + 30, 'America/New_York')), 'America/New_York')).toBe('2026-11-10')
    expect(localDay(new Date(wallToUtc('2026-11-10', 7 * 60, 'Asia/Tokyo')), 'Asia/Tokyo')).toBe('2026-11-10')
    // Gegenprobe: der alte Weg (UTC-Tag) lag in genau diesen Fällen daneben.
    expect(toDay(new Date(wallToUtc('2026-11-10', 20 * 60 + 30, 'America/New_York')))).toBe('2026-11-11')
    expect(toDay(new Date(wallToUtc('2026-11-10', 7 * 60, 'Asia/Tokyo')))).toBe('2026-11-09')
  })

  test('Läufe (Import in Ortszeit) und Training landen am selben Tag', () => {
    const s = SIMS.find((x) => x.profile.id === 'hybrid')!
    for (const a of s.activities) expect(a.day).toBe(localDay(new Date(a.startedAt), 'Europe/Berlin'))
  })

  test('Laufumfang je Woche und Beständigkeit = eigene Rechnung', () => {
    for (const s of SIMS.filter((x) => x.activities.length > 0)) {
      const rows = weeklyVolume(s.activities, s.last)
      const cur = isoMonday(s.last)
      expect(rows.map((r) => r.start)).toEqual(Array.from({ length: 53 }, (_, i) => plus(cur, -7 * (52 - i))))
      for (const r of rows) {
        const mine = s.activities.filter((a) => isoMonday(a.day) === r.start)
        expect(r.runs, `${s.profile.id} ${r.start}`).toBe(mine.length)
        expect(r.km).toBeCloseTo(sum(mine.map((a) => (a.distanceM ?? 0) / 1000)), 9)
      }
      const hit = rows.filter((r) => r.closed).map((r) => s.activities.filter((a) => isoMonday(a.day) === r.start).length >= 3)
      let cur2 = 0
      for (let i = hit.length - 1; i >= 0 && hit[i]; i--) cur2++
      let longest = 0
      let run = 0
      for (const h of hit) {
        run = h ? run + 1 : 0
        longest = Math.max(longest, run)
      }
      const c = consistency(s.activities, s.last)
      expect([c.currentStreak, c.longestStreak], s.profile.id).toEqual([cur2, longest])
      expect(c.activeDays).toBe(new Set(s.activities.filter((a) => dayNo(s.last) - dayNo(a.day) < 365 && a.day <= s.last).map((a) => a.day)).size)
    }
  })
})

/** 97,5-%-Quantil der t-Verteilung, hier unabhängig von `studentT.ts` durch Integration der Dichte. */
function tQuantile975(df: number): number {
  // x = √df · tan θ macht aus der Dichte cos^(df−1) θ auf einem endlichen Bereich.
  const area = (to: number) => {
    const n = 2000
    let total = 0
    for (let k = 0; k <= n; k++) total += Math.cos((to * k) / n) ** (df - 1) * (k === 0 || k === n ? 1 : k % 2 ? 4 : 2)
    return (total * to) / n / 3
  }
  const half = area(Math.PI / 2 - 1e-9)
  let [low, high] = [0, Math.PI / 2 - 1e-9]
  for (let k = 0; k < 50; k++) {
    const mid = (low + high) / 2
    if (area(mid) / half < 0.95) low = mid
    else high = mid
  }
  return Math.sqrt(df) * Math.tan(low)
}

test.describe('R11.5 Langzeitsimulation: Diagnostik', () => {
  test('Testverläufe: Urteil gegen den eigenen Messfehler, unabhängig nachgerechnet', () => {
    for (const s of SIMS) {
      for (const slug of new Set(s.results.map((r) => r.testSlug))) {
        const series = s.results.filter((r) => r.testSlug === slug).sort((a, b) => a.performedAt.localeCompare(b.performedAt))
        const test = getTest(slug)!
        const lower = test.direction === 'lower_is_better'
        const field = test.fields.find((f) => f.key === test.primaryMetric)
        const step = field ? (field.step ?? (field.type === 'integer' || field.type === 'duration' ? 1 : 0)) : 0
        series.forEach((r, i) => {
          const rep = changeReport(s.results, r)
          const label = `${s.profile.id} ${slug} ${r.performedAt}`
          if (i === 0) return expect(rep.verdict).toBe('first')
          const before = series.slice(0, i).map((x) => x.score!)
          const ratio = before.every((v) => v > 0) && !['Level', 'Index', 'Punkte', '%', 'bpm'].includes(test.primaryUnit)
          const percent = (from: number) => (ratio ? Math.round(((lower ? from - r.score! : r.score! - from) / from) * 1000) / 10 : null)
          expect(rep.sincePrevious!.changePercent, label).toBe(percent(before[i - 1]))
          // Unter vier früheren Messungen kein Urteil; danach gegen das Mittel der vier davor.
          if (i < 4) return expect(rep.verdict, label).toBe('unknown_error')
          const base = sum(before.slice(-4)) / 4
          const sd = Math.sqrt(sum(before.slice(1).map((v, k) => (v - before[k]) ** 2)) / (2 * (i - 1)))
          const limit = Math.max(tQuantile975((2 * (i - 1) ** 2) / (3 * i - 4)) * sd * Math.sqrt(1.25), step)
          const diff = r.score! - base
          expect(rep.changePercent, label).toBe(percent(base))
          // Die App legt das t-Quantil zwischen den Tabellenwerten linear in 1/df: höchstens 1,5 % zu hoch.
          expect(rep.detectable! / limit, label).toBeGreaterThan(0.999)
          expect(rep.detectable! / limit, label).toBeLessThan(1.015)
          if (Math.abs(diff) / limit > 1 && Math.abs(diff) / limit < 1.015) return
          expect(rep.verdict, label).toBe(Math.abs(diff) <= limit ? 'within_noise' : diff > 0 !== lower ? 'better' : 'worse')
        })
        // Bestleistung = Maximum bzw. Minimum der Reihe.
        const pb = personalBests(s.results).find((x) => x.testSlug === slug)!
        const scores = series.map((r) => r.score!)
        expect(pb.result.score).toBe(test.direction === 'lower_is_better' ? Math.min(...scores) : Math.max(...scores))
        expect(pb.attempts).toBe(series.length)
      }
    }
  })

  test('Jahresrückblick über den Jahreswechsel: Messung zählt im Jahr ihres Ortstags', () => {
    for (const s of SIMS) {
      for (const year of [2026, 2027]) {
        const y = yearReview(s.results, [], year)
        const inYear = s.results.filter((r) => r.score != null && localDay(new Date(r.performedAt), 'Europe/Berlin').startsWith(String(year)))
        expect(y.results, `${s.profile.id} ${year}`).toBe(inYear.length)
      }
    }
  })
})

test.describe('R11.5 Langzeitsimulation: Kennzahlen', () => {
  test('Kennzahlen des Laufs (für docs/r11/langzeitsimulation.md)', () => {
    const rows = SIMS.map((s) => {
      const utcWrong = s.dayChecks.filter((c) => toDay(new Date(wallToUtc(c.local, c.minutes, c.tz))) !== c.local).length
      return {
        profil: s.profile.id,
        tage: s.profile.days,
        einheitenLog: s.workouts.length,
        saetze: sum(s.workouts.map((w) => w.exercises.reduce((n, e) => n + e.sets.length, 0))),
        tagebuch: s.diary.length,
        bloecke: s.blocks.length,
        erledigt: sum(s.blocks.map((b) => b.completions.length)),
        anpassungen: s.adjustments.length,
        laeufe: s.activities.length,
        tests: s.results.length,
        eingaben: s.dayChecks.length,
        utcTagFalsch: utcWrong,
        hinweise: s.progressionHints,
        gesperrt: s.blockedHints,
        fehleingaben: s.events.filter((e) => e.kind === 'typo').length,
        geklemmt: s.clampedTypos,
        rueckkehr: s.returns,
      }
    })
    console.log(JSON.stringify(rows))
    expect(rows.length).toBe(PROFILES.length)
  })
})
