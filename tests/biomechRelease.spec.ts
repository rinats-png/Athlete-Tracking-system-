import { expect, test } from '@playwright/test'
import { CAMERA_EXERCISES } from '../src/data/cameraExercises'
import { BIOMECH_FEATURES, FEATURE_RELEASES, featureRelease, featureStatus, featuresForRule, pushBiomechFrame, repContext, repFeaturesFor, startBiomech, type RepFeatures } from '../src/domain/biomech'
import { handFootMax, horizontalPath, nearSideScale } from '../src/domain/biomech/compute'
import { extremeOf, maxQuantile95, NOISE_K } from '../src/domain/biomech/measure'
import { perform, SIDE, valueOf, type BodyName, type Cam, type Run, type Truth } from './biomechSynth'

/**
 * R12.19i: biomechanische Messabweichungen — Freigabe je Merkmal und Übung,
 * Zerlegung des Perspektivfehlers, Vergleich der Verfahren an identischen
 * Bewegungen und flache Extreme.
 *
 * KEINE MESSDATEN: künstliche Figur (`tests/biomechSynth.ts`), Stufe 3.
 * Doku mit allen Zahlen: docs/r12/biomechanik.md § 8.
 */

const BODIES: BodyName[] = ['mittel', 'langbeinig', 'kompakt']
const HINGES = [
  { rule: 'deadlift', move: 'deadlift' },
  { rule: 'hip_hinge', move: 'rdl' },
]

/** Wahrheit einer Wiederholung (Bilder von startT bis endT). */
function truthOf(run: Run, i: number, agg: 'max' | 'range', f: (t: Truth) => number): number {
  const rep = run.reps[i]
  const xs = run.frames.filter((x) => x.t >= rep.startT - 1e-9 && x.t <= rep.endT + 1e-9).map((x) => f(x.truth))
  return agg === 'max' ? Math.max(...xs) : Math.max(...xs) - Math.min(...xs)
}

const HF = (t: Truth) => t.handFoot[0]
const WX = (t: Truth) => t.wristX[0]

interface Probe {
  /** Abweichung in Prozent der Wahrheit (neu, mit Bezugsebene). */
  pct: number
  /** Dasselbe mit dem Maßstab der Körpermitte (vor R12.19i). */
  pctOld: number
  /** |Abweichung| ≤ u (mit Rundung auf die Stelle des Werts). */
  inU: boolean
  inUOld: boolean
}

/** Merkmal je mittlerer Wiederholung messen, neu (Bezugsebene) und alt (Mitte), gegen die Wahrheit. */
function probe(rule: string, move: string, id: 'hand_foot_x_max' | 'bar_path_x', o: { cam: Cam; body: BodyName; seed?: number; noise?: number; skipMissing?: boolean }): Probe[] {
  const run = perform(rule, move, { cam: o.cam, body: o.body, take: { seed: o.seed ?? 7, ...(o.noise != null ? { noise: o.noise } : {}) } })
  let st = startBiomech(rule)
  for (const f of run.frames) st = pushBiomechFrame(st, f.t, f.lm, null, o.cam.aspect)
  const out: Probe[] = []
  for (let i = 1; i < run.reps.length - 1; i++) {
    const v = valueOf(run.features[i], id)
    if (!v && o.skipMissing) continue
    expect(v, `${rule} ${id} fehlt`).toBeDefined()
    if (!v) continue
    const ctx = repContext(st, run.reps[i])
    const near = nearSideScale(ctx, 'L') as number
    const mid = ctx.scale as number
    const r = id === 'bar_path_x' ? horizontalPath(ctx, 'wrist', true) : handFootMax(ctx)
    expect(typeof r).not.toBe('string')
    const raw = typeof r === 'string' ? NaN : r[0].value
    const old = (raw * near) / mid
    const truth = truthOf(run, i, id === 'bar_path_x' ? 'range' : 'max', id === 'bar_path_x' ? WX : HF)
    out.push({ pct: ((v.value - truth) / truth) * 100, pctOld: ((old - truth) / truth) * 100, inU: Math.abs(v.value - truth) <= v.u + 0.0005, inUOld: Math.abs(old - truth) <= v.u + 0.0005 })
  }
  return out
}

