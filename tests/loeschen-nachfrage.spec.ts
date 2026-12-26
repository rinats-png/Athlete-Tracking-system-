import { readFileSync } from 'node:fs'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { FakeServer, USER, blankStore, device, filledStore, syncRun } from './syncServer'

/**
 * Betreiberentscheid 25.12.2026: Nach einer Löschung fragt ein Gerät, ehe es alte Daten wieder hochlädt, und Gelöschtes
 * kommt nie von selbst zurück (`lib/supabase/askFirst.ts`).
 */
test.beforeEach(() => { test.setTimeout(180_000) })

const ergebnisse = (page: Page) => page.evaluate(() => ((JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{"athletes":[]}').athletes) as { results: unknown[] }[]).reduce((n, a) => n + a.results.length, 0))
const dort = (server: FakeServer) => [server.documents.length, server.series.length]
async function zwei(browser: Browser) {
  const server = new FakeServer()
  server.pools = { [USER]: USER }
  const a = await device(browser, server, filledStore())
  await syncRun(a.page, '/profil')
  const b = await device(browser, server, filledStore())
  await syncRun(b.page, '/profil')
  return { server, a: a.page, b: b.page, bContext: b.context }
}
async function allesLoeschen(page: Page) {
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Alle Daten löschen', exact: true }).click()
  await page.getByRole('button', { name: 'Ja, löschen' }).click()
  await expect(page.getByTestId('restore-question')).toBeVisible()
}
/** Am ersten Gerät: hier löschen, dann auch im Konto. */
async function auchImKonto(page: Page, server: FakeServer) {
  await allesLoeschen(page)
  await page.getByTestId('restore-erase').click()
  await page.getByTestId('restore-erase-yes').click()
  await expect(page.getByTestId('restore-question')).toBeHidden({ timeout: 20_000 })
  expect(dort(server)).toEqual([0, 0])
}

test('hier gelöscht: Aus dem Konto kommt nichts von selbst zurück, auch nicht nach dem Neuladen; auf Wunsch schon', async ({ browser }) => {
  const { server, a, b } = await zwei(browser)
  await b.close()
  const vorher = [await ergebnisse(a), ...dort(server)]
  expect(vorher[0]).toBeGreaterThan(0)
  await allesLoeschen(a)
  await a.waitForTimeout(5_000)
  await a.reload({ waitUntil: 'domcontentloaded' })
  await expect(a.getByTestId('restore-question')).toBeVisible()
  await a.waitForTimeout(5_000)
  expect([await ergebnisse(a), ...dort(server)]).toEqual([0, vorher[1], vorher[2]])
  await a.getByTestId('restore-fetch').click()
  await expect.poll(async () => [await ergebnisse(a), ...dort(server)], { timeout: 60_000 }).toEqual(vorher)
})

test('hier gelöscht, leer weitermachen: der Abgleich ist aus, die Kopie im Konto bleibt, hier bleibt es leer', async ({ browser }) => {
  const { server, a, b } = await zwei(browser)
  await b.close()
  const oben = dort(server)
  await allesLoeschen(a)
  await a.context().setOffline(true)
  await a.getByTestId('restore-empty').click()
  await expect(a.getByTestId('restore-question')).toBeHidden()
  await a.context().setOffline(false)
  await a.goto('/', { waitUntil: 'domcontentloaded' })
  await a.waitForTimeout(6_000)
  expect(await a.evaluate(() => localStorage.getItem('kydon.sync.enabled'))).toBe('off')
  expect([await ergebnisse(a), ...dort(server)]).toEqual([0, ...oben])
})

test('hier und im Konto gelöscht: das zweite Gerät fragt, lädt bis zur Antwort nichts hoch und arbeitet weiter', async ({ browser }) => {
  const { server, a, b } = await zwei(browser)
  const vorher = await ergebnisse(b)
  await b.goto('about:blank')
  await auchImKonto(a, server)
  await b.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(b.getByTestId('sync-attention')).toHaveAttribute('data-kind', 'askFirst', { timeout: 30_000 })
  // Weiter messen und speichern geht.
  await b.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await b.getByLabel(/^Distanz/).fill('3200')
  await b.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await b.waitForURL('**/ergebnis/**')
  await b.waitForTimeout(6_000)
  expect([await ergebnisse(b), ...dort(server)]).toEqual([vorher + 1, 0, 0])
  await b.goto('/profil#sync', { waitUntil: 'domcontentloaded' })
  await b.getByTestId('upload-yes').click()
  await expect.poll(() => server.documents.length, { timeout: 30_000 }).toBe(1)
  await expect(b.getByTestId('sync-status')).toHaveAttribute('data-state', 'synced', { timeout: 30_000 })
  await expect(b.getByTestId('sync-attention')).toHaveCount(0)
  expect(await ergebnisse(b)).toBe(vorher + 1)
})

test('das zweite Gerät löscht auf die Frage auch hier: Abbrechen lässt alles stehen, danach ist beides leer', async ({ browser }) => {
  const { server, a, b } = await zwei(browser)
  const vorher = await ergebnisse(b)
  await b.goto('about:blank')
  await auchImKonto(a, server)
  await b.goto('/profil#sync', { waitUntil: 'domcontentloaded' })
  await b.getByTestId('upload-drop').click({ timeout: 30_000 })
  await b.getByTestId('upload-question').getByRole('button', { name: 'Abbrechen' }).click()
  expect(await ergebnisse(b)).toBe(vorher)
  await b.getByTestId('upload-drop').click()
  await b.getByTestId('upload-drop-yes').click()
  await expect.poll(() => ergebnisse(b)).toBe(0)
  // Vorher kam alles in eine Sicherung, und sie sagt, was sie ist.
  // Danach beginnt die App von vorn; hinter der Einrichtung liegt sie im Profil.
  const leer = blankStore()
  leer.athletes[0].profile.onboardingCompletedAt = new Date().toISOString()
  await b.evaluate((d) => localStorage.setItem('kydon.data.v1', JSON.stringify(d)), leer)
  await b.goto('about:blank')
  await b.goto('/profil#sync', { waitUntil: 'domcontentloaded' })
  await expect(b.getByTestId('sync-unsent')).toHaveCount(1)
  await expect(b.getByTestId('sync-unsent')).toContainText('fehlten hier gespeicherte Einträge im Konto')
  const [datei] = await Promise.all([b.waitForEvent('download'), b.getByTestId('sync-unsent-save').click()])
  expect((JSON.parse(readFileSync(await datei.path(), 'utf8')) as { data: { athletes: { results: unknown[] }[] } }).data.athletes.reduce((n, x) => n + x.results.length, 0)).toBe(vorher)
  // Es war schon die Antwort: Danach wird nicht noch einmal gefragt.
  await b.waitForTimeout(6_000)
  await expect(b.getByTestId('restore-question')).toHaveCount(0)
  expect(server.series.filter((r) => !r.deleted_at)).toHaveLength(0)
  expect(JSON.stringify(server.documents)).not.toContain('Ada')
})

test('ohne Netz lässt sich im Konto nichts löschen: es steht da, und die Frage bleibt', async ({ browser }) => {
  const { server, a, b } = await zwei(browser)
  await b.close()
  const oben = dort(server)
  await allesLoeschen(a)
  // `setOffline` hielte den nachgestellten Server nicht auf: Seine Antworten kommen nicht aus dem Netz.
  await a.route('**/*.supabase.co/**', (route) => route.abort())
  await a.getByTestId('restore-erase').click()
  await a.getByTestId('restore-erase-yes').click()
  await expect(a.getByTestId('restore-failed')).toBeVisible({ timeout: 60_000 })
  await expect(a.getByTestId('restore-question')).toBeVisible()
  expect(dort(server)).toEqual(oben)
})
