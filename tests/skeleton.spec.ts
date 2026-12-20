import { expect, test } from '@playwright/test'
import { POSE_INDEX } from '../src/data/cameraExercises'
import { MP } from '../src/domain/gait'
import { jointAngle } from '../src/domain/repCounter'
import { cameraNearSide, RATING_SUITABLE } from '../src/domain/skeleton'
import {
  addProfileSamples,
  bestSideJointAngle,
  bestSideQuality,
  blameSegments,
  bodyUnits,
  buildProfile,
  checkSegments,
  compareIdentity,
  correctSides,
  estimateFacing,
  inclinationFromVertical2,
  isImplausibleJump,
  jointAngle2,
  jointAngle3,
  LANDMARK_COUNT,
  LANDMARK_NAMES,
  lineAngle2,
  LM,
  measureJointAngle,
  MIRROR,
  planeJointAngle3,
  pointConfidence,
  pointState,
  predictPoint,
  profileFromSamples,
  proportionDistance,
  segmentLength,
  setQuality,
  SIDE_GROUPS,
  SIDE_OF,
  sideConsistency,
  signedAngle2,
  swapGroups,
  toIso2,
  toSkeletonFrame,
  windowQuality,
  type ImagePoint,
  type SkeletonFrame,
} from '../src/domain/skeleton'
import { BODY_A, BODY_B, buildBody, gauss, hipMidOf, PHONE_PORTRAIT, render, runPose, squatPose, STAND } from './skeletonSynth'

/**
 * R12.4 Skelettmodul: rein, ohne Browser. Synthetische Testfigur aus
 * `tests/skeletonSynth.ts` (eigener Generator). Entwicklungsstufe 3.
 */

const P0: ImagePoint = { x: 0.5, y: 0.5, z: null, visibility: 0.9, presence: 0.95 }

function frameAt(viewDeg: number, pose = STAND, body = BODY_A, t = 0): SkeletonFrame {
  return render(buildBody(body, pose), { ...PHONE_PORTRAIT, viewDeg }, t).frame
}

