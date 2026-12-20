import type { Landmark } from '../src/domain/repCounter'
import { BODIES, filmed, MOVES, rng, type Camera } from './motionModelsSynth'

/**
 * Künstliche Wiederholungen mit eigener Dauer und Tiefe je Zyklus für die
 * Prüffälle zu Tempo und Referenzwiederholungen (R12.19c). Figur und Kamera
 * aus `motionModelsSynth.ts`. Synthetisch: belegt Rechnung und Ablauf, nicht
 * die Erkennung echter Aufnahmen.
 */
export interface Cycle {
  /** Dauer erster Weg / Rückweg (s). */
  t1: number
  t2: number
  /** Anteil des vollen Wegs (1 = ganzer Umfang). */
  depth?: number
  /** Lücke ohne Person (s) mitten im ersten Weg — die Zeit dieser Wiederholung ist dann nicht belastbar. */
  gapS?: number
}

/** Bildfolge mit eigener Dauer und Tiefe je Wiederholung (wie `takeFrames`, aber je Zyklus). */
export function frames(move: keyof typeof MOVES, cycles: Cycle[], o: { fps: number; noise: number; jitter?: number; seed: number }, cam: Camera) {
  const gen = filmed(MOVES[move], BODIES.mittel, cam)
  const r = rng(o.seed)
  const out: { t: number; lm: Landmark[] | null }[] = []
  let t = 0
  // Zeitraum ohne Person [von, bis).
  let gap: [number, number] = [Infinity, Infinity]
  const push = (u: number) => {
    const lm = gen(u).map((p) => ({ ...p, x: p.x + r() * o.noise, y: p.y + r() * o.noise }))
    out.push({ t, lm: t >= gap[0] && t < gap[1] ? null : lm })
    t += (1 / o.fps) * (1 + 2 * (o.jitter ?? 0) * r())
  }
  const hold = (d: number) => {
    const end = t + d
    while (t < end) push(0)
  }
  hold(0.7)
  for (const c of cycles) {
    const d = c.depth ?? 1
    let s0 = t
    if (c.gapS) gap = [s0 + c.t1 / 3, s0 + c.t1 / 3 + c.gapS]
    while (t < s0 + c.t1) push((d * (1 - Math.cos((Math.PI * (t - s0)) / c.t1))) / 2)
    s0 = t
    while (t < s0 + c.t2) push((d * (1 + Math.cos((Math.PI * (t - s0)) / c.t2))) / 2)
    hold(0.5)
  }
  hold(0.7)
  return out
}
