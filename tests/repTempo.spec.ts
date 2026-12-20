import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { TFunction } from 'i18next'
import { CAMERA_EXERCISES, type CameraExercise } from '../src/data/cameraExercises'
import { cameraVelocityLoss, counterQuality, finishCounter, startCounter, stepCounter, type CounterState, type Landmark } from '../src/domain/repCounter'
import { assessTempo, repTempo, tempoBands, tempoBandsFor, TEMPO_METRICS, type TempoAssessment } from '../src/domain/repTempo'
import { finishFeedback, inputFromCounter, DEFAULT_SETTINGS } from '../src/domain/feedback'
import { tempoLineText } from '../src/features/workout/feedback/hintText'
import { APP_LOCALES as LOCALES, type AppLocale } from '../src/i18n/locales'
import { BODIES, filmed, FRONT, MOVES, rng, SIDE, type Camera } from './motionModelsSynth'

/**
 * Tempo und Bewegungsumfang getrennt (R12.19c, docs/r12/tempo.md): rein,
 * ohne Browser. Künstliche Figur (`motionModelsSynth.ts`) mit bekannter
 * Dauer und bekanntem Umfang je Wiederholung durch den Zähler der App.
 * Synthetisch: belegt Rechnung, Messunsicherheit und Text, nicht die
 * Erkennung echter Aufnahmen.
 */

const rule = (id: string) => CAMERA_EXERCISES.find((e) => e.id === id) as CameraExercise
interface Cycle {
  /** Dauer erster Weg / Rückweg (s). */
  t1: number
  t2: number
  /** Anteil des vollen Wegs (1 = ganzer Umfang). */
  depth?: number
}

/** Bildfolge mit eigener Dauer und Tiefe je Wiederholung (wie `takeFrames`, aber je Zyklus). */
function frames(move: keyof typeof MOVES, cycles: Cycle[], o: { fps: number; noise: number; jitter?: number; seed: number }, cam: Camera) {
  const gen = filmed(MOVES[move], BODIES.mittel, cam)
  const r = rng(o.seed)
  const out: { t: number; lm: Landmark[] }[] = []
  let t = 0
  const push = (u: number) => {
    out.push({ t, lm: gen(u).map((p) => ({ ...p, x: p.x + r() * o.noise, y: p.y + r() * o.noise })) })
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
    while (t < s0 + c.t1) push((d * (1 - Math.cos((Math.PI * (t - s0)) / c.t1))) / 2)
    s0 = t
    while (t < s0 + c.t2) push((d * (1 + Math.cos((Math.PI * (t - s0)) / c.t2))) / 2)
    hold(0.5)
  }
  hold(0.7)
  return out
}

function counted(id: string, move: keyof typeof MOVES, cycles: Cycle[], o: Parameters<typeof frames>[2]): CounterState {
  // Kamera wie von der Regel verlangt (Klimmzug und Hampelmann von vorn).
  const cam = rule(id).view === 'front' ? FRONT : SIDE
  let s = startCounter(rule(id))
  for (const f of frames(move, cycles, o, cam)) s = stepCounter(s, f.t, f.lm, cam.aspect)
  return finishCounter(s)
}

const assess = (s: CounterState): TempoAssessment => assessTempo({ rule: s.rule, reps: s.reps.reps, bands: tempoBandsFor(s) })

/** Texte aus der Sprachdatei, Platzhalter gefüllt — wie i18next, ohne Browser. */
function tOf(lang: AppLocale): TFunction {
  const data = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf-8'))
  return ((key: string, o: Record<string, unknown> = {}) => {
    const v = key.split('.').reduce<unknown>((d, k) => (d as Record<string, unknown> | undefined)?.[k], data)
    if (typeof v !== 'string') throw new Error(`${lang}: ${key} fehlt`)
    return v.replace(/\{\{(\w+)\}\}/g, (_, n: string) => String(o[n]))
  }) as unknown as TFunction
}

/** Zahl aus dem angezeigten Text zurücklesen (Minus als − oder -, Komma oder Punkt). */
const readSigned = (s: string): number => Number(s.replace('−', '-').replace(',', '.'))

