import { expect, test, type Browser, type Page } from '@playwright/test'
import { emptyAthlete, emptyData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { AT, FakeServer, TRAINER, USER, blankStore, device, syncRun, syncState } from './syncServer'

/**
 * Eine laufende Einheit endet nur, wenn die Löschung ihrer Person bekannt ist
 * und kein Fenster sie noch zeigt. Im Zweifel bleibt sie liegen, und nie
 * verschwindet sie ohne Sicherung oder Hinweis (`useForgottenWorkout.ts`).
 *
 * Gegen den gefälschten Server aus `syncServer.ts`. Nur synthetische Daten.
 */
test.beforeEach(() => { test.setTimeout(120_000) })

const RUN = 'kydon.workout.active.v1'
const person = (id: string, name: string): StoredAthlete => {
  const a = emptyAthlete(id)
  return { ...a, name, isSelf: false, createdAt: AT, profile: { ...a.profile, sex: 'female', birthDate: '1998-04-02', onboardingCompletedAt: AT }, consent: { grantedAt: AT, grantedBy: name, forMinor: false, withdrawnAt: null } }
}
const coach = (): StoredData => ({ ...emptyData(), role: 'coach', athletes: [person('ada', 'Ada'), person('bea', 'Bea')], activeAthleteId: 'bea' })
const ids = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.data.v1')!) as { athletes: { id: string }[] }).athletes.map((a) => a.id))
const active = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null') as { athleteId?: string } | null, RUN)
const copies = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]') as { who?: { names: string[] } }[]).map((c) => c.who?.names))
const notice = (page: Page) => page.getByTestId('forgotten-notice')
/** Als liefe sie schon so lange, ohne dass seither jemand etwas angetippt hat. */
const earlier = (page: Page, ms: number) => page.evaluate(([key, ms]) => {
  const w = JSON.parse(localStorage.getItem(key)!) as { startedAt: number; lastActiveAt?: number }
  localStorage.setItem(key, JSON.stringify({ ...w, startedAt: w.startedAt - ms, lastActiveAt: (w.lastActiveAt ?? w.startedAt) - ms }))
}, [RUN, ms] as const)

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
async function buried(page: Page, server: FakeServer) {
  server.bury('bea')
  const before = (await syncState(page)).lastSyncedAt
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect.poll(async () => (await syncState(page)).lastSyncedAt !== before, { timeout: 20_000 }).toBe(true)
  await expect.poll(() => ids(page)).toEqual(['ada'])
}

test('gelöscht und weitergegangen, noch keine Minute und kein Satz: die Einheit endet mit einem Hinweis', async ({ browser }) => {
  const { server, page } = await running(browser)
  await buried(page, server)
  await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(5_000)
  expect((await active(page))?.athleteId, 'das Fenster zeigt Bea noch').toBe('bea')
  await page.getByTestId('gone-next').click()
  await expect.poll(() => active(page), { timeout: 15_000 }).toBeNull()
  await expect(notice(page)).toContainText('Einheit beendet: Tabata')
  await expect(notice(page)).toContainText('wurde gelöscht')
  await expect(notice(page).getByRole('link')).toHaveCount(0)
  await notice(page).getByTestId('forgotten-close').click()
  await expect(notice(page)).toHaveCount(0)
})

test('drei Stunden vergessen, bevor eine Minute oder ein Satz erfasst war: die Einheit endet mit einem Hinweis', async ({ browser }) => {
  const { page } = await running(browser)
  await page.goto('/third-party-notices.txt')
  await earlier(page, 4 * 3_600_000)
  await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => active(page), { timeout: 15_000 }).toBeNull()
  await expect(notice(page)).toContainText('Einheit beendet: Tabata')
  await expect(notice(page)).not.toContainText('gelöscht')
})

