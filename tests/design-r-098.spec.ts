import { expect, test, type Locator, type Page } from '@playwright/test'
import { emptyAthlete } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData, StoredTestDay } from '../src/lib/store/localStore'
import { localDay } from '../src/domain/diary'
import { openStore, trainerDemo } from './trainerDemo'

/** Ansicht 098 Trainerstart: Gruppengrössen, reine Vereinsteams, Profilwechsel bei grosser Schrift. */

/** `n` betreute Personen; die erste ist Alex aus der Trainer-Demo. `verein`: niemand mit Sportart. */
function kader(n: number, verein = false): StoredData {
  const store = trainerDemo()
  const vorlage = store.athletes[0]
  store.athletes = [vorlage]
  for (let i = 1; i < n; i++) {
    const a = emptyAthlete(`p-${i}`) as unknown as StoredAthlete
    a.name = `Alexandra-Marie Person ${i}`
    a.consent = vorlage.consent
    a.profile = { ...a.profile, disciplineId: verein || i % 3 === 0 ? null : i % 3 === 1 ? 'judo' : 'boxing', onboardingCompletedAt: '2026-01-01T00:00:00.000Z' }
    store.athletes.push(a)
  }
  if (verein) for (const a of store.athletes) a.profile = { ...a.profile, disciplineId: null, sportCategoryId: null, additionalDisciplineIds: [] }
  store.testDays = [{ id: 'd1', title: verein ? 'SV Nordstadt Jugend' : 'Judoteam', plannedOn: localDay(), batterySlug: null, testSlugs: ['grip_strength', 'sprint_30m'], athleteIds: store.athletes.map((a) => a.id), stationMinutes: 20, createdAt: new Date().toISOString() } as StoredTestDay]
  return store
}

/** Die Mitte des Elements ist ohne Scrollen sichtbar und gehört zu ihm (nichts liegt darüber). */
async function frei(ziel: Locator) {
  expect(
    await ziel.evaluate((e) => {
      const r = e.getBoundingClientRect()
      const treffer = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      return !!treffer && (e.contains(treffer) || treffer.contains(e))
    }),
  ).toBe(true)
}

const querUeberlauf = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

/** Wörter des Elements, die über zwei Zeilen zerfallen. */
const zerbrochen = (ziel: Locator) =>
  ziel.evaluate((e) => {
    const kaputt: string[] = []
    const lauf = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
    for (let n = lauf.nextNode(); n; n = lauf.nextNode()) {
      for (const m of (n.textContent ?? '').matchAll(/[^\s-]+/g)) {
        const r = document.createRange()
        r.setStart(n, m.index)
        r.setEnd(n, m.index + m[0].length)
        if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) kaputt.push(m[0])
      }
    }
    return kaputt
  })

test.use({ viewport: { width: 390, height: 844 } })

for (const [n, verein] of [[1, false], [5, false], [5, true], [25, false], [50, true], [100, false], [250, false], [250, true]] as const) {
  test(`${n} Athleten${verein ? ', reines Vereinsteam' : ''}: Stand, Handlungsbedarf und Schnellzugriff ohne Scrollen`, async ({ page }) => {
    await openStore(page, kader(n, verein))
    await expect(page.getByTestId('today-testday')).toContainText(`${n} Athlet`)
    await expect(page.getByTestId('today-testday').locator('img')).toHaveCount(0)
    const zahlen = await Promise.all(['current', 'review', 'overdue'].map(async (k) => Number(await page.getByTestId(`status-${k}`).locator('.readout').innerText())))
    expect(zahlen.reduce((a, b) => a + b, 0)).toBe(n)
    for (const name of ['Gruppentest', 'Messstation']) await frei(page.getByTestId('today-actions').getByText(name, { exact: true }))
    expect(await querUeberlauf(page)).toBeLessThanOrEqual(0)
  })
}

for (const schrift of [100, 130, 150, 200]) {
  for (const breite of [320, 390]) {
    test(`Profilwechsel bei ${schrift} % Schrift und ${breite} px: Name lesbar, Wechsel bedienbar (250 Athleten)`, async ({ page }) => {
      await page.setViewportSize({ width: breite, height: 844 })
      await openStore(page, kader(250))
      await expect(page.getByTestId('coach-today')).toBeVisible()
      await page.evaluate((s) => (document.documentElement.style.fontSize = `${s}%`), schrift)
      const wahl = page.locator('header [aria-haspopup="listbox"]')
      await frei(wahl)
      expect(await zerbrochen(wahl)).toEqual([])
      // Beide Namensteile stehen ganz da, nicht nur ein abgeschnittener Anfang.
      expect(await wahl.locator('span').evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))).toEqual([])
      expect(await querUeberlauf(page)).toBeLessThanOrEqual(0)
      await wahl.click()
      const blatt = page.getByTestId('athlete-sheet')
      const box = (await blatt.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(breite + 1)
      await blatt.getByTestId('roster-search').fill('Person 249')
      await blatt.getByRole('option', { name: /Person 249/ }).click()
      await expect(blatt).toBeHidden()
      await expect(wahl).toContainText('249')
      await wahl.click()
      await page.keyboard.press('Escape')
      await expect(blatt).toBeHidden()
      await expect(wahl).toBeFocused()
    })
  }
}