test.describe('Tempokenngrößen je Wiederholung', () => {
  test('Dauern, Umfang, mittlere und größte Winkelgeschwindigkeit aus dem Zähler', () => {
    const s = counted('back_squat', 'back_squat', [{ t1: 1.5, t2: 0.8 }, { t1: 1.5, t2: 0.8 }, { t1: 1.5, t2: 1.3 }], { fps: 30, noise: 0.002, seed: 3 })
    const rows = s.reps.reps.map(repTempo)
    expect(rows).toHaveLength(3)
    for (const r of rows) {
      // Exzentrisch zuerst: der Rückweg (bis zur Zählung) ist konzentrisch.
      expect(r.eccentricS as number).toBeGreaterThan(1.2)
      expect(r.eccentricS as number).toBeLessThan(1.8)
      expect(r.totalS as number).toBeCloseTo((r.eccentricS as number) + (r.concentricS as number), 2)
      // Größte Geschwindigkeit über der mittleren.
      expect(r.peakVel as number).toBeGreaterThan(r.meanVel as number)
    }
    expect(rows[2].concentricS as number).toBeGreaterThan(rows[0].concentricS as number)
    expect(rows[2].peakVel as number).toBeLessThan(rows[0].peakVel as number)
  })

  test('ohne belastbare Zeit keine Dauer und keine Geschwindigkeit', () => {
    const s = counted('push_up', 'push_up', [{ t1: 1, t2: 1 }, { t1: 1, t2: 1 }], { fps: 30, noise: 0.002, seed: 1 })
    const r = repTempo({ ...s.reps.reps[0], timed: false })
    expect(r).toMatchObject({ timed: false, concentricS: null, eccentricS: null, totalS: null, meanVel: null, peakVel: null })
    expect(r.rom).toBe(s.reps.reps[0].romDeg)
  })
})

test.describe('Messunsicherheit aus Bildrate und Rauschen', () => {
  test('wächst mit Rauschen und sinkender Bildrate, ist nie 0', () => {
    const at = (fps: number, noise: number) => {
      const s = counted('back_squat', 'back_squat', Array.from({ length: 4 }, () => ({ t1: 1.4, t2: 0.9 })), { fps, noise, jitter: 0.2, seed: 5 })
      const q = counterQuality(s)
      return tempoBands(s.rule, s.reps.reps, s.quality.dts, q.fps, q.noiseDeg)!
    }
    const calm = at(30, 0.002)
    const noisy = at(30, 0.01)
    const slow = at(15, 0.002)
    for (const m of TEMPO_METRICS) {
      expect(calm.pct[m], m).not.toBeNull()
      expect(calm.pct[m] as number, m).toBeGreaterThan(0)
    }
    expect(noisy.pct.concentricS as number).toBeGreaterThan(calm.pct.concentricS as number)
    expect(slow.pct.concentricS as number).toBeGreaterThan(calm.pct.concentricS as number)
    expect(noisy.romU as number).toBeGreaterThan(calm.romU as number)
  })

  test('ohne Rauschen oder Bildrate: nicht bestimmbar, keine Aussage', () => {
    const s = counted('push_up', 'push_up', [{ t1: 1, t2: 1 }, { t1: 1, t2: 1 }, { t1: 1, t2: 1.6 }], { fps: 30, noise: 0.002, seed: 2 })
    expect(tempoBands(s.rule, s.reps.reps, s.quality.dts, null, 1)).toBeNull()
    expect(assessTempo({ rule: s.rule, reps: s.reps.reps, bands: null }).verdict).toBe('unknown')
  })
})