const at = (d: number, extra: Partial<Cam> = {}): Cam => ({ ...SIDE, distance: d, ...extra })

// --- Domänenregel ------------------------------------------------------------------------------

test.describe('Freigabe je Merkmal und Übung (Domänenregel)', () => {
  test('Handabstand: nur Prüfmodus bei Kreuzheben, Hüftscharnier, KB-Schwung; Hantelweg eingeschränkt; sonst verlässlich', () => {
    for (const r of ['deadlift', 'hip_hinge', 'kettlebell_swing']) expect(featureStatus('hand_foot_x_max', r)).toBe('nurPruefmodus')
    for (const r of ['deadlift', 'hip_hinge']) expect(featureStatus('bar_path_x', r)).toBe('eingeschraenkt')
    expect(featureStatus('bar_path_x', 'bench_press')).toBe('verlaesslich')
    expect(featureStatus('knee_flex_max', 'deadlift')).toBe('verlaesslich')
    // Abgeleitete Werte folgen dem Grundmerkmal.
    expect(featureStatus('hand_foot_x_max.cal', 'deadlift')).toBe('nurPruefmodus')
  })

  test('jede Freigabe nennt ein Merkmal der Übung, Abweichung, Ursachen und Bedingungen', () => {
    for (const r of FEATURE_RELEASES) {
      expect(CAMERA_EXERCISES.some((x) => x.id === r.ruleId), r.ruleId).toBeTruthy()
      expect(featuresForRule(r.ruleId).some((f) => f.id === r.featureId), `${r.ruleId}:${r.featureId}`).toBeTruthy()
      expect(r.causes.length).toBeGreaterThan(0)
      expect(r.conditions.synthetic).toBe(true)
      expect(Number.isFinite(r.maxDeviationPct) && Number.isFinite(r.deviationAt4mPct)).toBeTruthy()
    }
    expect(BIOMECH_FEATURES.some((f) => f.id === 'hand_foot_x_max')).toBeTruthy()
  })

  test('Nutzeransicht ohne «nur Prüfmodus»; Prüfmodus mit allem; gespeichert bleibt alles', () => {
    const list: RepFeatures[] = [
      {
        rep: 1,
        features: [
          { id: 'hand_foot_x_max', value: 0.2, unit: 'rel', u: 0.01, quality: 0.9, side: 'L' },
          { id: 'bar_path_x', value: 0.3, unit: 'rel', u: 0.01, quality: 0.9, side: 'L' },
          { id: 'knee_flex_max', value: 80, unit: 'deg', u: 1, quality: 0.9, side: 'L' },
        ],
        unavailable: [{ id: 'hand_foot_x_max.cal', reason: 'calibration' }],
      },
    ]
    const user = repFeaturesFor(list, 'deadlift', 'nutzer')
    expect(user[0].features.map((f) => f.id)).toEqual(['bar_path_x', 'knee_flex_max'])
    expect(user[0].unavailable).toEqual([])
    const check = repFeaturesFor(list, 'deadlift', 'pruefmodus')
    expect(check[0].features.map((f) => f.id)).toEqual(['hand_foot_x_max', 'bar_path_x', 'knee_flex_max'])
    // Eingang unverändert (gespeichert wird alles).
    expect(list[0].features).toHaveLength(3)
    // Andere Übung: kein Eintrag, nichts entfernt.
    expect(repFeaturesFor(list, 'back_squat', 'nutzer')[0].features).toHaveLength(3)
  })
})

// --- Zerlegung (a) -----------------------------------------------------------------------------

