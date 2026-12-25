import { expect, test, type Page } from '@playwright/test'
import { emptyAthlete } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData, StoredTestDay } from '../src/lib/store/localStore'
import { ENTWURF, messung, openStore, trainerDemo } from './trainerDemo'

/** Nachprüfung des Trainerbereichs: Station in der Adresse, Entwürfe, Doppeltipp, voller Speicher, 200 % Schrift. */

const TODAY = new Date().toISOString().slice(0, 10)
const DETAIL = '/trainer/testtag/d1'
const group = (test: string) => `/trainer/gruppentest?test=${test}&tag=${TODAY}&testtag=d1`
const kiosk = (test: string) => `/trainer/kiosk?test=${test}&tag=${TODAY}&testtag=d1`

function store(athleteIds = ['kader-tim', 'kader-jonas', 'kader-mira']): StoredData {
  const s = trainerDemo()
  const day: StoredTestDay = {
    id: 'd1', title: 'Testtag', plannedOn: TODAY, batterySlug: null,
    testSlugs: ['grip_strength', 'countermovement_jump'], athleteIds, absentIds: [], skipped: [],
    stationMinutes: 20, startTime: null, breakMinutes: 0,
    conditions: { surface: '', temperatureC: null, equipment: '' }, createdAt: '2026-01-01T00:00:00.000Z', completedAt: null,
  }
  s.testDays = [day]
  return s
}

const card = (page: Page) => page.getByTestId('station-entry')
const who = (page: Page) => page.getByTestId('station-entry-name')
const field = (page: Page) => card(page).getByRole('spinbutton')
const heading = (page: Page) => page.getByTestId('station-card').getByRole('heading')
const rowOf = (page: Page, slug: string, name: string) => page.getByTestId(`station-results-${slug}`).getByRole('listitem').filter({ hasText: name })
const todays = (page: Page) =>
  page.evaluate((day) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!) as { athletes: { id: string; results: { testSlug: string; performedAt: string; protocol: { method: string | null } }[] }[] }
    return s.athletes.flatMap((a) => a.results.filter((r) => r.performedAt.slice(0, 10) === day).map((r) => `${a.id} ${r.testSlug}`)).sort()
  }, TODAY)

async function open(page: Page, url = DETAIL, s = store()) {
  await openStore(page, s)
  await page.goto(url, { waitUntil: 'domcontentloaded' })
}
const go = (page: Page, url: string) => page.goto(url, { waitUntil: 'domcontentloaded' })

/** Station 2 wählen und Tim dort speichern. */
async function secondStation(page: Page) {
  await open(page)
  await page.getByTestId('station-toggle-countermovement_jump').click()
  await field(page).fill('33')
  await page.getByTestId('station-entry-save').click()
  await expect(who(page)).toHaveText('Jonas Weber')
}
async function stillSecond(page: Page) {
  await expect(heading(page)).toContainText('Station 2')
  await expect(who(page)).toHaveText('Jonas Weber')
}

test.describe('1 Station und Person stehen in der Adresse', () => {
  test('nach «Korrigieren» und Browser-Zurück', async ({ page }) => {
    await secondStation(page)
    await rowOf(page, 'countermovement_jump', 'Tim Berger').getByRole('button', { name: 'Korrigieren' }).click()
    await page.waitForURL('**/ergebnis/**')
    // Erst wenn der Testtag wirklich weg ist, prüft «Zurück» etwas.
    await expect(page.getByTestId('station-card')).toHaveCount(0)
    await page.goBack()
    await stillSecond(page)
  })

  test('nach Kiosk → Beenden', async ({ page }) => {
    await secondStation(page)
    await page.getByTestId('kiosk-link-countermovement_jump').click()
    await page.getByTestId('kiosk-exit').click()
    await expect(heading(page)).toContainText('Station 2')
  })

  test('nach Neuladen', async ({ page }) => {
    await secondStation(page)
    await page.reload()
    await stillSecond(page)
    await rowOf(page, 'countermovement_jump', 'Mira Kaya').getByRole('button', { name: 'Erfassen' }).click()
    await page.reload()
    await expect(who(page)).toHaveText('Mira Kaya')
  })

  test('Gruppentest: Test und Datum überstehen Neuladen; zurück führt zum Testtag und seiner Station', async ({ page }) => {
    await open(page, group('grip_strength'))
    await page.locator('main select').first().selectOption('countermovement_jump')
    await page.reload()
    await expect(page.locator('main select').first()).toHaveValue('countermovement_jump')
    await page.locator('main a').first().click()
    await expect(heading(page)).toContainText('Station 2')
  })
})