test.describe('Skelett: 33 Punkte und Adapter', () => {
  test('Namen und Indizes wie MediaPipe Pose', () => {
    expect(LANDMARK_COUNT).toBe(33)
    expect(LANDMARK_NAMES[0]).toBe('nose')
    expect([LM.leftShoulder, LM.rightShoulder, LM.leftElbow, LM.rightWrist, LM.leftHip, LM.rightKnee, LM.leftAnkle, LM.leftHeel, LM.rightFootIndex]).toEqual([11, 12, 13, 16, 23, 26, 27, 29, 32])
    expect([LM.leftEar, LM.rightEar, LM.mouthLeft, LM.mouthRight, LM.leftPinky, LM.rightThumb]).toEqual([7, 8, 9, 10, 17, 22])
  })

  test('stimmt mit den Indizes von Zähler und Laufanalyse überein', () => {
    const name: Record<string, string> = { nose: 'nose', shoulder: 'Shoulder', elbow: 'Elbow', wrist: 'Wrist', hip: 'Hip', knee: 'Knee', ankle: 'Ankle' }
    for (const [p, [l, r]] of Object.entries(POSE_INDEX)) {
      if (p === 'nose') {
        expect([l, r]).toEqual([LM.nose, LM.nose])
        continue
      }
      expect(LANDMARK_NAMES[l]).toBe(`left${name[p]}`)
      expect(LANDMARK_NAMES[r]).toBe(`right${name[p]}`)
    }
    expect([MP.toe.L, MP.toe.R, MP.heel.L, MP.heel.R]).toEqual([LM.leftFootIndex, LM.rightFootIndex, LM.leftHeel, LM.rightHeel])
  })

  test('Spiegelung und Seitengruppen sind vollständig und umkehrbar', () => {
    for (let i = 0; i < 33; i++) expect(MIRROR[MIRROR[i]]).toBe(i)
    expect(MIRROR[LM.nose]).toBe(LM.nose)
    expect(MIRROR[LM.mouthLeft]).toBe(LM.mouthRight)
    const seen = new Set<number>()
    for (const pairs of Object.values(SIDE_GROUPS)) {
      for (const [l, r] of pairs) {
        expect(SIDE_OF[l]).toBe('left')
        expect(SIDE_OF[r]).toBe('right')
        expect(MIRROR[l]).toBe(r)
        seen.add(l)
        seen.add(r)
      }
    }
    expect(seen.size).toBe(32) // alle außer der Nase
  })

  test('Adapter: Ausgabe von pose.ts (x, y, visibility) ohne Tiefe und Welt', () => {
    const lm = Array.from({ length: 33 }, (_, i) => ({ x: 0.3 + i / 100, y: 0.4, visibility: 0.8 }))
    const f = toSkeletonFrame({ t: 1.5, aspect: 9 / 16, landmarks: lm })!
    expect(f.depthEstimated).toBe(true)
    expect(f.world).toBeNull()
    expect(f.image[5]).toEqual({ x: 0.35, y: 0.4, z: null, visibility: 0.8, presence: null })
  })

  test('Adapter: ungültige Punkte werden null, Wahrscheinlichkeiten begrenzt, kurze Listen aufgefüllt', () => {
    const f = toSkeletonFrame({
      t: 0,
      aspect: 1,
      landmarks: [{ x: 0.5, y: 0.5, z: -0.1, visibility: 1.3, presence: -0.2 }, { x: NaN, y: 0.2 }, null],
      worldLandmarks: [{ x: 0, y: 0, z: 0 }, { x: 0.1, y: 0.2 }],
    })!
    expect(f.image).toHaveLength(33)
    expect(f.image[0]).toEqual({ x: 0.5, y: 0.5, z: -0.1, visibility: 1, presence: 0 })
    expect(f.image[1]).toBeNull()
    expect(f.image[32]).toBeNull()
    expect(f.world![0]).toEqual({ x: 0, y: 0, z: 0, visibility: null, presence: null })
    expect(f.world![1]).toBeNull() // Weltpunkt ohne z zählt als fehlend
  })

  test('Adapter: ohne Zeit, Seitenverhältnis oder Punkte kein Rahmen', () => {
    const lm = [{ x: 0.5, y: 0.5 }]
    expect(toSkeletonFrame({ t: NaN, aspect: 1, landmarks: lm })).toBeNull()
    expect(toSkeletonFrame({ t: 0, aspect: 0, landmarks: lm })).toBeNull()
    expect(toSkeletonFrame({ t: 0, aspect: 1, landmarks: [] })).toBeNull()
    expect(toSkeletonFrame({ t: 0, aspect: 1, landmarks: null })).toBeNull()
    expect(toSkeletonFrame({ t: 0, aspect: 1, landmarks: [{ x: NaN, y: 0 }] })).toBeNull()
  })
})

