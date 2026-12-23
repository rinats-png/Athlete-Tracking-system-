import { writeFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { PUBLISHED_ERRORS, type PublishedError } from '../src/data/measurementError'
import { methodChoicesFor } from '../src/data/protocolV1'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { assessPerformance } from '../src/domain/performanceAssessment'
import type { RatingContext } from '../src/domain/referenceSelection'
import { APP_LOCALES } from '../src/i18n/locales'
import type { StoredResult } from '../src/lib/store/localStore'
import { emptyData } from '../src/lib/store/schema'
import { resetState } from './helpers'
import { netz } from './ohneNetz'

/**
 * Unabhängige Abnahme A25: ein veröffentlichter Messfehler nur beim passenden
 * Verfahren (docs/sprint/ABNAHMEKRITERIEN-2312.md, M1 bis M11).
 * Quelle selbst gelesen: 10.17159/2078-516X/2021/v33i1a12220, Tab. 1 und 3.
 * Erfundene Messungen, keine echten Personen.
 */
const SLUG = 'vertical_jump_reach'
/** Der Wert der Quelle, von mir abgetippt: So prüft die Regel sich auch, solange der Eintrag auf die Freigabe des Betreibers wartet (M9). */
const EINTRAG: PublishedError = {
  id: 'reach_chiwaridzo_2021', testSlug: SLUG, sem: 0.97, review: 'zweitgelesen_mit_auflage', expertReviewed: false, sample: 41, retestDays: [7, 7], minEarlier: 2,
  procedure: { method: 'reach_height', variant: { takeOff: 1 }, bestOf: 2 },
  group: { sex: 'male', ageMin: 16, ageMax: 18, levels: null, disciplineIds: ['rugby'] },
  source: { title: 'Chiwaridzo et al. 2021, S Afr J Sports Med', doi: '10.17159/2078-516x/2021/v33i1a12220', license: 'CC BY 4.0' },
}
const IM_BESTAND = PUBLISHED_ERRORS.find((e) => e.testSlug === SLUG)
const OHNE_WERT = 'Der Wert für die Reichhöhe ist nicht im Bestand (wartet auf Freigabe)'
type Roh = Omit<Partial<StoredResult>, 'protocol' | 'context'> & { protocol?: object; context?: object }

const sprung = (score: number, i: number, o: Roh = {}, slug = SLUG): StoredResult => {
  const { protocol, context, ...rest } = o
  return {
    id: `a${i}`, testSlug: slug, performedAt: new Date(Date.UTC(2026, 8, 1 + i * 14, 9)).toISOString(), createdAt: '2026-09-01T09:00:00.000Z',
    values: { jumpHeightCm: score, takeOff: 1 }, metrics: {}, score, bodyWeightKg: 80, ageYears: null, sex: null, assessmentId: null, photo: null,
    attempts: [{ jumpHeightCm: score - 1 }, { jumpHeightCm: score }, { jumpHeightCm: score - 2 }], attemptSelection: 'best',
    protocol: { version: null, method: 'reach_height', tester: 'A', deviation: '', abortReason: '', invalidAttempts: [], ...protocol },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: 'Kreide an der Wand', trainingStatus: '', ...context }, ...rest,
  } as unknown as StoredResult
}
const spieler = (o: Partial<RatingContext> = {}): RatingContext => ({ sex: 'male', birthDate: '2009-03-01', disciplineIds: ['rugby'], mainSport: { performanceLevel: 'advanced' } as RatingContext['mainSport'], ...o })
/** `neu` gilt für die beurteilte Messung, `alt` für die mittlere, `erste` für die älteste. */
const urteil = (werte: number[], { neu = {}, alt = {}, erste = {}, person = spieler() }: { neu?: Roh; alt?: Roh; erste?: Roh; person?: RatingContext } = {}) => {
  const n = werte.length - 1
  const rs = werte.map((v, i) => sprung(v, i, i === n ? neu : i === 0 ? erste : alt))
  return assessPerformance(rs, rs[n], { context: person, published: [EINTRAG] }).reliable
}
const GUT = [48, 48, 53]

test('M10: Grenze selbst gerechnet, 2,6 cm gilt nicht als Veränderung, 2,8 cm schon', () => {
  if (IM_BESTAND) expect(IM_BESTAND).toEqual(EINTRAG)
  const grenze = 1.96 * Math.sqrt(2) * 0.97
  // Die Quelle druckt 2,70.
  expect(Math.abs(grenze - 2.7)).toBeLessThan(0.02)
  expect(urteil([48, 48, 50.6]).verdict).toBe('within_noise')
  expect(urteil([48, 48, 50.8]).verdict).toBe('better')
  expect(urteil([48, 48, 45.4]).verdict).toBe('within_noise')
  expect(urteil([48, 48, 45.2]).verdict).toBe('worse')
  expect(urteil([48, 48, 50.8]).detectable!).toBeCloseTo(grenze, 6)
})

