import { expect, test } from '@playwright/test'
import { dist2, LM, measureJointAngle, rms, startTracker, stepTracker, swapGroups, toIso2, type ImagePoint, type SkeletonFrame, type TrackedFrame, type TrackerEvent, type TrackerState } from '../src/domain/skeleton'
import { BODY_A, BODY_B, buildBody, cycle, gauss, NO_NOISE, PHONE_PORTRAIT, render, runPose, squatPose, STAND, STAND_TARGET, type Body, type Camera, type Noise, type Pose, type V3 } from './skeletonSynth'

/**
 * R12.4 Tracker: zeitliche Stabilisierung, Seitentausch, Ausreißer,
 * Verdeckung, Verlust und Wiederaufnahme, Personenwechsel. Rein, ohne
 * Browser; synthetische Figur, feste Kamera (Telefon steht still).
 */

const NOISE: Noise = { image: 0.004, imageZ: 0.0085, world: 0.015, worldZ: 0.03, depthScale: 1 }
const FPS = 30

interface Shot {
  t: number
  truth: SkeletonFrame
  frame: SkeletonFrame | null
}

/** Folge aus Haltung je Zeit; `edit` kann einzelne Bilder verändern oder ausfallen lassen (null). */
function shots(n: number, pose: (t: number) => Pose, opts: { body?: (i: number) => Body; offset?: (i: number) => V3; viewDeg?: number; cam?: Camera; noise?: Noise; seed?: number; visibility?: (i: number) => Record<number, number>; edit?: (i: number, f: SkeletonFrame) => SkeletonFrame | null } = {}): Shot[] {
  const rnd = gauss(opts.seed ?? 5)
  const cam = { ...(opts.cam ?? PHONE_PORTRAIT), viewDeg: opts.viewDeg ?? 90 }
  return Array.from({ length: n }, (_, i) => {
    const t = i / FPS
    const off = opts.offset?.(i) ?? { x: 0, y: 0, z: 0 }
    const P = buildBody(opts.body?.(i) ?? BODY_A, pose(t)).map((p) => ({ x: p.x + off.x, y: p.y + off.y, z: p.z + off.z }))
    const truth = render(P, cam, t, NO_NOISE, gauss(1), {}, STAND_TARGET).frame
    const noisy = render(P, cam, t, opts.noise ?? NOISE, rnd, opts.visibility?.(i) ?? {}, STAND_TARGET).frame
    return { t, truth, frame: opts.edit ? opts.edit(i, noisy) : noisy }
  })
}

function track(seq: Shot[], params = {}): { out: TrackedFrame[]; state: TrackerState; events: { i: number; e: TrackerEvent }[] } {
  let state = startTracker(params)
  const out: TrackedFrame[] = []
  const events: { i: number; e: TrackerEvent }[] = []
  seq.forEach((s, i) => {
    const r = stepTracker(state, s.t, s.frame)
    state = r.state
    out.push(r.frame)
    r.frame.events.forEach((e) => events.push({ i, e }))
  })
  return { out, state, events }
}

const iso = (p: ImagePoint | null | undefined, aspect: number) => (p ? toIso2(p, aspect) : null)
const err = (a: ImagePoint | null | undefined, b: ImagePoint | null | undefined, aspect: number) => {
  const x = iso(a, aspect)
  const y = iso(b, aspect)
  return x && y ? dist2(x, y) : NaN
}