test.describe('Aussage: Umfang zuerst, Tempo nur bei vergleichbarem Umfang', () => {
  test('gleiches Tempo und gleicher Umfang: «keine eindeutige Veränderung» in mindestens 95 % der Sätze', () => {
    let within = 0
    let n = 0
    const wrong: string[] = []
    for (const [id, move] of [['back_squat', 'back_squat'], ['push_up', 'push_up'], ['pull_up', 'pull_up']] as const) {
      for (const fps of [30, 15]) {
        for (const noise of [0.002, 0.006]) {
          for (let seed = 1; seed <= 5; seed++) {
            const s = counted(id, move, Array.from({ length: 5 }, () => ({ t1: 1.2, t2: 1 })), { fps, noise, jitter: 0.3, seed: seed * 31 + fps })
            expect(s.reps.reps, `${id} ${fps} ${noise} ${seed}`).toHaveLength(5)
            const a = assess(s)
            n++
            if (a.verdict === 'within') within++
            else wrong.push(`${id} ${fps} ${noise} ${seed}: ${a.verdict}`)
          }
        }
      }
    }
    expect(n).toBe(60)
    expect(within / n, wrong.join('\n')).toBeGreaterThanOrEqual(0.95)
  })

  test('Hebephase länger bei gleichem Umfang: «verlängert», Zahl positiv und wie gerechnet', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const s = counted('back_squat', 'back_squat', [0.8, 0.85, 1, 1.15, 1.4].map((t2) => ({ t1: 1.5, t2 })), { fps: 30, noise: 0.002, jitter: 0.2, seed })
      const a = assess(s)
      expect(a.verdict, `seed ${seed}`).toBe('concentricLonger')
      expect(a.basis).toBe('concentricS')
      expect(a.rom?.dir).toBe('within')
      const c = a.changes.concentricS!
      const last = s.reps.reps.at(-1)!
      const [r1, r2] = s.reps.reps
      const ref = ((r1.concentricS as number) + (r2.concentricS as number)) / 2
      expect(c.deltaPct).toBe(Math.round((100 * ((last.concentricS as number) - ref)) / ref))
      expect(c.deltaPct).toBeGreaterThan(c.uPct)
      expect(c.deltaPct).toBeGreaterThan(30)
    }
  })

  test('Satz wird schneller: «schneller», Zahl negativ, kein doppeltes Vorzeichen', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const s = counted('back_squat', 'back_squat', [1.4, 1.2, 1, 0.9, 0.8].map((t2) => ({ t1: 1.5, t2 })), { fps: 30, noise: 0.002, jitter: 0.2, seed })
      const a = assess(s)
      expect(a.verdict, `seed ${seed}`).toBe('faster')
      expect(a.changes.concentricS!.deltaPct).toBeLessThan(-a.changes.concentricS!.uPct)
      for (const lang of LOCALES) {
        const { text, detail } = tempoLineText(a, tOf(lang), lang, 'deg')
        expect(text.length).toBeGreaterThan(0)
        expect(detail, lang).not.toMatch(/[−-]\s*[−-]\d|\+\s*[−-]\d|[−-]\s*\+\d/)
      }
    }
  })

  test('Umfang kleiner, Dauer gleich: «Bewegungsumfang reduziert» statt Tempoverlust', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const s = counted('push_up', 'push_up', [1, 1, 1, 0.75, 0.6].map((depth) => ({ t1: 1, t2: 1, depth })), { fps: 30, noise: 0.002, jitter: 0.2, seed })
      expect(s.reps.reps).toHaveLength(5)
      const a = assess(s)
      expect(a.verdict, `seed ${seed}`).toBe('romReduced')
      expect(a.rom!.delta).toBeLessThan(-a.rom!.u)
      // Der alte Weg (Grad/s) hätte daraus einen «Tempoverlust» gemacht (Befund der Abschlussprüfung R12.18).
      const loss = cameraVelocityLoss(s)!
      expect(loss.withinNoise).toBe(false)
      expect(loss.percent).toBeGreaterThan(0)
      // Die Dauer selbst ist gleich geblieben.
      expect(a.changes.concentricS?.dir).toBe('within')
    }
  })

  test('Regel ohne Richtung (Hampelmann): Gesamtdauer als Grundlage, «langsamer» statt «Hebephase»', () => {
    const s = counted('jumping_jack', 'jumping_jack', [0.6, 0.6, 0.6, 0.8, 1.0].map((t) => ({ t1: t, t2: t })), { fps: 30, noise: 0.002, seed: 4 })
    expect(s.reps.reps).toHaveLength(5)
    const a = assess(s)
    expect(a.basis).toBe('totalS')
    expect(a.changes.concentricS).toBeUndefined()
    expect(a.verdict).toBe('slower')
  })

  test('unter drei Wiederholungen kein Vergleich; letzte ohne Zeit: nicht bestimmbar', () => {
    const s = counted('push_up', 'push_up', [{ t1: 1, t2: 1 }, { t1: 1, t2: 1 }], { fps: 30, noise: 0.002, seed: 6 })
    expect(assess(s).verdict).toBe('none')
    const s3 = counted('push_up', 'push_up', [{ t1: 1, t2: 1 }, { t1: 1, t2: 1 }, { t1: 1, t2: 1 }], { fps: 30, noise: 0.002, seed: 6 })
    const reps = s3.reps.reps.map((r, i) => (i === 2 ? { ...r, timed: false } : r))
    expect(assessTempo({ rule: s3.rule, reps, bands: tempoBandsFor(s3) }).verdict).toBe('unknown')
  })
})