test('2 Kiosk räumt den Entwurf; ein zweiter Wert entsteht nur bewusst', async ({ page }) => {
  await open(page)
  await field(page).fill('40')
  await go(page, kiosk('grip_strength'))
  await page.getByTestId('kiosk-athlete-kader-tim').click()
  await page.getByTestId('kiosk-input-1').fill('42')
  await page.getByTestId('kiosk-save').click()
  await expect(page.getByTestId('kiosk-flash')).toBeVisible()
  await go(page, group('grip_strength'))
  await expect(page.getByLabel('Tim Berger')).toHaveValue('')
  await expect(page.getByRole('listitem').filter({ hasText: 'Tim Berger' })).toContainText('Gemessen: 42')
  await page.getByLabel('Tim Berger').fill('50')
  const save = page.getByTestId('group-save-card').getByRole('button', { name: /speichern/i })
  await expect(save).toBeDisabled()
  await page.getByTestId('group-again').check()
  await save.click()
  expect((await todays(page)).filter((r) => r === 'kader-tim grip_strength')).toHaveLength(2)
})

test('3 Auslassen und Abwesend fragen nach, bevor ein Entwurf wegfällt', async ({ page }) => {
  await open(page)
  await field(page).fill('40')
  // Abbrechen (Vorgabe): nichts ändert sich.
  await page.getByTestId('station-entry-absent').click()
  await expect(who(page)).toHaveText('Tim Berger')
  await expect(field(page)).toHaveValue('40')
  await rowOf(page, 'grip_strength', 'Tim Berger').getByRole('button', { name: 'Station auslassen' }).click()
  await expect(rowOf(page, 'grip_strength', 'Tim Berger')).toContainText('Offen')
  // Bestätigt: ausgelassen, und der Wert liegt nicht mehr im Sammelspeichern.
  let asked = ''
  page.once('dialog', (d) => {
    asked = d.message()
    void d.accept()
  })
  await rowOf(page, 'grip_strength', 'Tim Berger').getByRole('button', { name: 'Station auslassen' }).click()
  await expect(rowOf(page, 'grip_strength', 'Tim Berger')).toContainText('Ausgelassen')
  expect(asked).toContain('40')
  await go(page, group('grip_strength'))
  await expect(page.getByLabel('Tim Berger')).toHaveValue('')
})

for (const [name, act] of [
  ['Doppeltipp', (page: Page) => page.getByTestId('station-entry-save').dblclick()],
  ['doppeltes Enter', async (page: Page) => {
    await field(page).press('Enter')
    await page.keyboard.press('Enter')
  }],
] as const)
  test(`4 ${name} speichert nicht die nächste Person mit`, async ({ page }) => {
    await open(page)
    await rowOf(page, 'grip_strength', 'Jonas Weber').getByRole('button', { name: 'Erfassen' }).click()
    await field(page).fill('55')
    await rowOf(page, 'grip_strength', 'Tim Berger').getByRole('button', { name: 'Erfassen' }).click()
    await field(page).fill('40')
    await act(page)
    await expect(who(page)).toHaveText('Jonas Weber')
    await page.waitForTimeout(300)
    expect(await todays(page)).toEqual(['kader-tim grip_strength'])
    // Danach, bewusst, geht es wie gewohnt.
    await page.waitForTimeout(700)
    await page.getByTestId('station-entry-save').click()
    await expect.poll(() => todays(page)).toHaveLength(2)
  })

test('5 Vergleich: Datum je Wert, kein Urteil ohne Messfehler', async ({ page }) => {
  const s = trainerDemo()
  for (const [i, a] of s.athletes.filter((x) => x.id === 'kader-tim' || x.id === 'kader-jonas').entries()) a.results = [messung('grip_strength', { gripKg: 40 + i }, i ? 182 : 1, `v-${i}`), ...a.results.filter((r) => r.testSlug !== 'grip_strength')]
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/trainer/vergleich', s)
  for (const name of ['Tim Berger', 'Jonas Weber']) await page.getByRole('checkbox', { name }).check()
  await expect(page.getByTestId('compare-no-verdict').first()).toContainText('ohne Messfehler')
  const value = page.getByTestId('compare-value').first()
  await expect(value).toContainText(/\d{4}/)
  expect(await value.evaluate((el) => el.getBoundingClientRect().right <= innerWidth)).toBe(true)
  await expect(page.getByRole('columnheader', { name: 'Rang' })).toHaveCount(0)
  await go(page, '/trainer/team')
  await expect(page.locator('main')).not.toContainText('mit Messmethode und Fehler')
})