test.describe('Zerlegung: Lagen aus Punkten verschiedener Tiefe (Kamera seitlich, Hüfthöhe)', () => {
  test('Perspektive = Ebene der kameranahen Seite + Tiefenunterschied Hand ↔ Fuß; parallel kein Anteil', () => {
    // Ohne Rauschen, Körperbau mittel, 4 m; gemessen mit dem Maßstab der Körpermitte (vor R12.19i). Ebene: Hand in die Tiefe des Knöchels gelegt (nur gemeinsame Vergrößerung).
    const handAtAnkle: Cam['depthOf'] = (n, j) => (n.startsWith('wrist') || n.startsWith('elbow') ? j[`ankle${n.slice(-1)}` as 'ankle0'].z : j[n].z)
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
    const err = (cam: Cam, rule: string, move: string, id: 'hand_foot_x_max' | 'bar_path_x') => mean(probe(rule, move, id, { cam, body: 'mittel', noise: 0 }).map((p) => p.pctOld))
    const rows: string[] = []
    for (const c of [...HINGES, { rule: 'kettlebell_swing', move: 'kettlebell_swing' }]) {
      const id = 'hand_foot_x_max' as const
      const ortho = err({ ...at(Infinity) }, c.rule, c.move, id)
      const plane = err({ ...at(4), depthOf: handAtAnkle }, c.rule, c.move, id)
      const full = err(at(4), c.rule, c.move, id)
      rows.push(`${c.rule} ${id}: Schätzer ${ortho.toFixed(1)} %, Ebene ${(plane - ortho).toFixed(1)} %, Tiefenunterschied ${(full - plane).toFixed(1)} %, gesamt ${full.toFixed(1)} %`)
      // Ebene: Knöchel 0,1 m näher als die Körpermitte → 4 / 3,9 − 1 = 2,6 % (abzüglich Rundung und Glättung).
      expect(plane - ortho).toBeGreaterThan(1.5)
      expect(plane - ortho).toBeLessThan(3.5)
      expect(full - plane).toBeGreaterThan(0)
      expect(Math.abs(ortho)).toBeLessThan(2.5)
    }
    console.log(rows.join('\n'))
  })
})

// --- Verfahrensvergleich (a) -------------------------------------------------------------------