test.describe('Rechnung und Text stimmen überein (alle acht Sprachen)', () => {
  test('angezeigte Veränderung = gerechneter Wert, mit Vorzeichen', () => {
    const cases: [keyof typeof want, CounterState][] = [
      ['länger', counted('back_squat', 'back_squat', [0.8, 0.8, 1.3].map((t2) => ({ t1: 1.5, t2 })), { fps: 30, noise: 0.002, seed: 9 })],
      ['schneller', counted('back_squat', 'back_squat', [1.3, 1.3, 0.8].map((t2) => ({ t1: 1.5, t2 })), { fps: 30, noise: 0.002, seed: 9 })],
      ['gleich', counted('back_squat', 'back_squat', [1, 1, 1].map((t2) => ({ t1: 1.5, t2 })), { fps: 30, noise: 0.002, seed: 9 })],
      ['Umfang', counted('push_up', 'push_up', [1, 1, 0.6].map((depth) => ({ t1: 1, t2: 1, depth })), { fps: 30, noise: 0.002, seed: 9 })],
    ]
    const want = { länger: 'concentricLonger', schneller: 'faster', gleich: 'within', Umfang: 'romReduced' } as const
    for (const [name, s] of cases) {
      const a = assess(s)
      expect(a.verdict, name).toBe(want[name])
      for (const lang of LOCALES) {
        const { detail } = tempoLineText(a, tOf(lang), lang, 'deg')
        expect(detail, `${name} ${lang}`).not.toBeNull()
        // Die einzige Zahl mit Vorzeichen ist die Veränderung (±u steht nach «±»).
        const signedNums = [...(detail as string).matchAll(/(?<![±\d])[+−-]\d+(?:[.,]\d+)?/g)].map((m) => m[0])
        const value = a.verdict === 'romReduced' ? a.rom!.delta : a.changes.concentricS!.deltaPct
        if (value === 0) {
          expect(signedNums, `${lang} ${detail}`).toEqual([])
        } else {
          expect(signedNums, `${lang} ${detail}`).toHaveLength(1)
          expect(readSigned(signedNums[0]), `${lang} ${detail}`).toBe(value)
          expect(signedNums[0].startsWith('+')).toBe(value > 0)
        }
        if (a.verdict !== 'romReduced') {
          const c = a.changes.concentricS!
          // Aussage und angezeigte Zahlen widersprechen sich nicht.
          expect(Math.abs(c.deltaPct) > c.uPct).toBe(a.verdict !== 'within')
        }
      }
    }
  })

  test('deutsche Aussagen genau wie im Auftrag, ohne «Tempoverlust»', () => {
    const de = JSON.parse(readFileSync('src/i18n/de.extra.json', 'utf-8')).workout.camera.pace as Record<string, string>
    expect(de.concentricLonger).toBe('Hebephase gegenüber Satzbeginn verlängert.')
    expect(de.faster).toBe('Bewegung gegenüber Satzbeginn schneller.')
    expect(de.romReduced).toBe('Bewegungsumfang reduziert.')
    expect(de.within).toBe('Keine eindeutige Veränderung innerhalb der Messunsicherheit.')
    for (const v of Object.values(de)) expect(v).not.toMatch(/Tempoverlust|Ermüd|müde/)
  })
})

test.describe('Zusammenfassung nach dem Satz nutzt dieselbe Rechnung', () => {
  test('`finishFeedback` mit Unsicherheit liefert dieselbe Aussage wie der Zähler', () => {
    const s = counted('back_squat', 'back_squat', [0.8, 0.85, 1, 1.15, 1.4].map((t2) => ({ t1: 1.5, t2 })), { fps: 30, noise: 0.002, seed: 2 })
    const bands = tempoBandsFor(s)
    const summary = finishFeedback({ ...inputFromCounter(s, cameraVelocityLoss(s)), tempoBands: bands }, { mode: 'live', settings: DEFAULT_SETTINGS })
    expect(summary.tempo).toEqual(assessTempo({ rule: s.rule, reps: s.reps.reps, bands }))
    expect(summary.tempo.verdict).toBe('concentricLonger')
    // Ohne Unsicherheit: keine Aussage, aber die Kenngrößen je Wiederholung.
    const blind = finishFeedback(inputFromCounter(s, cameraVelocityLoss(s)), { mode: 'live', settings: DEFAULT_SETTINGS })
    expect(blind.tempo.verdict).toBe('unknown')
    expect(blind.tempo.rows).toHaveLength(5)
  })
})
