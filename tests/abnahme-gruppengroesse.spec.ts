import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { compareToEntry, REFERENCES } from '../src/data/references'
import { APP_LOCALES } from '../src/i18n/locales'
import type { StoredResult } from '../src/lib/store/localStore'
import { emptyData } from '../src/lib/store/schema'
import { exclusionOf } from '../src/domain/referenceSelection'
import { resetState } from './helpers'
import { withReference } from './referenceFixture'

/**
 * Unabhängige Abnahme A15: abgestufte Darstellung der Vergleichsgruppen.
 * Kriterien V1 bis V16 in `docs/sprint/ABNAHMEKRITERIEN-NEU.md`, festgelegt vor dem Bau.
 *
 * Damit DERSELBE Datensatz bei jeder Grösse an jeder Stelle steht, ersetzt der Fall im
 * ausgelieferten Bündel nur die Personenzahl; Werte, Regeln und Anzeige bleiben die der App.
 */
test.use({ serviceWorkers: 'block' })
const GRIFF = REFERENCES.find((e) => e.id === 'griff-genofit-male-30-39')!

async function mitPersonen(page: Page, n: number) {
  let ersetzt = 0
  await page.unroute('**/assets/*.js').catch(() => {})
  await page.route('**/assets/*.js', async (route) => {
    const antwort = await route.fetch().catch(() => null)
    if (!antwort) return void (await route.abort().catch(() => {}))
    const body = await antwort.text()
    const neu = body.replace(/\b(\w+)\.persons\?\?\1\.source\.n\b/g, (_, e) => { ersetzt++; return `(${e}.testSlug==="grip_strength"?${n}:${e}.persons??${e}.source.n)` })
    await route.fulfill({ response: antwort, body: neu })
  })
  return () => expect(ersetzt, 'Stelle im Bau gefunden').toBeGreaterThan(0)
}
const griff = (i: number, kg: number): StoredResult => {
  const at = new Date(Date.UTC(2026, 8, 1 + i * 14, 9)).toISOString()
  return { id: `griff-${i}`, testSlug: 'grip_strength', performedAt: at, createdAt: at, values: { gripKg: kg, gripLeftKg: kg, ...GRIFF.requires?.values }, metrics: { gripKg: kg, grip_mean_kg: kg }, score: kg, bodyWeightKg: 80, ageYears: GRIFF.ageMin, sex: 'male',
    assessmentId: null, photo: null, notes: '', attempts: [], attemptSelection: null, protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] }, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' } } as unknown as StoredResult
}
async function lade(page: Page, kg: number, { locale = 'de', role = 'solo', theme = 'dark' } = {}) {
  await resetState(page)
  const d = emptyData()
  Object.assign(d.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: `${2026 - GRIFF.ageMin}-01-10`, disciplineId: 'mma', testGoals: { grip_strength: kg + 5 } })
  d.athletes[0].results = [0, 1, 2, 3, 4].map((i) => griff(i, kg - 1 + i / 4))
  if (role === 'coach') {
    d.role = 'coach'
    d.athletes.push({ ...d.athletes[0], id: 'zweiter', name: 'Beispiel Eins', isSelf: false }, { ...d.athletes[0], id: 'dritter', name: 'Beispiel Zwei', isSelf: false })
    d.activeAthleteId = 'zweiter'
  }
  await page.evaluate(([x, l, t]) => { localStorage.setItem('kydon.data.v1', JSON.stringify(x)); localStorage.setItem('kydon.mode', 'guest'); localStorage.setItem('kydon.locale', l as string); localStorage.setItem('kydon.theme', t as string) }, [d, locale, theme] as const)
}
async function text(page: Page, pfad: string) {
  await page.goto(pfad, { waitUntil: 'load' })
  const main = page.locator('main').first()
  await expect(main).toHaveText(/\S{3}/, { timeout: 15_000 })
  await page.waitForTimeout(250)
  // Auch Zugeklapptes und Namen für Bildschirmleser zählen.
  return main.evaluate((m) => { m.querySelectorAll('details').forEach((x) => { x.open = true }); return `${(m as HTMLElement).innerText}\n${[...m.querySelectorAll('[aria-label],[title]')].map((x) => `${x.getAttribute('aria-label') ?? ''} ${x.getAttribute('title') ?? ''}`).join('\n')}` })
}
const TRAINER = ['/trainer', '/trainer/heatmap', '/trainer/vergleich', '/trainer/gruppenbericht', '/trainer/wochenbericht']