test.describe('Skelett: Geometrie', () => {
  test('rechter Winkel im 16:9-Hochformat nur mit Seitenverhältnis', () => {
    const aspect = 9 / 16
    const a = { x: 0.5, y: 0.2 }
    const b = { x: 0.5, y: 0.5 }
    const c = { x: 0.5 + 0.3 / aspect, y: 0.5 } // 0,3 Bildhöhen nach rechts
    expect(jointAngle2(toIso2(a, aspect), toIso2(b, aspect), toIso2(c, aspect))).toBeCloseTo(90, 6)
    const d = { x: 0.8, y: 0.2 }
    expect(jointAngle2(toIso2(d, 1), toIso2(b, 1), toIso2(c, 1))).not.toBeCloseTo(jointAngle2(toIso2(d, aspect), toIso2(b, aspect), toIso2(c, aspect))!, 0)
    // gleiche Rechnung wie der bestehende Zähler
    expect(jointAngle2(toIso2(d, aspect), toIso2(b, aspect), toIso2(c, aspect))).toBeCloseTo(jointAngle({ ...d }, { ...b }, { ...c }, aspect), 9)
  })

  test('3D-Winkel, entartete Segmente, gerichteter Winkel, Neigung', () => {
    expect(jointAngle3({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 })).toBeCloseTo(90, 9)
    expect(jointAngle3({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 })).toBeNull()
    expect(jointAngle2({ x: 1, y: 1 }, { x: 1, y: 1 }, { x: 0, y: 0 })).toBeNull()
    // Bildschirm: y nach unten, positiv = im Uhrzeigersinn
    expect(signedAngle2({ x: 1, y: 0 }, { x: 0, y: 1 })).toBeCloseTo(90, 9)
    expect(signedAngle2({ x: 1, y: 0 }, { x: 0, y: -1 })).toBeCloseTo(-90, 9)
    expect(inclinationFromVertical2({ x: 0, y: -1 })).toBeCloseTo(0, 9)
    expect(inclinationFromVertical2({ x: 1, y: 0 })).toBeCloseTo(90, 9)
    expect(inclinationFromVertical2({ x: 0, y: 2 })).toBeCloseTo(180, 9)
    expect(lineAngle2({ x: -1, y: -1 }, { x: 1, y: 0 })).toBeCloseTo(45, 9)
  })

  test('Winkel in einer Ebene: Anteil senkrecht zur Ebene fällt heraus', () => {
    const b = { x: 0, y: 0, z: 0 }
    const a = { x: 0, y: 1, z: 0 }
    const c = { x: 1, y: 0, z: 5 } // weit aus der x-y-Ebene heraus
    expect(planeJointAngle3(a, b, c, { x: 0, y: 0, z: 1 })).toBeCloseTo(90, 9)
    expect(jointAngle3(a, b, c)).toBeCloseTo(90, 9) // hier zufällig gleich …
    const c2 = { x: 1, y: 1, z: 5 }
    expect(planeJointAngle3(a, b, c2, { x: 0, y: 0, z: 1 })).toBeCloseTo(45, 9)
    expect(jointAngle3(a, b, c2)! - 45).toBeGreaterThan(30) // … hier nicht
  })
})

test.describe('Skelett: Sichtbarkeit, Konfidenz, Güte', () => {
  test('Konfidenz = das Kleinere aus visibility und presence', () => {
    expect(pointConfidence({ ...P0, visibility: 0.9, presence: 0.6 })).toBe(0.6)
    expect(pointConfidence({ ...P0, visibility: 0.7, presence: null })).toBe(0.7)
    expect(pointConfidence({ ...P0, visibility: null, presence: 0.4 })).toBe(0.4)
    expect(pointConfidence({ ...P0, visibility: null, presence: null })).toBe(1)
    expect(pointConfidence(null)).toBe(0)
  })

  test('Zustände: sichtbar, verdeckt, außerhalb, fehlend', () => {
    expect(pointState(P0)).toBe('visible')
    expect(pointState({ ...P0, visibility: 0.3 })).toBe('occluded')
    expect(pointState({ ...P0, x: 1.04 })).toBe('outOfFrame')
    expect(pointState({ ...P0, presence: 0.2 })).toBe('outOfFrame')
    expect(pointState({ ...P0, x: 1.04 }, { minConfidence: 0.5, goodConfidence: 0.8, frameMargin: 0.05 })).toBe('visible')
    expect(pointState(null)).toBe('missing')
  })

  test('Güte eines Punktsets und die besser erkannte Seite', () => {
    const f = frameAt(90)
    const legR = ['rightHip', 'rightKnee', 'rightAnkle'] as const
    const legL = ['leftHip', 'leftKnee', 'leftAnkle'] as const
    expect(setQuality(f, legR).level).toBe('good')
    const weak: SkeletonFrame = { ...f, image: f.image.map((p, i) => (p && i === LM.rightKnee ? { ...p, visibility: 0.6 } : p)) }
    const q = setQuality(weak, legR)
    expect(q.level).toBe('limited')
    expect(q.weakest).toBe('rightKnee')
    const hidden: SkeletonFrame = { ...f, image: f.image.map((p, i) => (p && i === LM.leftKnee ? { ...p, visibility: 0.1 } : p)) }
    const qh = setQuality(hidden, legL)
    expect(qh.level).toBe('insufficient')
    expect(qh.missing).toEqual([{ point: 'leftKnee', state: 'occluded' }])
    expect(bestSideQuality(hidden, legL, legR).side).toBe('right')
    expect(bestSideQuality(null, legL, legR).side).toBeNull()
  })

  test('Güte über die Zeit: längste Lücke', () => {
    const f = frameAt(90)
    const frames = Array.from({ length: 30 }, (_, i) => ({ t: i / 30, frame: i >= 10 && i < 19 ? null : f }))
    const w = windowQuality(frames, ['rightHip', 'rightKnee'])
    expect(w.complete).toBe(21)
    expect(w.longestGapS).toBeCloseTo(10 / 30, 6)
  })
})