test.describe('Skelett-Tracker', () => {
  test('erste Person: Zustand, Identität, Kennzeichnung der Tiefe', () => {
    const { out } = track(shots(5, () => STAND))
    expect(out[4].tracking).toBe('tracking')
    expect(out[4].identity).toBe('initial')
    expect(out[4].depthEstimated).toBe(true)
    expect(out[4].status.every((s) => s === 'measured')).toBe(true)
    expect(out[4].world).not.toBeNull()
  })

  test('Glättung: Zittern im Stand deutlich kleiner; `measured` bleibt ungeglättet', () => {
    const seq = shots(120, () => STAND)
    const { out } = track(seq)
    const a = seq[0].truth.aspect
    const pts = [LM.leftHip, LM.rightShoulder, LM.rightWrist, LM.leftAnkle]
    const raw: number[] = []
    const fil: number[] = []
    for (let i = 30; i < seq.length; i++) {
      for (const j of pts) {
        raw.push(err(seq[i].frame!.image[j], seq[i].truth.image[j], a))
        fil.push(err(out[i].image[j], seq[i].truth.image[j], a))
      }
      expect(out[i].measured[LM.rightWrist]).toEqual(seq[i].frame!.image[LM.rightWrist])
    }
    console.log(`Stand, Rauschen σ = 0,004 Bildhöhen: Lagefehler roh ${rms(raw).toFixed(5)}, geglättet ${rms(fil).toFixed(5)} Bildhöhen`)
    expect(rms(fil)).toBeLessThan(0.6 * rms(raw))
  })

  test('Kniebeuge: Kniewinkel aus `measured` wie roh, aus der Anzeige leicht verzögert (Protokoll)', () => {
    const seq = shots(240, (t) => squatPose(cycle(t, 2)))
    const { out, events } = track(seq)
    // sauberer Lauf: nichts verworfen, nichts getauscht → `measured` ist die Eingabe
    expect(events.filter((x) => x.e.kind === 'rejected' || x.e.kind === 'sideSwap')).toEqual([])
    const e = (k: 'raw' | 'measured' | 'image') =>
      rms(
        seq.slice(30).map((s, j) => {
          const i = j + 30
          const f = k === 'raw' ? s.frame! : k === 'measured' ? { ...out[i], image: out[i].measured } : out[i]
          const m = measureJointAngle(f as SkeletonFrame, 'knee', 'right', 'image2d')
          const tr = measureJointAngle(s.truth, 'knee', 'right', 'image2d')!
          return m ? m.deg - tr.deg : NaN
        }).filter(Number.isFinite),
      )
    const raw = e('raw')
    const measured = e('measured')
    const shown = e('image')
    console.log(`Kniewinkel gegen den Bildwinkel ohne Rauschen (RMS, Grad): roh ${raw.toFixed(2)}, measured ${measured.toFixed(2)}, geglättete Anzeige ${shown.toFixed(2)}`)
    expect(measured).toBeCloseTo(raw, 9)
  })

  test('Laufen in Seitenansicht: Beine kreuzen sich, kein falscher Seitentausch', () => {
    const { events } = track(shots(180, (t) => runPose(360 * 1.4 * t)))
    expect(events.filter((x) => x.e.kind === 'sideSwap')).toEqual([])
  })

  test('Beine für drei Bilder vertauscht → zurückgenommen', () => {
    const bad = new Set([40, 41, 42, 100, 101, 102])
    const seq = shots(150, (t) => runPose(360 * 1.4 * t), { edit: (i, f) => (bad.has(i) ? swapGroups(f, ['legs']) : f) })
    const { out, events } = track(seq)
    const a = seq[0].truth.aspect
    for (const i of bad) {
      expect(err(out[i].measured[LM.leftKnee], seq[i].truth.image[LM.leftKnee], a)).toBeLessThan(0.03)
      expect(err(out[i].measured[LM.rightAnkle], seq[i].truth.image[LM.rightAnkle], a)).toBeLessThan(0.03)
    }
    const swaps = events.filter((x) => x.e.kind === 'sideSwap')
    expect(swaps.map((x) => x.i)).toEqual([...bad])
    for (const s of swaps) expect(s.e).toEqual({ kind: 'sideSwap', whole: false, groups: ['legs'] })
  })

  test('ganzer Körper zehn Bilder lang vertauscht → durchgehend zurückgenommen', () => {
    const seq = shots(120, (t) => runPose(360 * 1.2 * t), { edit: (i, f) => (i >= 60 && i < 70 ? swapGroups(f, ['torso', 'arms', 'legs', 'face']) : f) })
    const { out, events } = track(seq)
    const a = seq[0].truth.aspect
    for (let i = 60; i < 70; i++) {
      for (const j of [LM.leftShoulder, LM.leftWrist, LM.leftKnee, LM.rightAnkle]) expect(err(out[i].measured[j], seq[i].truth.image[j], a)).toBeLessThan(0.03)
    }
    const swaps = events.filter((x) => x.e.kind === 'sideSwap')
    expect(swaps).toHaveLength(10)
    expect(swaps.every((x) => x.e.kind === 'sideSwap' && x.e.whole)).toBe(true)
  })

  test('Ausreißer: Handgelenk springt zwei Rumpflängen weit → verworfen, gehalten, danach wieder gemessen', () => {
    const seq = shots(80, (t) => squatPose(cycle(t, 2)), {
      edit: (i, f) => (i === 50 ? { ...f, image: f.image.map((p, j) => (p && j === LM.rightWrist ? { ...p, y: p.y + 0.3 } : p)) } : f),
    })
    const { out, events } = track(seq)
    expect(out[50].status[LM.rightWrist]).toBe('rejected')
    expect(out[50].image[LM.rightWrist]!.status).toBe('held')
    expect(out[50].measured[LM.rightWrist]).toBeNull()
    expect(events.find((x) => x.i === 50)?.e).toEqual({ kind: 'rejected', reason: 'speed', points: ['rightWrist'] })
    expect(out[51].status[LM.rightWrist]).toBe('measured')
    expect(events.filter((x) => x.e.kind === 'rejected')).toHaveLength(1)
  })

  test('Segment zu lang ohne schnellen Sprung → Knie verworfen (Segmentlänge)', () => {
    // Knie um eine halbe Rumpflänge nach unten: 15 Rumpflängen/s (unter der Grenze), Oberschenkel ≈ 1,5-fach
    const seq = shots(70, () => STAND, {
      edit: (i, f) => (i === 45 ? { ...f, image: f.image.map((p, j) => (p && j === LM.rightKnee ? { ...p, y: p.y + 0.5 * 0.135 } : p)) } : f),
    })
    const { out, events } = track(seq)
    expect(out[45].status[LM.rightKnee]).toBe('rejected')
    expect(events.find((x) => x.i === 45)?.e).toEqual({ kind: 'rejected', reason: 'segment', points: ['rightKnee'] })
    expect(out[46].status[LM.rightKnee]).toBe('measured')
  })

  test('Tiefenfehler nur in der Welt: Weltpunkt verworfen und gehalten, Bildpunkt bleibt gemessen', () => {
    // rechtes Handgelenk in der geschätzten Tiefe eine Rumpflänge daneben, im Bild unverändert
    const seq = shots(70, () => STAND, {
      edit: (i, f) => (i === 45 && f.world ? { ...f, world: f.world.map((p, j) => (p && j === LM.rightWrist ? { ...p, z: p.z + 0.5 } : p)) } : f),
    })
    const { out, events } = track(seq)
    expect(events.filter((x) => x.e.kind === 'rejected')).toEqual([{ i: 45, e: { kind: 'rejected', reason: 'worldSegment', points: ['rightWrist'] } }])
    expect(out[45].status[LM.rightWrist]).toBe('measured')
    expect(out[45].measuredWorld![LM.rightWrist]).toBeNull()
    expect(out[45].world![LM.rightWrist]!.status).toBe('held')
    expect(out[46].world![LM.rightWrist]!.status).toBe('measured')
  })

  test('Regression: Hüftbreite in der Seitenansicht (wenige Pixel, verrauschte Tiefe) wird nicht verworfen', () => {
    // gefunden im ersten Trackerlauf: kurze, in Blickrichtung liegende Segmente lösten durch Rauschen allein «zu lang» aus
    const { events } = track(shots(240, (t) => squatPose(cycle(t, 2)), { seed: 11 }))
    expect(events.filter((x) => x.e.kind === 'rejected')).toEqual([])
  })

  test('Verdeckung: kurz gehalten, länger als 0,25 s fehlend, danach frisch gemessen', () => {
    const seq = shots(60, () => STAND, { visibility: (i) => (i >= 30 && i < 45 ? { [LM.rightWrist]: 0.1 } : {}) })
    const { out } = track(seq)
    expect(out[31].status[LM.rightWrist]).toBe('held')
    expect(out[36].status[LM.rightWrist]).toBe('held') // 0,233 s nach dem letzten Messwert
    expect(out[37].status[LM.rightWrist]).toBe('missing') // 0,267 s
    expect(out[40].image[LM.rightWrist]).toBeNull()
    expect(out[45].status[LM.rightWrist]).toBe('measured')
    // ohne Gedächtnis neu aufgesetzt: erster Wert = Messwert
    expect(out[45].image[LM.rightWrist]!.x).toBeCloseTo(seq[45].frame!.image[LM.rightWrist]!.x, 12)
    // gehaltene Punkte gehen als «gehalten» in Winkel ein
    expect(measureJointAngle(out[31], 'elbow', 'right', 'image2d')!.held).toBe(true)
  })

  test('kurzer Verlust (0,4 s): halten, wiederaufnehmen, dieselbe Person bestätigt', () => {
    const seq = shots(80, () => STAND, { edit: (i, f) => (i >= 30 && i < 42 ? null : f) })
    const { out, events } = track(seq)
    expect(out[35].tracking).toBe('holding')
    expect(out[42].tracking).toBe('tracking')
    expect(out[42].identity).toBe('pending')
    const resumed = events.find((x) => x.e.kind === 'resumed')!
    expect(resumed.i).toBe(42)
    const id = events.find((x) => x.e.kind === 'identity')!
    expect(id.i).toBe(49) // nach 8 Bildern
    expect(id.e.kind === 'identity' && id.e.check.verdict).toBe('same')
    expect(out[49].identity).toBe('confirmed')
    expect(events.some((x) => x.e.kind === 'lost')).toBe(false)
  })

  test('längerer Verlust (1 s): «verloren» wird gemeldet', () => {
    const seq = shots(80, () => STAND, { edit: (i, f) => (i >= 30 && i < 60 ? null : f) })
    const { out, events } = track(seq)
    const lost = events.find((x) => x.e.kind === 'lost')!
    expect(lost.i).toBe(45) // erstes Bild mehr als 0,5 s nach dem letzten Rumpf (t = 0,967)
    expect(out[50].tracking).toBe('lost')
    expect(out[50].image.every((p) => p == null)).toBe(true)
  })

  test('nach Verlust andere Person an anderer Stelle → möglicher Personenwechsel sofort (Position)', () => {
    // Querformat, damit beide Stellen im Bild liegen; 0,4 s Lücke, 1,5 m daneben
    const wide: Camera = { ...PHONE_PORTRAIT, width: 1920, heightPx: 1080, vfovDeg: 45 }
    const seq = shots(80, () => STAND, {
      cam: wide,
      body: (i) => (i >= 52 ? BODY_B : BODY_A),
      offset: (i) => (i >= 52 ? { x: 0, y: 0, z: 1.5 } : { x: 0, y: 0, z: 0 }),
      edit: (i, f) => (i >= 40 && i < 52 ? null : f),
    })
    const { out, events } = track(seq)
    const id = events.find((x) => x.e.kind === 'identity')!
    expect(id.i).toBe(52)
    expect(id.e.kind === 'identity' && id.e.check.reasons).toContain('position')
    expect(out[52].identity).toBe('possibleChange')
    expect(out[79].identity).toBe('possibleChange')
    // dieselbe Person, gleiche Lücke, gleicher Ort → keine Meldung über die Position
    const same = track(shots(80, () => STAND, { cam: wide, edit: (i, f) => (i >= 40 && i < 52 ? null : f) }))
    expect(same.out[79].identity).toBe('confirmed')
  })

  test('nach Verlust andere Person an derselben Stelle → nach den Prüfbildern möglicher Personenwechsel (Proportionen)', () => {
    const seq = shots(90, (t) => squatPose(0.15 * cycle(t, 2)), { body: (i) => (i >= 60 ? BODY_B : BODY_A), edit: (i, f) => (i >= 40 && i < 60 ? null : f) })
    const { out, events } = track(seq)
    const id = events.filter((x) => x.e.kind === 'identity')
    expect(id).toHaveLength(1)
    expect(id[0].i).toBe(67)
    expect(id[0].e.kind === 'identity' && id[0].e.check.reasons).toContain('proportionsWorld')
    expect(out[66].identity).toBe('pending')
    expect(out[67].identity).toBe('possibleChange')
  })

  test('dieselbe Person nach 1 s Verlust → bestätigt', () => {
    const seq = shots(90, (t) => squatPose(0.15 * cycle(t, 2)), { edit: (i, f) => (i >= 40 && i < 60 ? null : f) })
    const { out, events } = track(seq)
    const id = events.find((x) => x.e.kind === 'identity')!
    expect(id.e.kind === 'identity' && id.e.check.verdict).toBe('same')
    expect(out[89].identity).toBe('confirmed')
  })

  test('gespiegeltes Eingangsbild wird einmal gemeldet', () => {
    const seq = shots(40, () => STAND, { viewDeg: 0, edit: (_i, f) => ({ ...f, image: f.image.map((p) => (p ? { ...p, x: 1 - p.x } : p)) }) })
    const { out, events } = track(seq)
    const m = events.filter((x) => x.e.kind === 'sidesMirrored')
    expect(m).toHaveLength(1)
    // nach 15 Bildern «gespiegelt» (einzelne Bilder mit unsicherer Blickrichtung zählen nicht mit)
    expect(m[0].i).toBeGreaterThanOrEqual(14)
    expect(m[0].i).toBeLessThan(25)
    expect(out[20].sides).toBe('mirrored')
    const ok = track(shots(40, () => STAND, { viewDeg: 0 }))
    expect(ok.events.some((x) => x.e.kind === 'sidesMirrored')).toBe(false)
    expect(ok.out[20].sides).toBe('consistent')
  })

  test('Telefon gedreht (anderes Seitenverhältnis) → neu aufgesetzt', () => {
    const seq = shots(40, () => STAND)
    const turned = seq.map((s, i) => (i >= 20 && s.frame ? { ...s, frame: { ...s.frame, aspect: 1 / s.frame.aspect } } : s))
    const { events } = track(turned)
    expect(events.filter((x) => x.e.kind === 'aspectChanged').map((x) => x.i)).toEqual([20])
  })

  test('gleiches oder älteres Bild wird ignoriert', () => {
    const seq = shots(3, () => STAND)
    let s = startTracker()
    s = stepTracker(s, seq[0].t, seq[0].frame).state
    s = stepTracker(s, seq[1].t, seq[1].frame).state
    const again = stepTracker(s, seq[1].t, seq[1].frame)
    expect(again.state).toBe(s)
    expect(again.frame.events).toEqual([{ kind: 'staleFrame' }])
  })

  test('Rechenzeit je Bild (Protokoll)', () => {
    const seq = shots(900, (t) => runPose(360 * 1.4 * t))
    const t0 = performance.now()
    track(seq)
    const ms = (performance.now() - t0) / seq.length
    console.log(`Tracker: ${ms.toFixed(3)} ms je Bild (900 Bilder, 33 Punkte mit Welt, Prüfrechner unter Last)`)
    expect(ms).toBeLessThan(5)
  })
})
