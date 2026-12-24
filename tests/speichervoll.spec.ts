import { expect, test, type Page } from '@playwright/test'
import { emptyAthlete, emptyData } from '../src/lib/store/schema'
import { openGuest } from './helpers'

/**
 * Voller Gerätespeicher bei der Erfassung durch den Trainer.
 *
 * «Gespeichert» darf nur stehen, was auf dem Gerät liegt, und Ungesichertes
 * darf weder still verschwinden noch nach dem Freiwerden doppelt dastehen.
 * Neustart, zwei Fenster und randvolle Quote: `r11Performance.spec.ts`.
 */
const DATA = 'kydon.data.v1'
const DAY = '2026-11-20'
const GROUP = `/trainer/gruppentest?test=grip_strength&tag=${DAY}`
const KIOSK = `/trainer/kiosk?test=standing_broad_jump&tag=${DAY}`

const person = (id: string, name: string) => {
  const a = emptyAthlete(id)
  a.name = name
  a.isSelf = false
  a.profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  a.consent = { ...a.consent, grantedAt: '2026-01-01T00:00:00.000Z', grantedBy: 'Prüflauf' }
  return a
}

/** Je Fenster schaltbar: jeder Schreibversuch auf den Bestand wirft, wie bei erschöpfter Quote. */
async function quota(page: Page) {
  await page.addInitScript((key) => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === key && sessionStorage.getItem('voll')) throw new DOMException('Speicher voll', 'QuotaExceededError')
      return set.call(this, k, v)
    }
  }, DATA)
}
const full = (page: Page, on: boolean) => page.evaluate((v) => (v ? sessionStorage.setItem('voll', '1') : sessionStorage.removeItem('voll')), on)

async function coach(page: Page) {
  await quota(page)
  await openGuest(page)
  const data = emptyData()
  data.role = 'coach'
  data.athletes = [person('p-ada', 'Ada'), person('p-ben', 'Ben')]
  data.activeAthleteId = 'p-ada'
  await page.evaluate(([k, d]) => localStorage.setItem(k, d), [DATA, JSON.stringify(data)] as const)
}

const stored = (page: Page, slug = 'grip_strength'): Promise<Record<string, number[]>> =>
  page.evaluate(([k, s]) => {
    const d = JSON.parse(localStorage.getItem(k) as string)
    return Object.fromEntries(d.athletes.map((a: { name: string; results: { testSlug: string; score: number }[] }) => [a.name, a.results.filter((r) => r.testSlug === s).map((r) => r.score)]))
  }, [DATA, slug] as const)
const open = (page: Page, path: string) => page.goto(path, { waitUntil: 'domcontentloaded' })
const field = (page: Page, name: string) => page.getByLabel(new RegExp(`^${name}`)).first()
const save = (page: Page) => page.getByRole('button', { name: /Werte speichern/ }).click()

test.describe('Speicher voll: Erfassung durch den Trainer', () => {
  test('Gruppentest: keine Erfolgsmeldung, die Eingabe bleibt, der berichtigte Wert ersetzt den ungesicherten', async ({ page }) => {
    await coach(page)
    await open(page, GROUP)
    await field(page, 'Ada').fill('41')
    await full(page, true)
    await save(page)
    await expect(page.getByTestId('storage-blocked')).toBeVisible()
    await expect(page.getByText('1 Ergebnis gespeichert.')).toHaveCount(0)
    await expect(page.getByTestId('group-save-failed')).toBeVisible()
    await expect(field(page, 'Ada')).toHaveValue('41')
    await page.getByTestId('group-values').click()
    await expect(page.getByTestId('station-results-grip_strength').getByText('Nicht gesichert')).toBeVisible()

    await full(page, false)
    await field(page, 'Ada').fill('42')
    await save(page)
    await expect(page.getByText('1 Ergebnis gespeichert.')).toBeVisible()
    await expect(page.getByTestId('storage-blocked')).toHaveCount(0)
    expect(await stored(page)).toEqual({ Ada: [42], Ben: [] })
  })

  test('Kiosk: nicht «gespeichert», nicht zur nächsten Person, danach genau ein Ergebnis', async ({ page }) => {
    await coach(page)
    await open(page, KIOSK)
    await page.getByTestId('kiosk-athlete-p-ada').click()
    await page.getByTestId('kiosk-input-1').fill('2.1')
    await full(page, true)
    await page.getByTestId('kiosk-save').click()
    await expect(page.getByTestId('kiosk-save-failed')).toBeVisible()
    await expect(page.getByTestId('kiosk-flash')).toHaveCount(0)
    await expect(page.getByTestId('kiosk-athlete-name')).toHaveText('Ada')
    await expect(page.getByTestId('kiosk-progress')).toContainText('0')
    // Gleich noch einmal: auch das Doppeltippen gilt nicht als gespeichert.
    await page.getByTestId('kiosk-save').click()
    await expect(page.getByTestId('kiosk-flash')).toHaveCount(0)
    await full(page, false)
    await page.getByTestId('kiosk-save').click()
    await expect(page.getByTestId('kiosk-flash')).toBeVisible()
    expect(await stored(page, 'standing_broad_jump')).toEqual({ Ada: [2.1], Ben: [] })
  })

  test('Neuladen mit wieder freiem Speicher: der Entwurf legt den Wert nicht ein zweites Mal an', async ({ page }) => {
    await coach(page)
    await open(page, GROUP)
    await field(page, 'Ada').fill('41')
    await full(page, true)
    await save(page)
    // Die Zweitschrift braucht einen Augenblick.
    await page.waitForTimeout(1500)
    await full(page, false)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect.poll(() => stored(page)).toEqual({ Ada: [41], Ben: [] })
    // Jenseits der Zehn-Sekunden-Spanne des Doppeltippens.
    await page.clock.setFixedTime(new Date(Date.now() + 60_000))
    await expect(field(page, 'Ada')).toHaveValue('41')
    await save(page)
    await expect(page.getByText('1 Ergebnis gespeichert.')).toBeVisible()
    expect(await stored(page)).toEqual({ Ada: [41], Ben: [] })
  })
})
