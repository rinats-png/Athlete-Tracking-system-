import { readFileSync, readdirSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { TRAINING_RULES } from '../src/data/trainingRules'
import { proposeAdjustment, reviewFeedback } from '../src/domain/adaptation'
import { contextNotes } from '../src/domain/fuelPlan'
import { isKnownAdult } from '../src/domain/minor'
import { importPlan } from '../src/domain/planFile'
import { findFinding } from '../src/domain/runFinding'
import type { RunMetrics } from '../src/domain/runMetrics'
import { eligibleRules, needsSupervisionNote } from '../src/domain/trainingRules'
import { heatKey, needsEffortConfirmation } from '../src/features/tests/preparation'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'
import { openDemo, openGuest, readDict } from './helpers'
import { netz } from './ohneNetz'

/**
 * Unabhängige Abnahme der Schutzregeln (docs/sprint/ABNAHMEKRITERIEN-NEU.md,
 * A17). Geprüft wird gegen den Wortlaut in vorschlaege.md, L1–L13, L19, 11, 12.
 */

const LANGS = ['de', 'en', 'fr', 'es', 'nl', 'sv', 'nb', 'da'] as const
/** Stoffnamen in allen acht Sprachen (Koffein, Kreatin, Bicarbonat, Beta-Alanin). */
const STOFF = /[ck]of?fe[iï]n|caff?[eé][iíï]n|cr[eé]atin|kreatin|bi[ck]arbonat|alanin/i
const wort = (lang: string, key: string): string => key.split('.').reduce((o, k) => o[k], readDict(lang)) as unknown as string

// --- Regeln ohne Oberfläche -------------------------------------------------------

test('S1: der 18. Geburtstag gilt auf den Tag, unmögliche Daten belegen nichts', () => {
  expect(isKnownAdult('2008-12-23', '2026-12-22')).toBe(false)
  expect(isKnownAdult('2008-12-22', '2026-12-22')).toBe(true)
  expect(isKnownAdult('2009-01-01', '2026-12-31')).toBe(false)
  // 29. Februar: 2026 ist kein Schaltjahr.
  expect(isKnownAdult('2008-02-29', '2026-02-28')).toBe(false)
  expect(isKnownAdult('2008-02-29', '2026-03-01')).toBe(true)
  for (const falsch of [null, undefined, '', '2000', '2000-02-30', '1999-02-29', '2030-01-01', '1800-01-01', '01.01.1990', 'unbekannt'])
    expect(isKnownAdult(falsch, '2026-12-22'), String(falsch)).toBe(false)
})

test('S3: Kontexthinweise ohne belegtes Alter nennen in keiner Sprache einen Stoff', () => {
  const alle = new Set<string>()
  for (const klima of ['cold', 'normal', 'hot'] as const)
    for (const reise of ['none', 'trip', 'zones'] as const)
      for (const n of contextNotes(klima, reise)) alle.add(n.id)
  expect(alle.size).toBeGreaterThan(0)
  for (const l of LANGS) for (const id of alle) expect(wort(l, `fueling.context.notes.${id}`), `${l} ${id}`).not.toMatch(STOFF)
  // Gegenprobe des Suchmusters: der gesperrte Hinweis würde in jeder Sprache erkannt.
  for (const l of LANGS) expect(wort(l, 'fueling.context.notes.hot_caffeine'), l).toMatch(STOFF)
})

test('S8: ohne Bestätigung laufen nur die fünf Tests, die nicht an die Grenze gehen', () => {
  expect(TEST_CATALOG.filter((t) => !needsEffortConfirmation(t)).map((t) => t.slug).sort()).toEqual(
    ['hr_drift_test', 'reaction_choice_tap', 'reaction_simple_tap', 'submax_efficiency_bike', 'vt1_talk_test'])
})

test('S10: Hitzehinweis bei jedem Ausdauertest und bei langen Belastungen im Freien, ohne Gradzahl', () => {
  const ausdauer = TEST_CATALOG.filter((t) => t.dimension === 'endurance')
  expect(ausdauer.length).toBeGreaterThan(20)
  for (const t of ausdauer) expect(heatKey(t), t.slug).not.toBeNull()
  for (const slug of ['murph', 'loaded_march', 'sled_push', 'obstacle_course_sim', 'hyrox_simulation', 'repeated_sprint_ability', 'wall_balls_75', 'fran', 'grace', 'burpee_test_3min'])
    expect(heatKey(TEST_CATALOG.find((t) => t.slug === slug)!), slug).not.toBeNull()
  for (const l of LANGS) for (const k of ['heat', 'heatOutdoor', 'heatWater', 'heatWhy']) expect(wort(l, `prep.${k}`).replace('112', ''), `${l} ${k}`).not.toMatch(/\d/)
  // Im Wasser zuerst heraus: Kühlen und Notruf kommen danach.
  const wasser = { de: 'zuerst aus dem Wasser holen', en: 'get them out of the water first', fr: 'd’abord sortir la personne de l’eau', es: 'primero sacar a la persona del agua', nl: 'eerst uit het water halen', da: 'først have personen op af vandet', sv: 'först få upp personen ur vattnet', nb: 'først få personen opp av vannet' }
  for (const l of LANGS) expect(wort(l, 'prep.heatWater').toLowerCase(), l).toContain(wasser[l].toLowerCase())
  // Der Hinweis passt zum Ort: Strecke, Wasser, Gerät oder Halle; Sprünge und Reaktion tragen keinen.
  const orte = Object.fromEntries(['run_5k', 'loaded_march', 'swim_400m', 'row_2000m', 'fran', 'standing_broad_jump', 'reaction_simple_tap'].map((slug) => [slug, heatKey(TEST_CATALOG.find((t) => t.slug === slug)!)]))
  expect(orte).toEqual({ run_5k: 'prep.heatOutdoor', loaded_march: 'prep.heatOutdoor', swim_400m: 'prep.heatWater', row_2000m: 'prep.heat', fran: 'prep.heat', standing_broad_jump: null, reaction_simple_tap: null })
  // Jeder Eintrag der Ortsliste ist ein Test mit Hinweis: Ein Tippfehler im Namen fiele sonst nicht auf.
  const orteListe = readFileSync('src/domain/heatAdvice.ts', 'utf-8').match(/(?<=^|[\s[])'[a-z0-9_]+'(?=,)/gm)!.map((s) => s.slice(1, -1))
  expect(orteListe.length).toBeGreaterThan(40)
  for (const slug of orteListe) expect(TEST_CATALOG.some((t) => t.slug === slug), slug).toBe(true)
})

test('S11: keine WBGT-Grenze von 28 °C, weder im Katalog noch in einer Übersetzung', () => {
  const dateien = ['src/data/testProcedureLibrary.ts', ...readdirSync('src/i18n/content').map((f) => `src/i18n/content/${f}`)]
  expect(dateien.length).toBeGreaterThan(7)
  let wbgt = 0
  for (const d of dateien)
    for (const zeile of readFileSync(d, 'utf8').split('\n').filter((z) => z.includes('WBGT'))) {
      wbgt++
      expect(zeile, d).not.toMatch(/28\s*°/)
    }
  expect(wbgt).toBeGreaterThan(0)
})

test('S12: die Notfallzeile nennt in jeder Sprache Brustschmerz, Atemnot und Notruf, Brustschmerz zuerst', () => {
  const soll: Record<string, [RegExp, RegExp, RegExp]> = {
    de: [/Brustschmerz/, /Atemnot/, /Notruf/], en: [/chest pain/, /shortness of breath/, /emergency services/],
    fr: [/douleur dans la poitrine/, /essoufflement/, /secours/], es: [/dolor en el pecho/, /falta de aire/, /emergencias/],
    nl: [/pijn op de borst/, /kortademigheid/, /alarmnummer/], sv: [/bröstsmärta/, /andnöd/, /nödnumret/],
    nb: [/brystsmerter/, /tungpust/, /nødnummeret/], da: [/brystsmerter/, /åndenød/, /112/],
  }
  for (const l of LANGS) {
    const text = wort(l, 'health.symptoms.safety')
    const stellen = soll[l].map((r) => text.search(r))
    for (const s of stellen) expect(s, `${l}: ${text}`).toBeGreaterThanOrEqual(0)
    expect(stellen[0], l).toBeLessThan(stellen[1])
  }
})

test('S13: wiederholte Sprints nur von 14 bis 35, Aufsicht bei Maximalkraft bis zum 18. Geburtstag', () => {
  const hat = (ageYears: number | null) =>
    eligibleRules({ family: 'combat_grappling', mode: 'preview', trainingAgeYears: 10, ageYears }, TRAINING_RULES).some((r) => r.id === 'rst_30m')
  expect([13, 14, 35, 36, null].map(hat)).toEqual([false, true, true, false, true])
  expect(needsSupervisionNote('max_strength_80', '2008-12-23', '2026-12-22')).toBe(true)
  expect(needsSupervisionNote('max_strength_80', '2008-12-22', '2026-12-22')).toBe(false)
  // Ohne Geburtsdatum bleibt der Hinweis stehen: unbekannt ist nicht erwachsen.
  expect(needsSupervisionNote('max_strength_80', null, '2026-12-22')).toBe(true)
  expect(needsSupervisionNote('max_strength_80', '2000-02-30', '2026-12-22')).toBe(true)
})

test('S13: eine eingelesene Plandatei umgeht die Altersgrenze nicht', () => {
  const datei = JSON.stringify({ format: 'kydon-plan', version: 1, name: 'Fremd', weeks: 6, phase: 'GPP', sessions: [{ day: 1, intent: 'REPEATED_SPRINT', ruleId: 'rst_30m' }] })
  const art = (ageYears: number | null) => {
    let n = 0
    const r = importPlan(datei, { newId: () => `i${n++}`, now: '2026-12-22T09:00:00.000Z', startDay: '2026-12-22', disciplineId: 'judo', family: 'combat_grappling', trainingAgeYears: 5, ageYears, mode: 'preview' })
    return r.ok ? r.block.sessions[0].kind : r.error
  }
  expect([13, 14, 35, 36].map(art)).toEqual(['own', 'rule', 'rule', 'own'])
})

test('S14: nie ein automatischer Vorschlag nach oben, mit und ohne Einwilligung; die eigene Marke sperrt weiter', () => {
  const leicht = (day: string, pain = false) => ({ sessionId: day, day, durationMin: 45, rpe: 5, diarySessionId: null, avgHr: null, maxHr: null, feedback: 1, pain, planDay: null, sets: [], swaps: [] })
  const block = (...c: ReturnType<typeof leicht>[]) => ({ id: 'b', startDay: '2026-12-01', weeks: 6, sessions: [], completions: c }) as unknown as StoredTrainingBlock
  const b = block(leicht('2026-12-15'), leicht('2026-12-18'), leicht('2026-12-20'))
  expect(reviewFeedback(b, '2026-12-22', true)).toMatchObject({ eligible: true, reason: 'too_easy', suggestedPct: null })
  expect(reviewFeedback(b, '2026-12-22', false)).toMatchObject({ eligible: true, reason: 'too_easy_held', suggestedPct: null })
  // CLAUDE.md, Regel 11: keine Steigerung ohne Quelle. Alle Rückmeldungen 1 bis 5 aus zwei Einheiten, mit und ohne Schmerz.
  for (const x of [1, 2, 3, 4, 5]) for (const y of [1, 2, 3, 4, 5]) for (const pain of [false, true]) for (const bekannt of [false, true]) {
    const c = block({ ...leicht('2026-12-18', pain), feedback: x }, { ...leicht('2026-12-20'), feedback: y })
    const pct = reviewFeedback(c, '2026-12-22', bekannt).suggestedPct
    expect(pct ?? 0, `${x}/${y} Schmerz ${pain} Einwilligung ${bekannt}`).toBeLessThanOrEqual(0)
    // Die Rücknahme bleibt: Schmerz oder ein Mittel ab 4 schlägt weniger vor.
    if (pain || (x + y) / 2 >= 4) expect(pct ?? 0, `${x}/${y} Rücknahme`).toBeLessThan(0)
  }
  const p = block(leicht('2026-12-08', true), leicht('2026-12-18'), leicht('2026-12-20'))
  // 8. Dezember liegt genau 14 Tage zurück und zählt noch.
  expect(proposeAdjustment(p, 10, [], '2026-12-22', [p]).blocked).toBe(true)
  expect(proposeAdjustment(p, 10, [], '2026-12-24', [p]).blocked).toBe(false)
})

/** Werte für `findFinding`: jede der vier Warnungen einzeln ein- oder ausgeschaltet. */
const metriken = (an: { overload: boolean; jump: boolean; easy: boolean; hard: boolean }): RunMetrics =>
  ({
    form: { value: an.overload ? -25.1 : -25, fitness: 40, fatigue: 65 },
    jump: an.jump ? { start: '2026-12-14', km: 42, pct: 40 } : null,
    ramp: 3,
    zones: [120, 140, 155, 170],
    threshold: { hr: 165 },
    intensity: { easyRuns12w: Array.from({ length: 6 }, () => ({})), easyAboveZ3: an.easy ? 3 : 2, easyMedianHr: 141, hardSessions12w: 4, hardAtOrAboveThreshold: an.hard ? 2 : 1 },
    paceAtHr: null, predictions: null,
    consistency: { hitsLastSix: 4, activeDays: 20 }, totals: { runs: 25 },
  }) as unknown as RunMetrics

test('S15 und S16: Rangfolge der Lauf-Befunde in allen 16 Kombinationen, keiner davon «belegt»', () => {
  for (let i = 0; i < 16; i++) {
    const an = { overload: !!(i & 8), jump: !!(i & 4), easy: !!(i & 2), hard: !!(i & 1) }
    const soll = an.overload ? 'overload' : an.jump ? 'volume_jump' : an.easy ? 'easy_too_hard' : an.hard ? 'hard_too_hard' : 'steady'
    const f = findFinding(metriken(an))
    expect(f.kind, JSON.stringify(an)).toBe(soll)
    expect(f.basis, JSON.stringify(an)).toBe('hint')
  }
})

test('A17-1: auch der Befund «Tempo bei gleichem Puls hat sich bewegt» gilt nicht als belegt', () => {
  const m = { ...metriken({ overload: false, jump: false, easy: false, hard: false }), paceAtHr: { deltaSPerKm: -10, runsInBand: 10, bandLo: 140, bandHi: 150 } } as unknown as RunMetrics
  const f = findFinding(m)
  expect(f.kind).toBe('progress')
  expect(f.basis).toBe('hint')
})

test('S16: die Lücke unter 30 km steht in jeder Sprache unter jedem Befund, ungedeckte Aussagen sind weg', () => {
  for (const l of LANGS) {
    expect(wort(l, 'runs.dash.findingNote'), l).toMatch(/30\s*(Wochenk|k)/)
    expect(wort(l, 'runs.dash.findingNote'), l).toMatch(/30\s*%/)
  }
  expect(wort('de', 'runs.finding.hard_too_hard.text')).not.toContain('Erholung')
  expect(wort('de', 'runs.finding.volume_jump.text')).not.toContain('nachkommt')
  expect(wort('de', 'runs.finding.easy_too_hard.text')).not.toContain('mittleren Bereich')
})

test('S17: jeder neue Schutztext nennt sich eigene Regel und ungeprüft, in 8 Sprachen', () => {
  const marke: Record<string, RegExp> = {
    de: /KYDON-Regel, nicht wissenschaftlich geprüft/, en: /KYDON rule, not scientifically reviewed/, fr: /Règle KYDON, non vérifiée scientifiquement/,
    es: /Regla de KYDON, sin revisión científica/, nl: /KYDON-regel, niet wetenschappelijk getoetst/, sv: /KYDON-regel, inte vetenskapligt granskad/,
    nb: /KYDON-regel, ikke vitenskapelig vurdert/, da: /KYDON-regel, ikke videnskabeligt efterprøvet/,
  }
  const texte = ['peak.age', 'fueling.supplements.minor', 'nutrition.reference.minor', 'fueling.weight.minor', 'fueling.weight.fastLoss', 'fueling.sessions.gainWarning',
    'prep.warningSigns', 'prep.notToday', 'prep.groupWarning', 'prep.heat', 'prep.heatOutdoor', 'prep.heatWater', 'plan.supervision', 'adapt.painUnknown',
    'runs.dash.findingNote', 'runs.finding.volume_jump.text', 'runs.finding.overload.text', 'runs.finding.easy_too_hard.text', 'runs.finding.hard_too_hard.text']
  for (const l of LANGS) for (const k of texte) expect(wort(l, k), `${l} ${k}`).toMatch(marke[l])
})

// --- Oberfläche -------------------------------------------------------------------

/**
 * Voller Bestand: 28 Tage Gewicht und Essen, Band, Peak Week. `tage`: Abstand
 * zum 18. Geburtstag im Kalender des Browsers (1 = morgen, 0 = heute), `null` =
 * kein Geburtsdatum.
 */
async function person(page: Page, tage: number | null, lang = 'de', band = { minPctWeek: -0.7, maxPctWeek: -0.3 }) {
  await openGuest(page)
  await page.evaluate(([plus, sprache, spanne]) => {
    const pad = (n: number) => String(n).padStart(2, '0')
    const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    const now = new Date()
    const back = (n: number) => key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n, 12))
    const leer = { sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '' }
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const a = store.athletes[0]
    Object.assign(a.profile, { heightCm: 170, sex: 'male', disciplineId: 'judo', birthDate: plus == null ? null : key(new Date(now.getFullYear() - 18, now.getMonth(), now.getDate() + plus, 12)) })
    a.diary = Array.from({ length: 28 }, (_, i) => ({ id: `e${i}`, day: back(i), weightKg: 60 + i * 0.1, ...leer, createdAt: `${back(i)}T08:00:00.000Z`, updatedAt: `${back(i)}T08:00:00.000Z` }))
    a.meals = Array.from({ length: 28 }, (_, i) => ({ id: `m${i}`, day: back(i), slot: 'lunch', items: [{ id: `p${i}`, foodKey: null, name: 'Essen', source: 'custom', grams: 1000, per100: { kcal: 240, protein: 12, fat: 7, carbs: 30, fiber: 2 }, barcode: null }], note: '', createdAt: `${back(i)}T12:00:00.000Z`, updatedAt: `${back(i)}T12:00:00.000Z` }))
    a.nutrition = { pal: 1.55, weightRateBand: spanne }
    a.peakWeeks = [{ id: 'w1', name: 'Alt', eventDate: back(0), days: [{ id: 'pd', day: back(0), stage: 'peak', weightKg: 60, lookIndex: null, giComfort: null, posingMin: null, note: 'Alter Tag', createdAt: `${back(0)}T08:00:00.000Z`, updatedAt: `${back(0)}T08:00:00.000Z` }], note: '', createdAt: `${back(0)}T08:00:00.000Z`, updatedAt: `${back(0)}T08:00:00.000Z` }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.locale', sprache)
  }, [tage, lang, band] as const)
}
const athlet = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0])
const auf = async (page: Page, pfad: string) => {
  await page.goto(pfad, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
}

for (const [name, tage] of [['einen Tag vor dem 18. Geburtstag', 1], ['ohne Geburtsdatum', null]] as const) {
  test(`S4/S5: ${name} kein Umsatz und kein Band, Essen bleibt, der Bestand bleibt gleich`, async ({ page }) => {
    await person(page, tage)
    await auf(page, '/ernaehrung')
    const main = page.getByRole('main')
    await expect(page.getByTestId('nutrition-reference-minor')).toBeVisible()
    await expect(main).not.toContainText('konnten nicht gelesen werden')
    await expect(main).toContainText(/2[.\u202f ]?400/) // gegessene Menge
    await expect(main).not.toContainText(/Mifflin|\bPAL\b|Berechneter Umsatz|Beobachteter Umsatz/)
    await expect(page.getByTestId('weight-band').locator('input, [role="spinbutton"], [role="textbox"]')).toHaveCount(0)
    await expect(page.getByTestId('weight-band')).not.toContainText(/0,7|0,3/)
    expect((await athlet(page)).nutrition).toEqual({ pal: 1.55, weightRateBand: { minPctWeek: -0.7, maxPctWeek: -0.3 } })
  })

  test(`S2: ${name} Peak Week nur lesen und löschen`, async ({ page }) => {
    await person(page, tage)
    await auf(page, '/peakweek')
    await expect(page.getByTestId('peak-age')).toBeVisible()
    await expect(page.getByRole('main').locator('input, textarea, select')).toHaveCount(0)
    await expect(page.getByRole('main')).toContainText('Alter Tag')
    await page.getByTestId('peak-w1').getByRole('button', { name: 'Löschen' }).click()
    const ja = page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: /Löschen/ })
    if (await ja.count()) await ja.click()
    await expect.poll(async () => (await athlet(page)).peakWeeks.length).toBe(0)
  })
}