test.describe('M1 bis M3: genau eine Abweichung oder Lücke, an jeder Stelle der Reihe', () => {
  const fall: [string, Roh][] = [
    ['anderes Verfahren', { protocol: { method: 'contact_mat' } }], ['ohne Verfahren', { protocol: { method: null } }],
    ['mit Anlaufschritt', { values: { jumpHeightCm: 48, takeOff: 2 } }], ['Absprung unbekannt', { values: { jumpHeightCm: 48 } }],
    ['ohne Gerät', { context: { equipment: '' } }], ['anderes Gerät', { context: { equipment: 'Sprungmatte' } }],
    ['Mittel statt bester', { attemptSelection: 'mean' }], ['Versuche unbekannt', { attempts: [], attemptSelection: null }],
    ['nur ein gültiger Versuch', { protocol: { invalidAttempts: [{ index: 0, reason: 'other' }, { index: 2, reason: 'other' }] } }],
    ['Abweichung vermerkt', { protocol: { deviation: 'mit Weste' } }], ['Abbruch vermerkt', { protocol: { abortReason: 'Schmerz' } }],
  ]
  for (const [name, o] of fall)
    for (const stelle of ['neu', 'alt', 'erste'] as const)
      test(`${name}, ${stelle}: kein Urteil`, () => expect(urteil(GUT, { [stelle]: o })).toMatchObject({ verdict: null, literature: null }))
  for (const [name, o] of fall.filter(([n]) => n !== 'anderes Gerät'))
    test(`${name}, an allen dreien: kein Urteil`, () => expect(urteil(GUT, { neu: o, alt: o, erste: o })).toMatchObject({ verdict: null, literature: null }))
  test('Alter am Tag der Messung zählt: wer bei der ersten 15 war, bekommt keines', () => {
    expect(urteil(GUT, { person: spieler({ birthDate: '2010-09-10' }) }).verdict).toBeNull()
    expect(urteil(GUT, { person: spieler({ birthDate: '2010-08-20' }) }).verdict).toBe('better')
    // 19 am Tag der letzten Messung; die Quelle reicht bis 18,9.
    expect(urteil(GUT, { person: spieler({ birthDate: '2007-09-20' }) }).verdict).toBeNull()
  })
  test('zwei Messungen reichen nicht, die Quelle misst nach zwei Terminen zur Eingewöhnung', () => expect(urteil([48, 53]).verdict).toBeNull())
})

test('M2: jede fehlende Angabe steht in der Fachlogik beim Namen', () => {
  const fehlt = (o: Parameters<typeof urteil>[1]) => urteil(GUT, o).literatureMissing
  expect(fehlt({ neu: { protocol: { method: null } }, alt: { protocol: { method: null } }, erste: { protocol: { method: null } } })).toEqual(['method'])
  const ohneGeraet = { context: { equipment: '' } }
  expect(fehlt({ neu: ohneGeraet, alt: ohneGeraet, erste: ohneGeraet })).toEqual(['equipment'])
  expect(fehlt({ person: spieler({ sex: null }) })).toEqual(['sex'])
  expect(fehlt({ person: spieler({ birthDate: null }) })).toEqual(['age'])
  expect(fehlt({ person: spieler({ disciplineIds: [] }) })).toEqual(['discipline'])
  // Weicht zugleich etwas ab, hilft Nachtragen nicht: dann wird auch nichts verlangt.
  expect(fehlt({ person: spieler({ sex: null, disciplineIds: ['handball'] }) })).toEqual([])
})

test('MF-1: Steckmarken sind nicht die Kreide an der Wand der Quelle', () => {
  test.fail(true, 'Mangel MF-1: Reichhöhe fasst Wandmarkierung und Vertec zusammen, die Quelle mass nur mit Kreide')
  const vertec = { context: { equipment: 'Vertec' } }
  expect(urteil(GUT, { neu: vertec, alt: vertec, erste: vertec }).verdict).toBeNull()
})
test('MF-2: wechselt der Prüfer, gilt der Messfehler desselben Prüfers nicht', () => {
  test.fail(true, 'Mangel MF-2: die Quelle mass jede Person mit demselben Prüfer, die App erfasst ihn und prüft ihn nicht')
  expect(urteil(GUT, { neu: { protocol: { tester: 'B' } } }).verdict).toBeNull()
})