test.describe('Skelett: Segmente und individuelle Proportionen', () => {
  const squat = (body = BODY_A, viewDeg = 90, noise = false) => {
    const rnd = gauss(3)
    return Array.from({ length: 60 }, (_, i) => render(buildBody(body, squatPose((1 - Math.cos((2 * Math.PI * i) / 60)) / 2)), { ...PHONE_PORTRAIT, viewDeg }, i / 30, noise ? { image: 0.003, imageZ: 0.006, world: 0.01, worldZ: 0.02, depthScale: 1 } : undefined, rnd).frame)
  }

  test('Weltprofil gibt die Proportionen der Person wieder (ohne Norm)', () => {
    const p = buildProfile(squat(), 'world')
    expect(p.reference).toBeCloseTo(BODY_A.trunk, 6)
    expect(p.relative.thighR).toBeCloseTo(BODY_A.thigh / BODY_A.trunk, 6)
    expect(p.relative.shankL).toBeCloseTo(BODY_A.shank / BODY_A.trunk, 6)
    expect(p.spread.thighR).toBeCloseTo(0, 9)
    const q = buildProfile(squat(BODY_B), 'world')
    expect(q.relative.thighR).toBeCloseTo(BODY_B.thigh / BODY_B.trunk, 6)
    expect(Math.abs(q.relative.thighR! - p.relative.thighR!)).toBeGreaterThan(0.25)
  })

  test('Bildprofil: Bezug = oberes Quantil, Verkürzung drückt ihn nicht', () => {
    const p = buildProfile(squat(), 'image2d')
    // Seitenansicht: Oberschenkel im Stand quer zur Blickrichtung → Verhältnis wie am Körper (bis auf Perspektive)
    expect(p.relative.thighR! / (BODY_A.thigh / BODY_A.trunk)).toBeGreaterThan(0.95)
    expect(p.relative.thighR! / (BODY_A.thigh / BODY_A.trunk)).toBeLessThan(1.05)
    // Frontansicht: der Oberschenkel zeigt in der Hocke zur Kamera; der Median ist verkürzt, das Quantil nicht.
    const front = squat(BODY_A, 0)
    const pf = buildProfile(front, 'image2d')
    const med = buildProfile(front, 'image2d', { quantile2d: 0.5, minSamples: 8 })
    expect(med.lengths.thighR! / pf.lengths.thighR!).toBeLessThan(0.9)
  })

  test('Maße in Rumpflängen der Person', () => {
    const p = buildProfile(squat(), 'world')
    expect(bodyUnits(BODY_A.trunk * 2, p)).toBeCloseTo(2, 9)
    expect(bodyUnits(1, { ...p, reference: null })).toBeNull()
  })

  test('gleitendes Fenster und Mindestzahl', () => {
    let buf = {}
    for (let i = 0; i < 20; i++) buf = addProfileSamples(buf, i, { trunk: 0.5, thighL: i < 10 ? 0.4 : 0.6 }, 5)
    const p = profileFromSamples(buf, 'world', { quantile2d: 0.9, minSamples: 4 })
    expect(p.samples.thighL).toBe(6) // t = 14 … 19
    expect(p.lengths.thighL).toBeCloseTo(0.6, 9)
    expect(profileFromSamples(buf, 'world', { quantile2d: 0.9, minSamples: 10 }).reference).toBeNull()
  })
})