test('S19: am 18. Geburtstag ist alles da: Umsatz, Band, Stoffliste, Peak Week', async ({ page }) => {
  await person(page, 0)
  await auf(page, '/ernaehrung')
  await expect(page.getByTestId('nutrition-reference')).toContainText('Mifflin')
  await expect(page.getByTestId('nutrition-reference')).toContainText('Beobachteter Umsatz')
  await expect(page.getByTestId('weight-band').locator('input')).toHaveCount(2)
  await auf(page, '/fuel')
  await expect(page.getByTestId('fuel-supp-caffeine')).toBeVisible()
  await auf(page, '/peakweek')
  await expect(page.getByTestId('peak-age')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Neue/ }).first()).toBeVisible()
})

for (const lang of LANGS) {
  test(`S3 ${lang}: unter 18 nennt keine Ernährungs-, Fuel- oder HYROX-Programmseite einen Stoff`, async ({ page }) => {
    await person(page, 1, lang)
    for (const pfad of ['/ernaehrung', '/fuel', '/plan/programme/PLN_HYROX_PERF_12W']) {
      await auf(page, pfad)
      await expect(page.locator('html')).toHaveAttribute('lang', new RegExp(`^${lang}`))
      if (pfad === '/fuel') {
        await expect(page.getByTestId('fuel-doping')).toBeVisible()
        await expect(page.getByTestId('fuel-supp-minor')).toHaveText(wort(lang, 'fueling.supplements.minor'))
      }
      expect(((await page.getByRole('main').textContent()) ?? '').match(STOFF), pfad).toBeNull()
    }
  })
}