test('M4 und M5: alle Tests durchgerechnet', () => {
  const personen: RatingContext[] = [
    spieler(), spieler({ disciplineIds: ['football'], birthDate: '2006-06-01', mainSport: { performanceLevel: 'elite' } as never }),
    spieler({ sex: 'female', birthDate: '2002-06-01', mainSport: { performanceLevel: 'elite' } as never }), spieler({ sex: null, birthDate: null, disciplineIds: [], mainSport: undefined }),
  ]
  let saat = 7
  const zufall = () => (saat = (saat * 48271) % 2147483647) / 2147483647
  const zeilen: string[] = []
  for (const { slug } of TEST_CATALOG)
    for (const verfahren of [null, ...methodChoicesFor(slug)])
      for (const [p, person] of personen.entries())
        for (const n of [2, 3, 4, 5, 7]) {
          const rs = Array.from({ length: n }, (_, i) => sprung(Math.round((50 + zufall() * 3 + (i === n - 1 ? 9 : 0)) * 10) / 10, i, { protocol: { method: verfahren } }, slug))
          const r = assessPerformance(rs, rs[n - 1], { context: person }).reliable
          zeilen.push([slug, verfahren, p, n, r.basis, r.verdict, r.detectable?.toFixed(4)].join('|'))
          expect(!(n >= 5 && r.basis === 'published'), slug).toBe(true)
        }
  expect(new Set(zeilen.map((z) => z.split('|')[0])).size).toBe(TEST_CATALOG.length)
  expect([...new Set(zeilen.filter((z) => z.includes('|published|')).map((z) => z.split('|')[0]))]).toEqual(IM_BESTAND ? [SLUG] : [])
  if (process.env.ABNAHME_LISTE) writeFileSync(process.env.ABNAHME_LISTE, zeilen.join('\n'))
})

