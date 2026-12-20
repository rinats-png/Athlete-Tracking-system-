import { expect, test } from '@playwright/test'
import { COCO17, HALPE26, KONFIDENZ_GRENZE, fremdAdapter, konfidenzZuSichtbarkeit, nachMp33 } from '../src/lib/poseAdapter'

/**
 * Modelladapter (R13.22 Punkt 4, vorbereitet, nicht verdrahtet): Konfidenz eines Fremdmodells → Sichtbarkeit
 * auf MediaPipe-Skala, Punktschema → 33 Plätze. Die App verwirft Punkte unter 0,5; die Grenze 0,3 der
 * Fremdkonfidenz muss genau dort landen (R13.21-C), ohne die Reihenfolge zu zerstören.
 */

test('Konfidenz «skaliert»: Grenze 0,3 → 0,5, reihenfolgeerhaltend, begrenzt', () => {
  expect(konfidenzZuSichtbarkeit(KONFIDENZ_GRENZE, 'skaliert')).toBeCloseTo(0.5, 12)
  expect(konfidenzZuSichtbarkeit(0.29, 'skaliert')).toBeLessThan(0.5)
  expect(konfidenzZuSichtbarkeit(0.31, 'skaliert')).toBeGreaterThan(0.5)
  expect(konfidenzZuSichtbarkeit(0.5, 'skaliert')).toBeGreaterThan(konfidenzZuSichtbarkeit(0.4, 'skaliert'))
  expect(konfidenzZuSichtbarkeit(0.9, 'skaliert')).toBe(1)
  expect(konfidenzZuSichtbarkeit(-1, 'skaliert')).toBe(0)
  expect(konfidenzZuSichtbarkeit(Number.NaN, 'skaliert')).toBe(0)
  expect(konfidenzZuSichtbarkeit(0.3, 'schwelle')).toBe(1)
  expect(konfidenzZuSichtbarkeit(0.29, 'schwelle')).toBe(0)
  expect(konfidenzZuSichtbarkeit(0.42, 'mediapipe')).toBe(0.42)
})

test('COCO-17 → 33 Plätze: nur gleichnamige Gelenke, Rest leer', () => {
  const punkte = COCO17.map((_, i) => ({ x: i / 20, y: 0.5, konfidenz: 0.6 }))
  const app = nachMp33(punkte, 'coco17', 'skaliert')!
  expect(app).toHaveLength(33)
  expect(app[25]).toEqual({ x: 13 / 20, y: 0.5, z: 0, visibility: 1, presence: 1 }) // linkes Knie = COCO 13
  expect(app[1].visibility).toBe(0) // inneres Auge: kein Gegenstück
  expect(app[29].visibility).toBe(0) // Ferse gibt es erst in Halpe-26
  expect(nachMp33(punkte.slice(1), 'coco17', 'skaliert')).toBeNull()
})

test('Halpe-26: Fersen und Großzehen belegt; Adapter ohne Person → null', () => {
  const punkte = HALPE26.map((_, i) => ({ x: 0.1, y: i / 30, konfidenz: 0.2 }))
  const app = fremdAdapter('rtmpose-m-halpe26', 'halpe26').nachApp(punkte)!
  expect(app[29].y).toBeCloseTo(24 / 30, 12) // left_heel
  expect(app[31].y).toBeCloseTo(20 / 30, 12) // left_big_toe → foot_index
  expect(app[29].visibility).toBeCloseTo(0.2 * 0.5 / 0.3, 12) // unter der Grenze → < 0,5
  expect(fremdAdapter('movenet-thunder', 'coco17').nachApp(null)).toBeNull()
})