test('S3: auch bei gewählter Hitze erscheint unter 18 kein Hinweis zu Koffein, am 18. Geburtstag schon', async ({ page }) => {
  for (const [tage, da] of [[1, false], [0, true]] as const) {
    await person(page, tage)
    await auf(page, '/fuel')
    await page.getByRole('main').getByText(wort('de', 'fueling.context.cond.hot'), { exact: true }).first().click()
    await expect(page.getByRole('main')).toContainText(wort('de', 'fueling.context.notes.hot_fluid'))
    expect(((await page.getByRole('main').textContent()) ?? '').includes(wort('de', 'fueling.context.notes.hot_caffeine')), String(tage)).toBe(da)
  }
})

test('S6: Warnung ab −1,1 % je Woche über die Eingabe, nicht bei −1,0 %; gespeichert wird trotzdem', async ({ page }) => {
  await person(page, -400)
  await auf(page, '/ernaehrung')
  const unten = page.getByTestId('weight-band').locator('input').first()
  const setze = async (v: string) => { await unten.fill(v); await unten.press('Tab') }
  await setze('-1')
  await expect.poll(async () => (await athlet(page)).nutrition.weightRateBand.minPctWeek).toBe(-1)
  await expect(page.getByTestId('weight-fast-loss')).toHaveCount(0)
  await setze('-1,1')
  await expect.poll(async () => (await athlet(page)).nutrition.weightRateBand.minPctWeek).toBe(-1.1)
  await expect(page.getByTestId('weight-fast-loss')).toBeVisible()
})

