import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'

const starte = async (page: Page) => {
  await openDemo(page)
  await page.addInitScript(() => localStorage.setItem('kydon.workout.startCard', 'on'))
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('free-name').fill('Probe')
  await page.getByTestId('free-search').fill('Kniebeuge')
  await page.locator('[data-testid^="free-add-EX_"]').first().click()
  await page.getByTestId('free-build-start').click()
  await zu(page)
}
const zu = async (page: Page) => {
  await expect(page.getByTestId('free-player')).toBeVisible()
  const z = page.getByTestId('setlog-stage-close').first()
  if (await z.isVisible().catch(() => false)) await z.click()
}
const speichere = async (page: Page) => {
  await page.getByTestId('free-minutes').fill('10')
  await page.getByTestId('free-rpe-5').click()
  await page.getByTestId('free-save').click()
}
const lies = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
const saetze = async (page: Page) => (await lies(page)).athletes[0].workouts.find((w: any) => w.title === 'Probe')?.exercises.flatMap((e: any) => e.sets.map((x: any) => [e.name, x.weightKg, x.reps])) ?? []
/** Zwei abgehakte Sätze; Satz 1 bekommt danach «90kg». */
const zwei = async (page: Page) => {
  await starte(page)
  for (const n of [0, 1]) {
    await page.getByTestId(`setlog-0-${n}-weightKg`).fill('80')
    await page.getByTestId(`setlog-0-${n}-reps`).fill('5')
    await page.getByTestId(`setlog-tick-0-${n}`).click()
  }
}
const kaputtImFokusBerichtigt = async (page: Page) => {
  await zwei(page)
  await page.getByTestId('setlog-0-0-weightKg').fill('90kg')
  await page.getByTestId('setlog-focus-weightKg').fill('90')
}

