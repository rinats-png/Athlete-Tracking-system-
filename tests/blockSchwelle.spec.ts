import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { blockCompare } from '../src/domain/training'
import { cockpitSignals, DEFAULT_THRESHOLDS } from '../src/domain/cockpit'
import { runInsights } from '../src/domain/insightEngine'
import { formulaFor } from '../src/domain/formulaRegistry'
import type { StoredWorkout } from '../src/lib/store/localStore'

/**
 * Blockvergleich e1RM gegen die eigene Schwankung (Vorschläge 14, 4, 238, 239
 * aus docs/forschung/schwellen/vorschlaege.json).
 *
 * Die alte 1-%-Grenze meldete ohne jede echte Veränderung in 31 bis 74 % der
 * Fälle «über» oder «unter». Die Zufallsreihe hier hat einen festen Startwert:
 * jeder Lauf rechnet dieselben Zahlen.
 */

const END = '2026-03-28'
const day = (age: number) => new Date(Date.parse(`${END}T00:00:00Z`) - age * 86_400_000).toISOString().slice(0, 10)

/** Eine Einheit `age` Tage vor dem Stichtag, ein Satz: kg × 5 bei RIR 1, also e1RM = kg · 1,2. */
function workout(age: number, kg: number, nr = 0): StoredWorkout {
  const d = day(age)
  return {
    id: `${d}-${nr}`,
    day: d,
    title: '',
    exercises: [{ id: `x-${d}-${nr}`, exerciseKey: 'back_squat', customName: '', sets: [{ id: `s-${d}-${nr}`, weightKg: kg, reps: 5, rir: 1 }] }],
    durationMin: null,
    rpe: null,
    diarySessionId: null,
    note: '',
    createdAt: `${d}T18:00:00.000Z`,
    updatedAt: `${d}T18:00:00.000Z`,
  }
}

/** Zwei Blöcke mit je `n` Trainingstagen, früherer und jüngster Block in zeitlicher Folge. */
const blocks = (previous: number[], current: number[]) => [
  ...previous.map((kg, i) => workout(55 - i * 2, kg)),
  ...current.map((kg, i) => workout(27 - i * 2, kg)),
]

/** mulberry32 und Box-Muller: normalverteilte Zahlen aus festem Startwert. */
function normal(seed: number) {
  let a = seed
  const uniform = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return (((t ^ (t >>> 14)) >>> 0) + 1) / 4_294_967_297
  }
  return () => Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform())
}

const RUNS = 2000
/** Anteil der Läufe mit «über» oder «unter»; Tagesstreuung angenommen (2,5 %), `gain` ist die echte Veränderung. */
function share(days: number, gain: number): number {
  const z = normal(20261222)
  let hits = 0
  for (let run = 0; run < RUNS; run++) {
    const series = (mean: number) => Array.from({ length: days }, () => mean * (1 + 0.025 * z()))
    const { verdict } = blockCompare(blocks(series(100), series(100 * (1 + gain))), 'back_squat', END)
    if (verdict === 'up' || verdict === 'down') hits++
  }
  return hits / RUNS
}

test.describe('Blockvergleich gegen die eigene Schwankung', () => {
  for (const days of [4, 8, 12]) {
    test(`ohne echte Veränderung erscheint «über/unter» nur selten (${days} Tage je Block)`, () => {
      expect(share(days, 0)).toBeLessThan(0.05)
    })
  }

  test('ein echter Zuwachs von 5 % wird bei 12 Tagen je Block meist erkannt', () => {
    expect(share(12, 0.05)).toBeGreaterThan(0.6)
  })

  test('der frühere Block braucht vier Trainingstage, der jüngste zwei', () => {
    const verdict = (p: number, c: number) => blockCompare(blocks(Array(p).fill(100), Array(c).fill(100)), 'back_squat', END).verdict
    expect(verdict(3, 4)).toBe('insufficient')
    expect(verdict(4, 1)).toBe('insufficient')
    expect(verdict(4, 2)).toBe('within_noise')
  })

  test('zwei Einheiten am selben Tag zählen als ein Trainingstag, mit dem besseren Wert', () => {
    const twice = [55, 53].flatMap((age) => [workout(age, 100, 1), workout(age, 90, 2)])
    const cur = [workout(27, 100), workout(25, 100)]
    expect(blockCompare([...twice, ...cur], 'back_squat', END).verdict).toBe('insufficient')
    const four = [55, 53, 51, 49].flatMap((age) => [workout(age, 90, 2), workout(age, 100, 1)])
    const r = blockCompare([...four, ...cur], 'back_squat', END)
    expect(r.previous).toBeCloseTo(120, 9)
    expect(r.verdict).toBe('within_noise')
  })

  test('ein Unterschied braucht mindestens eine Wiederholung (Epley: 1/30)', () => {
    const verdict = (kg: number) => blockCompare(blocks([100, 100, 100, 100], [kg, kg]), 'back_squat', END).verdict
    expect(verdict(102)).toBe('within_noise')
    expect(verdict(98)).toBe('within_noise')
    expect(verdict(110)).toBe('up')
    expect(verdict(90)).toBe('down')
  })

  test('die Streuung folgt den Tagen, nicht der Reihenfolge im Speicher', () => {
    const rising = blocks([90, 94, 98, 102, 106, 110], [108, 108])
    const shuffled = [3, 0, 5, 7, 1, 6, 4, 2].map((i) => rising[i])
    expect(blockCompare(shuffled, 'back_squat', END)).toEqual(blockCompare(rising, 'back_squat', END))
  })
})