const OBEN = GRIFF.values!.at(-1)! + 6
const NAME = GRIFF.cohortLabel.de
/** Allgemeine Erklärungen, die bei jeder Grösse gleich dastehen, zählen nicht als Aussage über den Wert. */
const RANG = /(über|unter|zwischen|bis) (dem )?(Perzentil|P ?)\d|\bP ?\d{1,2}\b|Perzentil \d|Viertel|Quartil/
const ABSTAND = /gegenüber dem Median/
const SOLO = ['/ergebnis/griff-4', '/verlauf/test/grip_strength', '/tests/grip_strength', '/uebersicht', '/performance', '/analyse', '/verlauf', '/verlauf/werte', '/bericht', '/einseiter', '/sportmodul', '/sportanalyse', '/fragen', '/hinweise', '/brief', '/diagnostik', '/plan']

/** Je Grenze beide Seiten: was am Ergebnis stehen muss und was nirgends stehen darf. */
const GRENZEN: [number, { gruppe: boolean; abstand: boolean; klein: boolean; rang: RegExp | null }][] = [
  [1, { gruppe: false, abstand: false, klein: false, rang: null }], [29, { gruppe: false, abstand: false, klein: false, rang: null }],
  [30, { gruppe: true, abstand: false, klein: true, rang: null }], [49, { gruppe: true, abstand: false, klein: true, rang: null }],
  [50, { gruppe: true, abstand: true, klein: false, rang: null }], [119, { gruppe: true, abstand: true, klein: false, rang: null }],
  [120, { gruppe: true, abstand: false, klein: false, rang: /über Perzentil 75/ }], [199, { gruppe: true, abstand: false, klein: false, rang: /über Perzentil 75/ }],
  [200, { gruppe: true, abstand: false, klein: false, rang: /über Perzentil 90/ }], [399, { gruppe: true, abstand: false, klein: false, rang: /über Perzentil 90/ }],
  [400, { gruppe: true, abstand: false, klein: false, rang: /über Perzentil 95/ }],
]
for (const [n, soll] of GRENZEN)
  test(`V1 bis V6, V13: ${n} Personen, derselbe Wert an jeder Stelle der App`, async ({ page }) => {
    test.setTimeout(240_000)
    const fertig = await mitPersonen(page, n)
    for (const role of ['solo', 'coach'] as const) {
      await lade(page, OBEN, { role })
      for (const p of role === 'solo' ? SOLO : TRAINER) {
        const s = await text(page, p)
        if (!soll.gruppe) expect(s, p).not.toContain(NAME)
        if (!soll.abstand) expect(s, p).not.toMatch(ABSTAND)
        // Nirgends eine andere Einordnung als die erlaubte.
        for (const z of s.split('\n').filter((x) => RANG.test(x))) if (/\d|Viertel/.test(z)) expect(soll.rang ? z.replace(soll.rang, '') : z, `${p}: ${z}`).not.toMatch(/(über|unter|zwischen) Perzentil \d|\bP ?\d{1,2}\b|(oberst|unterst|erst|zweit|dritt|viert)\w* Viertel/)
        if (p.startsWith('/ergebnis')) {
          if (soll.gruppe) expect(s, 'Gruppe genannt').toContain(NAME)
          if (soll.klein) expect(s).toMatch(new RegExp(`kleine Stichprobe, ${n} Personen`))
          if (soll.abstand) expect(s).toMatch(ABSTAND)
          if (soll.rang) expect(s).toMatch(soll.rang)
        }
      }
    }
    fertig()
  })

test('V5: 120 bis 199 nennt zwischen zwei Quartilen nur den Bereich, nie einen gerechneten Rang', () => {
  for (const [wert, von, bis] of [[43, null, 25], [48, 25, 50], [54, 50, 75], [58, 75, null]] as const) for (const n of [120, 199]) {
    const c = compareToEntry({ ...GRIFF, persons: n }, wert, 'higher_is_better')
    expect([c.percentile, c.orientationPercentile ?? null, c.percentileRange], `${n} ${wert}`).toEqual([null, null, { from: von, to: bis }])
  }
})