test.describe('Skelett: Plausibilität', () => {
  const frames = Array.from({ length: 20 }, (_, i) => render(buildBody(BODY_A, squatPose(i / 40)), PHONE_PORTRAIT, i / 30).frame)
  const p2 = buildProfile(frames, 'image2d')
  const pw = buildProfile(frames, 'world')

  const moveKnee = (f: SkeletonFrame, dx: number, dy: number, world = false): SkeletonFrame => ({
    ...f,
    image: f.image.map((p, i) => (p && i === LM.rightKnee && !world ? { ...p, x: p.x + dx / f.aspect, y: p.y + dy } : p)),
    world: f.world!.map((p, i) => (p && i === LM.rightKnee && world ? { ...p, x: p.x + dx, y: p.y + dy } : p)),
  })

  test('Bild: zu lang ist unplausibel, verkürzt nicht', () => {
    const f = frames[5]
    expect(checkSegments(f, p2).every((c) => c.ok)).toBe(true)
    const long = checkSegments(moveKnee(f, 0, 0.12), p2).find((c) => c.id === 'thighR')!
    expect(long.ratio).toBeGreaterThan(1.3)
    expect(long.ok).toBe(false)
    // Knie zur Hüfte hin (Verkürzung wie bei Blick entlang des Oberschenkels): Oberschenkel ok
    const short = checkSegments(moveKnee(f, 0, -0.08), p2).find((c) => c.id === 'thighR')!
    expect(short.ratio).toBeLessThan(0.7)
    expect(short.ok).toBe(true)
  })

  test('Welt: Abweichung nach beiden Seiten unplausibel', () => {
    const f = frames[5]
    const shortW = checkSegments(moveKnee(f, 0, -0.2, true), pw).find((c) => c.id === 'thighR')!
    expect(shortW.ok).toBe(false)
    expect(checkSegments(f, pw).every((c) => c.ok)).toBe(true)
  })

  test('Geschwindigkeitsgrenze in Rumpflängen je Sekunde', () => {
    const scale = 0.15
    const a = { x: 0.3, y: 0.5 }
    expect(isImplausibleJump(a, 0, { x: 0.3 + scale, y: 0.5 }, 1 / 30, scale)).toBe(false) // 30 Rumpflängen/s
    expect(isImplausibleJump(a, 0, { x: 0.3 + 2 * scale, y: 0.5 }, 1 / 30, scale)).toBe(true) // 60 Rumpflängen/s
    expect(isImplausibleJump(a, 0, { x: 0.3 + 0.2 * scale, y: 0.5 }, 0.001, scale)).toBe(false) // unter dem Mindestsprung
  })

  test('Schuld trägt der Endpunkt, der gesprungen ist', () => {
    const f = moveKnee(frames[5], 0, 0.12)
    const disp = new Array<number | null>(33).fill(0.01)
    disp[LM.rightKnee] = 0.8
    expect(blameSegments(checkSegments(f, p2), disp)).toEqual([LM.rightKnee])
    expect(blameSegments(checkSegments(f, p2), new Array(33).fill(null))).toEqual([])
  })
})