test('6 voller Speicher: nichts wird «gespeichert» genannt, der Entwurf bleibt', async ({ page }) => {
  await open(page)
  await field(page).fill('40')
  const full = () =>
    page.evaluate(() => {
      const original = Storage.prototype.setItem
      Storage.prototype.setItem = function (k: string, v: string) {
        if (k === 'kydon.data.v1') throw new DOMException('Speicher voll', 'QuotaExceededError')
        return original.call(this, k, v)
      }
    })
  const draft = () => page.evaluate((k) => sessionStorage.getItem(k), `${ENTWURF}grip_strength|${TODAY}|d1`)
  await full()
  await page.getByTestId('station-entry-save').click()
  await expect(page.getByTestId('storage-blocked')).toBeVisible()
  await expect(who(page)).toHaveText('Tim Berger')
  await expect(page.getByText('Gespeichert für')).toHaveCount(0)
  expect(await draft()).toContain('40')
  // Zweiter Versuch bei weiter vollem Speicher: ebenso.
  await page.waitForTimeout(900)
  await page.getByTestId('station-entry-save').click()
  await expect(page.getByText('Gespeichert für')).toHaveCount(0)
  expect(await draft()).toContain('40')

  // Tims Wert hat die Zweitschrift gerettet; hier geht es um eine neue Eingabe.
  await go(page, group('grip_strength'))
  await full()
  await page.getByLabel('Mira Kaya').fill('44')
  await page.getByTestId('group-save-card').getByRole('button', { name: /speichern/i }).click()
  await expect(page.getByTestId('storage-blocked')).toBeVisible()
  await expect(page.getByLabel('Mira Kaya')).toHaveValue('44')
  await expect(page.getByTestId('group-save-card')).not.toContainText('gespeichert.')
  await expect(page.getByRole('listitem').filter({ hasText: 'Mira Kaya' })).not.toContainText('Gemessen')

  await go(page, kiosk('grip_strength'))
  await full()
  await page.getByTestId('kiosk-athlete-kader-jonas').click()
  await page.getByTestId('kiosk-input-1').fill('42')
  await page.getByTestId('kiosk-save').click()
  await expect(page.getByTestId('storage-blocked').last()).toBeVisible()
  await expect(page.getByTestId('kiosk-flash')).toHaveCount(0)
  await expect(page.getByTestId('kiosk-input-1')).toHaveValue('42')
})

const LONG = 'Maximiliane-Alexandra Hohenstein-Wartburg'
function longStore() {
  const s = store()
  const a = emptyAthlete('lang') as unknown as StoredAthlete
  a.name = LONG
  a.profile = { ...a.profile, onboardingCompletedAt: '2026-01-01T00:00:00.000Z' }
  s.athletes.push(a)
  s.activeAthleteId = 'lang'
  return s
}

test('7 die Suchtaste behält 44 px neben einem langen Namen', async ({ page }) => {
  await openStore(page, longStore())
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 700 })
    await go(page, '/trainer')
    const box = await page.getByTestId('header-search').boundingBox()
    expect(box!.width, `${width}`).toBeGreaterThanOrEqual(44)
    // Bei normaler Schrift bleibt der Kopf eine Zeile.
    expect((await page.locator('header').first().boundingBox())!.height, `${width}`).toBeLessThan(90)
  }
})

