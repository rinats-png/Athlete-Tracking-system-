import { expect, test } from '@playwright/test'
import { baselineComparisons } from '../src/domain/analyticsCompare'
import { coachProof } from '../src/domain/coachProof'
import { mondayBrief } from '../src/domain/mondayBrief'
import { assessPerformance } from '../src/domain/performanceAssessment'
import { changeCounts, recentChanges } from '../src/domain/performanceView'
import { ratingContextOf } from '../src/domain/referenceSelection'
import { goalProgress } from '../src/domain/testGoal'
import { yearReview } from '../src/domain/yearReview'
import { answer } from '../src/domain/askKydon'
import { changeReport, heldChange, heldKey } from '../src/domain/change'
import { emptyData } from '../src/lib/store/schema'
import type { StoredData, StoredResult } from '../src/lib/store/localStore'
import { sanitizeFacts } from '../supabase/functions/_shared/phrase'
import { messung, openStore } from './trainerDemo'

/**
 * «Veränderung hält an»: Eine Meldung, die jede spätere Messung stützt, darf
 * nicht als «keine Veränderung» erscheinen. Regel und Auflagen:
 * docs/sprint/GESTUETZTE-VERAENDERUNG-GEGENPRUEFUNG.md, Fälle 1 bis 9.
 */

const HEUTE = new Date('2026-06-15T12:00:00.000Z')
const VORHER = [2700, 2710, 2690, 2705, 2695]
const reihe = (werte: number[]): StoredResult[] =>
  werte.map((v, i) => {
    const at = new Date(HEUTE.getTime() - (1 + (werte.length - 1 - i) * 10) * 86_400_000).toISOString()
    return { ...messung('cooper_12min', { distanceM: v }, 0, `c-${i}`), performedAt: at, createdAt: at }
  })
const ZWEITE = [...VORHER, 2200, 2190]
const DRITTE = [...ZWEITE, 2195]
const athlet = (results: StoredResult[]) => ({ ...emptyData().athletes[0], results })
const bestand = (results: StoredResult[]): StoredData => {
  const d = emptyData()
  d.athletes[0].results = results
  d.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  return d
}
const woche = (results: StoredResult[]) =>
  mondayBrief({ athlete: { profile: emptyData().athletes[0].profile, results, workouts: [], diary: [] }, reminders: { remindersEnabled: false, reminderIntervalDays: {} } }, HEUTE).facts.map((f) => f.key)
const frage = (question: 'changed' | 'whyUnchanged' | 'development', results: StoredResult[]) =>
  answer(question, { athlete: { profile: emptyData().athletes[0].profile, results, workouts: [] }, reminders: { remindersEnabled: false, reminderIntervalDays: {} }, testSlug: 'cooper_12min' }, HEUTE).facts.map((f) => f.key)
const haelt = (werte: number[]) => { const r = reihe(werte); return heldChange(r, r.at(-1)!) }

test.describe('Regel', () => {
  for (const [name, neu, verdict, above] of [['Rückgang', [2200, 2190, 2195, 2205, 2198], 'worse', false], ['Fortschritt', [3200, 3210, 3190, 3205, 3195], 'better', true]] as const) {
    test(`1. ${name}: ab der zweiten bis zur fünften Messung, danach nicht mehr`, () => {
      expect(haelt([...VORHER, neu[0]])).toBeNull()
      for (const n of [2, 3, 4, 5]) {
        const r = reihe([...VORHER, ...neu.slice(0, n)])
        const held = heldChange(r, r.at(-1)!)
        expect(held, `${n}. Messung`).toMatchObject({ verdict, above, since: r[5].performedAt })
        expect(held!.base.value).toBeCloseTo(2700, 0)
      }
      expect(haelt([...VORHER, ...neu, neu[0]])).toBeNull()
    })
  }
  test('2. Eine Messung dazwischen innerhalb der Grenze: keine Angabe', () => {
    expect(haelt([...VORHER, 2200, 2690, 2195])).toBeNull()
  })
  test('3. Volle Rückkehr: keine Angabe', () => {
    expect(haelt([...VORHER, 2200, 2700])).toBeNull()
    expect(haelt([...VORHER, 2200, 2190, 2700])).toBeNull()
  })
  test('4. Heutiges Urteil in die Gegenrichtung: keine Angabe', () => {
    // Weiter über der Grenze der Meldung (rund 2740), aber klar unter den vier Messungen davor.
    const r = reihe([...Array.from({ length: 30 }, (_, i) => 2700 + (i % 2 ? 10 : -10)), 3200, 3202, 3198, 3200, 2790])
    const heute = r.at(-1)!
    expect(changeReport(r, heute).verdict).toBe('worse')
    const meldung = changeReport(r, r[30])
    expect(meldung.verdict).toBe('better')
    expect((heute.score as number) - meldung.base!.value).toBeGreaterThan(meldung.detectable!)
    expect(heldChange(r, heute)).toBeNull()
  })
  test('6. Urteil nur aus veröffentlichtem Messfehler: keine Angabe', () => {
    const r = reihe([2700, 2705, 2200, 2195])
    expect(changeReport(r, r[2], { sem: 30 })).toMatchObject({ verdict: 'worse', basis: 'published' })
    expect(heldChange(r, r[3])).toBeNull()
  })
  test('7. Zwei Messungen am selben Tag zählen als eine, anderes Protokoll zählt nicht', () => {
    const r = reihe([...VORHER, 2200])
    const zweite = { ...r[5], id: 'gleich', performedAt: r[5].performedAt.replace('T12', 'T13') }
    expect(heldChange([...r, zweite], zweite)).toBeNull()
    const s = reihe([...VORHER, 2200, 2700, 2195])
    s[6] = { ...s[6], protocol: { ...s[6].protocol, method: 'anders' } as StoredResult['protocol'] }
    expect(heldChange(s, s[7])).toMatchObject({ verdict: 'worse', since: s[5].performedAt })
  })
  test('8. Weniger ist besser: der Satz sagt es dazu', () => {
    const zeit = [3.2, 3.21, 3.19, 3.2, 3.21, 2.8, 2.81].map((v, i) => ({ ...reihe([...VORHER, 1, 1])[i], testSlug: 'sprint_20m', score: v, values: { bestS: v }, metrics: { sprint20mS: v }, protocol: undefined }) as unknown as StoredResult)
    const held = heldChange(zeit, zeit[6])
    expect(held).toMatchObject({ verdict: 'better', above: false })
    expect(heldKey('sprint_20m', held!)).toBe('change.held.belowLower')
  })
  test('9. Die bestehenden Urteile bleiben', () => {
    for (const w of [ZWEITE, DRITTE]) expect(changeReport(reihe(w), reihe(w).at(-1)!).verdict).toBe('within_noise')
  })
})