test.describe('Verfahren an identischen Bewegungen: Bezugsebene der kameranahen Seite', () => {
  test('Hantelweg (Kreuzheben, Hüftscharnier): neu in u bei 2,5–6 m, längs versetzt, 20° schräg — alt nicht', () => {
    const cams: [string, Cam][] = [
      ['2,5 m', at(2.5)],
      ['4 m', at(4)],
      ['6 m', at(6)],
      ['4 m, 0,6 m vor', at(4, { axisX: 0.6 })],
      ['4 m, 0,6 m hinter', at(4, { axisX: -0.6 })],
      ['4 m, 20°', at(4, { yaw: 20 })],
      ['4 m, −20°', at(4, { yaw: -20 })],
    ]
    let n = 0
    let inNew = 0
    let inOld = 0
    for (const c of HINGES)
      for (const [label, cam] of cams)
        for (const body of BODIES)
          for (const p of probe(c.rule, c.move, 'bar_path_x', { cam, body })) {
            n++
            if (p.inU) inNew++
            if (p.inUOld) inOld++
            expect(p.inU, `${c.rule} ${label} ${body}: ${p.pct.toFixed(1)} %`).toBeTruthy()
          }
    console.log(`bar_path_x: neu ${inNew}/${n} in u, alt ${inOld}/${n}`)
    expect(inOld).toBeLessThan(n)
  })

  test('Hantelweg: Kamera deutlich über oder unter der Hüfte — Grund für «eingeschränkt»', () => {
    let n = 0
    let out = 0
    for (const c of HINGES)
      for (const height of [0.5, 1.6])
        for (const body of BODIES)
          for (const p of probe(c.rule, c.move, 'bar_path_x', { cam: at(4, { height }), body })) {
            n++
            if (!p.inU) out++
            // Abweichung bleibt klein (Tabelle: bis −4 %), auch wo sie u übersteigt.
            expect(Math.abs(p.pct)).toBeLessThan(5)
          }
    console.log(`bar_path_x Kamerahöhe 0,5/1,6 m: ${out}/${n} außerhalb u`)
  })

  test('Handabstand: neu bei 4 m seitlich in u für Kreuzheben und Hüftscharnier, aber nicht robust — bleibt «nur Prüfmodus»', () => {
    for (const c of HINGES) {
      const ps = BODIES.flatMap((body) => probe(c.rule, c.move, 'hand_foot_x_max', { cam: at(4), body }))
      for (const p of ps) expect(p.inU, `${c.rule} ${p.pct.toFixed(1)} %`).toBeTruthy()
      const meanAbs = (f: (p: Probe) => number) => ps.reduce((a, p) => a + Math.abs(f(p)), 0) / ps.length
      expect(meanAbs((p) => p.pct)).toBeLessThan(meanAbs((p) => p.pctOld))
      expect(ps.filter((p) => p.inUOld).length).toBeLessThan(ps.length)
    }
    // Kreuzheben 20° schräg: seitlicher Versatz Hand ↔ Fuß erscheint als Abstand nach vorn.
    const yawed = probe('deadlift', 'deadlift', 'hand_foot_x_max', { cam: at(4, { yaw: 20 }), body: 'mittel' })
    expect(yawed.some((p) => !p.inU)).toBeTruthy()
    // KB-Schwung: die Hände gehen seitlich aus der Körperebene; auch neu außerhalb u.
    const kb = probe('kettlebell_swing', 'kettlebell_swing', 'hand_foot_x_max', { cam: at(4), body: 'mittel' })
    expect(kb.every((p) => !p.inU)).toBeTruthy()
    expect(kb.every((p) => p.pct < p.pctOld)).toBeTruthy()
  })

  test('Tabelle der Freigaben passt zur Messung (4 m und größte Abweichung über die Aufstellungen)', () => {
    const cams: Cam[] = [at(2.5), at(4), at(6), at(4, { axisX: 0.6 }), at(4, { axisX: -0.6 }), at(4, { yaw: 20 }), at(4, { yaw: -20 }), at(4, { height: 0.5 }), at(4, { height: 1.6 })]
    const rows = FEATURE_RELEASES.map((r) => {
      const move = r.ruleId === 'hip_hinge' ? 'rdl' : r.ruleId
      const id = r.featureId as 'hand_foot_x_max' | 'bar_path_x'
      const at4 = probe(r.ruleId, move, id, { cam: at(4), body: 'mittel' })
      const mean4 = at4.reduce((a, p) => a + p.pct, 0) / at4.length
      let worst = 0
      for (const cam of cams) for (const body of BODIES) for (const p of probe(r.ruleId, move, id, { cam, body, skipMissing: true })) if (Math.abs(p.pct) > Math.abs(worst)) worst = p.pct
      console.log(`${r.ruleId}:${r.featureId} bei 4 m ${mean4.toFixed(1)} %, größte ${worst.toFixed(1)} %`)
      return { r, mean4, worst }
    })
    for (const { r, mean4, worst } of rows) {
      expect(Math.abs(mean4 - r.deviationAt4mPct), `${r.ruleId}:${r.featureId} bei 4 m ${mean4.toFixed(1)} %`).toBeLessThanOrEqual(1.5)
      expect(Math.abs(worst - r.maxDeviationPct), `${r.ruleId}:${r.featureId} größte ${worst.toFixed(1)} %`).toBeLessThanOrEqual(3)
      expect(featureRelease(r.featureId, r.ruleId)).toBe(r)
    }
  })
})

// --- Flache Extreme (b) ------------------------------------------------------------------------

