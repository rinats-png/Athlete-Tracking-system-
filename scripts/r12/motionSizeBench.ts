/**
 * R12.19e – Größe der Bewegungsdaten (Schema 49) je Satz und je Training und
 * was eine kompaktere Speicherung ohne Informationsverlust brächte
 * (docs/r12/performance.md §12.6).
 *
 * Gemessen wird in Zeichen des JSON (UTF-16-Einheiten, wie die Grenze des
 * Gerätespeichers zählt). Die Sätze entstehen über `fromCounterSummary` wie in
 * der App; die Wiederholungen sind künstlich, aber in Format und Rundung echt
 * (wie `tests/motionRecord.spec.ts`).
 *
 * Geprüfte Kandidaten (jeweils mit Rundreise durch `parseStoredData`):
 *  A  Felder mit Vorgabewert weglassen (null, 0, false, leere Felder) — das
 *     Schema setzt sie beim Lesen wieder ein: verlustfrei ohne Schemaänderung.
 *  B  Qualität je Wiederholung (`reps[].q`) weglassen, wenn sie gleich der
 *     Satzqualität ist — bräuchte eine neue Bedeutung «fehlt = wie der Satz»
 *     (Formatänderung, Schema 50).
 *
 * Aufruf:
 *   npx esbuild scripts/r12/motionSizeBench.ts --bundle --platform=node --format=esm \
 *     --alias:@=./src --outfile=/tmp/msb.mjs && node /tmp/msb.mjs
 */
import { compactWorkoutsMotion, fromCounterSummary, motionChars, POSE_MODEL_LIVE } from '../../src/domain/motionRecord'
import type { CounterSummary, Rep } from '../../src/domain/repCounter'
import type { RepFeatures } from '../../src/domain/biomech/types'
import { emptyData, parseStoredData } from '../../src/lib/store/schema'
import type { StoredMotionSet, StoredWorkout } from '../../src/lib/store/localStore'

function rep(i: number, full = false): Rep {
  const start = i * 3
  return {
    index: i,
    bottomDeg: 50,
    topDeg: 170,
    romDeg: 120 + (i % 2 ? 0.4 : -0.4),
    phase1S: 1.2 + (i % 3) * 0.01,
    upS: 0.8 + (i % 4) * 0.01,
    eccentricS: 1.2,
    concentricS: 0.8,
    speed: 150 + i,
    timed: true,
    angles: full
      ? { knee: { min: 50.1, max: 178.2 }, hip: { min: 55.1, max: 171.9 }, elbow: { min: 150.3, max: 171.2 }, shoulder: { min: 3.1, max: 40.2 }, trunk: { min: 8.1, max: 41.9 }, wristHeight: { min: -20.4, max: 30.1 } }
      : { hip: { min: 55.123, max: 171.987 }, trunk: { min: 8.04, max: 41.96 } },
    features: full ? { depthReached: true, noseAboveWrists: false, wristsOverhead: null, flight: false } : { depthReached: true },
    startT: start,
    turnT: start + 1.2,
    endT: start + 2.02,
    phases: [],
    assessment: { verdict: 'counted', reason: null, requirements: [], sequence: null, quality: { frames: 60, visibility: 0.93, view: 'side', viewShare: 0.97 }, fulfilment: 1 },
  } as unknown as Rep
}
const summary = (reps: Rep[]): CounterSummary => ({ ruleId: 'back_squat', unit: 'deg', model: { stage: 3, suitability: 'suitable' }, reps, skipped: [], unassessable: {}, rejected: {}, quality: { fps: 29.97, noiseDeg: 0.41 } }) as unknown as CounterSummary
const uuid = (k: number) => `0b7c${String(k).padStart(4, '0')}-7348-44f3-9d55-7f34ad9c45df`

const typical = fromCounterSummary(summary(Array.from({ length: 10 }, (_, i) => rep(i + 1))), { id: uuid(1), at: '2026-12-20T10:00:00.000Z', model: POSE_MODEL_LIVE, loss: { percent: 12, bandPct: 6, withinNoise: false }, adjust: 0, setup: true })
const feats: RepFeatures[] = [1, 2, 3].map((r) => ({ rep: r, unavailable: [], features: Array.from({ length: 20 }, (_, i) => [{ id: `back_squat:feature${i}`, value: 10.123 + i, unit: 'deg' as const, u: 1.234, quality: 0.812, side: 'L' as const }, { id: `back_squat:feature${i}`, value: 11.456 + i, unit: 'deg' as const, u: 1.234, quality: 0.812, side: 'R' as const }]).flat() }))
const worst = fromCounterSummary({ ...summary(Array.from({ length: 60 }, (_, i) => rep(i + 1, true))), rejected: { kneeAndHip: 3, hipDescends: 2 }, unassessable: { occluded: 2, view: 1 } } as CounterSummary, { id: uuid(2), at: '2026-12-20T10:00:00.000Z', model: POSE_MODEL_LIVE, loss: { percent: 23, bandPct: 7, withinNoise: false }, adjust: 1, setup: true, features: feats })

