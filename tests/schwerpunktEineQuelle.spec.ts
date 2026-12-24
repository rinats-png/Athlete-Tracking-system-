import { expect, test, type Page } from '@playwright/test'
import { resetState } from './helpers'
import { emptyData } from '../src/lib/store/schema'
import { messung } from './trainerDemo'
import { getTest } from '../src/data/testCatalog'
import { focusWithoutComparison } from '../src/domain/profilBezug'
import { offeneZiele, staerkenProfil } from '../src/domain/staerken'
import { openGoal } from '../src/domain/startFocus'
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

/** Altes offenes Ziel (10 m) und zwei Messverfahren (30 m). */
const alt = () => [messung('sprint_10m', { durationSeconds: 2.2 }, 160, 'y1'), messung('sprint_10m', { durationSeconds: 2.1 }, 130, 'y2')]
const mit = (s: number, tage: number, id: string, method: string) => {
  const r = sprint(s, tage, id)
  r.protocol = { ...r.protocol!, method: method as never }
  return r
}
const verfahren = () => [mit(4.2, 10, 'v1', 'light_gate'), mit(4.4, 5, 'v2', 'hand')]
const person = (testGoals: Record<string, number>) => ({ ...emptyData().athletes[0].profile, testGoals })

test('alte Messung und zwei Verfahren: ruhend mit Grund, weder Stärke noch Schwerpunkt, am Start weiter da', () => {
  const testGoals = { sprint_10m: 1.8, sprint_30m: 3.9 }
  const alle = [...alt(), ...verfahren()]
  const profil = staerkenProfil({ profile: person(testGoals), results: alle })
  expect([...profil.staerken, ...profil.moeglichkeiten]).toEqual([])
  expect(profil.ruhend.map((r) => `${r.art}:${r.testSlug}:${r.grund}`)).toEqual(['ziel:sprint_30m:nicht_vergleichbar', 'ziel:sprint_10m:zu_alt'])
  expect(profil.naechsterSchritt).not.toBe('ziel')
  expect(offeneZiele(profil).map((z) => z.testSlug)).toEqual(['sprint_30m', 'sprint_10m'])
  expect(openGoal({ results: alle, goals: testGoals })).toMatchObject({ slug: 'sprint_30m', ruht: 'nicht_vergleichbar' })
  expect(openGoal({ results: alt(), goals: testGoals })).toMatchObject({ slug: 'sprint_10m', ruht: 'zu_alt' })
})

test('Rückschritt vor einem Wechsel des Messverfahrens bleibt als Hinweis stehen', () => {
  const reihe = [4.0, 4.01, 4.0, 4.01, 4.8].map((s, i) => mit(s, 60 - i * 10, `l${i}`, 'light_gate'))
  const profil = staerkenProfil({ profile: person({}), results: [...reihe, mit(4.3, 2, 'h', 'hand')] })
  expect(profil.moeglichkeiten).toEqual([])
  expect(profil.ruhend.map((r) => `${r.art}:${r.grund}`)).toEqual(['rueckschritt:nicht_vergleichbar'])
})

test('Start, Leistungsprofil, Analyse und Übersicht nennen das ruhende Ziel mit Grund', async ({ page }) => {
  await seed(page, alt(), { sprint_10m: 1.8 })
  const zeile = /zu alt/
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('athlete-today')).toContainText(zeile)
  for (const route of ['/performance', '/analyse', '/uebersicht']) {
    await page.goto(route, { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('ruhend-ziel-sprint_10m'), route).toContainText(zeile)
    await expect(page.locator('main'), route).not.toContainText(/Keine offenen Ziele|Setze bei einem Test ein Ziel/)
  }
})

async function seed(page: Page, werte = results(), testGoals: Record<string, number> = goals) {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1995-01-01', testGoals })
  data.athletes[0].results = werte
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
