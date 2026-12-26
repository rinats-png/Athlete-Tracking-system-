import { expect, test } from '@playwright/test'
import { baselineComparisons } from '../src/domain/analyticsCompare'
import { coachProof } from '../src/domain/coachProof'
import { mondayBrief } from '../src/domain/mondayBrief'
import { assessPerformance } from '../src/domain/performanceAssessment'
import { athleteToday, changeCounts, recentChanges } from '../src/domain/performanceView'
import { ratingContextOf } from '../src/domain/referenceSelection'
import { blockReport, nextBlockSuggestion } from '../src/domain/trainingBlock'
import { goalProgress } from '../src/domain/testGoal'
import { yearReview } from '../src/domain/yearReview'
import { readFileSync } from 'node:fs'
import { answer } from '../src/domain/askKydon'
import { changeReport, heldChange, heldKey } from '../src/domain/change'
import { emptyData } from '../src/lib/store/schema'
import type { StoredData, StoredResult } from '../src/lib/store/localStore'
import { sanitizeFacts } from '../supabase/functions/_shared/phrase'
import { ADVICE_OFF_REASON, PLAN_OFF_REASON, PLAN_ON, SKIP_ADVICE, openComparisons } from './helpers'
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

/** Zeitraum mit Anfang und Ende, vergleichbare Messungen, benannter Vergleichswert. `tage`: Abstand der Messungen in Zehnerschritten. */
const satzBis = (schritte: number, ende = 0) => {
  const tag = (d: number) => new Intl.DateTimeFormat('de', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(HEUTE.getTime() - d * 86_400_000)).replace(/\./g, '\\.')
  return new RegExp(`Vom ${tag(1 + (ende + schritte) * 10)} bis ${tag(1 + ende * 10)} lag jede vergleichbare Messung \\(je Tag die letzte\\) deutlich unter dem Mittel der 4 Messungen vor dem ${tag(1 + (ende + schritte) * 10)}\\.`)
}
/** Sätze, die der Angabe daneben widersprechen. */
const WIDERSPRUCH = /Veränderung ist nicht belegt|zählt deshalb nicht als Veränderung|nicht belegen lässt|Kein beurteilter Test hat sich|Noch keine belegte Veränderung|keine Veränderung über der Messschwankung belegt|keine klare Veränderung/i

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
  test('7b. Die frühere von zwei Messungen eines Tages trägt keine Angabe, der Satz spricht von der letzten', () => {
    const r = reihe(ZWEITE)
    const spaeter = { ...r[6], id: 'abends', score: 2700, performedAt: new Date(Date.parse(r[6].performedAt) + 3_600_000).toISOString() }
    expect(heldChange(r, r[6])).not.toBeNull()
    expect(heldChange([...r, spaeter], r[6])).toBeNull()
    expect(heldChange([...r, spaeter], spaeter)).toBeNull()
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
      const satz = satzBis(werte.length - 6)
      for (const [pfad, ort] of [['/woche', 'week-win'], ['/brief', 'brief-finding'], ['/analyse/jahr', 'year-development'], ['/verlauf/test/cooper_12min', 'history-held'], ['/performance', 'perf-trend-held']] as const) {
        await page.goto(pfad)
        await expect(page.getByTestId(ort), pfad).toContainText(satz)
        await expect(page.locator('main'), pfad).not.toContainText(WIDERSPRUCH)
      }
      await page.goto('/performance')
      await expect(page.getByTestId('perf-change')).toContainText(satz)
      await page.goto(`/ergebnis/c-${werte.length - 1}`)
      await openComparisons(page)
      await expect(page.getByTestId('development-held')).toContainText(satz)
      await expect(page.getByTestId('noise-advantage')).toHaveCount(0)
      await expect(page.locator('main')).not.toContainText(WIDERSPRUCH)
      await expect(page.getByTestId('development-note-confirmation')).toHaveCount(0)
      for (const pfad of ['/einseiter', '/bericht']) {
        await page.goto(pfad)
        await expect(page.locator('main'), pfad).toContainText(satz)
        await expect(page.locator('main'), pfad).not.toContainText(WIDERSPRUCH)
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
  expect(sanitizeFacts([{ key: 'heldBelow', params: { slug: 'cooper_12min', firstDay: '2026-06-04', lastDay: '2026-06-14', points: 4 } }, { key: 'otherWithin', params: { count: 2 } }])).not.toBeNull()
})

test('Gegenprobe: zurück auf dem alten Niveau bleibt «innerhalb»', () => {
  const r = reihe([...VORHER, 2200, 2700])
  expect(woche(r)).toContain('allWithin')
  expect(yearReview(r, [], 2026).situations).toMatchObject({ within: 1, drop: 0 })
})

test.describe('Spätere Messungen wieder auf dem alten Niveau', () => {
  // c-5 und c-6 tief, danach drei Messungen auf dem alten Niveau.
  const danach = reihe([...ZWEITE, 2700, 2705, 2695])

  test('Alte Ergebnisseite: der Satz endet mit dem Tag jener Messung', async ({ page }) => {
    await page.clock.setFixedTime(HEUTE)
    await openStore(page, bestand(danach))
    await page.goto('/ergebnis/c-6')
    await openComparisons(page)
    await expect(page.getByTestId('development-held')).toContainText(satzBis(1, 3))
    await expect(page.locator('main')).not.toContainText(/Seit [^.]*\. ?\S* ?2026 (liegt|liegen)/)
    await page.goto('/verlauf/test/cooper_12min')
    await expect(page.getByTestId('history-held')).toHaveCount(0)
  })

  test('Blockbericht und Entwicklung der Blöcke: Zeitraum bis zum Retest, kein «nicht belegt» daneben', async ({ page }) => {
    test.skip(!PLAN_ON, PLAN_OFF_REASON)
    await page.clock.setFixedTime(HEUTE)
    const d = bestand(danach)
    const at = '2026-03-23T08:00:00.000Z'
    // Retest-Fenster 27. April bis 18. Mai: die jüngste Messung darin ist c-6 vom 15. Mai.
    d.athletes[0].trainingBlocks = [{ id: 'b1', family: 'combat_grappling', disciplineId: 'judo', phase: 'BUILD', startDay: '2026-03-23', weeks: 6, retestMetrics: ['cooper_12min'], sessions: [], completions: [], status: 'closed', createdAt: at, updatedAt: at }] as never
    await openStore(page, d)
    for (const [pfad, ort] of [['/plan/block', 'block-metric-cooper_12min'], ['/plan/entwicklung', 'dev-metric-b1-cooper_12min']] as const) {
      await page.goto(pfad)
      await expect(page.getByTestId(ort), pfad).toContainText(satzBis(1, 3))
      await expect(page.getByTestId(ort), pfad).not.toContainText(WIDERSPRUCH)
    }
  })
})

for (const lang of ['de', 'en', 'fr', 'es', 'nl', 'sv', 'nb', 'da']) {
  test(`Sprache ${lang}: Zeitraum, Zahl der Vergleichsmessungen und kein Widerspruch`, async ({ page }) => {
    const texte = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8'))
    for (const satz of Object.values(texte.change.held) as string[]) {
      for (const p of ['{{to}}', '{{n}}']) expect(satz).toContain(p)
      // Anfang des Zeitraums und Grenze des Vergleichswerts.
      expect(satz.split('{{from}}')).toHaveLength(3)
    }
    await page.clock.setFixedTime(HEUTE)
    await openStore(page, bestand(reihe(ZWEITE)))
    await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
    await page.goto('/ergebnis/c-6')
    await openComparisons(page)
    const held = page.getByTestId('development-held')
    const anfang = (texte.change.held.below as string).split('{{from}}')[0]
    await expect(held).toContainText(anfang)
    await expect(held).toContainText(/\b4\b/)
    await expect(held).not.toContainText('{{')
    // Der letzte Satz von «changeNoise» sagt «zählt nicht als Veränderung».
    const nein = (texte.meaning.changeNoise as string).split('{{limit}}')[1].split('. ').slice(1).join('. ')
    await expect(page.locator('main')).not.toContainText(nein)
  })
}

test('Leistungsprofil: die Angabe zählt auch, wenn drei Tests jünger sind', () => {
  const andere = ['sprint_10m', 'sprint_20m', 'sprint_30m'].flatMap((testSlug, k) =>
    [3.2, 3.24, 3.19, 3.22, 3.2, 3.21].map((v, i) => ({ ...reihe([...VORHER, 2700])[i], id: `${testSlug}-${i}`, testSlug, score: v, protocol: undefined, performedAt: new Date(HEUTE.getTime() - (6 - i) * 7_200_000 - (5 - i) * 86_400_000 - k * 1000).toISOString() }) as unknown as StoredResult),
  )
  const heute = athleteToday({ profile: emptyData().athletes[0].profile, results: [...reihe(ZWEITE), ...andere], workouts: [] }, HEUTE)
  expect(heute.changes.map((c) => c.slug)).not.toContain('cooper_12min')
  expect(heute.held).toMatchObject({ slug: 'cooper_12min', report: { held: { verdict: 'worse' } } })
})

test('Nächster Block: eine anhaltende Verbesserung zählt nur, wenn sie im Block begann', () => {
  const r = reihe([...VORHER, 3200, 3210])
  const block = (startDay: string, weeks: number) => ({ id: 'b1', family: 'combat_grappling', disciplineId: 'judo', phase: 'BUILD', startDay, weeks, retestMetrics: ['cooper_12min'], sessions: [], completions: [], status: 'closed', createdAt: startDay, updatedAt: startDay }) as never
  const offen = (b: never) => nextBlockSuggestion(b, blockReport(b, r, '2026-06-15')).unproven
  expect(heldChange(r, r.at(-1)!)).toMatchObject({ verdict: 'better', since: r[5].performedAt })
  // Die Verbesserung kam am 4. Juni: vor dem Block ab 8. Juni, im Block ab 1. Juni.
  expect(offen(block('2026-06-08', 1))).toEqual(['cooper_12min'])
  expect(offen(block('2026-06-01', 2))).toEqual([])
})

test('Nächster Block: Verbesserung von vor dem Block, der Hinweis spricht nur von diesem Block', async ({ page }) => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  test.skip(SKIP_ADVICE, ADVICE_OFF_REASON)
  await page.clock.setFixedTime(HEUTE)
  const d = bestand(reihe([...VORHER, 3200, 3210]))
  const at = '2026-06-08T08:00:00.000Z'
  d.athletes[0].trainingBlocks = [{ id: 'b1', family: 'combat_grappling', disciplineId: 'judo', phase: 'BUILD', startDay: '2026-06-08', weeks: 1, retestMetrics: ['cooper_12min'], sessions: [], completions: [], status: 'active', createdAt: at, updatedAt: at }] as never
  await openStore(page, d)
  await page.goto('/plan/block')
  await expect(page.getByTestId('block-metric-cooper_12min')).toContainText('deutlich über dem Mittel')
  await expect(page.getByTestId('block-next-unproven')).toContainText('in diesem Block keine Verbesserung')
})
