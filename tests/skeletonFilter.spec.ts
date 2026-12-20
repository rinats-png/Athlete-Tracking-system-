import { expect, test } from '@playwright/test'
import { DEFAULT_FILTER, FILTER_CLASS_OF, filterPoint, emptyPointFilter, LM, oneEuroStep, rms, type FilterClass, type OneEuroParams, type OneEuroState } from '../src/domain/skeleton'
import { gauss } from './skeletonSynth'

/**
 * R12.4 One-Euro-Filter (Casiez, Roussel, Vogel 2012, CHI, doi:10.1145/2207676.2208639).
 * Rein, ohne Browser. Signale in Rumpflängen; Rauschen σ = 0,03 Rumpflängen
 * ist eine ANNAHME (≈ 0,004 Bildhöhen bei einem Rumpf von 0,14 Bildhöhen),
 * kein gemessenes Rauschen der Erkennung.
 */

const SIGMA = 0.03

/** Unabhängig nachgeschrieben nach Algorithmus 1 der Arbeit (Ableitung gegen den letzten gefilterten Wert). */
function reference(p: OneEuroParams) {
  let first = true
  let xPrev = 0
  let dxPrev = 0
  let tPrev = 0
  const a = (fc: number, te: number) => 1 / (1 + 1 / (2 * Math.PI * fc) / te)
  return (t: number, x: number) => {
    if (first) {
      first = false
      xPrev = x
      tPrev = t
      return x
    }
    const te = t - tPrev
    const dx = (x - xPrev) / te
    const edx = dxPrev + a(p.dCutoffHz, te) * (dx - dxPrev)
    const fc = p.minCutoffHz + p.beta * Math.abs(edx)
    const out = xPrev + a(fc, te) * (x - xPrev)
    xPrev = out
    dxPrev = edx
    tPrev = t
    return out
  }
}

/** Fehler des gefilterten Signals gegen die Wahrheit (ohne die erste Sekunde). */
function run(p: OneEuroParams, f: (t: number) => number, opts: { fps?: number; jitter?: number; seed?: number } = {}) {
  const fps = opts.fps ?? 30
  const rnd = gauss(opts.seed ?? 9)
  const jr = gauss((opts.seed ?? 9) + 100)
  let st: OneEuroState | null = null
  let t = 0
  const err: number[] = []
  const raw: number[] = []
  for (let i = 0; i < fps * 10; i++) {
    t += (1 / fps) * (1 + (opts.jitter ?? 0) * Math.max(-0.9, Math.min(0.9, jr())))
    const truth = f(t)
    const x = truth + SIGMA * rnd()
    const r = oneEuroStep(st, t, x, p, 1)
    st = r.state
    if (t > 1) {
      err.push(r.value - truth)
      raw.push(x - truth)
    }
  }
  return { rmse: rms(err), raw: rms(raw), finite: err.every(Number.isFinite) }
}

/** Typische Bewegung je Klasse (Rumpflängen, Hz) — frei gewählte Prüfsignale. */
const MOTION: Record<'torso' | 'limb' | 'distal', (t: number) => number> = {
  torso: (t) => 0.5 * Math.sin(2 * Math.PI * 0.5 * t),
  limb: (t) => 0.8 * Math.sin(2 * Math.PI * 0.75 * t),
  distal: (t) => 1.0 * Math.sin(2 * Math.PI * 1.5 * t),
}
const REST = () => 0

