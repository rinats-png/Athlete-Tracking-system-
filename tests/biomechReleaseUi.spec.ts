import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'

/**
 * R12.19i: Im Prüfmodus stehen die Bewegungsmerkmale eines Durchgangs mit
 * ihrem Freigabestatus. Handabstand beim Kreuzheben ist «nur Prüfmodus» und
 * trägt die gemessene Abweichung, die Bedingungen und die Ursachen; der
 * Hantelweg ist «eingeschränkt»; ein freigegebenes Merkmal steht ohne
 * Kennzeichnung. Dass die Nutzeransicht diese Werte nicht bekommt, prüft
 * `biomechRelease.spec.ts` (Domänenregel `repFeaturesFor`, die der Zähler
 * ohne Prüfmodus anwendet).
 */
const run = {
  id: 'run-r1219i',
  startedAt: '2026-12-01T10:00:00.000Z',
  origin: 'real',
  appVersion: 'test',
  build: { trainingPlan: 'preview' },
  exercise: { ruleId: 'deadlift', exerciseId: 'CAM_deadlift', name: 'Kreuzheben', view: 'side' },
  protocol: { targetReps: 5, light: null, distanceM: 4, note: '' },
  reference: { method: 'manual', reps: 5 },
  result: { status: 'completed', abortStage: null, autoReps: 5, shownReps: 5, countError: 0 },
  device: null,
  camera: null,
  pipeline: { pose: null, loop: null, timeBase: null, worker: false, throttled: false },
  telemetry: {
    frames: 300, durationS: 10, inferenceFps: 30, cameraFps: 30, droppedFrames: 0, droppedShare: 0,
    procMs: null, latencyMs: null, intervalMs: null, poseShare: 1, trackedShare: 1,
    trackingLosses: 0, longTrackingLosses: 0, lostS: 0, joints: {}, meanVisibility: 0.9,
    setupS: 3, countingS: 10, setupPassed: true, startedAnyway: false, lastStage: 'counting',
    reps: [], adjust: 0, adjustTaps: 0, autoReps: 5, errors: [], detectErrors: 0, skippedFrames: 0,
    quality: { samples: 10, brightnessMedian: 120, warnings: {} },
  },
  raw: null,
  energy: null,
  features: [
    { id: 'bar_path_x', unit: 'rel', n: 5, m: 0.04, sd: 0.01, u: 0.02, q: 0.9 },
    { id: 'hand_foot_x_max', unit: 'rel', side: 'L', n: 5, m: 0.12, sd: 0.02, u: 0.03, q: 0.9 },
    { id: 'hip_rom', unit: 'deg', n: 5, m: 80, sd: 2, u: 3, q: 0.9 },
  ],
}

test('Prüfmodus: Merkmale mit Freigabestatus, Abweichung, Bedingungen und Ursachen', async ({ page }) => {
  await openDemo(page)
  await page.evaluate((r) => localStorage.setItem('kydon.pruefmodus.v1', JSON.stringify({ version: 1, runs: [r] })), run)
  await page.goto('/profil/pruefmodus', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('devicecheck')).toBeVisible()
  const item = page.getByTestId('devicecheck-run-run-r1219i')
  await item.locator('[data-testid$="-toggle"]').click()
  const box = item.getByTestId('devicecheck-features')
  await expect(box).toContainText('Bewegungsmerkmale')

  const hf = box.getByTestId('devicecheck-feature-hand_foot_x_max.L')
  await expect(hf).toHaveAttribute('data-status', 'nurPruefmodus')
  await expect(hf).toContainText('0,12 ± 0,03 rel')
  await expect(hf.getByTestId('devicecheck-feature-flag')).toContainText('nur Prüfmodus – kein verlässlicher Messwert')
  await expect(hf.getByTestId('devicecheck-feature-flag')).toContainText('höchstens +56 %, bei 4 m −1 %')
  await expect(hf.getByTestId('devicecheck-feature-flag')).toContainText('2,5–6,0 m')
  await expect(hf.getByTestId('devicecheck-feature-flag')).toContainText('nicht an realen Aufnahmen geprüft')
  await expect(hf.getByTestId('devicecheck-feature-flag')).toContainText('Hand und Fuß unterschiedlich weit von der Kamera')

  const bp = box.getByTestId('devicecheck-feature-bar_path_x')
  await expect(bp).toHaveAttribute('data-status', 'eingeschraenkt')
  await expect(bp.getByTestId('devicecheck-feature-flag')).toContainText('eingeschränkt verlässlich')
  await expect(bp.getByTestId('devicecheck-feature-flag')).toContainText('Kamera deutlich über oder unter Hüfthöhe')

  const ok = box.getByTestId('devicecheck-feature-hip_rom')
  await expect(ok).toHaveAttribute('data-status', 'verlaesslich')
  await expect(ok.getByTestId('devicecheck-feature-flag')).toHaveCount(0)
})