/** Anteil «über/unter» ohne Veränderung, wenn benachbarte Trainingstage zusammenhängen (Tagesform): 4 % Streuung, Zusammenhang `rho`. */
function shareCorrelated(days: number, rho: number): number {
  const z = normal(20261223)
  let hits = 0
  for (let run = 0; run < RUNS; run++) {
    let form = z()
    const series = () =>
      Array.from({ length: days }, () => {
        form = rho * form + Math.sqrt(1 - rho * rho) * z()
        return 100 * (1 + 0.04 * form)
      })
    const { verdict } = blockCompare(blocks(series(), series()), 'back_squat', END)
    if (verdict === 'up' || verdict === 'down') hits++
  }
  return hits / RUNS
}

test.describe('Blockvergleich bei zusammenhängenden Tagen', () => {
  for (const days of [8, 12]) {
    test(`Zusammenhang 0,3 und ${days} Tage je Block: unter 5 % Fehlmeldungen`, () => {
      expect(shareCorrelated(days, 0.3)).toBeLessThan(0.05)
    })
    test(`Zusammenhang 0,6 und ${days} Tage je Block: unter 15 % Fehlmeldungen`, () => {
      expect(shareCorrelated(days, 0.6)).toBeLessThan(0.15)
    })
  }
})

test.describe('Plateau-Meldung entfällt', () => {
  const flat = blocks([100, 100, 100, 100], [100, 100, 100, 100])

  test('kein Signal im Cockpit', () => {
    expect(cockpitSignals([], DEFAULT_THRESHOLDS, END)).toEqual([])
  })

  test('kein Hinweis', () => {
    const run = runInsights(
      { today: END, axes: [], results: [], assessments: [], profile: { sex: 'male', birthDate: '1990-01-01' }, diary: [], workouts: flat, decisions: [], observations: [], meals: [], nutrition: undefined as never, can: () => true },
      [],
    )
    expect(run.active.filter((i) => i.subject === 'back_squat')).toEqual([])
  })
})

/** Kennzeichen der eigenen Regel und Wortlaut «innerhalb der Schwankung», je Sprache. */
const SPRACHEN = {
  de: 'KYDON-Regel, nicht wissenschaftlich geprüft:',
  en: 'KYDON rule, not scientifically reviewed:',
  es: 'Regla de KYDON, sin revisión científica:',
  fr: 'Règle KYDON, non vérifiée scientifiquement :',
  nl: 'KYDON-regel, niet wetenschappelijk getoetst:',
  sv: 'KYDON-regel, inte vetenskapligt granskad:',
  da: 'KYDON-regel, ikke videnskabeligt efterprøvet:',
  nb: 'KYDON-regel, ikke vitenskapelig vurdert:',
}

test('Texte in allen 8 Sprachen: eigene Regel gekennzeichnet, keine Plateau-Meldung, kein «unverändert»', () => {
  for (const [l, marke] of Object.entries(SPRACHEN)) {
    const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/i18n/${f}`, import.meta.url), 'utf8'))
    // Welcher Bereich im Startpaket liegt, ist Sache der Paketgrösse: Geprüft wird, was die App daraus zusammensetzt.
    const alle = { ...read(`${l}.json`), ...read(`${l}.extra.json`) }
    expect(alle.training.best.why, l).toContain(marke)
    expect(alle.training.best.block.within_noise, l).toBeTruthy()
    expect(alle.training.best.block.unchanged, l).toBeUndefined()
    expect(alle.cockpit.signals.plateau, l).toBeUndefined()
    // Der Anlass bleibt: gespeicherte Entscheidungen tragen ihn.
    expect(alle.cockpit.triggers.plateau, l).toBeTruthy()
    expect(alle.hints.rule.strength_plateau, l).toBeUndefined()
    expect(alle.hints.why.e1rm_flat_two_blocks, l).toBeUndefined()
  }
})

test('das Register nennt keine 1-%-Grenze mehr', () => {
  const f = formulaFor('e1rm_block_compare')!
  expect(f.source).toBe('provisional')
  expect(`${f.formula} ${f.note}`).not.toMatch(/1\s?%|1-%|unverändert/)
})