test.describe('8 200 % Schrift bei 390 px', () => {
  const large = async (page: Page, url: string) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page, url, longStore())
    await expect(page.locator('h1').first()).toBeVisible()
    await page.waitForTimeout(500)
    // Wie «nur Text vergrössern»: auch feste Pixelgrössen wachsen mit.
    await page.evaluate(() => {
      const all = [...document.querySelectorAll<HTMLElement>('body *')]
      const sizes = all.map((e) => parseFloat(getComputedStyle(e).fontSize))
      document.documentElement.style.fontSize = '200%'
      all.forEach((e, i) => (e.style.fontSize = `${sizes[i] * 2}px`))
    })
  }
  const overflow = (page: Page) =>
    page.evaluate(() => {
      const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth
      if (wide <= 1) return []
      return [...document.querySelectorAll<HTMLElement>('body *')]
        .filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
        .slice(0, 6)
        .map((e) => `${e.tagName}.${String(e.className).slice(0, 60)}`)
    })

  for (const url of ['/', '/cockpit', '/trainer', '/trainer/nachweis', '/trainer/gruppentest?test=grip_strength'])
    test(`kein Querlauf ${url}`, async ({ page }) => {
      await large(page, url)
      await page.waitForTimeout(600)
      await expect.poll(() => overflow(page)).toEqual([])
    })

  test('Felder im Gruppentest bleiben in ihrer Fläche, der Name der aktiven Person bleibt sichtbar', async ({ page }) => {
    await large(page, group('grip_strength'))
    const outside = await page.locator('main ul li input').evaluateAll((els) =>
      els.filter((e) => {
        const panel = e.closest('ul')!.getBoundingClientRect()
        const box = e.parentElement!.getBoundingClientRect()
        return box.right > panel.right + 1
      }).length,
    )
    expect(outside).toBe(0)
    const name = await page.locator('header [aria-haspopup="listbox"] > span').evaluate((e) => e.getBoundingClientRect().width)
    expect(name).toBeGreaterThanOrEqual(40)
  })

  test('«Schwächster Wert» ist im Testtagbericht ganz zu lesen', async ({ page }) => {
    await large(page, '/trainer/gruppenbericht?testtag=d1')
    const label = page.getByTestId('report-station-grip_strength').getByText('Schwächster Wert')
    expect(await label.evaluate((e) => {
      const range = document.createRange()
      range.selectNodeContents(e)
      const text = range.getBoundingClientRect()
      const cell = e.closest('td')!.getBoundingClientRect()
      return text.right <= cell.right + 1 && text.right <= innerWidth
    })).toBe(true)
  })
})

test.describe('9 Texte und Reihenfolge', () => {
  test('ohne Teilnehmende heisst es nicht, es gebe keine Athleten', async ({ page }) => {
    await open(page, group('grip_strength'), store([]))
    await expect(page.locator('main')).toContainText('niemand als teilnehmend gewählt')
    await go(page, DETAIL)
    await expect(page.getByTestId('station-entry-done')).toContainText('niemand als teilnehmend gewählt')
  })

  test('Einzahl beim Speichern, Begründung bei «1.234,5»', async ({ page }) => {
    await open(page, group('grip_strength'))
    await page.getByLabel('Tim Berger').fill('40')
    await expect(page.getByTestId('group-save-card').getByRole('button', { name: '1 Wert speichern' })).toBeVisible()
    const input = page.getByLabel('Jonas Weber')
    await input.fill('')
    await input.evaluate((el: HTMLInputElement) => {
      el.focus()
      document.execCommand('insertText', false, '1.234,5')
    })
    await expect(page.getByRole('listitem').filter({ hasText: 'Jonas Weber' }).locator('[data-testid="number-hint"]')).toBeVisible()
    await go(page, DETAIL)
    await field(page).fill('')
    await field(page).pressSequentially('1.234,5')
    await expect(card(page).locator('[data-testid="number-hint"]')).toBeVisible()
  })

  test('Meldeliste gibt die Reihenfolge in Gruppentest, Kiosk und Bericht vor', async ({ page }) => {
    const names = ['Mira Kaya', 'Tim Berger', 'Jonas Weber']
    await open(page, group('grip_strength'), store(['kader-mira', 'kader-tim', 'kader-jonas']))
    await expect(page.locator('main ul li > span:first-child')).toHaveText(names)
    await go(page, kiosk('grip_strength'))
    await expect(page.getByTestId('kiosk-list').getByRole('button')).toHaveText(names)
    await go(page, '/trainer/gruppenbericht?testtag=d1')
    await expect(page.getByTestId('report-station-grip_strength')).toContainText(names.join(', '))
  })
})

test('Kiosk übernimmt das am Testtag gewählte Messverfahren', async ({ page }) => {
  await open(page)
  await page.getByTestId('station-toggle-countermovement_jump').click()
  const method = card(page).getByRole('combobox', { name: 'Messmethode' })
  const value = (await method.locator('option').nth(1).getAttribute('value'))!
  const label = (await method.locator('option').nth(1).textContent())!.trim()
  await method.selectOption(value)
  await go(page, kiosk('countermovement_jump'))
  await expect(page.getByRole('combobox', { name: 'Messmethode' })).toHaveValue(value)
  await page.getByTestId('kiosk-athlete-kader-tim').click()
  await expect(page.getByTestId('kiosk-method')).toContainText(label)
})

test('errechneter Leitwert: der Testtag nimmt keinen Direktwert, sondern führt zu den Rohwerten', async ({ page }) => {
  const s = store()
  s.testDays[0].testSlugs = ['drop_jump_rsi']
  await open(page, DETAIL, s)
  await expect(card(page).getByRole('spinbutton')).toHaveCount(0)
  await page.getByTestId('station-entry-raw').click()
  await expect(page.getByTestId('group-row-kader-tim')).toBeVisible()
})