test.describe('Skelett: Seitenzuordnung', () => {
  test('Vorhersage gleichförmig aus zwei Lagen', () => {
    expect(predictPoint({ p: { x: 1, y: 1 }, z: 0.2, t: 1 }, { p: { x: 0, y: 1 }, z: 0, t: 0 }, 1.5)).toEqual({ x: 1.5, y: 1, z: 0.30000000000000004 })
    expect(predictPoint({ p: { x: 1, y: 1 }, z: null, t: 1 }, { p: { x: 0, y: 1 }, z: 0, t: 0 }, 1.5)!.z).toBeNull()
    expect(predictPoint({ p: { x: 1, y: 1 }, z: null, t: 1 }, null, 2)).toEqual({ x: 1, y: 1, z: null })
    expect(predictPoint({ p: { x: 1, y: 1 }, z: null, t: 1 }, null, 2, 0.5)).toBeNull()
  })

  test('Tausch einer Gruppe betrifft Bild- und Weltpunkte und ist umkehrbar', () => {
    const f = frameAt(90, runPose(30))
    const s = swapGroups(f, ['legs'])
    expect(s.image[LM.leftKnee]).toBe(f.image[LM.rightKnee])
    expect(s.world![LM.rightAnkle]).toBe(f.world![LM.leftAnkle])
    expect(s.image[LM.leftHip]).toBe(f.image[LM.leftHip])
    expect(swapGroups(s, ['legs']).image).toEqual(f.image)
  })

  const predictionFrom = (a: SkeletonFrame, b: SkeletonFrame, t: number) =>
    a.image.map((p, i) => {
      const q = b.image[i]
      return p && q ? predictPoint({ p: toIso2(q, b.aspect), z: q.z == null ? null : q.z * b.aspect, t: b.t }, { p: toIso2(p, a.aspect), z: p.z == null ? null : p.z * a.aspect, t: a.t }, t) : null
    })

  test('ganzer Körper vertauscht → erkannt und zurückgenommen', () => {
    const fr = [0, 1, 2].map((i) => frameAt(90, runPose(i * 12), BODY_A, i / 30))
    const bad = swapGroups(fr[2], ['torso', 'arms', 'legs', 'face'])
    const scale = segmentLength(fr[0], 'trunk', 'image2d')!
    const c = correctSides(bad, predictionFrom(fr[0], fr[1], fr[2].t), scale)
    expect(c.whole).toBe(true)
    expect(c.groups).toEqual([])
    expect(c.frame.image).toEqual(fr[2].image)
  })

  test('nur die Beine vertauscht → nur die Beine zurück', () => {
    const fr = [0, 1, 2].map((i) => frameAt(90, runPose(40 + i * 12), BODY_A, i / 30))
    const bad = swapGroups(fr[2], ['legs'])
    const scale = segmentLength(fr[0], 'trunk', 'image2d')!
    const c = correctSides(bad, predictionFrom(fr[0], fr[1], fr[2].t), scale)
    expect(c.whole).toBe(false)
    expect(c.groups).toEqual(['legs'])
    expect(c.frame.image).toEqual(fr[2].image)
  })

  test('ohne Vorhersage (erstes Bild) bleibt alles, wie es kommt', () => {
    const f = swapGroups(frameAt(90, runPose(10)), ['legs'])
    const c = correctSides(f, new Array(33).fill(null), 0.2)
    expect(c.whole || c.groups.length > 0).toBe(false)
  })

  test('Gegenprobe: Blickrichtung aus geschätzter Tiefe gegen Lage der Schultern', () => {
    const front = frameAt(0)
    expect(estimateFacing(front)).toBe('towardCamera')
    expect(sideConsistency(front)).toBe('consistent')
    const back = frameAt(180)
    expect(estimateFacing(back)).toBe('awayFromCamera')
    expect(sideConsistency(back)).toBe('consistent')
    // gespiegeltes Bild an die Erkennung (Fehler der Pipeline): x → 1 − x, Tiefe bleibt
    const mirrored: SkeletonFrame = { ...front, image: front.image.map((p) => (p ? { ...p, x: 1 - p.x } : p)) }
    expect(sideConsistency(mirrored)).toBe('mirrored')
    expect(sideConsistency(frameAt(90))).toBe('unknown') // Seitenansicht: nicht prüfbar
    const noDepth = toSkeletonFrame({ t: 0, aspect: front.aspect, landmarks: front.image.map((p) => (p ? { x: p.x, y: p.y, visibility: p.visibility } : null)) })!
    expect(sideConsistency(noDepth)).toBe('unknown')
  })
})

