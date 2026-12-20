import { expect, test } from '@playwright/test'
import { inclinationFromVertical3, jointAngle3, measureJointAngle, quantile, recommendedMethod, trunkInclination, type AngleMethod, type JointId } from '../src/domain/skeleton'
import { BODY_A, buildBody, curlPose, cycle, gauss, NO_NOISE, PHONE_PORTRAIT, render, squatPose, STAND_TARGET, type Noise, type Pose, type V3 } from './skeletonSynth'

/**
 * R12.4 — Systematischer Vergleich 2D gegen 3D (Bild-z, Weltkoordinaten)
 * an synthetischen Daten mit bekannten Wahrheitswerten. Rein, ohne Browser.
 *
 * Die Wahrheit ist der 3D-Winkel der Testpuppe. Gemessen wird wie die App:
 * `image2d` (Bildwinkel, isotrop), `image3d` (Bild + geschätztes z),
 * `world3d` (Weltkoordinaten). Die Fehlerannahmen (Rauschen, Tiefenstauchung)
 * sind frei gewählt — sie zeigen, WOVON das Ergebnis abhängt, nicht wie gut
 * MediaPipe tatsächlich ist (Entwicklungsstufe 3).
 *
 * Prüfkamera: Hochformat 1080×1920, 65° senkrechter Bildwinkel, 2,8 m
 * Abstand, waagerecht auf Hüfthöhe der stehenden Figur, fest (folgt der
 * Person nicht). 120 Bilder (4 s, 30 B/s, zwei Wiederholungen) je Fall.
 *
 * Ausgabe: eine Tabelle im Prüfprotokoll (für docs/r12/kamera-architektur.md).
 */

const VIEWS = [
  { name: 'Seite (90°)', deg: 90 },
  { name: 'Schräg (60°)', deg: 60 },
  { name: 'Schräg (45°)', deg: 45 },
  { name: 'Schräg (30°)', deg: 30 },
  { name: 'Vorn (0°)', deg: 0 },
] as const

/**
 * Fehlerannahmen (frei gewählt, nicht gemessen). Maßstab der Prüfkamera:
 * die Person ist rund eine halbe Bildhöhe groß, 1 cm ≈ 0,0028 Bildhöhen.
 * - Bild x/y σ = 0,004 Bildhöhen (≈ 7,7 px bei 1920 px, ≈ 1,4 cm)
 * - Tiefe σ = 3 cm in beiden 3D-Wegen (Bild-z 0,0085 Bildhöhen, Welt-z 0,03 m),
 *   Welt x/y σ = 1,5 cm
 * - Tiefenstauchung: Tiefe relativ zur Hüftmitte × 0,7 bzw. × 0,5
 */
const N = { image: 0.004, imageZ: 0.0085, world: 0.015, worldZ: 0.03 }
const NOISE: Record<string, Noise> = {
  ideal: NO_NOISE,
  rauschen: { ...N, depthScale: 1 },
  'tiefe×0,7': { ...N, depthScale: 0.7 },
  'tiefe×0,5': { ...N, depthScale: 0.5 },
}

const METHODS: AngleMethod[] = ['image2d', 'image3d', 'world3d']

interface Case {
  name: string
  pose: (s: number) => Pose
  measure: 'knee' | 'hip' | 'elbow' | 'trunk'
  truth: (P: V3[]) => number
}

/** Rechte Seite: in der Seitenansicht (Kamera rechts der Person) die der Kamera zugewandte. */
const IDX: Record<Exclude<Case['measure'], 'trunk'>, [number, number, number]> = { knee: [24, 26, 28], hip: [12, 24, 26], elbow: [12, 14, 16] }
const truthJoint = (j: keyof typeof IDX) => (P: V3[]) => jointAngle3(P[IDX[j][0]], P[IDX[j][1]], P[IDX[j][2]]) as number
const truthTrunk = (P: V3[]) => {
  const hm = { x: (P[23].x + P[24].x) / 2, y: (P[23].y + P[24].y) / 2, z: (P[23].z + P[24].z) / 2 }
  const sm = { x: (P[11].x + P[12].x) / 2, y: (P[11].y + P[12].y) / 2, z: (P[11].z + P[12].z) / 2 }
  return inclinationFromVertical3({ x: sm.x - hm.x, y: sm.y - hm.y, z: sm.z - hm.z }, { x: 0, y: 1, z: 0 }) as number
}

const CASES: Case[] = [
  { name: 'Kniebeuge · Knie', pose: squatPose, measure: 'knee', truth: truthJoint('knee') },
  { name: 'Kniebeuge · Hüfte', pose: squatPose, measure: 'hip', truth: truthJoint('hip') },
  { name: 'Kniebeuge · Rumpfneigung', pose: squatPose, measure: 'trunk', truth: truthTrunk },
  { name: 'Curl · Ellbogen', pose: curlPose, measure: 'elbow', truth: truthJoint('elbow') },
]

interface Stat {
  mae: number
  max: number
  p95: number
  bias: number
  n: number
  missing: number
}

function run(c: Case, viewDeg: number, noise: Noise, method: AngleMethod): Stat {
  const rnd = gauss(4)
  const cam = { ...PHONE_PORTRAIT, viewDeg }
  const errs: number[] = []
  let missing = 0
  for (let i = 0; i < 120; i++) {
    const t = i / 30
    const P = buildBody(BODY_A, c.pose(cycle(t, 2)))
    const { frame } = render(P, cam, t, noise, rnd, {}, STAND_TARGET)
    const m = c.measure === 'trunk' ? trunkInclination(frame, method) : measureJointAngle(frame, c.measure as JointId, 'right', method)
    if (!m) {
      missing++
      continue
    }
    errs.push(m.deg - c.truth(P))
  }
  const abs = errs.map(Math.abs)
  return { mae: abs.reduce((s, e) => s + e, 0) / abs.length, max: Math.max(...abs), p95: quantile(abs, 0.95), bias: errs.reduce((s, e) => s + e, 0) / errs.length, n: errs.length, missing }
}

