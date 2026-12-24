import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { emptyData } from '../src/lib/store/schema'
import type { StoredResult } from '../src/lib/store/localStore'
import { getTest } from '../src/data/testCatalog'
import { staerkenProfil } from '../src/domain/staerken'
import { openGuest, resetState } from './helpers'
import { ergebnisse, messen, profilAngaben, tag } from './r12-ablauf-helfer'
import { messung } from './trainerDemo'

/** Unabhängige Nachprüfung 3 (docs/design/NACHPRUEFUNG-DESIGN-3.md). Nur erfundene Daten. */

const CMJ = 'countermovement_jump'
const name = (slug: string) => getTest(slug)!.name.de

async function oeffne(page: Page, pfad: string) {
  await page.goto(pfad, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main h1').first()).toBeVisible()
}

/** Genau eine Messung ist Ausgangswert; Start, 013 und 056 zeigen `stand`. */
async function einStand(page: Page, slug: string, stand: string, anzahl: number) {
  const alle = (await ergebnisse(page)).filter((r) => r.testSlug === slug)
  expect(alle).toHaveLength(anzahl)
  expect(new Set(alle.map((r) => r.performedAt)).size).toBe(anzahl)
  let ausgangswerte = 0
  for (const r of alle) {
    await oeffne(page, `/ergebnis/${r.id}`)
    const karte = page.getByTestId('result-value-card')
    await expect(karte).toBeVisible()
    if ((await karte.textContent())!.includes('Ausgangswert')) ausgangswerte++
  }
  expect(ausgangswerte).toBe(1)
  await oeffne(page, '/')
  await expect(page.getByTestId('today-changes')).toContainText(stand)
  await oeffne(page, `/tests/${slug}/details`)
  await expect(page.getByTestId('test-last')).toContainText(stand)
  await oeffne(page, '/performance')
  await expect(page.getByTestId('perf-trend')).toContainText(stand)
}

test('N1 drei Messungen, zwei davon nachträglich auf denselben Tag gelegt: ein Ausgangswert, überall derselbe Stand', async ({ page }) => {
  test.setTimeout(120_000)
  await openGuest(page)
  await profilAngaben(page, 'Männlich', '1995-03-02')
  await messen(page, CMJ, [38], tag(-3))
  for (const [wert, vorher] of [[39, -2], [41, 0]] as const) {
    await messen(page, CMJ, [wert], tag(vorher))
    await page.getByRole('button', { name: 'Wert korrigieren' }).click()
    await page.getByLabel('Messtag').fill(tag(-3))
    await page.getByRole('button', { name: 'Korrektur speichern' }).click()
    await expect(page.getByText('Gespeichert.').first()).toBeVisible()
  }
  await einStand(page, CMJ, '41', 3)
})

test('N1 CSV: zwei Zeilen desselben Tags neben einer Messung dieses Tags', async ({ page }) => {
  test.setTimeout(120_000)
  await openGuest(page)
  await profilAngaben(page, 'Männlich', '1995-03-02')
  await messen(page, CMJ, [38], tag(-1))
  await oeffne(page, '/profil/import')
  await page.locator('input[type=file]').setInputFiles({
    name: 'messungen.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(`performed_on,test_slug,primary_value\n${tag(-1)},${CMJ},39\n${tag(-1)},${CMJ},41\n`),
  })
  await page.getByRole('button', { name: /importieren|übernehmen/i }).click()
  await expect.poll(async () => (await ergebnisse(page)).length).toBe(3)
  await einStand(page, CMJ, '41', 3)
})

const sprint = (s: number, tage: number, id: string, abbruch = '') => {
  const r = messung('sprint_30m', { durationSeconds: s }, tage, id)
  r.protocol = { ...r.protocol!, abortReason: abbruch }
  return r
}
/** Belegter Rückschritt, `alter` Tage alt. */
const rueckschritt = (alter: number) => [4.0, 4.01, 4.0, 4.01, 4.8].map((s, i) => sprint(s, alter + (4 - i) * 30, `r${i}`))

async function seed(page: Page, results: StoredResult[], profil: Record<string, unknown> = {}) {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1995-01-01', ...profil })
  data.athletes[0].results = [...results].sort((a, b) => b.performedAt.localeCompare(a.performedAt))
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
  }, data)
}