test.describe('Flache Extreme: Extremwertschätzer und Rand der Wiederholung', () => {
  test('Quantil des Maximums: m = 1 → 1,645; ab etwa 8 unabhängigen Bildern über dem Faktor 2,5', () => {
    expect(maxQuantile95(1)).toBeCloseTo(1.645, 2)
    expect(maxQuantile95(7)).toBeLessThan(NOISE_K)
    expect(maxQuantile95(9)).toBeGreaterThan(NOISE_K)
    expect(maxQuantile95(20)).toBeCloseTo(2.8, 1)
  })

  test('flacher Abschnitt mit Rauschen: kein Rohmaximum, sondern Mittel der ununterscheidbaren Bilder', () => {
    // 60 Bilder, Wahrheit überall 10, Rauschen deterministisch ±0,3.
    const y = Array.from({ length: 60 }, (_, i) => 10 + 0.3 * Math.sin(i * 2.3) * Math.cos(i * 0.7))
    const s = { t: y.map((_, i) => i / 30), y }
    const e = extremeOf(s, 'max')
    expect(e).not.toBeNull()
    const rawMax = Math.max(...y)
    expect((e?.value ?? 0) - 10).toBeLessThan(rawMax - 10)
    expect(Math.abs((e?.value ?? 0) - 10)).toBeLessThanOrEqual(e?.uNoise ?? 0)
  })

  test('Spitze ohne Rauschen: Extrem bleibt das Extrem', () => {
    const y = Array.from({ length: 40 }, (_, i) => 50 - (i - 20) ** 2 / 4)
    const e = extremeOf({ t: y.map((_, i) => i / 30), y }, 'max')
    expect(e?.value).toBeCloseTo(50, 6)
  })

  test('Extrem am ersten Bild: Rauschanteil σ/√2 (Mittel aus zwei Bildern), nicht σ/√3', () => {
    // Fallende Folge mit Rauschen: Maximum am Rand.
    const y = Array.from({ length: 30 }, (_, i) => 40 - i + (i % 2 ? 0.2 : -0.2))
    const e = extremeOf({ t: y.map((_, i) => i / 30), y }, 'max')
    expect(e?.index).toBe(0)
    expect(e?.uNoise).toBeCloseTo((NOISE_K * (e?.sigma ?? 0)) / Math.SQRT2, 9)
  })

  test('die fünf Winkel aus R12.R (Liegestütz, Rudern) ohne Zuschlag in u', () => {
    const ORTHO: Cam = { ...SIDE, distance: Infinity }
    const rnd = 0.05
    const push = perform('push_up', 'push_up', { cam: ORTHO, n: 4 })
    for (let i = 1; i < push.reps.length - 1; i++) {
      const rep = push.reps[i]
      const fr = push.frames.filter((x) => x.t >= rep.startT - 1e-9 && x.t <= rep.endT + 1e-9)
      const ef = valueOf(push.features[i], 'elbow_flex_min')
      const bl = valueOf(push.features[i], 'body_line')
      const tEf = Math.min(...fr.map((x) => x.truth.elbowFlex[0]))
      const tBl = fr.map((x) => x.truth.bodyLine).reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0)
      expect(Math.abs((ef?.value ?? NaN) - tEf), `elbow_flex_min Wdh ${i + 1}: ${ef?.value} ± ${ef?.u}`).toBeLessThanOrEqual((ef?.u ?? 0) + rnd)
      expect(Math.abs((bl?.value ?? NaN) - tBl), `body_line Wdh ${i + 1}: ${bl?.value} ± ${bl?.u}`).toBeLessThanOrEqual((bl?.u ?? 0) + rnd)
    }
  })

  test('über 9 Aufnahmen (3 Körperbauten × 3 Zufallsfolgen): Werte außerhalb u nur so oft, wie ein 95-%-Band erlaubt', () => {
    // Formeln mit paralleler Kamera wie `biomech.spec.ts`, ohne den Zuschlag von 0,4°; nur Rundung.
    const checks: { rule: string; move: string; id: string; agg: 'max' | 'min' | 'range' | 'absMax'; f: (t: Truth) => number }[] = [
      { rule: 'push_up', move: 'push_up', id: 'elbow_flex_min', agg: 'min', f: (t) => t.elbowFlex[0] },
      { rule: 'push_up', move: 'push_up', id: 'elbow_flex_max', agg: 'max', f: (t) => t.elbowFlex[0] },
      { rule: 'push_up', move: 'push_up', id: 'body_line', agg: 'absMax', f: (t) => t.bodyLine },
      { rule: 'push_up', move: 'push_up', id: 'shoulder_swing', agg: 'range', f: (t) => t.shoulder[0] },
      { rule: 'bent_over_row', move: 'bent_over_row', id: 'trunk_incl_max', agg: 'max', f: (t) => t.trunkIncl },
      { rule: 'bent_over_row', move: 'bent_over_row', id: 'trunk_swing', agg: 'range', f: (t) => t.trunkIncl },
      { rule: 'bent_over_row', move: 'bent_over_row', id: 'elbow_flex_max', agg: 'max', f: (t) => t.elbowFlex[0] },
      { rule: 'biceps_curl', move: 'biceps_curl', id: 'trunk_swing', agg: 'range', f: (t) => t.trunkIncl },
      { rule: 'biceps_curl', move: 'biceps_curl', id: 'elbow_flex_min', agg: 'min', f: (t) => t.elbowFlex[0] },
      { rule: 'seated_cable_row', move: 'seated_cable_row', id: 'trunk_swing', agg: 'range', f: (t) => t.trunkIncl },
      { rule: 'back_squat', move: 'back_squat', id: 'knee_flex_max', agg: 'max', f: (t) => t.kneeFlex[0] },
      { rule: 'back_squat', move: 'back_squat', id: 'trunk_incl_max', agg: 'max', f: (t) => t.trunkIncl },
    ]
    const ORTHO: Cam = { ...SIDE, distance: Infinity }
    let n = 0
    let out = 0
    const where: string[] = []
    for (const seed of [7, 11, 13])
      for (const body of BODIES)
        for (const rule of [...new Set(checks.map((c) => c.rule))]) {
          const run = perform(rule, checks.find((c) => c.rule === rule)?.move as string, { cam: ORTHO, n: 4, body, take: { seed } })
          for (let i = 1; i < run.reps.length - 1; i++) {
            const rep = run.reps[i]
            const fr = run.frames.filter((x) => x.t >= rep.startT - 1e-9 && x.t <= rep.endT + 1e-9).map((x) => x.truth)
            for (const c of checks.filter((x) => x.rule === rule)) {
              const v = valueOf(run.features[i], c.id)
              expect(v, `${rule} ${c.id}`).toBeDefined()
              if (!v) continue
              const xs = fr.map(c.f)
              const truth = c.agg === 'max' ? Math.max(...xs) : c.agg === 'min' ? Math.min(...xs) : c.agg === 'range' ? Math.max(...xs) - Math.min(...xs) : xs.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0)
              n++
              if (Math.abs(v.value - truth) > v.u + 0.05) {
                out++
                where.push(`${rule}/${c.id} ${body} s${seed} Wdh ${i + 1}: ${v.value} ± ${v.u}, Wahrheit ${truth.toFixed(2)}`)
              }
            }
          }
        }
    console.log(`flache Extreme: ${out}/${n} außerhalb u\n${where.join('\n')}`)
    // u ist ein Band von etwa 95 %: einzelne Werte dürfen außerhalb liegen, aber nicht häufiger als 5 %.
    // Vorher (R12.R) lagen in dieser Auswahl Liegestütz-Ellbogen und Körperlinie regelmäßig außerhalb (Rand, flache Extreme).
    expect(out / n).toBeLessThanOrEqual(0.05)
    expect(where.filter((w) => w.startsWith('push_up/elbow_flex_min') || w.startsWith('push_up/body_line'))).toEqual([])
  })
})
