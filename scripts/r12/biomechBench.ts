/**
 * R12.16 Teil 2 – Rechenlast und Speicher des Biomechanik-Sammlers im
 * Kamerazähler (docs/r12/performance.md, Teil 2).
 *
 * Spielt Bild für Bild genau die Aufrufe der Zählschleife nach
 * (`CameraCounter.tsx`: `stepCounter`, dann `pushBiomechFrame` +
 * `collectNewReps`), 30 Bilder/s, 60 s, in Node, ungedrosselt, und misst je
 * Bild die Zeit für den Sammler (getrennt vom Zähler) sowie die Länge des
 * Bildpuffers. Zwei Fälle:
 *   - «satz»: Kniebeugen ohne Pause (rund 2,7 s je Wiederholung)
 *   - «ohne»: 60 s Stehen ohne Wiederholung — der Puffer läuft voll (20 s)
 *
 * Bewegung aus tests/biomechSynth.ts (künstliche Figur, keine Messdaten).
 * Zeiten sind Node auf geteiltem Rechner, kein Telefon: Verhältnis zum
 * Bildabstand (33 ms) zählt, nicht die absolute Zahl.
 *
 * Aufruf:
 *   npx esbuild scripts/r12/biomechBench.ts --bundle --platform=node --format=esm \
 *     --alias:@=./src --outfile=/tmp/bmb.mjs && node /tmp/bmb.mjs
 */
import { startCounter, stepCounter } from '../../src/domain/repCounter'
import { collectNewReps, pushBiomechFrame, startBiomech, BUFFER_S } from '../../src/domain/biomech'
import { BODIES, film, holdFrames, MOVES, record, rule, SIDE, TAKE, type Frame } from '../../tests/biomechSynth'

const FPS = 30
const SECONDS = 60
const REPEAT = Number(process.env.REPEAT ?? 5)
const RULE = 'back_squat'

const q = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))]
}
const r3 = (x: number) => Math.round(x * 1000) / 1000

function framesWithReps(): Frame[] {
  // So viele Wiederholungen, dass gut 60 s Bilder entstehen; dann abschneiden.
  const gen = film(MOVES[RULE], BODIES.mittel, SIDE)
  const all = record(() => gen, 24, { ...TAKE, fps: FPS })
  return all.filter((f) => f.t < SECONDS)
}

function framesStanding(): { t: number; lm: Frame['lm'] }[] {
  return holdFrames(MOVES[RULE], BODIES.mittel, SIDE, { seconds: SECONDS, fps: FPS })
}

function run(frames: { t: number; lm: Frame['lm'] }[]) {
  const r = rule(RULE)
  let c = startCounter(r)
  let bio = startBiomech(r, null)
  const bioMs: number[] = []
  const counterMs: number[] = []
  let maxBuf = 0
  let features = 0
  for (const f of frames) {
    let t = performance.now()
    c = stepCounter(c, f.t, f.lm, SIDE.aspect)
    counterMs.push(performance.now() - t)
    t = performance.now()
    bio = pushBiomechFrame(bio, f.t, f.lm, null, SIDE.aspect)
    const got = collectNewReps(bio, c.reps.reps)
    bio = got.state
    features += got.features.length
    bioMs.push(performance.now() - t)
    maxBuf = Math.max(maxBuf, bio.buf.length)
  }
  return { bioMs, counterMs, maxBuf, reps: c.reps.reps.length, features, sampleBytes: JSON.stringify(bio.buf[0] ?? null).length }
}

const out: Record<string, unknown> = { node: process.version, fps: FPS, seconds: SECONDS, bufferS: BUFFER_S, repeat: REPEAT, frameBudgetMs: r3(1000 / FPS) }
for (const [name, make] of [
  ['satz', framesWithReps],
  ['ohne', framesStanding],
] as const) {
  const frames = make()
  const bio: number[] = []
  const counter: number[] = []
  let last: ReturnType<typeof run> | null = null
  for (let i = 0; i < REPEAT; i++) {
    last = run(frames)
    // Erster Durchlauf wärmt den JIT an; gezählt werden die übrigen.
    if (i > 0 || REPEAT === 1) {
      bio.push(...last.bioMs)
      counter.push(...last.counterMs)
    }
  }
  out[name] = {
    frames: frames.length,
    reps: last?.reps,
    repFeatures: last?.features,
    maxBufferFrames: last?.maxBuf,
    sampleJsonBytes: last?.sampleBytes,
    collectorMs: { median: r3(q(bio, 0.5)), p95: r3(q(bio, 0.95)), p99: r3(q(bio, 0.99)), max: r3(Math.max(...bio)) },
    counterMs: { median: r3(q(counter, 0.5)), p95: r3(q(counter, 0.95)), max: r3(Math.max(...counter)) },
  }
}
console.log(JSON.stringify(out, null, 1))