test('A0 im Fokus berichtigt, speichern', async ({ page }) => {
  await kaputtImFokusBerichtigt(page)
  console.log('A0 haken', await page.getByTestId('setlog-tick-0-0').getAttribute('aria-pressed'))
  await speichere(page)
  console.log('A0', JSON.stringify(await saetze(page)))
})
test('A1 im Fokus berichtigt, dann Übungstausch', async ({ page }) => {
  await kaputtImFokusBerichtigt(page)
  await page.getByTestId('setlog-swap-0').click()
  await page.locator('[data-testid^="setlog-option-"]').first().click()
  await speichere(page)
  await page.waitForTimeout(800)
  console.log('A1', JSON.stringify(await saetze(page)))
})
test('A2 im Fokus berichtigt, dann Satzform', async ({ page }) => {
  await kaputtImFokusBerichtigt(page)
  await page.getByTestId('setfmt-open-0').click()
  const ids = await page.locator('[data-testid^="setfmt-0-"]').evaluateAll((e) => e.map((x) => x.getAttribute('data-testid')))
  await page.getByTestId(ids[1]!).click()
  console.log('A2', ids[1], await page.locator('[data-testid^="setlog-0-"][data-testid$="-weightKg"]').evaluateAll((e) => e.map((x) => (x as HTMLInputElement).value)))
  await speichere(page)
  await page.waitForTimeout(800)
  console.log('A2', JSON.stringify(await saetze(page)))
})
test('B Fokus: Wdh leeren und neu tippen', async ({ page }) => {
  await zwei(page)
  await page.getByTestId('setlog-0-0-weightKg').fill('90kg')
  await page.getByTestId('setlog-focus-weightKg').fill('90')
  await page.getByTestId('setlog-focus-reps').fill('')
  await page.getByTestId('setlog-focus-reps').fill('6')
  await speichere(page)
  await page.waitForTimeout(800)
  console.log('B', JSON.stringify(await saetze(page)))
})
test('C Vollbild Plus auf 90kg, Neuladen, speichern', async ({ page }) => {
  await zwei(page)
  await page.getByTestId('setlog-0-0-weightKg').fill('90kg')
  await page.getByTestId('setlog-stage-open').click()
  console.log('C stage', await page.getByTestId('setlog-stage-reps').innerText(), await page.locator('body').innerText().then((t) => t.includes('NaN')))
  const plus = page.locator('[data-testid^="setlog-stage-plus-"]')
  console.log('C aktiv', await plus.getAttribute('data-testid'))
  const klein = page.getByTestId('setlog-stage-weightKg')
  if (await klein.count()) { await klein.click(); console.log('C aktiv', await plus.getAttribute('data-testid'), await klein.innerText()) }
  await plus.click()
  await page.getByTestId('setlog-stage-close').click()
  console.log('C feld', await page.getByTestId('setlog-0-0-weightKg').inputValue())
  await page.waitForTimeout(500)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await zu(page)
  console.log('C nach Neuladen', JSON.stringify(await page.getByTestId('setlog-0-0-weightKg').inputValue()))
  await speichere(page)
  await page.waitForTimeout(800)
  console.log('C', JSON.stringify(await saetze(page)))
})
test('D offener Satz «90kg», Vorsatz abhaken', async ({ page }) => {
  await starte(page)
  await page.getByTestId('setlog-0-1-weightKg').fill('90kg')
  await page.getByTestId('setlog-0-0-weightKg').fill('80')
  await page.getByTestId('setlog-0-0-reps').fill('5')
  await page.getByTestId('setlog-tick-0-0').click()
  console.log('D', await page.getByTestId('setlog-0-1-weightKg').inputValue())
})
test('E Alle Daten löschen: was bleibt', async ({ page }) => {
  await zwei(page)
  await page.getByTestId('setlog-0-0-weightKg').fill('93')
  await page.waitForTimeout(500)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => { localStorage.setItem('kydon.workout.targets.v1', localStorage.getItem('kydon.workout.targets.v1') ?? '{"x":{"weightKg":93}}') })
  console.log('E vorher', (await page.evaluate(() => Object.keys(localStorage))).join(' '))
  await page.getByRole('button', { name: 'Alle Daten löschen' }).first().click().catch(async () => { console.log(await page.locator('button').allInnerTexts()) })
  await page.getByRole('button', { name: /Ja/ }).last().click()
  await page.waitForTimeout(1500)
  const rest = await page.evaluate(() => Object.fromEntries([...Object.entries(localStorage), ...Object.entries(sessionStorage)]))
  for (const [k, v] of Object.entries(rest)) console.log('E', k, String(v).slice(0, k.includes('active') ? 500 : 120))
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1500)
  console.log('E body', (await page.locator('body').innerText()).slice(0, 500))
})
const felder = (page: Page) => page.locator('[data-testid^="setlog-0-"][data-testid$="-weightKg"]').evaluateAll((e) => e.map((x) => (x as HTMLInputElement).value))
const form = async (page: Page, k: number) => {
  await page.getByTestId('setfmt-open-0').click()
  const ids = await page.locator('[data-testid^="setfmt-0-"]').evaluateAll((e) => e.map((x) => x.getAttribute('data-testid')!))
  await page.getByTestId(ids[k]).click()
  return ids
}
for (const k of [1, 2, 3, 4, 5]) test(`F${k} Satzform bei offenem Satz mit 90kg`, async ({ page }) => {
  await starte(page)
  await page.getByTestId('setlog-0-0-weightKg').fill('90kg')
  await page.getByTestId('setlog-0-0-reps').fill('5')
  const ids = await form(page, k).catch((e) => { console.log('F', k, 'keine'); return null })
  if (!ids) return
  console.log('F', ids[k], JSON.stringify(await felder(page)))
  await page.waitForTimeout(500)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await zu(page)
  console.log('F', ids[k], 'neu', JSON.stringify(await felder(page)))
  await page.getByTestId('setlog-tick-0-0').click()
  await speichere(page)
  await page.waitForTimeout(500)
  console.log('F', ids[k], 'gespeichert', JSON.stringify(await saetze(page)))
})
const vergessen = async (page: Page) => {
  await page.waitForTimeout(500)
  await page.goto('/heute', { waitUntil: 'domcontentloaded' })
  await page.locator('h1').first().waitFor()
  await page.evaluate(() => {
    const k = 'kydon.workout.active.v1'
    const w = JSON.parse(localStorage.getItem(k)!)
    const alt = Date.now() - 4 * 3_600_000
    localStorage.setItem(k, JSON.stringify({ ...w, startedAt: alt, lastActiveAt: alt + 600_000 }))
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect.poll(async () => (await lies(page)).athletes[0].workouts.some((w: any) => w.title === 'Probe')).toBe(true)
  const w = (await lies(page)).athletes[0].workouts.find((w: any) => w.title === 'Probe')
  return `${JSON.stringify(await saetze(page))} | ${w.note}`
}
test('G1 vergessen: im Fokus berichtigt', async ({ page }) => {
  await kaputtImFokusBerichtigt(page)
  console.log('G1', await vergessen(page))
})
test('G2 vergessen: 1500 und Vollbild-Plus auf 90kg', async ({ page }) => {
  await zwei(page)
  await page.getByTestId('setlog-0-0-weightKg').fill('90kg')
  await page.getByTestId('setlog-0-1-weightKg').fill('1500')
  console.log('G2', await vergessen(page))
})
test('G3 vergessen nach Vollbild-Plus auf 90kg', async ({ page }) => {
  await zwei(page)
  await page.getByTestId('setlog-0-0-weightKg').fill('90kg')
  await page.getByTestId('setlog-stage-open').click()
  await page.getByTestId('setlog-stage-weightKg').click()
  await page.locator('[data-testid^="setlog-stage-plus-"]').click()
  console.log('G3', await vergessen(page))
})