test('N5 zwei Abbrüche nach einem gültigen Wert: die Sätze nennen, dass es andere Messungen sind', async ({ page }) => {
  await seed(page, [sprint(4.2, 9, 'gut'), sprint(6, 2, 'x1', 'Sturz'), sprint(7, 1, 'x2', 'Wade')])
  await oeffne(page, '/tests/sprint_30m/details')
  await expect(page.getByTestId('test-last')).toContainText('4,2')
  await expect(page.getByTestId('test-last')).toContainText('2 andere Messungen zählen hier nicht mit.')
})

test('Leistungsprofil: ein älterer belegter Rückschritt steht nicht zugleich als «schlechter» und als «Kein belegter Rückschritt»', async ({ page }) => {
  await seed(page, rueckschritt(150))
  await oeffne(page, '/performance')
  await expect(page.getByTestId('perf-change')).toContainText(name('sprint_30m'))
  await expect(page.getByTestId('schwerpunkte')).toBeVisible()
  await expect(page.getByTestId('fokus-rueckschritt')).not.toContainText('Kein belegter Rückschritt.')
})

test('Leistungsprofil: ein offenes Ziel mit alter Messung heisst nicht «Keine offenen Ziele»', async ({ page }) => {
  await seed(page, [messung('sprint_10m', { durationSeconds: 2.2 }, 160, 'z1'), messung('sprint_10m', { durationSeconds: 2.1 }, 130, 'z2')], { testGoals: { sprint_10m: 1.8 } })
  await oeffne(page, '/')
  await expect(page.getByTestId('today-goal')).toContainText(name('sprint_10m'))
  await oeffne(page, '/performance')
  await expect(page.getByTestId('schwerpunkte')).toBeVisible()
  await expect(page.getByTestId('fokus-ziele')).not.toContainText('Keine offenen Ziele.')
})

test('Leistungsprofil: ein Ziel bei zwei Messverfahren heisst nicht «Keine offenen Ziele», wenn der Start es als Ziel zeigt', async ({ page }) => {
  const mit = (r: StoredResult, method: string) => ({ ...r, protocol: { ...r.protocol!, method } }) as StoredResult
  await seed(page, [mit(sprint(4.2, 10, 'v1'), 'light_gate'), mit(sprint(4.4, 5, 'v2'), 'hand')], { testGoals: { sprint_30m: 3.9 } })
  await oeffne(page, '/')
  await expect(page.getByTestId('athlete-today')).toContainText(/Ziel/)
  await expect(page.getByTestId('athlete-today')).toContainText('3,9')
  await oeffne(page, '/performance')
  await expect(page.getByTestId('schwerpunkte')).toBeVisible()
  await expect(page.getByTestId('fokus-ziele')).not.toContainText('Keine offenen Ziele.')
})

test('Drei Abbrüche nach einem Rückschritt: Start, Profil, Analyse, Übersicht nennen weiter den Rückschritt', async ({ page }) => {
  await seed(page, [...rueckschritt(20), sprint(9, 3, 'x1', 'A'), sprint(9.1, 2, 'x2', 'B'), sprint(9.2, 1, 'x3', 'C')])
  await oeffne(page, '/')
  await expect(page.getByTestId('today-changes')).toContainText(/schlechter|Rückgang|gesunken/i)
  await oeffne(page, '/performance')
  await expect(page.getByTestId('fokus-rueckschritt')).toContainText(name('sprint_30m'))
  for (const pfad of ['/analyse', '/uebersicht']) {
    await oeffne(page, pfad)
    await expect(page.getByTestId('aussage-entwicklung-moeglichkeit'), pfad).toHaveCount(1)
  }
})

test('Abbruch nach erreichtem Ziel: die Analyse nimmt das erreichte Ziel nicht zurück', () => {
  const a = emptyData().athletes[0]
  a.profile.testGoals = { sprint_30m: 3.9 }
  const gueltig = [sprint(3.8, 30, 'b'), sprint(4.3, 60, 'a')]
  expect(staerkenProfil({ profile: a.profile, results: gueltig }).staerken).toHaveLength(1)
  expect(staerkenProfil({ profile: a.profile, results: [sprint(9, 1, 'x', 'Sturz'), ...gueltig] }).staerken).toHaveLength(1)
})

