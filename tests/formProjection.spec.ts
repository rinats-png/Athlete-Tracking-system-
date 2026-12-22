import { expect, test } from '@playwright/test'
import { MAX_HORIZON_DAYS, outwardBand, projectForm, projectableTests } from '../src/domain/formProjection'
import { CHECKPOINT_WEEKS, seasonPlan } from '../src/domain/seasonPlan'
import type { StoredResult } from '../src/lib/store/localStore'

/**
 * Die Formvorhersage sagt, wo die Gerade am Stichtag steht — und weigert
 * sich, wenn die Messungen den Tag nicht tragen. Der Saisonplan legt fest,
 * WANN gemessen wird; er empfiehlt kein Training.
 */

const result = (slug: string, day: string, score: number): StoredResult =>
  ({
    id: `${slug}-${day}`,
    testSlug: slug,
    performedAt: `${day}T09:00:00.000Z`,
    values: {},
    metrics: {},
    score,
    bodyWeightKg: null,
    ageYears: null,
    sex: null,
    assessmentId: null,
    attempts: [],
    attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    photo: null,
    createdAt: `${day}T09:00:00.000Z`,
  }) as StoredResult

const asOf = new Date('2026-04-01T12:00:00.000Z')

test.describe('Formvorhersage', () => {
  test('unter drei Messungen gibt es keine Gerade', () => {
    const p = projectForm([result('countermovement_jump', '2026-01-01', 40), result('countermovement_jump', '2026-02-01', 41)], 'countermovement_jump', '2026-05-01', null, asOf)
    expect(p.verdict).toBe('too_few')
    expect(p.projected).toBeNull()
  })

  test('eine steigende Gerade wird am Stichtag abgelesen', () => {
    // 40, 41, 42, 43 im Monatsabstand — 1 cm je ~30 Tage.
    const results = ['2026-01-01', '2026-01-31', '2026-03-02', '2026-04-01'].map((d, i) => result('countermovement_jump', d, 40 + i))
    const p = projectForm(results, 'countermovement_jump', '2026-05-01', null, asOf)
    expect(p.verdict).toBe('projected')
    expect(p.projected).toBeGreaterThan(43.5)
    expect(p.projected).toBeLessThan(44.5)
    expect(p.rSquared).toBeGreaterThan(0.99)
  })

  test('ein Stichtag jenseits des doppelten Messzeitraums wird nicht hochgerechnet', () => {
    const results = ['2026-03-01', '2026-03-15', '2026-04-01'].map((d, i) => result('countermovement_jump', d, 40 + i))
    // 31 Tage Messzeitraum, Stichtag 120 Tage nach der letzten Messung.
    const p = projectForm(results, 'countermovement_jump', '2026-07-30', null, asOf)
    expect(p.verdict).toBe('too_far')
    expect(MAX_HORIZON_DAYS).toBe(365)
  })

  test('ein vergangener Stichtag ist keine Vorhersage', () => {
    const results = ['2026-01-01', '2026-02-01', '2026-03-01'].map((d, i) => result('countermovement_jump', d, 40 + i))
    expect(projectForm(results, 'countermovement_jump', '2026-02-15', null, asOf).verdict).toBe('past')
  })

  test('das Band kommt aus der eigenen Streuung und entscheidet über das Ziel', () => {
    // Streuend, aber mit Trend: die Streuung ist bekannt (≥ 4 Punkte).
    const scores = [40, 42, 41, 43, 42, 44]
    const days = ['2025-11-01', '2025-12-01', '2026-01-01', '2026-02-01', '2026-03-01', '2026-04-01']
    const results = days.map((d, i) => result('countermovement_jump', d, scores[i]))
    const reach = projectForm(results, 'countermovement_jump', '2026-05-01', 40, asOf)
    expect(reach.verdict).toBe('projected')
    expect(reach.band).not.toBeNull()
    expect(reach.band![0]).toBeLessThan(reach.projected!)
    expect(reach.band![1]).toBeGreaterThan(reach.projected!)
    expect(reach.goalOutlook, 'ein Ziel unter dem ganzen Band ist erreicht').toBe('reaches')

    const miss = projectForm(results, 'countermovement_jump', '2026-05-01', 60, asOf)
    expect(miss.goalOutlook).toBe('misses')

    const open = projectForm(results, 'countermovement_jump', '2026-05-01', reach.projected!, asOf)
    expect(open.goalOutlook, 'ein Ziel mitten im Band bleibt offen').toBe('unclear')
  })

  test('das Band ist das Vorhersageintervall der Geraden, von Hand nachgerechnet', () => {
    // Tage 0, 30, 60, 90; Werte 40, 42, 41, 43; Stichtag Tag 120.
    // Mittel 45 und 41,5; Sxx = 4500; Sxy = 120 → Steigung 0,026667; am Stichtag 43,5.
    // Reste −0,3; 0,9; −0,9; 0,3 → s² = 1,8 / 2 = 0,9.
    // t(0,975; 2) = 4,303; √(1 + 1/4 + 75²/4500) = √2,5; halbe Breite 4,303 · √(0,9 · 2,5) = 6,4545.
    const t0 = Date.parse('2026-01-01T12:00:00.000Z')
    const at = (d: number) => new Date(t0 + d * 86_400_000).toISOString()
    const results = [40, 42, 41, 43].map((score, i) => ({ ...result('countermovement_jump', at(i * 30).slice(0, 10), score), performedAt: at(i * 30) }))
    const p = projectForm(results, 'countermovement_jump', at(120).slice(0, 10), 46.5, new Date(at(90)))
    expect(p.projected).toBe(43.5)
    expect(p.band).toEqual([37.05, 49.95])
    expect(p.goalOutlook, '46,5 liegt im Band, also offen statt «ausser Reichweite»').toBe('unclear')
  })

  test('das Band hält seine 95 %: auch bei vier Messungen und fernem Stichtag', () => {
    // Fester Startwert, wahre Gerade + unabhängige Tagesstreuung von 3 %.
    let state = 7
    const uniform = () => {
      state = (state + 0x6d2b79f5) | 0
      let t = Math.imul(state ^ (state >>> 15), 1 | state)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const gauss = () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform())
    const t0 = Date.parse('2026-01-01T12:00:00.000Z')
    const at = (d: number) => new Date(t0 + d * 86_400_000).toISOString()
    const runs = 3000
    for (const [n, horizon] of [[4, 0.25], [4, 1], [4, 2], [6, 1], [10, 1]]) {
      const span = (n - 1) * 30
      const day = Math.round(span * (1 + horizon))
      const truth = (d: number) => 100 + d / 30
      let covered = 0
      for (let r = 0; r < runs; r++) {
        const results = Array.from({ length: n }, (_, i) => ({ ...result('cooper_12min', at(i * 30).slice(0, 10), truth(i * 30) + 3 * gauss()), performedAt: at(i * 30) }))
        const { band } = projectForm(results, 'cooper_12min', at(day).slice(0, 10), null, new Date(at(span)))
        const future = truth(day) + 3 * gauss()
        if (band && future >= band[0] && future <= band[1]) covered++
      }
      // Zufallsfehler bei 3000 Läufen: 0,4 Prozentpunkte; erlaubt sind 1,5.
      expect(covered / runs, `${n} Messungen, Stichtag ${horizon}-mal die Zeitspanne entfernt`).toBeGreaterThan(0.935)
      expect(covered / runs, `${n} Messungen, ${horizon}×: nicht unnötig breit`).toBeLessThan(0.965)
    }
  })

  test('je weiter der Stichtag, desto breiter das Band; keine Werte unter null, wo es keine gibt', () => {
    const days = ['2026-01-01', '2026-02-01', '2026-03-01', '2026-04-01']
    const cmj = days.map((d, i) => result('countermovement_jump', d, [40, 42, 41, 43][i]))
    const width = (day: string) => {
      const { band } = projectForm(cmj, 'countermovement_jump', day, null, asOf)
      return band![1] - band![0]
    }
    expect(width('2026-06-01')).toBeGreaterThan(width('2026-05-01'))
    expect(width('2026-08-01')).toBeGreaterThan(width('2026-06-01'))

    const reps = days.map((d, i) => result('pull_up_max_reps', d, [8, 12, 9, 13][i]))
    const { band } = projectForm(reps, 'pull_up_max_reps', '2026-07-01', null, asOf)
    expect(band![0], 'Wiederholungen sind nie negativ').toBe(0)
  })

  test('bei «kleiner ist besser» dreht sich die Zielaussage', () => {
    const results = ['2026-01-01', '2026-02-01', '2026-03-01', '2026-04-01'].map((d, i) => result('sprint_10m', d, 1.9 - i * 0.02))
    const p = projectForm(results, 'sprint_10m', '2026-05-01', 1.95, asOf)
    expect(p.verdict).toBe('projected')
    expect(p.goalOutlook).toBe('reaches')
  })

  test('gezeigt werden nur die Stellen der Ablesung, das Band nach aussen gerundet', () => {
    const days = ['2026-01-01', '2026-02-01', '2026-03-01', '2026-04-01']
    const sprint = projectForm(days.map((d) => result('sprint_10m', d, 1.9)), 'sprint_10m', '2026-05-01', null, asOf)
    expect(sprint.decimals).toBe(2)
    expect(outwardBand(sprint.band!, sprint.decimals)).toEqual([1.88, 1.92])
    const pull = projectForm(days.map((d) => result('pull_up_max_reps', d, 10)), 'pull_up_max_reps', '2026-05-01', null, asOf)
    expect(pull.decimals).toBe(0)
    expect(outwardBand(pull.band!, 0)).toEqual([8, 12])
  })

  test('die Liste enthält nur, was hochrechenbar ist; die Reihenfolge hängt nicht an der Passung', () => {
    const results = [
      ...['2026-01-01', '2026-02-01', '2026-03-01', '2026-04-01'].map((d, i) => result('countermovement_jump', d, 40 + i)),
      ...['2026-01-01', '2026-02-01', '2026-03-01', '2026-04-01'].map((d, i) => result('grip_strength', d, [50, 58, 49, 60][i])),
      result('cooper_12min', '2026-04-01', 2800),
    ]
    const list = projectableTests(results, '2026-05-01', {}, asOf)
    expect(list.map((p) => p.testSlug)).toEqual(['countermovement_jump', 'grip_strength'])
  })
})