const fmt = (x: number) => x.toFixed(1).replace('.', ',')

test.describe('Skelettmodul: Vergleich 2D/3D (synthetisch)', () => {
  const results = new Map<string, Stat>()
  const key = (c: string, v: number, n: string, m: string) => `${c}|${v}|${n}|${m}`

  test.beforeAll(() => {
    for (const c of CASES) for (const v of VIEWS) for (const n of Object.keys(NOISE)) for (const m of METHODS) results.set(key(c.name, v.deg, n, m), run(c, v.deg, NOISE[n], m))
  })

  test('Tabelle ins Protokoll (mittlerer |Fehler| / 95. Perzentil |Fehler| (mittlerer Fehler) in Grad)', () => {
    const lines: string[] = []
    for (const c of CASES) {
      lines.push(`\n### ${c.name}\n`)
      lines.push(`| Ansicht | Fehlerannahme | Bild 2D | Bild 3D (z geschätzt) | Welt 3D (geschätzt) |`)
      lines.push('|---|---|---|---|---|')
      for (const v of VIEWS) {
        for (const n of Object.keys(NOISE)) {
          const cells = METHODS.map((m) => {
            const r = results.get(key(c.name, v.deg, n, m)) as Stat
            return `${fmt(r.mae)} / ${fmt(r.p95)} (${r.bias >= 0 ? '+' : '−'}${fmt(Math.abs(r.bias))})`
          })
          lines.push(`| ${v.name} | ${n} | ${cells.join(' | ')} |`)
        }
      }
    }
    console.log(lines.join('\n'))
    // Jeder Fall liefert in jedem Bild einen Wert (alle Punkte sichtbar).
    for (const r of results.values()) expect(r.missing).toBe(0)
  })

  test('ohne Fehler ist der 3D-Winkel exakt (Prüfung der Rechnung, nicht des Modells)', () => {
    // Auch die Rumpfneigung: die Prüfkamera steht waagerecht, ihre Achsen sind die Lotrechte.
    for (const c of CASES) for (const v of VIEWS) expect(results.get(key(c.name, v.deg, 'ideal', 'world3d'))!.max).toBeLessThan(0.01)
  })

  test('Neigung gegen die Senkrechte erbt die Lage der Kamera, Gelenkwinkel nicht', () => {
    // Telefon um 10° um die Blickachse gedreht, Seitenansicht, ohne Rauschen.
    const P = buildBody(BODY_A, squatPose(0.6))
    const upright = render(P, PHONE_PORTRAIT, 0, NO_NOISE, gauss(1), {}, STAND_TARGET).frame
    const rolled = render(P, { ...PHONE_PORTRAIT, rollDeg: 10 }, 0, NO_NOISE, gauss(1), {}, STAND_TARGET).frame
    const truth = truthTrunk(P)
    const tiltErr = Math.abs(trunkInclination(rolled, 'image2d')!.deg - truth)
    expect(Math.abs(trunkInclination(upright, 'image2d')!.deg - truth)).toBeLessThan(1)
    expect(tiltErr).toBeGreaterThan(8)
    expect(Math.abs(trunkInclination(rolled, 'world3d')!.deg - truth)).toBeGreaterThan(8)
    // Der Kniewinkel bleibt (Drehung in der Bildebene ändert keinen Winkel zwischen zwei Segmenten).
    const k0 = measureJointAngle(upright, 'knee', 'right', 'image2d')!.deg
    const k1 = measureJointAngle(rolled, 'knee', 'right', 'image2d')!.deg
    expect(Math.abs(k0 - k1)).toBeLessThan(0.5)
    console.log(`Rumpfneigung bei 10° gedrehtem Telefon: Fehler 2D ${fmt(tiltErr)}°, Welt ${fmt(Math.abs(trunkInclination(rolled, 'world3d')!.deg - truth))}°; Kniewinkel-Änderung ${fmt(Math.abs(k0 - k1))}°`)
  })

  test('Seitenansicht: Bildwinkel für Beugen/Strecken nahe an der Wahrheit (nur Perspektive)', () => {
    for (const c of CASES) {
      if (c.measure === 'trunk') continue
      expect(results.get(key(c.name, 90, 'ideal', 'image2d'))!.mae).toBeLessThan(3)
    }
  })

  test('Frontansicht: der Bildwinkel der Kniebeuge ist kein Gelenkwinkel', () => {
    const knee = results.get(key('Kniebeuge · Knie', 0, 'ideal', 'image2d'))!
    const hip = results.get(key('Kniebeuge · Hüfte', 0, 'ideal', 'image2d'))!
    expect(knee.mae).toBeGreaterThan(20)
    expect(hip.mae).toBeGreaterThan(20)
  })

  test('Tiefenstauchung verschlechtert den 3D-Winkel in der Frontansicht', () => {
    const a = results.get(key('Kniebeuge · Knie', 0, 'rauschen', 'world3d'))!
    const b = results.get(key('Kniebeuge · Knie', 0, 'tiefe×0,5', 'world3d'))!
    expect(b.mae).toBeGreaterThan(a.mae)
  })

  test('Empfehlung folgt dem Vergleich', () => {
    expect(recommendedMethod('side', false)).toBe('image2d')
    expect(recommendedMethod('front', false)).toBeNull()
    expect(recommendedMethod('oblique', true)).toBe('world3d')
  })
})