/** A: Vorgabewerte des Schemas weglassen (rekursiv nur an den bekannten Stellen). */
function withoutDefaults(m: StoredMotionSet): Record<string, unknown> {
  const o: Record<string, unknown> = { ...m }
  for (const k of ['model', 'stage', 'suit', 'fps', 'noise', 'order', 'dur', 'vel', 'fast', 'slow', 'loss', 'rom', 'romCh', 'qual'] as const) if (o[k] === null) delete o[k]
  if (o.adjust === 0) delete o.adjust
  if (o.setup === false) delete o.setup
  const cv = o.cv as { dur: unknown; rom: unknown }
  if (cv.dur === null && cv.rom === null) delete o.cv
  const sk = o.skip as { rej: object; una: object }
  if (!Object.keys(sk.rej).length && !Object.keys(sk.una).length) delete o.skip
  for (const k of ['lr', 'feat', 'reps'] as const) if ((o[k] as unknown[]).length === 0) delete o[k]
  if (Array.isArray(o.reps))
    o.reps = (o.reps as Record<string, unknown>[]).map((r) => {
      const x = { ...r }
      for (const k of ['d', 'p1', 'p2', 'v', 'q', 'ful']) if (x[k] === null) delete x[k]
      return x
    })
  return o
}

/** B: Qualität je Wiederholung weglassen, wenn sie der Satzqualität gleicht (nur als Größe gerechnet). */
function withoutRepQuality(m: Record<string, unknown>): Record<string, unknown> {
  const q = m.qual as { vis: number; view: string; vs: number; frames: number } | undefined
  if (!q || !Array.isArray(m.reps)) return m
  return { ...m, reps: (m.reps as { q?: { vis: number; view: string; vs: number; f: number } }[]).map((r) => (r.q && r.q.vis === q.vis && r.q.view === q.view && r.q.vs === q.vs ? (({ q: _q, ...rest }) => rest)(r) : r)) }
}

const workout = (id: string, sets: (StoredMotionSet | undefined)[]): StoredWorkout =>
  ({
    id,
    day: '2026-12-20',
    title: '',
    exercises: Array.from({ length: 6 }, (_, e) => ({ id: `${id}-e${e}`, exerciseKey: 'back_squat', customName: '', sets: Array.from({ length: 4 }, (_, s) => ({ id: uuid(100 + e * 4 + s), weightKg: 100, reps: 8, rir: 2, ...(sets[e * 4 + s] ? { motion: sets[e * 4 + s] } : {}) })) })),
    durationMin: null,
    rpe: null,
    diarySessionId: null,
    note: '',
    createdAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-20T10:00:00.000Z',
  }) as unknown as StoredWorkout

/** Rundreise: weggelassene Felder kommen beim Lesen unverändert zurück? */
function roundTrip(stored: unknown, original: StoredMotionSet): boolean {
  const d = emptyData() as unknown as { athletes: { workouts: unknown[] }[] }
  d.athletes[0].workouts = [{ ...workout('rt', [original]), exercises: [{ id: 'e', exerciseKey: 'back_squat', customName: '', sets: [{ id: 's', weightKg: 100, reps: 8, rir: 2, motion: stored }] }] }]
  const out = parseStoredData(d) as unknown as { ok?: boolean; data?: { athletes: { workouts: { exercises: { sets: { motion?: unknown }[] }[] }[] }[] } }
  const back = out.data?.athletes[0].workouts[0].exercises[0].sets[0].motion
  return JSON.stringify(back) === JSON.stringify(original)
}

const res: Record<string, unknown> = {}
for (const [name, m] of [
  ['typisch (10 Wdh.)', typical],
  ['schlimmster (60 Wdh. → 30 Zeilen, 40 Merkmale)', worst],
] as const) {
  const a = withoutDefaults(m)
  const compact = { ...m, reps: [], cmp: true as const }
  res[name] = {
    satz: motionChars(m),
    zeilenJeWdh: m.reps.length ? Math.round(motionChars(m.reps) / m.reps.length) : 0,
    anteilZeilen: Math.round((100 * motionChars(m.reps)) / motionChars(m)),
    verdichtet: motionChars(compact),
    A_ohneVorgaben: motionChars(a),
    A_rundreiseGleich: roundTrip(a, m),
    A_verdichtet: motionChars(withoutDefaults(compact as StoredMotionSet)),
    B_ohneWdhQualitaet: motionChars(withoutRepQuality(a)),
  }
}
// Training: 6 Übungen × 4 Sätze, davon 10 mit Kamera.
const sets = Array.from({ length: 24 }, (_, k) => (k < 10 ? { ...typical, id: uuid(10 + k) } : undefined))
const w = workout('w-typisch', sets)
const wCompact = compactWorkoutsMotion([w], { keepDetailed: 0 })[0]
const wA = { ...w, exercises: w.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => (s.motion ? { ...s, motion: withoutDefaults(s.motion) } : s)) })) }
const wB = { ...w, exercises: w.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => (s.motion ? { ...s, motion: withoutRepQuality(withoutDefaults(s.motion)) } : s)) })) }
const plain = workout('w-ohne', [])
res['Training 24 Sätze ohne Kamera'] = motionChars(plain)
res['Training 24 Sätze, 10 mit Kamera'] = { voll: motionChars(w), verdichtet: motionChars(wCompact), A: motionChars(wA), B: motionChars(wB) }
// Bestand: höchstens 20 Sätze mit Zeilen (MOTION_DETAILED_SETS), der Rest verdichtet.
res['höchstens möglicher Gewinn von B über alle Sätze mit Zeilen (20), Zeichen'] = {
  typisch: 20 * (motionChars(withoutDefaults(typical)) - motionChars(withoutRepQuality(withoutDefaults(typical)))),
  schlimmster: 20 * (motionChars(withoutDefaults(worst)) - motionChars(withoutRepQuality(withoutDefaults(worst)))),
}
console.log(JSON.stringify({ verfahren: 'scripts/r12/motionSizeBench.ts', quoteZeichen: 5_242_843, ergebnis: res }, null, 1))