test('Erreichtes Ziel und Rückschritt am selben Test: beides steht da, je einmal', async ({ page }) => {
  const werte = [4.2, ...Array.from({ length: 10 }, (_, i) => 4 + (i % 2) * 0.01), 4.18]
  await seed(page, werte.map((s, i) => sprint(s, (werte.length - i) * 7, `e${i}`)), { testGoals: { sprint_30m: 4.19 } })
  await oeffne(page, '/analyse')
  await expect(page.getByTestId('aussage-ziel-staerke')).toHaveCount(1)
  await expect(page.getByTestId('aussage-entwicklung-moeglichkeit')).toHaveCount(1)
  await expect(page.getByTestId('fokus-rueckschritt')).toHaveCount(0)
})

test('Leere Person und Person mit Zusatzsportarten: keine erfundenen Schwerpunkte', async ({ page }) => {
  await seed(page, [])
  await oeffne(page, '/performance')
  await expect(page.getByTestId('fokus-rueckschritt').getByRole('listitem')).toHaveCount(0)
  await expect(page.getByTestId('fokus-ziele').getByRole('listitem')).toHaveCount(0)
  const zusatz = { disciplineId: 'football', additionalDisciplineIds: ['judo', 'run_10k_discipline'], testGoals: { sprint_10m: 1.8 } }
  await seed(page, [...rueckschritt(20), messung('sprint_10m', { durationSeconds: 2.2 }, 20, 'z')], zusatz)
  for (const pfad of ['/analyse', '/uebersicht']) {
    await oeffne(page, pfad)
    await expect(page.getByTestId('aussage-entwicklung-moeglichkeit'), pfad).toHaveCount(1)
    await expect(page.getByTestId('aussage-ziel-moeglichkeit'), pfad).toHaveCount(1)
  }
  await oeffne(page, '/performance')
  await expect(page.getByTestId('fokus-rueckschritt').getByRole('listitem')).toHaveCount(1)
  await expect(page.getByTestId('fokus-ziele').getByRole('listitem')).toHaveCount(1)
})

test('Analyse: wer ein offenes Ziel hat, wird nicht aufgefordert, eines zu setzen', () => {
  const a = emptyData().athletes[0]
  a.profile.testGoals = { sprint_10m: 1.8 }
  const results = [messung(CMJ, { jumpHeightCm: 33 }, 5, 'c2'), messung(CMJ, { jumpHeightCm: 33 }, 15, 'c1'), messung('sprint_10m', { durationSeconds: 2.1 }, 130, 'z')]
  expect(staerkenProfil({ profile: a.profile, results }).naechsterSchritt).not.toBe('ziel')
})

for (const thema of ['light', 'dark'] as const) {
  test(`Leistungsprofil, Vergleich mit Stärkenliste (${thema}): 320 px, acht Sprachen, axe`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: 320, height: 700 })
    await seed(page, [...rueckschritt(20), messung('sprint_10m', { durationSeconds: 2.2 }, 60, 'g1'), messung('sprint_10m', { durationSeconds: 1.7 }, 20, 'g2')], { testGoals: { sprint_10m: 1.8 } })
    for (const sprache of ['de', 'en', 'fr', 'es', 'nl', 'sv', 'da', 'nb']) {
      await page.evaluate(([l, th]) => { localStorage.setItem('kydon.locale', l); localStorage.setItem('kydon.theme', th) }, [sprache, thema])
      await oeffne(page, '/performance')
      await expect(page.getByTestId('fokus-rueckschritt').getByRole('listitem')).toHaveCount(1)
      await page.getByRole('radiogroup').first().getByRole('radio').last().click()
      await expect(page.getByTestId('perf-strongest').getByRole('listitem')).toHaveCount(1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth), sprache).toBeLessThanOrEqual(320)
      expect(await page.locator('main').innerText(), sprache).not.toMatch(/\b(staerken|performance|profilBezug|overview)\.[a-z]/)
    }
    expect((await new AxeBuilder({ page }).include('main').analyze()).violations.map((v) => v.id)).toEqual([])
  })
}