test.describe('Saisonplan', () => {
  test('drei Kontrollpunkte rückwärts vom Wettkampf, mit Status', () => {
    const plan = seasonPlan('2026-06-14', 'judo', [], asOf)
    expect(plan.checkpoints.map((c) => c.kind)).toEqual(['foundation', 'specific', 'form'])
    expect(plan.checkpoints[0].on).toBe('2026-03-22') // 12 Wochen vorher
    expect(plan.checkpoints[1].on).toBe('2026-05-03')
    expect(plan.checkpoints[2].on).toBe('2026-05-31')
    expect(plan.daysToGo).toBe(74)
    // 22. März liegt mehr als 7 Tage vor dem 1. April: ausgelassen.
    expect(plan.checkpoints[0].status).toBe('missed')
    expect(plan.checkpoints[1].status).toBe('upcoming')
    expect(plan.next?.kind).toBe('specific')
    expect(CHECKPOINT_WEEKS.form).toBe(2)
  })

  test('eine Messung im Fenster macht den Kontrollpunkt zu «gemessen»', () => {
    const plan = seasonPlan('2026-06-14', 'judo', [result('grip_strength', '2026-03-25', 50)], asOf)
    expect(plan.checkpoints[0].status).toBe('done')
    expect(plan.checkpoints[0].measured).toBe(1)
  })

  test('der Formcheck nimmt die Kerntests mit der längsten eigenen Historie', () => {
    const results = ['2026-01-01', '2026-02-01', '2026-03-01'].map((d, i) => result('sprint_10m', d, 1.9 - i * 0.01))
    const plan = seasonPlan('2026-06-14', 'judo', results, asOf)
    expect(plan.checkpoints[2].slugs[0]).toBe('sprint_10m')
    expect(plan.checkpoints[2].slugs.length).toBeLessThanOrEqual(2)
  })

  test('die Grundlage sind die universellen Tests, auch ohne Disziplin', () => {
    const plan = seasonPlan('2026-06-14', null, [], asOf)
    expect(plan.checkpoints[0].slugs).toContain('grip_strength')
    expect(plan.checkpoints[1].slugs.length).toBeGreaterThan(0)
  })
})
