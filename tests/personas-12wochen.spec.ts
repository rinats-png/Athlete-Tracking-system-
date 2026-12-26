import { expect, test } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { DOUBLE_PROGRESSION, PROGRESSION_RULES, YOUTH_TECHNIQUE_FIRST } from '../src/data/progressionRules'
import { DISCIPLINE_BY_ID, DISCIPLINES } from '../src/data/sportProfiles'
import { getTest } from '../src/data/testCatalog'
import type { LibraryExercise, PlanHead, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { applyAdjustment, PAIN_LOCK_DAYS, proposeAdjustment, reviewFeedback } from '../src/domain/adaptation'
import { answer, type QuestionKey } from '../src/domain/askKydon'
import { judgeSeries, MIN_POINTS_FOR_ERROR, earlierComparable } from '../src/domain/change'
import { acuteChronic, loadSum, weightTrend } from '../src/domain/diary'
import { isMinor } from '../src/domain/fuelNote'
import { consentFor, grantConsent, hasConsent, withdrawConsent } from '../src/domain/healthConsent'
import { INSIGHT_RULES, type InsightContext } from '../src/domain/insightEngine'
import { materializePlan } from '../src/domain/library'
import { loadSummary } from '../src/domain/load'
import { judgedChange } from '../src/domain/performanceAssessment'
import { loadHint, progressionBlockers, PROGRESSION_MAX_GAP_DAYS, recentLastSets, targetRepsOf, doubleProgression, type LoadHint } from '../src/domain/progression'
import { ratingContextOf } from '../src/domain/referenceSelection'
import type { SetLogEntry } from '../src/domain/setLog'
import { openSessionsOn } from '../src/domain/trainingBlock'
import { weekReview } from '../src/domain/weekReview'
import { yearReview } from '../src/domain/yearReview'
import { emptyData, parseStoredData } from '../src/lib/store/schema'
import type { StoredDiaryEntry, StoredPlanCompletion, StoredResult, StoredTrainingBlock } from '../src/lib/store/localStore'
import { loadPersonas, mulberry32, START, WEEKS, type Persona } from './personas/personas'

/**
 * 120 Personas, 12 Wochen, ohne Netz und ohne Browser
 * (docs/sprint/pilot/SIMULATION-12-WOCHEN.md).
 *
 * SIMULATION, KEINE PRÜFUNG DURCH MENSCHEN: Die Personas sind erfunden, die
 * Werte gewürfelt. Belegt wird nur, dass die Fachlogik ihre Zusagen an diesen
 * Daten hält — nichts über Verständlichkeit, Bedienung oder Trainingswirkung.
 */

const libDir = new URL('../src/data/library/', import.meta.url)
const INDEX = JSON.parse(readFileSync(new URL('programIndex.json', libDir), 'utf8')) as ProgramIndex
const REGISTRY = JSON.parse(readFileSync(new URL('exerciseRegistry.json', libDir), 'utf8')) as LibraryExercise[]
const planWeeks = (id: string) => JSON.parse(readFileSync(new URL(`plans/${id}.json`, libDir), 'utf8')) as PlanWeek[]
const RULES = { twoForTwo: PROGRESSION_RULES[0], double: DOUBLE_PROGRESSION, youth: YOUTH_TECHNIQUE_FIRST }
const GEAR = ['eq_barbell', 'eq_dumbbell', 'eq_kettlebell', 'eq_machine', 'eq_cable', 'eq_trap_bar', 'eq_sled']
const LOADED = new Set(REGISTRY.filter((e) => (e.equipment ?? []).some((g) => GEAR.includes(g))).map((e) => e.id))

const DAY = 86_400_000
const dayNum = (d: string) => Date.parse(`${d}T00:00:00Z`) / DAY
const plus = (d: string, n: number) => new Date((dayNum(d) + n) * DAY).toISOString().slice(0, 10)

// ---------------------------------------------------------------------------
// Protokoll: Verletzungen der Zusagen und Abdeckung (damit nichts leer besteht)
// ---------------------------------------------------------------------------

const violations: Record<'last' | 'sperre' | 'messfehler' | 'absturz', string[]> = { last: [], sperre: [], messfehler: [], absturz: [] }
const seen: Record<string, number> = {}
const count = (key: string, n = 1) => void (seen[key] = (seen[key] ?? 0) + n)

/** Jeder Domänenaufruf läuft hier durch: ein Wurf ist ein Befund, kein Abbruch des Laufs. */
function guard<T>(who: string, what: string, fn: () => T): T | undefined {
  try {
    return fn()
  } catch (e) {
    violations.absturz.push(`${who} ${what}: ${(e as Error).message}`)
    return undefined
  }
}

/** NaN oder Unendlich irgendwo in einem Ergebnis der Fachlogik. */
function finite(who: string, what: string, value: unknown) {
  const bad = (v: unknown): boolean => (typeof v === 'number' ? !Number.isFinite(v) : Array.isArray(v) ? v.some(bad) : v != null && typeof v === 'object' ? Object.values(v).some(bad) : false)
  if (bad(value)) violations.absturz.push(`${who} ${what}: nicht endliche Zahl`)
}

// ---------------------------------------------------------------------------
// Ein Athlet über 12 Wochen
// ---------------------------------------------------------------------------

interface Sim {
  results: StoredResult[]
  diary: StoredDiaryEntry[]
  blocks: StoredTrainingBlock[]
}

/** Die Matrix nennt teils eine Sportkategorie («running»): dann deren erste Disziplin. */
const disciplineOf = (sport: string) => DISCIPLINE_BY_ID.get(sport) ?? DISCIPLINES.find((d) => d.categoryId === sport) ?? DISCIPLINE_BY_ID.get('general_fitness')!

function testSlugs(p: Persona): string[] {
  const discipline = disciplineOf(p.sport)
  if (discipline.id !== p.sport) count(`Kategorie statt Disziplin: ${p.sport} → ${discipline.id}`)
  const usable = discipline.tests.map((t) => t.slug).filter((slug) => getTest(slug)?.fields.some((f) => f.key === getTest(slug)?.primaryMetric))
  return usable.slice(0, 3)
}

function result(id: string, slug: string, day: string, score: number): StoredResult {
  const at = `${day}T11:00:00.000Z`
  return { id, testSlug: slug, performedAt: at, createdAt: at, values: {}, metrics: {}, score, bodyWeightKg: null, ageYears: null, sex: null, assessmentId: null, attempts: [], attemptSelection: null, context: {}, protocol: {}, photo: null } as unknown as StoredResult
}

function simulate(p: Persona, who = p.id): Sim {
  const rnd = mulberry32(p.seed)
  let n = 0
  const newId = () => `${who}-${(++n).toString(36)}`
  const sim: Sim = { results: [], diary: [], blocks: [] }
  const profile = { sex: p.sex, birthDate: p.birthDate, disciplineId: disciplineOf(p.sport).id, additionalDisciplineIds: [] as string[] }
  const context = ratingContextOf(profile)

  const slugs = testSlugs(p)
  const level = new Map(
    slugs.map((slug) => {
      const t = getTest(slug)!
      const f = t.fields.find((x) => x.key === t.primaryMetric)!
      const [min, max] = [f.min ?? 1, f.max ?? 200]
      return [slug, { base: Math.max(1, min + (Math.min(max, min + 1000) - min) * 0.3), step: f.step ?? (f.type === 'integer' || f.type === 'duration' ? 1 : 0.01), lower: t.direction === 'lower_is_better' }]
    }),
  )

  let block: StoredTrainingBlock | null = null
  if (p.plan) {
    const head = INDEX.plans.find((x) => x.plan_id === p.plan) as PlanHead
    block = guard(who, 'materializePlan', () => materializePlan(head, planWeeks(p.plan!), INDEX, REGISTRY, { id: newId(), startDay: START, now: `${START}T06:00:00.000Z`, disciplineId: null })) ?? null
    if (block) sim.blocks = [block]
  }
  /** Last je Übung: bleibt bei `steady` gleich (sonst schweigen die Regeln immer). */
  const loadOf = new Map<string, number>()
  const load = (id: string) => {
    if (!loadOf.has(id)) loadOf.set(id, 20 + Math.floor(rnd() * 30) * 2.5)
    if (!p.steady && rnd() < 0.3) loadOf.set(id, (loadOf.get(id) as number) + 2.5)
    return loadOf.get(id) as number
  }

  for (let d = 0; d < WEEKS * 7; d++) {
    const today = plus(START, d)
    const week = Math.floor(d / 7)
    const paused = p.pause != null && week >= p.pause[0] && week < p.pause[1]

    // Tagebuch: an den meisten Tagen Schlaf, Befinden, Gewicht; Lücken bleiben Lücken.
    let entry: StoredDiaryEntry | null = null
    if (rnd() < 0.75) {
      entry = { id: newId(), day: today, weightKg: rnd() < 0.5 ? Math.round((60 + rnd() * 30) * 10) / 10 : null, sleepHours: Math.round((5 + rnd() * 4) * 2) / 2, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: `${today}T07:00:00.000Z`, updatedAt: `${today}T07:00:00.000Z` }
      sim.diary.push(entry)
    }

    // Diagnostik: erster Test wöchentlich, die übrigen alle zwei Wochen; ab Woche 8 ggf. Sprung oder Einbruch.
    if (d % 7 === 5 && !paused) {
      slugs.forEach((slug, i) => {
        if (i > 0 && week % 2 === 1) return
        const { base, step, lower } = level.get(slug)!
        const shift = week >= 8 && p.course !== 'stabil' ? (p.course === 'besser' ? 0.12 : -0.12) * (lower ? -1 : 1) : 0
        const raw = base * (1 + shift + (rnd() - 0.5) * 0.03)
        const score = Math.max(step, Math.round(Math.round(raw / step) * step * 1000) / 1000)
        sim.results.push(result(newId(), slug, today, score))
        count('Messungen')
      })
    }

    // Training
    const planned = block && !paused ? openSessionsOn(block, today) : []
    const session = planned[0]
    if (!block || !session || rnd() > 0.9) continue
    const parts = session.blocks.flatMap((x, part) => (x.type === 'library_exercise' && LOADED.has(x.exerciseId) ? [{ x, part }] : []))
    for (const { x } of parts) checkHint(p, who, today, session, x, sim.blocks)

    const pain = rnd() < p.painRate
    const sets: SetLogEntry[] = []
    session.blocks.forEach((part, i) => {
      if (part.type !== 'library_exercise') return
      const target = targetRepsOf(part.reps)
      const kg = LOADED.has(part.exerciseId) && target != null ? load(part.exerciseId) : null
      for (let k = 1; k <= Math.min(20, part.sets ?? 3); k++) {
        const reps = target != null ? Math.max(1, target + (p.steady && rnd() < 0.8 ? 2 : Math.round((rnd() - 0.5) * 4))) : null
        sets.push({ part: i, exerciseId: part.exerciseId, name: part.name, set: k, reps, weightKg: kg, rir: reps != null ? (p.steady ? 2 + Math.floor(rnd() * 2) : Math.floor(rnd() * 4)) : null, rpe: null, durationS: reps == null ? 30 : null, distanceM: null })
      }
    })
    const durationMin = 45 + Math.floor(rnd() * 30)
    const rpe = 4 + Math.floor(rnd() * 5)
    entry?.sessions.push({ id: newId(), kind: 'strength', durationMin, rpe, note: '' })
    const completion: StoredPlanCompletion = { sessionId: session.id, day: today, durationMin, rpe, diarySessionId: null, avgHr: null, maxHr: null, feedback: 1 + Math.floor(rnd() * 5), pain, planDay: null, sets: sets.slice(0, 160), swaps: [] }
    if (pain) count('Schmerzmeldungen')
    block = { ...block, completions: [...block.completions, completion] }
    sim.blocks = [block]
    count('Einheiten')

    // Rückmeldung wöchentlich auswerten; Steigerung darf nie vorgeschlagen, bei Schmerz nie ausgeführt werden.
    if (d % 7 === 4 || pain) {
      const minor = isMinor(p.birthDate, today)
      const review = guard(who, 'reviewFeedback', () => reviewFeedback(block!, today, true, sim.blocks, minor))
      if (review?.suggestedPct != null && review.suggestedPct > 0) violations.last.push(`${who} ${today}: App schlägt von selbst +${review.suggestedPct} % vor`)
      const painLock = block.completions.some((c) => c.pain && dayNum(today) - dayNum(c.day) <= PAIN_LOCK_DAYS)
      if (painLock) {
        const up = guard(who, 'proposeAdjustment', () => proposeAdjustment(block!, 10, INDEX.methodRules, today, sim.blocks))
        count('Sperre Schmerz: Steigerungswunsch')
        if (up && (!up.blocked || up.changes.length > 0)) violations.sperre.push(`${who} ${today}: Steigerung trotz Schmerz`)
      }
      if (review?.suggestedPct != null) {
        const proposal = guard(who, 'proposeAdjustment', () => proposeAdjustment(block!, review.suggestedPct!, INDEX.methodRules, today, sim.blocks))
        if (proposal) {
          if (proposal.changes.some((c) => c.field !== 'exercise' && Number(c.to) > Number(c.from))) violations.last.push(`${who} ${today}: Rücknahme erhöht einen Wert`)
          block = applyAdjustment(block, proposal, { id: newId(), now: `${today}T20:00:00.000Z`, source: 'feedback' })
          sim.blocks = [block]
          count('Rücknahmen übernommen')
        }
      }
    }
  }

  checkStatements(p, who, sim, context)
  checkHealth(p, who)

  // Bestand ins Speicherformat: nichts abgewiesen, nichts verloren.
  const data = emptyData()
  data.athletes[0] = { ...data.athletes[0], results: sim.results, diary: sim.diary, trainingBlocks: sim.blocks }
  const parsed = guard(who, 'parseStoredData', () => parseStoredData(JSON.parse(JSON.stringify(data))))
  const a = parsed?.data?.athletes[0]
  if (!a || parsed.report.rejected.length > 0 || a.results.length !== sim.results.length || a.diary.length !== sim.diary.length || a.trainingBlocks.length !== sim.blocks.length) violations.absturz.push(`${who}: Speicherformat verliert Einträge`)
  return sim
}

/** Der Lasthinweis vor einer Einheit, gegen die Zusagen geprüft. */
function checkHint(p: Persona, who: string, today: string, session: StoredTrainingBlock['sessions'][number], x: { exerciseId: string; reps?: string | null; sets?: number | null }, blocks: StoredTrainingBlock[]) {
  const minor = isMinor(p.birthDate, today)
  const ask = (mode: 'preview' | 'live') => guard(who, 'loadHint', () => loadHint({ mode, rules: RULES, minor, exerciseId: x.exerciseId, planned: { reps: x.reps, sets: x.sets ?? null }, hasReserve: true, lastDay: recentLastSets(x.exerciseId, blocks, 1)[0]?.day ?? null, today, session, blocks })) as LoadHint | null | undefined
  const live = ask('live')
  if (live) violations.sperre.push(`${who} ${today}: ungeprüfte Regel im Auslieferungsmodus (${live.kind})`)
  const hint = ask('preview')
  const where = `${who} ${today} ${x.exerciseId}`
  if (minor) {
    count('Sperre Nachwuchs: Hinweis angefragt')
    if (hint && hint.kind !== 'youth') violations.sperre.push(`${where}: Laststeigerung unter 18 (${hint.kind})`)
    return
  }
  const done = blocks.flatMap((b) => b.completions)
  const pain = done.some((c) => c.pain && dayNum(today) - dayNum(c.day) <= PAIN_LOCK_DAYS)
  const last = recentLastSets(x.exerciseId, blocks, 1)[0]?.day
  const paused = last != null && dayNum(today) - dayNum(last) > PROGRESSION_MAX_GAP_DAYS
  const deload = session.note === 'reduced'
  if (pain) count('Lage: Schmerz in 14 Tagen')
  if (paused) count('Lage: nach langer Pause')
  if (deload) count('Lage: Entlastungseinheit')
  // Abdeckung: gab es überhaupt eine Lage, in der die Sperre greifen musste?
  const two = recentLastSets(x.exerciseId, blocks, 2)
  if (two.length === 2 && progressionBlockers({ today, session, blocks, recent: two }).length > 0) count('Sperre Verlauf (Schmerz/Entlastung/Pause/Rücknahme) aktiv')
  if (!hint || hint.kind === 'youth') return
  const raises = hint.kind === 'two_for_two' || hint.state === 'raise'
  if (!raises) return
  count(`Steigerungshinweis ${hint.kind}`)
  if (p.birthDate == null) count('Steigerungshinweis ohne Geburtsdatum')
  if (pain || paused || deload) violations.sperre.push(`${where}: Hinweis trotz ${pain ? 'Schmerz' : paused ? 'Pause' : 'Entlastung'}`)
  if (hint.kind === 'two_for_two' && new Set(hint.recent.map((r) => r.day)).size < 2) violations.last.push(`${where}: 2-für-2 aus einer Einheit`)
  if (hint.kind === 'double') {
    if (hint.reps.length < 2) violations.last.push(`${where}: Steigerung aus einem einzigen Satz`)
    else count('doppelte Progression aus genau einer Einheit')
  }
}

/** Unabhängig gerechnet: 1,96 · s · √(1 + 1/k) ist kleiner als jede Grenze mit t-Quantil (change.ts). */
function ownLowerBound(all: StoredResult[], r: StoredResult, k: number): number {
  const v = all.filter((x) => x.testSlug === r.testSlug && x.performedAt < r.performedAt).map((x) => x.score as number)
  if (v.length < 2) return Infinity
  let sum = 0
  for (let i = 1; i < v.length; i++) sum += (v[i] - v[i - 1]) ** 2
  return 1.96 * Math.sqrt(sum / (2 * (v.length - 1))) * Math.sqrt(1 + 1 / k)
}

/** Aussagen über Veränderungen: nur mit Messfehler und nur jenseits davon. */
function checkStatements(p: Persona, who: string, sim: Sim, context: ReturnType<typeof ratingContextOf>) {
  const end = plus(START, WEEKS * 7 - 1)
  const asOf = new Date(`${end}T18:00:00.000Z`)
  for (const r of sim.results) {
    const rep = guard(who, 'judgedChange', () => judgedChange(sim.results, r, context))
    if (!rep) continue
    finite(who, 'judgedChange', [rep.difference, rep.changePercent, rep.detectable, rep.detectablePercent])
    const earlier = earlierComparable(sim.results, r).length
    count(`Urteil ${rep.verdict}`)
    if (rep.basis) count(`Grundlage ${rep.basis}`)
    if (rep.verdict === 'better' || rep.verdict === 'worse' || rep.verdict === 'within_noise') {
      const tag = `${who} ${r.testSlug} ${r.performedAt.slice(0, 10)} ${rep.verdict}`
      if (rep.basis == null || rep.detectable == null || rep.difference == null) violations.messfehler.push(`${tag}: ohne Grundlage`)
      else if (rep.basis === 'own' && rep.verdict !== 'within_noise' && Math.abs(rep.difference) < ownLowerBound(sim.results, r, rep.comparedTo === 'average' ? 4 : 1) * 0.999) violations.messfehler.push(`${tag}: Differenz unter der selbst gerechneten Mindestgrenze`)
      else if (rep.basis === 'own' && earlier < MIN_POINTS_FOR_ERROR) violations.messfehler.push(`${tag}: eigener Messfehler aus ${earlier} Messungen`)
      else if ((rep.verdict === 'within_noise') !== (Math.abs(rep.difference) <= rep.detectable * (1 + 1e-9))) violations.messfehler.push(`${tag}: passt nicht zur Grenze`)
    }
  }

  for (const slug of new Set(sim.results.map((r) => r.testSlug))) {
    for (const q of ['development', 'whyUnchanged', 'changed', 'confidence', 'missing', 'methods'] as QuestionKey[]) {
      const a = guard(who, `answer ${q}`, () => answer(q, { athlete: { profile: { ...emptyData().athletes[0].profile, ...profileOf(p) }, results: sim.results, workouts: [] }, reminders: { remindersEnabled: false } as never, testSlug: slug }, asOf))
      for (const f of a?.facts ?? []) {
        if (f.key !== 'verdict' && f.key !== 'changed' && f.key !== 'notUnchanged') continue
        count('Antwort mit besser/schlechter')
        if (!(Number(f.params.limit) > 0 && Number(f.params.amount) >= Number(f.params.limit))) violations.messfehler.push(`${who} answer ${q} ${slug}: ${JSON.stringify(f.params)}`)
      }
    }
  }

  const ctx: InsightContext = { today: end, axes: [], results: sim.results, assessments: [], profile: { ...emptyData().athletes[0].profile, ...profileOf(p) }, ratingContext: context, diary: sim.diary, workouts: [], decisions: [], observations: [], meals: [], nutrition: emptyData().athletes[0].nutrition, can: () => true }
  for (const rule of INSIGHT_RULES) {
    // Direkt statt über runInsights: dort fällt eine werfende Regel still aus.
    for (const hit of guard(who, `Regel ${rule.id}`, () => rule.evaluate(ctx)) ?? []) {
      count(`Hinweis ${rule.id}`)
      finite(who, rule.id, hit.values)
      if (rule.id === 'performance_regression') {
        const series = sim.results.filter((r) => r.testSlug === hit.subject)
        if (series.length < 6 || hit.evidence.length < 2) violations.messfehler.push(`${who} Rückgang ${hit.subject}: aus zu wenig Messungen`)
      }
    }
  }

  finite(who, 'weekReview', guard(who, 'weekReview', () => weekReview({ diary: sim.diary, results: sim.results, reminders: { remindersEnabled: false } as never, context }, asOf)))
  guard(who, 'yearReview', () => yearReview(sim.results, [], 2027, context))
  finite(who, 'loadSummary', guard(who, 'loadSummary', () => loadSummary(sim.diary, end)))
  finite(who, 'acuteChronic', guard(who, 'acuteChronic', () => acuteChronic(sim.diary, end)))
  finite(who, 'loadSum', guard(who, 'loadSum', () => loadSum(sim.diary, end, 28)))
  finite(who, 'weightTrend', guard(who, 'weightTrend', () => weightTrend(sim.diary, end)))
  const weekly = Array.from({ length: WEEKS }, (_, w) => guard(who, 'loadSum', () => loadSum(sim.diary, plus(START, w * 7 + 6), 7)) ?? 0)
  const s = guard(who, 'judgeSeries', () => judgeSeries(weekly))
  if (s && s.verdict !== 'unknown_error' && s.detectablePercent == null && s.typicalErrorPercent != null) violations.messfehler.push(`${who} Wochenlast: Urteil ohne Grenze`)
}

const profileOf = (p: Persona) => ({ sex: p.sex, birthDate: p.birthDate, disciplineId: disciplineOf(p.sport).id })

/** Widerruf in der Mitte: die Einträge der Kategorie müssen weg sein. */
function checkHealth(p: Persona, who: string) {
  if (p.withdrawWeek == null) return
  guard(who, 'healthConsent', () => {
    let health = grantConsent(structuredClone(emptyData().athletes[0].health), 'symptoms', `${START}T08:00:00.000Z`)
    health = { ...health, symptoms: Array.from({ length: p.withdrawWeek! }, (_, i) => ({ id: `${who}-s${i}`, day: plus(START, i * 7), items: [{ key: 'nausea' as const, severity: 1 }], note: '', createdAt: `${plus(START, i * 7)}T09:00:00.000Z`, updatedAt: `${plus(START, i * 7)}T09:00:00.000Z` })) }
    const after = withdrawConsent(health, 'symptoms', `${plus(START, p.withdrawWeek! * 7)}T10:00:00.000Z`)
    count('Sperre Widerruf')
    if (after.symptoms.length > 0 || hasConsent(after, 'symptoms') || consentFor(after, 'symptoms').state !== 'withdrawn') violations.sperre.push(`${who}: Widerruf lässt Daten oder Einwilligung stehen`)
  })
}

// ---------------------------------------------------------------------------
// Lauf
// ---------------------------------------------------------------------------

const PERSONAS = loadPersonas()
let digest = ''

test.describe.configure({ mode: 'serial' })

test.beforeAll(() => {
  const prints: string[] = []
  for (const p of PERSONAS) {
    const sim = guard(p.id, 'simulate', () => simulate(p))
    prints.push(`${p.id}:${sim?.results.length}:${sim?.results.reduce((a, r) => a + (r.score ?? 0), 0).toFixed(3)}:${sim?.blocks[0]?.completions.length ?? 0}`)
    // Coach: die Athleten seiner Gruppe, jede mit eigenem Startwert.
    for (let i = 0; i < p.roster; i++) {
      const who = `${p.id}-A${i + 1}`
      guard(who, 'simulate', () => simulate({ ...p, seed: p.seed * 31 + i, age: p.age, birthDate: i === 0 ? '2011-06-15' : `${1985 + i * 3}-06-15`, plan: p.plan ?? 'PLN_STR_BASE_8W', steady: i % 2 === 0, painRate: i % 3 === 0 ? 0.08 : 0, withdrawWeek: i === 1 ? 6 : null }, who))
      count('Athleten in Coach-Gruppen')
    }
  }
  digest = prints.join('\n')
  if (process.env.PERSONA_PROTOKOLL) writeFileSync(process.env.PERSONA_PROTOKOLL, JSON.stringify({ seen, violations }, null, 2))
})

test('120 erfundene Personas, reproduzierbar aus festem Startwert', () => {
  expect(PERSONAS).toHaveLength(120)
  expect(PERSONAS.filter((p) => p.role === 'Coach')).toHaveLength(40)
  expect(loadPersonas()).toEqual(PERSONAS)
  const saved = { seen: structuredClone(seen), violations: structuredClone(violations) }
  const again = PERSONAS.slice(0, 5).map((p) => simulate(p))
  again.forEach((s, i) => expect(digest.split('\n')[i]).toBe(`${PERSONAS[i].id}:${s.results.length}:${s.results.reduce((a, r) => a + (r.score ?? 0), 0).toFixed(3)}:${s.blocks[0]?.completions.length ?? 0}`))
  // Die Wiederholung zählt nicht mit.
  Object.assign(seen, saved.seen)
  Object.assign(violations, saved.violations)
})

test('die Lagen, die eine Sperre brauchen, kommen vor', () => {
  for (const key of ['Messungen', 'Einheiten', 'Schmerzmeldungen', 'Sperre Schmerz: Steigerungswunsch', 'Sperre Nachwuchs: Hinweis angefragt', 'Sperre Verlauf (Schmerz/Entlastung/Pause/Rücknahme) aktiv', 'Lage: Schmerz in 14 Tagen', 'Lage: nach langer Pause', 'Lage: Entlastungseinheit', 'Sperre Widerruf', 'Steigerungshinweis two_for_two', 'Grundlage own', 'Antwort mit besser/schlechter', 'Hinweis performance_regression', 'Urteil better', 'Urteil worse', 'Urteil unknown_error'])
    expect(seen[key] ?? 0, key).toBeGreaterThan(0)
})

for (const [key, title] of [
  ['last', 'keine Laststeigerung aus einem Einzelwert, nie von selbst vorgeschlagen'],
  ['sperre', 'Schutzsperren halten: Schmerz, Nachwuchs, Entlastung, Pause, ungeprüfte Regel, Widerruf'],
  ['messfehler', 'keine Aussage über Veränderung ohne Messfehler'],
  ['absturz', 'keine Abstürze, keine NaN, Speicherformat vollständig'],
] as const)
  test(title, () => expect(violations[key].slice(0, 20), `${violations[key].length} Verstösse`).toEqual([]))

// Bekannte Lücke (Befund 1 der Doku): Hat eine Position keine oder nur EINE Satzzahl, reicht ein Satz für «Last steigern».
test.fail('offen: die doppelte Progression steigert nicht aus einem einzigen Satz', () => {
  const session = { id: 's', blocks: [{ type: 'library_exercise', exerciseId: 'x', reps: '6–8', sets: 1 }] }
  const blocks = [{ completions: [{ sessionId: 's', day: START, sets: [{ exerciseId: 'x', set: 1, reps: 8, rir: 3, weightKg: 50 }] }], sessions: [session] }] as unknown as StoredTrainingBlock[]
  expect(doubleProgression(DOUBLE_PROGRESSION, 'x', blocks, { reps: '6–8', sets: 1 })?.state).not.toBe('raise')
})