async function oeffnen(page: Page, rs: StoredResult[], locale = 'de', dunkel = false, person: object = {}) {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '2009-03-01', disciplineId: 'rugby', ...person })
  data.athletes[0].results = rs
  await page.evaluate(([store, l, d]) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
    localStorage.setItem('kydon.locale', l as string)
    localStorage.setItem('kydon.theme', d ? 'dark' : 'light')
  }, [data, locale, dunkel] as const)
  await page.goto(`/ergebnis/${rs[rs.length - 1].id}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('development')).toBeVisible()
}
const reihe = (o: Roh = {}, slug = SLUG) => GUT.map((v, i) => sprung(v, i, o, slug))
const SCHULE: Record<string, RegExp> = { de: /Schul/, en: /school/i, fr: /scolaire|lycée/i, es: /escolar/i, nl: /school/i, da: /skole/i, sv: /skol/i, nb: /skole/i }

for (const [i, locale] of APP_LOCALES.entries())
  test(`M11 ${locale}: Grenze, Gruppe, Schulniveau, Prüfstand und Quelle stehen da, 320 px`, async ({ page }) => {
    test.skip(!IM_BESTAND, OHNE_WERT)
    await page.setViewportSize({ width: 320, height: 720 })
    await oeffnen(page, reihe(), locale, i % 2 === 1)
    expect(await page.evaluate(() => document.documentElement.lang)).toBe(locale)
    const text = page.getByTestId('development-literature')
    await expect(text).toBeVisible()
    await expect(text).toContainText('41')
    await expect(text).toContainText('U19')
    await expect(text).toContainText(SCHULE[locale])
    await expect(text.getByRole('link')).toHaveAttribute('href', /10\.17159\/2078-516x\/2021\/v33i1a12220/)
    // Die Anzeige rechnet die Grenze in Prozent des Vergleichswerts um: 2,69 von 48 cm sind 5,6 %.
    await expect(page.getByTestId('development')).toContainText(/5[.,]6\s?%/)
    await expect(page.getByTestId('development')).not.toContainText('development.')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    if (process.env.ABNAHME_BILDER) await page.getByTestId('development').screenshot({ path: `${process.env.ABNAHME_BILDER}/mf-${locale}.png` })
  })

const OHNE_URTEIL = [
  ['burpee_test_3min', { reps: 50 }, { disciplineId: 'boxing', birthDate: '2003-01-01', performanceLevel: 'elite' }],
  ['ift_30_15', { vIftKmh: 18 }, { disciplineId: 'football', birthDate: '2006-06-01' }],
] as const
for (const [slug, values, person] of OHNE_URTEIL)
  for (const [i, locale] of APP_LOCALES.entries())
    test(`M6, M7, M11 ${slug} ${locale}: kein Urteil, Grund genannt, Speicher unverändert, 320 px`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 720 })
      const rs = reihe({ protocol: { method: null }, values }, slug)
      await oeffnen(page, rs, locale, i % 2 === 0, person)
      const block = page.getByTestId('development')
      await expect(block.getByTestId('development-comparison')).toHaveAttribute('data-verdict', 'unknown_error')
      await expect(block.getByTestId('development-literature')).toHaveCount(0)
      await expect(block.getByTestId('proven-offer')).toHaveCount(0)
      // Der Grund: noch zwei Messungen, dann lässt sich die eigene Schwankung schätzen.
      await expect(block.getByTestId('change-certainty').locator('xpath=following-sibling::p[1]')).toContainText('2')
      await expect(block).not.toContainText('development.')
      if (locale === 'de') await expect(block.getByTestId('change-certainty')).toHaveText('Noch offen')
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
      const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results)
      expect(gespeichert.map((r: StoredResult) => [r.id, r.score, r.protocol.method, r.context.equipment])).toEqual(rs.map((r) => [r.id, r.score, null, 'Kreide an der Wand']))
    })

test('MF-3 (M2): die Ergebnisseite nennt die fehlende Angabe', async ({ page }) => {
  test.skip(!IM_BESTAND, OHNE_WERT)
  await oeffnen(page, reihe({ context: { equipment: '' } }))
  await expect(page.getByTestId('change-certainty')).toHaveText('Noch offen')
  await expect(page.getByTestId('development')).toContainText(/Gerät/, { timeout: 3000 })
})

test('M2: die fehlende Angabe steht in 8 Sprachen bei 320 px, aber nicht, wenn Nachtragen nichts nützt', async ({ page }) => {
  test.skip(!IM_BESTAND, OHNE_WERT)
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 320, height: 720 })
  const texte = new Set<string>()
  for (const locale of APP_LOCALES) {
    await oeffnen(page, reihe({ context: { equipment: '' } }), locale)
    const text = await page.getByTestId('literature-missing').innerText()
    expect(text, locale).not.toMatch(/literature|\{\{/i)
    texte.add(text)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), locale).toBeLessThanOrEqual(320)
  }
  console.log([...texte].join(' | '))
  expect(texte.size).toBe(APP_LOCALES.length)
  // Anderes Verfahren: kein Nachtrag macht den Wert passend.
  await oeffnen(page, reihe({ context: { equipment: '' }, protocol: { method: 'force_plate' } }))
  await expect(page.getByTestId('development')).toBeVisible()
  await expect(page.getByTestId('literature-missing')).toHaveCount(0)
  await oeffnen(page, reihe())
  await expect(page.getByTestId('change-certainty')).toBeVisible()
  await expect(page.getByTestId('literature-missing')).toHaveCount(0)
})

for (const [name, reihen, person, erwartet] of [
  ['mit Literaturwert', reihe(), {}, 'better'],
  ['Burpees', reihe({ protocol: { method: null }, values: { reps: 50 } }, 'burpee_test_3min'), OHNE_URTEIL[0][2], 'unknown_error'],
] as const)
  test(`M11 ohne Netz: ${name}`, async ({ page, context }) => {
    test.skip(erwartet === 'better' && !IM_BESTAND, OHNE_WERT)
    await oeffnen(page, [...reihen], 'de', false, person)
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    await page.reload()
    await expect(page.getByTestId('development-comparison')).toHaveAttribute('data-verdict', erwartet)
    await netz(context, false)
    await page.reload()
    await expect(page.getByTestId('development-comparison')).toHaveAttribute('data-verdict', erwartet)
    await netz(context, true)
  })

test('MF-4 (M6): der Bericht, auf den «Im Bericht festhalten» führt, trägt dasselbe Urteil', async ({ page }) => {
  test.skip(!IM_BESTAND, OHNE_WERT)
  test.fail(true, 'Mangel MF-4: die Ergebnisseite urteilt mit dem Literaturwert, Bericht und Listen kennen ihn nicht')
  await oeffnen(page, reihe())
  await expect(page.getByTestId('change-certainty')).toHaveText(/^Besser/)
  await page.getByTestId('proven-offer').getByRole('link').click()
  await page.waitForURL('**/bericht')
  await expect(page.getByTestId('development')).toHaveCount(0)
  await expect(page.locator('main')).toContainText(/Reichhöhe/)
  const text = await page.locator('main').innerText()
  if (process.env.ABNAHME_BILDER) writeFileSync(`${process.env.ABNAHME_BILDER}/bericht.txt`, text)
  expect(text).toMatch(/mehr als (die|der)[^.]*(Schwankung|Messfehler)|5,6\s?%/)
})

test('MF-5: auf derselben Seite steht nicht, ein Urteil gehe erst ab der fünften Messung', async ({ page }) => {
  test.skip(!IM_BESTAND, OHNE_WERT)
  test.fail(true, 'Mangel MF-5: neben «Besser, mehr als die übliche Schwankung» steht «Ab der fünften lässt sich sagen, ob ein Unterschied mehr ist»')
  await oeffnen(page, reihe())
  await expect(page.getByTestId('change-certainty')).toHaveText(/^Besser/)
  await expect(page.locator('main')).toContainText('Damit die nächste Messung vergleichbar ist')
  expect(await page.locator('main').innerText()).not.toMatch(/Ab der fünften lässt sich sagen, ob/)
})