test.describe('Skelett: One-Euro-Filter', () => {
  test('rechnet wie Algorithmus 1 der Arbeit', () => {
    const p = DEFAULT_FILTER.limb
    const ref = reference(p)
    const rnd = gauss(2)
    let st: OneEuroState | null = null
    for (let i = 0; i < 200; i++) {
      const t = i / 30 + (i % 3) * 0.004
      const x = Math.sin(t * 3) + 0.05 * rnd()
      const r = oneEuroStep(st, t, x, p, 1)
      st = r.state
      expect(r.value).toBeCloseTo(ref(t, x), 12)
    }
  })

  test('erster Wert unverändert; gleiche oder frühere Zeit: kein Schritt', () => {
    const p = DEFAULT_FILTER.torso
    const a = oneEuroStep(null, 1, 0.4, p)
    expect(a.value).toBe(0.4)
    const b = oneEuroStep(a.state, 1, 9, p)
    expect(b.value).toBe(0.4)
    expect(oneEuroStep(a.state, 0.5, 9, p).state).toBe(a.state)
  })

  test('Vorgaben: Zittern in Ruhe höchstens halb so groß wie das angenommene σ (Abstimmungsbedingung), jede Klasse', () => {
    const lines: string[] = []
    for (const cls of ['head', 'torso', 'limb', 'distal'] as FilterClass[]) {
      const rest = run(DEFAULT_FILTER[cls], REST)
      expect(rest.rmse).toBeLessThanOrEqual(0.5 * SIGMA)
      const m = cls === 'head' ? MOTION.torso : MOTION[cls]
      const mov = run(DEFAULT_FILTER[cls], m)
      lines.push(`${cls}: Ruhe ${rest.rmse.toFixed(4)} (roh ${rest.raw.toFixed(4)}), Bewegung ${mov.rmse.toFixed(4)} (roh ${mov.raw.toFixed(4)}) Rumpflängen`)
    }
    console.log(lines.join('\n'))
  })

  test('β senkt die Verzögerung in Bewegung (Kern des Verfahrens)', () => {
    const p = DEFAULT_FILTER.limb
    const withBeta = run(p, MOTION.limb).rmse
    const without = run({ ...p, beta: 0 }, MOTION.limb).rmse
    expect(without / withBeta).toBeGreaterThan(2)
  })

  test('Gliedmaßen-Vorgabe folgt schneller Bewegung besser als die Rumpf-Vorgabe', () => {
    expect(run(DEFAULT_FILTER.distal, MOTION.distal).rmse).toBeLessThan(run(DEFAULT_FILTER.torso, MOTION.distal).rmse)
  })

  test('schwankender Bildabstand (±30 %) und niedrige Bildrate (12 B/s) bleiben endlich und ruhig', () => {
    const v = run(DEFAULT_FILTER.limb, REST, { jitter: 0.3 })
    expect(v.finite).toBe(true)
    expect(v.rmse).toBeLessThanOrEqual(0.55 * SIGMA)
    const low = run(DEFAULT_FILTER.limb, MOTION.limb, { fps: 12 })
    expect(low.finite).toBe(true)
    expect(low.rmse).toBeLessThan(0.15)
  })

  test('Maßstab: gleiche Bewegung in Rumpflängen, gleiche Wirkung bei jedem Abstand zur Kamera', () => {
    const p = DEFAULT_FILTER.limb
    const at = (scale: number) => {
      let f = emptyPointFilter()
      const out: number[] = []
      for (let i = 0; i < 90; i++) {
        const t = i / 30
        const r = filterPoint(f, t, { x: scale * MOTION.limb(t), y: 0, z: null }, p, scale)
        f = r.filter
        out.push(r.value.x / scale)
      }
      return out
    }
    const near = at(0.3)
    const far = at(0.1)
    near.forEach((v, i) => expect(v).toBeCloseTo(far[i], 9))
  })

  test('Klassen: Rumpf, Kopf, Gliedmaßen, Hände/Füße', () => {
    expect(FILTER_CLASS_OF[LM.nose]).toBe('head')
    expect(FILTER_CLASS_OF[LM.leftHip]).toBe('torso')
    expect(FILTER_CLASS_OF[LM.rightKnee]).toBe('limb')
    expect(FILTER_CLASS_OF[LM.leftElbow]).toBe('limb')
    expect(FILTER_CLASS_OF[LM.rightWrist]).toBe('distal')
    expect(FILTER_CLASS_OF[LM.leftFootIndex]).toBe('distal')
  })
})
