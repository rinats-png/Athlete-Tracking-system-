import { expect, test } from '@playwright/test'
import { receiptOf } from '../src/domain/receipt'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { FakeServer, device, filledStore, syncRun, workout } from './syncServer'

/**
 * Ergänzungspaket, K01: Speicherquittung. Nachgestellter Server, erfundene Daten.
 * K01.3 (Kontowechsel) belegen `kontobindung.spec.ts` und `sync-abmelden.spec.ts`.
 */

const oben = (s: KernServer, id: string) => s.series.filter((r) => !r.deleted_at && JSON.stringify(r).includes(id)).length
const neu = () => Geraet.neu(server, storeOf(person('athlete-1', 'Ada', { workouts: [workout('w-1', 'Lauf')] })))
let server: KernServer
test.beforeEach(() => { server = new KernServer() })

test('K01: bestätigt ist nur der Stand, der oben liegt, und nur im eigenen Konto', () => {
  const ok = { owner: 'a', foreign: false, syncedAt: '2026-12-01T00:00:00Z', halfway: false, pending: 0, conflicts: 0 }
  expect(receiptOf(ok)).toBe('confirmed')
  for (const anders of [{ owner: null }, { foreign: true }, { syncedAt: null }, { halfway: true }, { pending: 1 }, { conflicts: 1 }]) expect(receiptOf({ ...ok, ...anders })).toBe('local')
})

test('K01.1: ohne Netz beendet, neu geladen, zweimal gesendet (erste Antwort verloren): eine Einheit', async () => {
  test.setTimeout(180_000)
  let g = await neu()
  expect((await g.sync()).ok).toBe(true)
  g.plan = () => 'offline'
  g.edit('athlete-1', (a) => ({ workouts: [...a.workouts, workout('w-offline', 'Kraft')] }))
  await g.sync()
  expect(oben(server, 'w-offline')).toBe(0)
  g = await g.neuGeladen()
  // Der Server nimmt an, die Antwort kommt nicht an.
  g.plan = (_n, method) => (method === 'GET' ? undefined : 'lost')
  await g.sync()
  g.plan = null
  expect((await g.sync()).ok).toBe(true)
  expect(oben(server, 'w-offline')).toBe(1)
  expect(g.data.athletes[0].workouts.filter((w) => w.id === 'w-offline')).toHaveLength(1)
})

test('K01.2: während des Sendens geändert: die Bestätigung gilt dem alten Stand, der neue bleibt offen', async () => {
  const g = await neu()
  expect((await g.sync()).ok).toBe(true)
  g.edit('athlete-1', (a) => ({ workouts: a.workouts.map((w) => ({ ...w, title: 'Stand A', updatedAt: '2026-12-02T10:00:00.000Z' })) }))
  let geaendert = false
  // Der Aufruf ist schon gepackt (Stand A), wenn hier geändert wird.
  g.vor = (_method, url) => {
    if (geaendert || !url.includes('/rpc/push_series')) return
    geaendert = true
    g.edit('athlete-1', (a) => ({ workouts: a.workouts.map((w) => ({ ...w, title: 'Stand B', updatedAt: '2026-12-03T10:00:00.000Z' })) }))
  }
  await g.sync()
  expect(geaendert).toBe(true)
  expect(oben(server, 'Stand A')).toBe(1)
  expect(oben(server, 'Stand B')).toBe(0)
  expect(g.data.athletes[0].workouts[0].title).toBe('Stand B')
  expect(g.k.countPending(g.data)).toBeGreaterThan(0)
  g.vor = null
  expect((await g.sync()).ok).toBe(true)
  expect(g.k.countPending(g.data)).toBe(0)
  expect(oben(server, 'Stand B')).toBe(1)
})

test('K01.2 in der App: nach dem Speichern steht, wo die Einheit liegt; bestätigt erst nach dem Abgleich', async ({ browser }) => {
  test.setTimeout(180_000)
  const konto = new FakeServer()
  const { page, context } = await device(browser, konto, filledStore(), { 'kydon.workout.restS': '0' })
  await syncRun(page)
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('free-name')).not.toHaveValue('')
  await page.getByTestId('free-search').fill('Goblet')
  await page.getByTestId('free-add-EX_KB_082_GOBLET_SQUAT').click()
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('setlog-stage-close').click()
  await page.getByTestId('setlog-focus-reps').fill('8')
  await page.getByTestId('setlog-done-set').click()
  // Server nicht erreichbar (nicht `setOffline`: ohne Vorrat liesse sich auch der Abschlussschirm nicht laden).
  const weg = (route: { abort: () => Promise<void> }) => route.abort()
  await context.route('**/rest/v1/**', weg)
  await page.getByTestId('free-rpe-7').click()
  await page.getByTestId('free-save').click()
  const quittung = page.getByTestId('save-receipt')
  await expect(quittung).toHaveAttribute('data-state', 'local')
  // Fehler sichtbar, mit Wiederholen.
  await quittung.getByTestId('save-receipt-retry').click()
  await expect(quittung.getByRole('alert')).toBeVisible({ timeout: 60_000 })
  await context.unroute('**/rest/v1/**', weg)
  await quittung.getByTestId('save-receipt-retry').click()
  await expect(quittung).toHaveAttribute('data-state', 'confirmed', { timeout: 60_000 })
  // Was die Bestätigung nicht umfasst, steht dabei.
  await expect(quittung).toContainText('ohne Gesundheitsangaben')
})
