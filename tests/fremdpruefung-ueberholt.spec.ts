import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { existsSync } from 'node:fs'
import { CURRENT_SCHEMA_VERSION } from '../src/lib/store/schema'
import { openGuest } from './helpers'

/**
 * Fremdprüfung (docs/sprint/FREMDPRUEFUNG-P0.md) des Zweigs `cloud/umbau-fassungswechsel`, zweite Runde:
 * Wege, die an der Sperre des überholten Fensters (`OutdatedWindow`) vorbeiführen. Die echten Bauten
 * fährt tests/fremdpruefung-uebernahme.spec.ts; hier hebt ein zweites Fenster nur die Bestandsversion an.
 */
const DATA = 'kydon.data.v1'
const ACTIVE = 'kydon.workout.active.v1'
const ueberholt = async (page: Page, context: BrowserContext) => {
  const zwei = await context.newPage()
  await zwei.goto('/favicon.svg')
  await zwei.evaluate(([k, v]) => { const d = JSON.parse(localStorage.getItem(k)!); d.version = v; localStorage.setItem(k, JSON.stringify(d)) }, [DATA, CURRENT_SCHEMA_VERSION + 1] as const)
  await zwei.close()
  await expect(page.getByTestId('outdated-window')).toHaveCount(1)
}
const laufend = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null') as { startedAt: number; pausedAt: number | null; data: unknown } | null, ACTIVE)
const uhr = async (page: Page) => {
  await openGuest(page)
  await page.goto('/plan/uhr', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('clock-start').first().click()
  await expect(page.getByTestId('clock-run')).toBeVisible()
}
test.skip(!existsSync('src/features/shared/OutdatedWindow.tsx'), 'die Sperre des überholten Fensters gibt es erst auf cloud/umbau-fassungswechsel')
test.beforeEach(() => { test.setTimeout(90_000) })

test('H1 die Uhr läuft, das Fenster wird überholt: der Hinweis ist zu sehen, und die Einheit übersteht das Neuladen', async ({ page, context }) => {
  await uhr(page)
  const vorher = await laufend(page)
  await ueberholt(page, context)
  await expect(page.getByTestId('outdated-window')).toBeInViewport()
  await page.getByTestId('clock-pause').click()
  await page.waitForTimeout(500)
  const a = await laufend(page)
  const oben = await page.evaluate(() => { const b = document.querySelector('[data-testid=outdated-window]')!.getBoundingClientRect(); return !!document.elementFromPoint(b.x + b.width / 2, b.y + 8)?.closest('[data-outdated-window]') })
  console.log(`H1 pausiert ${a?.pausedAt != null}; Hinweis liegt oben ${oben}`)
  expect(oben, 'der Hinweis liegt über der Uhr').toBe(true)
  expect(a?.startedAt).toBe(vorher!.startedAt)
  await page.getByTestId('outdated-window').getByRole('button').click()
  await page.waitForTimeout(6_000)
  expect((await laufend(page))?.startedAt).toBe(vorher!.startedAt)
})

test('H2 eine seit vier Stunden vergessene Einheit im überholten Fenster: sie wird nicht verworfen, solange nichts gespeichert werden kann', async ({ page, context }) => {
  await uhr(page)
  await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('h1').first()).toBeVisible()
  await ueberholt(page, context)
  await page.evaluate(([k, ms]) => { const w = JSON.parse(localStorage.getItem(k)!); w.startedAt -= ms; if (w.lastActiveAt) w.lastActiveAt -= ms; localStorage.setItem(k, JSON.stringify(w)); window.dispatchEvent(new Event('kydon:active-workout')) }, [ACTIVE, 4 * 3_600_000] as const)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.waitForTimeout(6_000)
  const a = await laufend(page)
  const sicher = await page.evaluate(() => Object.keys(localStorage).filter((k) => /unsent|kept|rescue|sicher/i.test(k)))
  console.log(`H2 Einheit ${a ? 'noch da' : 'weg'}; Sicherungen ${JSON.stringify(sicher)}`)
  expect(a, 'die Einheit ist noch da').not.toBeNull()
})

test('H3 das Fenster «Neu bei KYDON» ist offen und wird überholt: sein Knopf schliesst es, oder «Neu laden» ist erreichbar', async ({ page, context }) => {
  await openGuest(page)
  await page.addInitScript(() => localStorage.setItem('kydon.whatsnew.seen', '2026-01-01'))
  await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
  const fenster = page.getByTestId('whats-new')
  await expect(fenster).toBeVisible()
  await ueberholt(page, context)
  await fenster.getByRole('button').click()
  await page.waitForTimeout(500)
  const zu = await fenster.isHidden()
  const neuladen = await page.evaluate(() => { const b = document.querySelector('[data-testid=outdated-window] button')!.getBoundingClientRect(); return !!document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('[data-outdated-window]') })
  if (!zu) await page.mouse.click(5, 5)
  console.log(`H3 Knopf schliesst ${zu}; «Neu laden» erreichbar ${neuladen}; Tippen daneben schliesst ${await fenster.isHidden()}`)
  expect(zu || neuladen).toBe(true)
})

test('H4 im Profil weitergetippt, nachdem das Fenster überholt ist: Feld und Hinweis sagen dasselbe', async ({ page, context }) => {
  await openGuest(page)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const name = page.getByLabel(/^(Vorname|Name)/).first()
  await name.fill('Ada')
  await ueberholt(page, context)
  await name.fill('Adalbert')
  await page.waitForTimeout(600)
  const im = await name.inputValue()
  const gespeichert = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).athletes[0].profile.firstName, DATA)
  console.log(`H4 im Feld «${im}», gespeichert «${gespeichert}»`)
  expect(gespeichert).toBe('Ada')
  await expect(page.getByTestId('outdated-window')).toBeInViewport()
})
