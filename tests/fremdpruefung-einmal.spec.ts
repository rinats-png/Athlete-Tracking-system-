import { expect, test, type Browser, type Page } from '@playwright/test'
import { emptyAthlete, emptyData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { AT, FakeServer, TRAINER, USER, device, syncRun } from './syncServer'

/**
 * Fremdprüfung (docs/sprint/FREMDPRUEFUNG-P0.md): eine vergessene Einheit wird von mehreren Fenstern
 * genau einmal gesichert (`onceAcrossWindows` in `src/lib/personShown.ts`), auch wenn das erste scheitert
 * oder gleich danach die nächste endet. Aufbau wie in tests/laufende-einheit.spec.ts. Nur synthetische Daten.
 */
test.beforeEach(() => { test.setTimeout(150_000) })

const RUN = 'kydon.workout.active.v1'
const person = (id: string, name: string): StoredAthlete => {
  const a = emptyAthlete(id)
  return { ...a, name, isSelf: false, createdAt: AT, profile: { ...a.profile, sex: 'female', birthDate: '1998-04-02', onboardingCompletedAt: AT }, consent: { grantedAt: AT, grantedBy: name, forMinor: false, withdrawnAt: null } }
}
const coach = (): StoredData => ({ ...emptyData(), role: 'coach', athletes: [person('ada', 'Ada'), person('bea', 'Bea')], activeAthleteId: 'bea' })
const active = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null') as { athleteId?: string } | null, RUN)
const copies = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]') as { who?: { names: string[] } }[]).map((c) => c.who?.names))
const beas = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.data.v1')!) as StoredData).athletes.find((a) => a.id === 'bea')!.workouts.map((w) => w.title))
const stoss = (pages: Page[]) => Promise.all(pages.map((p) => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))))
/** Vier Stunden alt, seither nichts angetippt; `titel` macht sie erkennbar. */
const alt = (page: Page, titel: string, start = 0) => page.evaluate(([key, titel, start]) => {
  const w = JSON.parse(localStorage.getItem(key) ?? sessionStorage.getItem('muster')!) as { startedAt: number; lastActiveAt?: number }
  sessionStorage.setItem('muster', JSON.stringify(w))
  const at = Date.now() - 4 * 3_600_000 - 600_000 + start
  localStorage.setItem(key, JSON.stringify({ ...w, title: titel, startedAt: at, lastActiveAt: at + 300_000 }))
}, [RUN, titel, start] as const)

/** Beas Uhr läuft. */
async function running(browser: Browser) {
  const server = new FakeServer()
  server.pools = { [USER]: USER, [TRAINER]: TRAINER }
  const { page, context } = await device(browser, server, coach())
  await syncRun(page)
  await page.goto('/plan/uhr', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('clock-preset-tabata').click()
  await page.getByTestId('clock-start').click()
  await expect.poll(async () => (await active(page))?.athleteId).toBe('bea')
  // Der Lauf beim Öffnen soll durch sein.
  await page.waitForTimeout(4_000)
  return { server, page, context }
}
async function dreiFenster(browser: Browser) {
  const { page, context } = await running(browser)
  // Beim Neuladen stünde sonst der Ausgangsbestand wieder da.
  const alle = [page]
  for (let i = 0; i < 2; i++) {
    const p = await context.newPage()
    await p.addInitScript(() => sessionStorage.setItem('geraet', '1'))
    await p.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await expect(p.locator('h1').first()).toBeVisible()
    alle.push(p)
  }
  await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(4_000)
  return alle
}

test('G1 drei Fenster, im ersten scheitert das Speichern: ein anderes sichert die Einheit, genau einmal', async ({ browser }) => {
  const alle = await dreiFenster(browser)
  await alle[0].evaluate(() => {
    const echt = Storage.prototype.setItem
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === 'kydon.data.v1' || k === 'kydon.unsent.v1') throw new DOMException('voll', 'QuotaExceededError')
      echt.call(this, k, v)
    }
  })
  await alt(alle[0], 'Eins')
  await stoss([alle[0]])
  await alle[0].waitForTimeout(3_000)
  const nachErstem = [await active(alle[0]) != null, await beas(alle[1])]
  await stoss(alle.slice(1))
  await alle[1].waitForTimeout(6_000)
  await stoss(alle)
  await alle[1].waitForTimeout(3_000)
  console.log(`G1 nach dem Scheitern: läuft ${nachErstem[0]}, Tagebuch ${JSON.stringify(nachErstem[1])}; am Ende läuft ${await active(alle[1]) != null}, Tagebuch ${JSON.stringify(await beas(alle[1]))}, Sicherungen ${JSON.stringify(await copies(alle[1]))}`)
  // Seit «voller Gerätespeicher» darf sie zuerst nur in der Zweitschrift liegen: dann muss sie nach dem Neuladen da sein.
  await alle[1].reload({ waitUntil: 'domcontentloaded' })
  await alle[1].waitForTimeout(5_000)
  expect((await beas(alle[1])).length + (await copies(alle[1])).length).toBe(1)
  expect(await active(alle[1])).toBeNull()
})

test('G2 drei Fenster, zwei Einheiten kurz nacheinander: jede wird genau einmal gesichert', async ({ browser }) => {
  const alle = await dreiFenster(browser)
  await alt(alle[0], 'Eins')
  await stoss(alle)
  await expect.poll(() => active(alle[0]), { timeout: 15_000 }).toBeNull()
  await alt(alle[0], 'Zwei', 1_000)
  await stoss(alle)
  await expect.poll(() => active(alle[0]), { timeout: 15_000 }).toBeNull()
  await alle[1].waitForTimeout(4_000)
  console.log(`G2 Tagebuch ${JSON.stringify(await beas(alle[1]))}, Sicherungen ${JSON.stringify(await copies(alle[1]))}`)
  expect((await beas(alle[1])).sort()).toEqual(['Eins', 'Zwei'])
  expect(await copies(alle[1])).toEqual([])
})