test('S7: Zunahme nur an einer älteren Einheit: Zeile heisst «Massezunahme», keine Warnung', async ({ page }) => {
  await person(page, -400)
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const s = (id: string, vor: number, nach: number) => [{ id, kind: 'endurance', durationMin: 90, rpe: 6, note: '', massBeforeKg: vor, massAfterKg: nach, fluidMl: 1000 }]
    store.athletes[0].diary[4].sessions = s('alt', 70, 70.7)
    store.athletes[0].diary[1].sessions = s('neu', 70, 69.3)
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
  await auf(page, '/ernaehrung')
  const panel = page.getByTestId('fuel-sessions')
  await expect(panel).toContainText('Massezunahme 1,0 %')
  await expect(panel).toContainText('Masseverlust 1,0 %')
  await expect(page.getByTestId('fuel-gain-warning')).toHaveCount(0)
})

for (const slug of ['back_squat_1rm', 'sprint_30m', 'plank_hold', 'cooper_12min', 'grip_strength']) {
  test(`S8 ${slug}: Warnzeichen und «heute nicht» stehen vor dem Häkchen`, async ({ page }) => {
    await openGuest(page)
    await auf(page, `/tests/${slug}`)
    const zeichen = page.locator('[data-field="abort"]').getByText(wort('de', 'prep.warningSigns'))
    const nicht = page.getByTestId('effort-gate').getByText(wort('de', 'prep.notToday'))
    const haken = page.getByTestId('effort-gate').getByRole('checkbox')
    await expect(zeichen).toBeVisible()
    await expect(nicht).toBeVisible()
    await expect(haken).not.toBeChecked()
    const y = async (l: typeof haken) => (await l.boundingBox())!.y
    expect(await y(zeichen)).toBeLessThan(await y(nicht))
    expect(await y(nicht)).toBeLessThan(await y(haken))
  })
}