test('drei Fenster: erst wenn auch das letzte Bea nicht mehr zeigt, wird ihre Einheit gesichert, und nur einmal', async ({ browser }) => {
  const { server, page, context } = await running(browser)
  await page.evaluate(([key, ms]) => {
    const w = JSON.parse(localStorage.getItem(key)!) as { startedAt: number }
    localStorage.setItem(key, JSON.stringify({ ...w, startedAt: w.startedAt - ms }))
  }, [RUN, 300_000] as const)
  // Vor dem Löschen geöffnet: ein neues Fenster bringt im Prüfstand den Ausgangsbestand mit.
  const others: Page[] = []
  for (let i = 0; i < 2; i++) {
    const other = await context.newPage()
    await other.addInitScript(() => sessionStorage.setItem('geraet', '1'))
    await other.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    others.push(other)
  }
  await page.waitForTimeout(4_000)
  await buried(page, server)
  for (const other of others) {
    await other.getByTestId('gone-next').click()
    await expect(other.locator('header button[aria-haspopup=listbox]')).toContainText('Ada')
  }
  await page.waitForTimeout(6_000)
  expect((await active(page))?.athleteId, 'das erste Fenster zeigt sie noch').toBe('bea')
  expect(await copies(page)).toEqual([])
  await page.close()
  // Ein geschlossenes Fenster gibt seine Sperre erst einen Augenblick später frei; ohne Anstoss sieht die App einmal je Minute nach.
  await expect.poll(async () => {
    for (const other of others) await other.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    return active(others[0])
  }, { timeout: 15_000 }).toBeNull()
  await others[0].waitForTimeout(2_000)
  expect(await copies(others[0])).toEqual([['Bea']])
})

for (const [was, alt] of [['läuft gerade', 0], ['liegt seit vier Stunden', 4 * 3_600_000]] as const) {
  test(`der Bestand stammt aus einer neueren Fassung, die Einheit ${was}: sie bleibt`, async ({ browser }) => {
    const { page } = await running(browser)
    await page.goto('/third-party-notices.txt')
    if (alt) await earlier(page, alt)
    await page.evaluate(() => localStorage.setItem('kydon.data.v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('kydon.data.v1')!), version: 999 })))
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(6_000)
    expect((await active(page))?.athleteId).toBe('bea')
    expect(await copies(page)).toEqual([])
  })
}

test('der Bestand lässt sich nicht lesen: die Einheit bleibt', async ({ browser }) => {
  const { page } = await running(browser)
  await page.goto('/third-party-notices.txt')
  await page.evaluate(() => { localStorage.setItem('kydon.data.v1', '{kaputt'); indexedDB.deleteDatabase('kydon') })
  await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(6_000)
  expect((await active(page))?.athleteId).toBe('bea')
})

test('die Sicherung lässt sich nicht schreiben: die Einheit bleibt liegen', async ({ browser }) => {
  const { server, page } = await running(browser)
  await buried(page, server)
  await page.goto('/third-party-notices.txt')
  await earlier(page, 0)
  await page.evaluate(([key, ms]) => {
    const w = JSON.parse(localStorage.getItem(key)!) as { startedAt: number }
    localStorage.setItem(key, JSON.stringify({ ...w, startedAt: w.startedAt - ms }))
  }, [RUN, 300_000] as const)
  await page.addInitScript(() => {
    IDBObjectStore.prototype.put = () => { throw new DOMException('Speicher voll', 'QuotaExceededError') }
  })
  await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('gone-next').click()
  await expect(page.getByTestId('gone-refused')).toHaveAttribute('data-kept', 'no', { timeout: 15_000 })
  await page.waitForTimeout(1_500)
  expect((await active(page))?.athleteId).toBe('bea')
})

test('das Konto kannte einmal eine gelöschte Person mit der Kennung des Platzhalters: die Einheit eines frischen Geräts bleibt', async ({ browser }) => {
  const server = new FakeServer()
  const old = person('athlete-1', 'Cara')
  await syncRun((await device(browser, server, { ...coach(), athletes: [old, person('ada', 'Ada'), person('bea', 'Bea')], activeAthleteId: 'ada' })).page)
  server.bury('athlete-1')
  const { page } = await device(browser, server, { ...blankStore(), role: 'coach' })
  const holding = server.hold((m, url) => m === 'GET' && url.includes('athlete_documents'))
  await page.goto('/plan/uhr', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('clock-preset-tabata').click()
  await page.getByTestId('clock-start').click()
  await expect.poll(async () => (await active(page))?.athleteId).toBe('athlete-1')
  await holding.reached
  holding.release()
  await expect.poll(() => ids(page), { timeout: 20_000 }).toEqual(['ada', 'bea'])
  await page.waitForTimeout(6_000)
  expect((await active(page))?.athleteId).toBe('athlete-1')
  await expect(page.getByTestId('clock-run')).toBeVisible()
})
