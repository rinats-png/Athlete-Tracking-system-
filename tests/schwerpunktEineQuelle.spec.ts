import { expect, test, type Page } from '@playwright/test'
import { resetState } from './helpers'
import { emptyData } from '../src/lib/store/schema'
import { messung } from './trainerDemo'
import { getTest } from '../src/data/testCatalog'
import { focusWithoutComparison } from '../src/domain/profilBezug'
import { staerkenProfil } from '../src/domain/staerken'
import { nextTests } from '../src/domain/nextTest'

/**
 * Eine Quelle für Stärken und Schwerpunkte (`staerken.ts`): Analyse, Übersicht,
 * Leistungsprofil und Bericht nennen denselben Rückschritt und dasselbe offene
 * Ziel, auf keiner Ansicht zweimal in Listen. Nur erfundene Daten.
 */

const sprint = (s: number, tage: number, id: string, abbruch = '') => {
  const r = messung('sprint_30m', { durationSeconds: s }, tage, id)
  r.protocol = { ...r.protocol!, abortReason: abbruch }
  return r
}
/** Belegter Rückschritt (30 m), danach ein Abbruch; dazu ein offenes Ziel (10 m). */
const results = () => [
  sprint(4.0, 150, 'a'), sprint(4.01, 120, 'b'), sprint(4.0, 90, 'c'), sprint(4.01, 60, 'd'), sprint(4.8, 30, 'e'), sprint(9, 1, 'ab', 'Sturz'),
  messung('sprint_10m', { durationSeconds: 2.2 }, 20, 'z'),
]
const goals = { sprint_10m: 1.8 }
const reminders = { remindersEnabled: true, reminderIntervalDays: {} }

test('Liste und Schwerpunkte rechnen aus derselben Quelle', () => {
  const profil = staerkenProfil({ profile: { ...emptyData().athletes[0].profile, testGoals: goals }, results: results() })
  const focus = focusWithoutComparison(results(), goals, null, reminders)
  expect(profil.moeglichkeiten.map((a) => (a.grundlage === 'anforderung' ? '' : `${a.grundlage}:${a.testSlug}`))).toEqual(['entwicklung:sprint_30m', 'ziel:sprint_10m'])
  expect(focus.regressions.map((r) => r.testSlug)).toEqual(['sprint_30m'])
  expect(focus.openGoals.map((r) => r.testSlug)).toEqual(['sprint_10m'])
  expect(profil.staerken).toEqual([])
})

test('Testvorschlag: weder Gruppenvergleich noch Profilreihenfolge wählen eine Achse aus', () => {
  const list = nextTests({ disciplineId: 'football', additionalDisciplineIds: [], goalKey: null, sex: 'male', birthDate: '1995-01-01', reminderIntervalDays: {}, results: [] })
  // Jede ungemessene Achse zählt gleich: der Bonus hängt nicht an der ersten.
  expect(new Set(list.map((s) => s.weakAxisId).filter(Boolean)).size).toBeGreaterThan(1)
})

async function seed(page: Page) {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1995-01-01', testGoals: goals })
  data.athletes[0].results = results()
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
  }, data)
}

test('alle Ansichten nennen denselben Schwerpunkt', async ({ page }) => {
  await seed(page)
  const name = (slug: string) => getTest(slug)!.name.de
  const open = async (route: string) => {
    await page.goto(route, { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main h1').first()).toBeVisible()
  }
  for (const route of ['/analyse', '/uebersicht', '/bericht']) {
    await open(route)
    for (const [art, slug] of [['entwicklung', 'sprint_30m'], ['ziel', 'sprint_10m']]) {
      const zeile = page.getByTestId(`aussage-${art}-moeglichkeit`)
      await expect(zeile, `${route} ${art}`).toHaveCount(1)
      await expect(zeile).toContainText(name(slug))
    }
    // Die Schwerpunkte daneben wiederholen nichts davon.
    await expect(page.getByTestId('fokus-rueckschritt')).toHaveCount(0)
    await expect(page.getByTestId('fokus-ziele')).toHaveCount(0)
  }
  await open('/performance')
  await expect(page.getByTestId('fokus-rueckschritt')).toContainText(name('sprint_30m'))
  await expect(page.getByTestId('fokus-ziele')).toContainText(name('sprint_10m'))
  await page.getByRole('radio', { name: 'Vergleich' }).click()
  await expect(page.getByTestId('perf-strongest')).not.toContainText(name('sprint_10m'))
})