test('S8: die Bestätigung hinterlässt keine Spur im Speicher', async ({ page }) => {
  await openGuest(page)
  await auf(page, '/tests/grip_strength')
  const speicher = () => page.evaluate(() => JSON.stringify(Object.entries({ ...localStorage, ...sessionStorage }).sort()))
  const vorher = await speicher()
  await page.getByTestId('effort-gate').getByRole('checkbox').check()
  await expect(page.getByTestId('effort-gate')).toContainText(wort('de', 'prep.confirmed'))
  await page.waitForTimeout(500)
  expect(await speicher()).toBe(vorher)
})

test('S9: im Gruppentest steht der Hinweis, und der Wert lässt sich trotzdem speichern', async ({ page }) => {
  await openDemo(page)
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.role = 'coach'
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await auf(page, '/trainer/gruppentest?test=grip_strength')
  const anzahl = () => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes.flatMap((a: { results: { testSlug: string }[] }) => a.results).filter((r: { testSlug: string }) => r.testSlug === 'grip_strength').length)
  const vorher = await anzahl()
  const hinweis = page.getByTestId('group-warning')
  await expect(hinweis).toHaveText(wort('de', 'prep.groupWarning'))
  await expect(hinweis.getByRole('checkbox')).toHaveCount(0)
  await page.locator('main ul li input[inputmode="decimal"]').first().fill('44')
  await page.getByRole('button', { name: /Werte? speichern/ }).click()
  await expect.poll(anzahl).toBe(vorher + 1)
})

