import { expect, test } from '@playwright/test'
import { CAMERA_EXERCISES } from '../../src/data/cameraExercises'
import { addStability, isUnstableCycle, openStability, STABILITY_ROM_FACTOR } from '../../src/domain/cycleStability'
import { startReps, stepReps, type FrameContext, type RepState } from '../../src/domain/repCounter'

/**
 * Zyklus-Ruhe (R13.22-S, `src/domain/cycleStability.ts`): knappe, unruhige Zyklen zählen nicht
 * (Scheinwiederholungen durch Seitenwechsel), schnelle gültige und große Zyklen bleiben.
 * Reine Domänenprüfung, ohne Generator und ohne Browser (`KYDON_NO_SERVER=1`).
 */

const curl = CAMERA_EXERCISES.find((r) => r.id === 'biceps_curl')!
const AMP = curl.minAmplitudeDeg

/** Winkelreihe (Beugewinkel: Curl zählt von gestreckt nach gebeugt) mit gleichem Takt in die Zählung schicken. */
function lauf(reihe: [number, number][], ctx?: (i: number) => FrameContext): RepState {
  let s = startReps()
  reihe.forEach(([t, x], i) => {
    s = stepReps(s, t, x, curl, ctx?.(i))
  })
  return s
}

/** Gerader Zyklus: gestreckt → gebeugt → gestreckt, `n` Bilder je Weg, Umfang `rom`. */
function gerade(rom: number, dauer: number, n = 12, t0 = 0, x0 = 170): [number, number][] {
  const out: [number, number][] = []
  const dt = dauer / (2 * n)
  for (let i = 0; i <= 2 * n; i++) {
    const p = i <= n ? i / n : (2 * n - i) / n
    out.push([t0 + i * dt, x0 - rom * p])
  }
  return out
}

test.describe('Zyklus-Ruhe: reine Prüfung', () => {
  test('nur knapp UND unruhig verwirft; Umfang ab dem Doppelten des Mindestumfangs nie', () => {
    let a = openStability(100)
    for (const x of [100, 120, 98, 122, 96, 124, 100]) a = addStability(a, x)
    // Umfang 28, Weg ≫ 2·Umfang, viele Richtungswechsel: unruhig und knapp.
    expect(isUnstableCycle(a, 28, AMP)).toBe(true)
    // Derselbe Verlauf bei Umfang ≥ 2·Mindestumfang: nie.
    expect(isUnstableCycle(a, STABILITY_ROM_FACTOR * AMP, AMP)).toBe(false)
    // Gerader Verlauf, knapper Umfang: ruhig, zählt.
    let g = openStability(150)
    for (const x of [150, 140, 130, 120, 110, 120, 130, 140, 150]) g = addStability(g, x)
    expect(isUnstableCycle(g, 40, AMP)).toBe(false)
    // Ohne Messung: wie bisher.
    expect(isUnstableCycle(null, 10, AMP)).toBe(false)
  })

  test('Sprung an einem Seitenwechsel zählt ab 12°, bei kleinem Umfang schon ab einem Viertel des Umfangs', () => {
    const mit = (sprung: number) => {
      let a = openStability(150, 0, 150)
      a = addStability(a, 140, 0, 140)
      a = addStability(a, 140 - sprung, 1, 140 - sprung) // Seitenwechsel
      return a
    }
    expect(isUnstableCycle(mit(14), 50, AMP)).toBe(true)
    expect(isUnstableCycle(mit(10), 50, AMP)).toBe(false)
    expect(isUnstableCycle(mit(10), 38, AMP)).toBe(true)
    // Derselbe Sprung ohne Seitenwechsel ist kein Quellenwechsel.
    let a = openStability(150, 0, 150)
    a = addStability(a, 140, 0, 140)
    a = addStability(a, 126, 0, 126)
    expect(isUnstableCycle(a, 38, AMP)).toBe(false)
  })
})

test.describe('Zyklus-Ruhe: Zähler (stepReps)', () => {
  test('schnelle gültige Wiederholung (0,36 s, 100°) zählt — keine pauschale Mindestdauer', () => {
    const reihe = [...gerade(100, 0.4, 3, 1), ...gerade(100, 0.36, 3, 1.4).slice(1)]
    const s = lauf([[0, 170], [0.5, 170], ...reihe.map(([t, x]): [number, number] => [t + 0.5, x]), [3, 170]])
    expect(s.reps).toHaveLength(2)
    expect(s.skipped.filter((c) => c.assessment.reason === 'unstable')).toHaveLength(0)
  })

  test('knapper, zackiger Zyklus zählt nicht und bleibt als «nicht bewertbar: unruhig» sichtbar', () => {
    // Umfang ~40°, mehrfache Umkehr (Seite flackert): wie Scheinwiederholungen in Ruhe.
    const zack: [number, number][] = [[0, 170], [0.2, 170]]
    let t = 0.4
    for (const x of [150, 132, 146, 130, 148, 129, 150, 160, 170]) zack.push([(t += 0.1), x])
    zack.push([3, 170], [3.5, 170])
    const s = lauf(zack)
    expect(s.reps).toHaveLength(0)
    const u = s.skipped.filter((c) => c.assessment.reason === 'unstable')
    expect(u).toHaveLength(1)
    expect(u[0].assessment.verdict).toBe('unassessable')
    expect(u[0].assessment.perspective).toBe('eingeschraenktBeobachtbar')
  })

  test('derselbe Umfang gerade durchlaufen zählt (Teilwiederholungen sind nicht Sache dieser Prüfung)', () => {
    const s = lauf([[0, 170], [0.3, 170], ...gerade(45, 1.2, 8, 0.6), [2.5, 170], [3, 170]])
    expect(s.reps).toHaveLength(1)
    expect(s.skipped).toHaveLength(0)
  })
})
