import { expect, test } from '@playwright/test'
import { cameraVelocityLoss, counterSummary } from '../src/domain/repCounter'
import { FEATURE_FAMILIES, setObservations } from '../src/domain/biomech'
import { DEFAULT_SETTINGS, detectHints, finishFeedback, inputFromCounter } from '../src/domain/feedback'
import { fromCounterSummary, POSE_MODEL_LIVE } from '../src/domain/motionRecord'
import { between, standing, type Movement, type Pose } from './motionModelsSynth'
import { MOVES, perform, SIDE, type Cam } from './biomechSynth'

/**
 * Verdrahtung im Kamerazähler (Koordinator, nach dem Merge von R12.6/R12.8/R12.9):
 * dieselbe Kette wie in `CameraCounter.tsx` — Zähler und Sammler Bild für Bild
 * (`analyse` in biomechSynth.ts), am Satzende `setObservations(…, 'setStart')`,
 * die Engine bekommt Merkmale, Beobachtungen und `FEATURE_FAMILIES`, die
 * Bewegungsdaten die Merkmale. Geprüft wird, dass die echten Ausgaben aus R12.6
 * den Vertrag von R12.8 erfüllen und am Satz ankommen. Synthetisch (Stufe 3).
 */
const ORTHO_SIDE: Cam = { ...SIDE, distance: Infinity }
const ARMS = [{ upper: { e: 55, phi: -20 }, fore: { e: 160, phi: 40 } }, { upper: { e: 55, phi: -20 }, fore: { e: 160, phi: 40 } }]
// Wie «Ermüdungstrend gegen Satzbeginn» in biomech.spec.ts: je Wiederholung mehr Rumpfneigung, weniger Tiefe.
const squatAt = (rep: number): Movement => ({
  pose: between(standing({ arms: ARMS } as Partial<Pose>), { trunk: 40 + 4 * rep, legs: [{ thigh: 100 - 6 * rep, shin: -35 }, { thigh: 100 - 6 * rep, shin: -35 }], arms: ARMS } as Pose),
  anchor: { kind: 'feet' },
})

test('Kette wie im Zähler: Merkmale erfüllen den Feedback-Vertrag, Beobachtung «Umfang kleiner» kommt an, Merkmale stehen am Satz', () => {
  const run = perform('back_squat', MOVES.back_squat, { cam: ORTHO_SIDE, n: 6, perRep: squatAt })
  expect(run.features).toHaveLength(6)
  const observations = setObservations(run.features, 'setStart')
  const input = { ...inputFromCounter(run.counter, cameraVelocityLoss(run.counter)), repFeatures: run.features, observations, families: FEATURE_FAMILIES }
  const d = detectHints(input)
  // Keine Vertragsverletzung zwischen R12.6 und R12.8.
  expect(d.issues).toEqual([])
  const rom = d.candidates.find((c) => c.id === 'obs.romReduced')
  expect(rom).toBeTruthy()
  expect(FEATURE_FAMILIES[String(rom!.params?.feature)]).toBe('rom')
  expect(d.candidates.find((c) => c.id === 'obs.romIncreased')).toBeUndefined()
  const sum = finishFeedback(input, { mode: 'live', settings: DEFAULT_SETTINGS })
  expect(sum.contractIssues).toBe(0)

  const motion = fromCounterSummary(counterSummary(run.counter), { id: 'm1', at: '2026-12-20T10:00:00.000Z', model: POSE_MODEL_LIVE, loss: cameraVelocityLoss(run.counter), adjust: 0, setup: true, features: run.features })
  const ids = (motion.feat ?? []).map((f) => f.id)
  expect(ids).toContain('knee_flex_max')
  expect(ids).toContain('trunk_incl_max')
  // Ohne Merkmale bleibt das Feld leer, nichts wird erfunden.
  const plain = fromCounterSummary(counterSummary(run.counter), { id: 'm2', at: '2026-12-20T10:00:00.000Z', model: POSE_MODEL_LIVE, loss: null, adjust: 0, setup: true })
  expect(plain.feat ?? []).toEqual([])
})

test('gleiche Wiederholungen: aus den Merkmalen kommt kein Hinweis auf kleineren oder größeren Umfang', () => {
  const run = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE, n: 6, take: { noise: 0.004, seed: 3 } })
  const observations = setObservations(run.features, 'setStart')
  const d = detectHints({ ...inputFromCounter(run.counter, cameraVelocityLoss(run.counter)), repFeatures: run.features, observations, families: FEATURE_FAMILIES })
  expect(d.issues).toEqual([])
  expect(d.candidates.filter((c) => c.id === 'obs.romReduced' || c.id === 'obs.romIncreased')).toEqual([])
})