test.describe('Skelett: Personenwechsel', () => {
  const profiles = (body: typeof BODY_A) => {
    const fr = Array.from({ length: 20 }, (_, i) => frameAt(60, squatPose(i / 25), body, i / 30))
    return { w: buildProfile(fr, 'world'), i: buildProfile(fr, 'image2d'), hip: toIso2(fr[0].image[LM.leftHip]!, fr[0].aspect) }
  }
  const A = profiles(BODY_A)
  const B = profiles(BODY_B)

  test('Proportionsabstand: gleiche Person 0, andere Person deutlich', () => {
    expect(proportionDistance(A.w, A.w)).toBe(0)
    expect(proportionDistance(A.w, B.w)!).toBeGreaterThan(0.12)
  })

  test('Urteil mit Gründen', () => {
    const snap = (p: typeof A, t: number, hip = p.hip, scale = 0.2) => ({ t, hip, scale, profile2d: p.i, profileWorld: p.w })
    expect(compareIdentity(snap(A, 0), snap(A, 1)).verdict).toBe('same')
    const jump = compareIdentity(snap(A, 0), snap(A, 0.5, { x: A.hip.x + 1, y: A.hip.y }))
    expect(jump.verdict).toBe('possibleChange')
    expect(jump.reasons).toContain('position')
    const other = compareIdentity(snap(A, 0), snap(B, 1, A.hip))
    expect(other.verdict).toBe('possibleChange')
    expect(other.reasons).toContain('proportionsWorld')
    // nur größer im Bild (näher gekommen): schwaches Zeichen allein reicht nicht
    const closer = compareIdentity(snap(A, 0), snap(A, 2, A.hip, 0.3))
    expect(closer.reasons).toEqual(['scale'])
    expect(closer.verdict).toBe('same')
    expect(compareIdentity({ t: 0, hip: null, scale: null, profile2d: null, profileWorld: null }, { t: 1, hip: null, scale: null, profile2d: null, profileWorld: null }).verdict).toBe('unknown')
  })
})

test.describe('Skelett: Winkel mit Herkunft', () => {
  test('Weg und Tiefenkennzeichnung', () => {
    const f = frameAt(90, squatPose(0.5))
    const a2 = measureJointAngle(f, 'knee', 'right', 'image2d')!
    const aw = measureJointAngle(f, 'knee', 'right', 'world3d')!
    expect(a2.depthEstimated).toBe(false)
    expect(aw.depthEstimated).toBe(true)
    expect(measureJointAngle(f, 'knee', 'right', 'image3d')!.depthEstimated).toBe(true)
    const P = buildBody(BODY_A, squatPose(0.5))
    expect(aw.deg).toBeCloseTo(jointAngle3(P[24], P[26], P[28])!, 6)
  })

  test('ohne Tiefe bzw. Welt: kein 3D-Winkel (statt eines erfundenen)', () => {
    const f = frameAt(90, squatPose(0.5))
    const flat = toSkeletonFrame({ t: 0, aspect: f.aspect, landmarks: f.image.map((p) => (p ? { x: p.x, y: p.y, visibility: p.visibility } : null)) })!
    expect(measureJointAngle(flat, 'knee', 'right', 'image2d')).not.toBeNull()
    expect(measureJointAngle(flat, 'knee', 'right', 'image3d')).toBeNull()
    expect(measureJointAngle(flat, 'knee', 'right', 'world3d')).toBeNull()
  })

  test('verdecktes Gelenk: kein Winkel; beste Seite nach Konfidenz', () => {
    const f = frameAt(90, squatPose(0.5))
    const hid: SkeletonFrame = { ...f, image: f.image.map((p, i) => (p && i === LM.leftKnee ? { ...p, visibility: 0.2 } : p && i === LM.rightAnkle ? { ...p, visibility: 0.7 } : p)) }
    expect(measureJointAngle(hid, 'knee', 'left', 'image2d')).toBeNull()
    const best = bestSideJointAngle(hid, 'knee', 'image2d')!
    expect(best.side).toBe('right')
    expect(best.confidence).toBeCloseTo(0.7, 9)
  })

  test('Hüftmitte der Weltkoordinaten ist der Ursprung', () => {
    const P = buildBody(BODY_A, STAND)
    const { frame } = render(P, PHONE_PORTRAIT, 0)
    const hm = { x: (frame.world![LM.leftHip]!.x + frame.world![LM.rightHip]!.x) / 2, y: (frame.world![LM.leftHip]!.y + frame.world![LM.rightHip]!.y) / 2 }
    expect(Math.hypot(hm.x, hm.y)).toBeLessThan(1e-9)
    expect(hipMidOf(P).y).toBeGreaterThan(0.8) // steht auf dem Boden
  })
})

