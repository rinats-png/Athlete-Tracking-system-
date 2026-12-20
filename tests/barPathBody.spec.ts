import { expect, test } from '@playwright/test'
import { BODY_MIN_VISIBILITY, hipY, syncBodyBar, type BodyFrame, type BodyPoint } from '../src/domain/barPathBody'
import type { BarPathResult, BarRep } from '../src/domain/barPath'

/**
 * Hantel und Körper gemeinsam über die Zeit (R12.11, Untersuchung): nur der
 * Zeitversatz der Umkehr unten, auf ein Bild genau. Gerechnete Reihen mit
 * bekanntem Versatz.
 */

const FPS = 60
const t = Array.from({ length: 4 * FPS + 1 }, (_, i) => i / FPS)
// Hantel: oben 0, eine Wiederholung von 1 s bis 3 s, tiefster Punkt bei 2,0 s (Kosinus, 0,5 m Hub).
const barY = (tt: number) => (tt >= 1 && tt <= 3 ? -0.25 * (1 - Math.cos((2 * Math.PI * (tt - 1)) / 2)) : 0)
// Hüfte im Bild (nach unten wachsend), tiefster Punkt 0,05 s nach der Hantel.
const hipImg = (tt: number) => 0.5 + (tt >= 1.05 && tt <= 3.05 ? 0.05 * (1 - Math.cos((2 * Math.PI * (tt - 1.05)) / 2)) : 0)

const points = (y: number, visibility = 0.9): BodyPoint[] => Array.from({ length: 33 }, () => ({ x: 0.5, y, visibility }))

const rep = (over: Partial<BarRep> = {}) => ({ index: 1, velocityOk: true, startS: 2.0, endS: 3.0, bottomS: 2.0, eccentricS: 1.0, ...over }) as BarRep

const result = (reps: BarRep[]): Pick<BarPathResult, 'reps' | 'series' | 'fps'> => ({
  reps,
  fps: FPS,
  series: { t, x: t.map(() => 0), y: t.map(barY), vy: t.map(() => 0), vyStd: t.map(() => 0), measured: t.map(() => true) },
})

test.describe('Hantel und Körper: Zeitbezug', () => {
  test('Hüftpunkte: Mittel der sichtbaren, unsichtbare zählen nicht', () => {
    const p = points(0.6)
    p[23] = { x: 0.5, y: 0.6, visibility: 0.9 }
    p[24] = { x: 0.5, y: 0.7, visibility: BODY_MIN_VISIBILITY - 0.1 }
    expect(hipY(p)).toBeCloseTo(0.6, 10)
    p[24] = { x: 0.5, y: 0.7, visibility: 0.9 }
    expect(hipY(p)).toBeCloseTo(0.65, 10)
    expect(hipY(null)).toBeNull()
    expect(hipY(points(0.5, 0.1))).toBeNull()
  })

  test('Versatz der Umkehr unten: Hüfte 0,05 s nach der Hantel, auf Bruchteile eines Bildes', () => {
    const body: BodyFrame[] = t.map((tt) => ({ t: tt, points: points(hipImg(tt)) }))
    const [r] = syncBodyBar(result([rep()]), body)
    expect(r.omit).toBeNull()
    expect(r.barLowS).toBeCloseTo(2.0, 3)
    expect(r.hipLowS!).toBeCloseTo(2.05, 3)
    expect(r.offsetS!).toBeCloseTo(0.05, 3)
    expect(r.resolutionS).toBeCloseTo(1 / FPS, 10)
  })

  test('Hüfte zu oft verdeckt → kein Versatz (Grund), Wiederholung ohne Messung → übersprungen', () => {
    // Die Hüfte fehlt 0,3 s um den tiefsten Punkt (länger als MAX_REP_GAP_S).
    const hidden: BodyFrame[] = t.map((tt) => ({ t: tt, points: tt > 1.9 && tt < 2.2 ? null : points(hipImg(tt)) }))
    const [r] = syncBodyBar(result([rep()]), hidden)
    expect(r.omit).toBe('hipHidden')
    expect(r.hipLowS).toBeNull()
    expect(r.offsetS).toBeNull()
    expect(syncBodyBar(result([rep({ velocityOk: false })]), hidden)).toEqual([])
  })
})