test('V7, V9: belegte Personen gehen der Zahl der Einträge vor; unbekannt heisst kein Vergleich', () => {
  const q = (persons: number | undefined, n: number | null) => compareToEntry({ ...GRIFF, persons, source: { ...GRIFF.source, n } }, 60, 'higher_is_better').shown
  expect(q(45, 1000)!.tier).toBe('orientation')
  expect(q(25, 400)).toBeNull()
  expect([q(undefined, null), q(undefined, Number.NaN)]).toEqual([null, null])
  expect(q(60, null)!.tier).toBe('median')
})

test('V10, V11: grosse Gruppen heben keine andere Sperre auf, kleine werden nicht zusammengelegt', () => {
  const person = { sex: 'male', ageYears: 30, disciplineIds: ['mma'], values: { grip_mean_kg: 60, posture: 3 }, method: null, protocolVersion: null, bodyWeightKg: 80, protocolDeviated: false, mainSport: { disciplineId: 'mma', performanceLevel: null, position: '', weightClass: '' } }
  const e = { ...GRIFF, persons: 1000 }
  expect(exclusionOf(e, person as never)).toBeNull()
  for (const [was, x] of Object.entries({ alter: { ageYears: 40 }, altersluecke: { ageYears: null }, geschlecht: { sex: 'female' }, haltung: { values: { grip_mean_kg: 60, posture: 1 } }, abweichung: { protocolDeviated: true } }))
    expect(exclusionOf(e, { ...person, ...x } as never), was).not.toBeNull()
  // 24 und 25 Personen, nur im Geschlecht verschieden: beide bleiben unter 30.
  for (const n of [24, 25]) withReference({ testSlug: GRIFF.testSlug, metricKey: 'grip_mean_kg', method: 'median', median: 50, source: { study: 'Erfunden', n, license: 'published_values' } }, (r) => expect(compareToEntry(r, 60, 'higher_is_better').shown).toBeNull())
})

test('V12: kein Eintrag des Bestands rechnet Mittel und Streuung in einen Rang um', () => {
  expect(REFERENCES.filter((e) => e.method === 'mean_sd').map((e) => e.id)).toEqual([])
  for (const e of REFERENCES.filter((x) => x.mean != null && !x.values?.length)) {
    const c = compareToEntry(e, e.mean! * 1.1, e.direction ?? 'higher_is_better')
    expect([c.percentile, c.orientationPercentile ?? null, c.percentileRange], e.id).toEqual([null, null, null])
  }
})

test('V12: der Bericht behauptet nicht, Perzentile aus Mittelwert und Streuung zu schätzen', async ({ page }) => {
  test.fail(true, 'Mangel VG-1: «Mit ≈ gekennzeichnete Perzentile sind aus Mittelwert und Streuung der Quelle geschätzt» steht weiter im Bericht, obwohl es sie nicht mehr gibt')
  await lade(page, OBEN)
  expect(await text(page, '/bericht')).not.toMatch(/aus Mittelwert und Streuung/)
})

for (const theme of ['light', 'dark'] as const)
  test(`V3, V15: kleine Stichprobe in 8 Sprachen bei 320 px, ohne Ampelfarbe, axe (${theme})`, async ({ page }) => {
    test.setTimeout(240_000)
    await page.setViewportSize({ width: 320, height: 720 })
    const fertig = await mitPersonen(page, 49)
    const saetze = new Set<string>()
    for (const locale of APP_LOCALES) {
      await lade(page, OBEN, { locale, theme })
      const s = await text(page, '/ergebnis/griff-4')
      const zeile = s.split('\n').find((z) => /\b49\b/.test(z) && /51[.,]1/.test(z))
      expect(zeile, `${locale}: Hinweis auf die kleine Gruppe`).toBeTruthy()
      saetze.add(zeile!)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${locale} Breite`).toBeLessThanOrEqual(0)
      const ort = page.getByText(zeile!, { exact: false }).last()
      const farbe = await ort.evaluate((x) => { const m = getComputedStyle(x).color.match(/[\d.]+/g)!.slice(0, 3).map(Number); return Math.max(...m) - Math.min(...m) })
      expect(farbe, `${locale}: Farbe ist neutral`).toBeLessThan(45)
      const axe = await new AxeBuilder({ page }).include('main').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(axe.violations.map((v) => `${locale} ${v.id} ${v.nodes[0].target}`)).toEqual([])
    }
    expect(saetze.size, 'je Sprache ein eigener Satz').toBe(APP_LOCALES.length)
    if (theme === 'light') await page.screenshot({ path: `${process.env.TMPDIR ?? '/tmp'}/a15-${theme}.png`, fullPage: true })
    fertig()
  })