test('5. Aufbau, dann Rückgang: gegen die erste Messung nie «gesunken»', () => {
  const r = reihe([2000, 2200, 2400, 2600, 2800, 2805, 2795, 2800, 2805, 2795, 2800, 2805, 2795, 2150, 2145])
  expect(heldChange(r, r.at(-1)!)).toMatchObject({ verdict: 'worse' })
  expect(yearReview(r, [], 2026).situations.drop).toBe(0)
  expect(baselineComparisons(r)[0].judged.verdict).not.toBe('worse')
  expect(coachProof([athlet(r)], HEUTE).totalDrops).toBe(0)
  expect(goalProgress(r, 'cooper_12min', 3000)?.sinceStart).not.toBe('worse')
})

for (const [name, werte] of [['zweite', ZWEITE], ['dritte', DRITTE]] as const) {
  test.describe(`${name} Messung auf dem neuen Niveau`, () => {
    test('Brief, Fragen, Auswertung, Jahr und Anfangsvergleich tragen die Angabe', () => {
      const r = reihe(werte)
      expect(woche(r)).toContain('heldBelow')
      expect(woche(r)).not.toContain('allWithin')
      expect(frage('changed', r)).toEqual(['heldBelow'])
      expect(frage('whyUnchanged', r)).toEqual(['withinNoise', 'heldBelow'])
      expect(frage('development', r)).toContain('heldBelow')
      const context = ratingContextOf(emptyData().athletes[0].profile)
      expect(assessPerformance(r, r.at(-1)!, { context }).held).toMatchObject({ verdict: 'worse' })
      expect(yearReview(r, [], 2026).changes[0].held).toMatchObject({ verdict: 'worse' })
      expect(baselineComparisons(r)[0].held).toMatchObject({ verdict: 'worse' })
      // Kein Urteil und keine Zählung dazu.
      expect(changeCounts(recentChanges(r))).toMatchObject({ worse: 0, count: 1 })
      expect(yearReview(r, [], 2026).situations).toMatchObject({ drop: 0, within: 1 })
    })
    test('Bildschirme: der Satz mit Datum steht da, die Verneinung nicht', async ({ page }) => {
      await page.clock.setFixedTime(HEUTE)
      await openStore(page, bestand(reihe(werte)))
      const satz = /Seit .*2026 liegt an allen Messtagen jeweils die letzte Messung deutlich unter dem früheren Wert\./
      for (const [pfad, ort] of [['/woche', 'week-win'], ['/brief', 'brief-finding'], ['/analyse/jahr', 'year-development'], ['/verlauf/test/cooper_12min', 'history-held'], ['/performance', 'perf-trend-held']] as const) {
        await page.goto(pfad)
        await expect(page.getByTestId(ort), pfad).toContainText(satz)
        await expect(page.getByTestId(ort), pfad).not.toContainText(/Kein beurteilter Test hat sich/)
      }
      await page.goto(`/ergebnis/c-${werte.length - 1}`)
      await expect(page.getByTestId('development-held')).toContainText(satz)
      await expect(page.getByTestId('noise-advantage')).toHaveCount(0)
      await expect(page.getByTestId('development-note-confirmation')).toHaveCount(0)
      for (const pfad of ['/einseiter', '/bericht']) {
        await page.goto(pfad)
        await expect(page.locator('main'), pfad).toContainText(satz)
      }
    })
  })
}

test('Neben der Angabe steht für die übrigen Tests «keine Veränderung» mit eigener Zahl', () => {
  const andere = [3.2, 3.24, 3.19, 3.22, 3.2, 3.21].map((v, i) => ({ ...reihe([...VORHER, 2700])[i], id: `s-${i}`, testSlug: 'sprint_20m', score: v, protocol: undefined }) as unknown as StoredResult)
  const keys = woche([...reihe(ZWEITE), ...andere])
  expect(keys).toEqual(expect.arrayContaining(['heldBelow', 'otherWithin']))
  expect(keys).not.toContain('allWithin')
})

test('Der Formulierungsdienst nimmt die neuen Fakten an', () => {
  expect(sanitizeFacts([{ key: 'heldBelow', params: { slug: 'cooper_12min', day: '2026-06-04' } }, { key: 'otherWithin', params: { count: 2 } }])).not.toBeNull()
})

test('Gegenprobe: zurück auf dem alten Niveau bleibt «innerhalb»', () => {
  const r = reihe([...VORHER, 2200, 2700])
  expect(woche(r)).toContain('allWithin')
  expect(yearReview(r, [], 2026).situations).toMatchObject({ within: 1, drop: 0 })
})