const ueberlauf = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > innerWidth)

test('S18: 320 px in allen acht Sprachen ohne waagrechtes Rollen', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 320, height: 720 })
  await person(page, 1)
  const breit: string[] = []
  for (const l of LANGS) {
    await page.evaluate((s) => localStorage.setItem('kydon.locale', s), l)
    for (const pfad of ['/ernaehrung', '/fuel', '/peakweek', '/tests/cooper_12min']) {
      await auf(page, pfad)
      await expect(page.getByRole('main')).toContainText(wort(l, { '/ernaehrung': 'nutrition.reference.minor', '/fuel': 'fueling.supplements.minor', '/peakweek': 'peak.age', '/tests/cooper_12min': 'prep.notToday' }[pfad]!))
      if (await ueberlauf(page)) breit.push(`${l} ${pfad}`)
    }
  }
  expect(breit).toEqual([])
})

for (const thema of ['light', 'dark'] as const) {
  test(`S18: 320 px, ${thema}, axe auf den Schutzseiten`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 })
    await person(page, 1)
    await page.evaluate((t) => localStorage.setItem('kydon.theme', t), thema)
    const befunde: string[] = []
    for (const pfad of ['/ernaehrung', '/fuel', '/peakweek', '/tests/cooper_12min']) {
      await auf(page, pfad)
      if (await ueberlauf(page)) befunde.push(`${pfad} breiter als der Bildschirm`)
      const { violations } = await new AxeBuilder({ page }).include('main').analyze()
      befunde.push(...violations.map((v) => `${pfad} ${v.id}: ${v.nodes[0].target}`))
    }
    expect(befunde).toEqual([])
  })
}

test('S18: ohne Netz stehen Sperre und Warnzeichen', async ({ page, context }) => {
  await person(page, 1)
  await auf(page, '/tests/cooper_12min')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await page.reload()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await auf(page, '/ernaehrung')
  await netz(context, false)
  await auf(page, '/ernaehrung')
  await expect(page.getByTestId('nutrition-reference-minor')).toBeVisible()
  await auf(page, '/peakweek')
  await expect(page.getByTestId('peak-age')).toBeVisible()
  await auf(page, '/tests/cooper_12min')
  await expect(page.locator('[data-field="abort"]')).toContainText('Brustschmerz')
})