test.describe('Skelett: kameranahe Seite (Aufnahmeregel nach Wade 2023)', () => {
  test('Seitenansicht von rechts → rechts, von links → links, Front → unentschieden (Weltkoordinaten)', () => {
    expect(cameraNearSide(frameAt(90))).toMatchObject({ side: 'right', by: 'world' })
    expect(cameraNearSide(frameAt(-90))).toMatchObject({ side: 'left', by: 'world' })
    expect(cameraNearSide(frameAt(45))).toMatchObject({ side: 'right', by: 'world' })
    const front = cameraNearSide(frameAt(0))
    expect(front.side).toBeNull()
    expect(Math.abs(front.depthTrunk!)).toBeLessThan(0.01)
  })

  test('ohne Welt: Bild-z; ohne jede Tiefe: Sichtbarkeit, gekennzeichnet', () => {
    const f = frameAt(90)
    expect(cameraNearSide({ ...f, world: null })).toMatchObject({ side: 'right', by: 'imageDepth' })
    const flat: SkeletonFrame = { ...f, world: null, image: f.image.map((p) => (p ? { ...p, z: null } : p)) }
    expect(cameraNearSide(flat)).toEqual({ side: null, by: 'visibility', depthTrunk: null })
    const dim: SkeletonFrame = { ...flat, image: flat.image.map((p, i) => (p && (i === LM.leftShoulder || i === LM.leftHip) ? { ...p, visibility: 0.6 } : p)) }
    expect(cameraNearSide(dim)).toEqual({ side: 'right', by: 'visibility', depthTrunk: null })
  })

  test('beste Seite: kameranah vor Konfidenz; ist sie nicht messbar, die andere nach Konfidenz', () => {
    const f = frameAt(90, squatPose(0.5))
    // linke Seite etwas «sicherer» gemeldet — trotzdem gilt die kameranahe rechte
    const leftSure: SkeletonFrame = { ...f, image: f.image.map((p, i) => (p && i === LM.rightKnee ? { ...p, visibility: 0.8 } : p)) }
    expect(bestSideJointAngle(leftSure, 'knee', 'image2d')).toMatchObject({ side: 'right', sideBy: 'nearSide' })
    const hidden: SkeletonFrame = { ...f, image: f.image.map((p, i) => (p && i === LM.rightKnee ? { ...p, visibility: 0.2 } : p)) }
    expect(bestSideJointAngle(hidden, 'knee', 'image2d')).toMatchObject({ side: 'left', sideBy: 'confidence' })
  })

  test('Knöchelwinkel: gemessen, aber als nicht bewertungstauglich gekennzeichnet', () => {
    expect(RATING_SUITABLE.ankle).toBe(false)
    expect(RATING_SUITABLE.knee).toBe(true)
    expect(measureJointAngle(frameAt(90), 'ankle', 'right', 'image2d')).not.toBeNull()
  })
})
