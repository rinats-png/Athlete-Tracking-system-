import { expect, test } from '@playwright/test'
import { emptyData } from '../src/lib/store/localStore'
import { person, storeOf } from './syncKern'
import { device, FakeServer, TRAINER, USER } from './syncServer'

/**
 * Der Wechsel in einen anderen Bestand räumt zuerst und holt dann. Schliesst jemand die App dazwischen, liegt nur der leere
 * Platzhalter da. Gefunden am echten Stapel: Das Gerät blieb für immer in der Ersteinrichtung, obwohl alles im Konto stand.
 */
const zwischenstand = { lastSyncedAt: null, conflicts: [], pool: TRAINER, deleted: {}, legacy: null, halfway: false, self: null, selfUid: null, selfNobody: false, selfWrong: false, selfNot: null, selfSince: null, selfLoose: false, born: [] }

for (const [name, state, geholt] of [
  ['abgebrochener Wechsel: das Gerät holt den Bestand nach, statt in der Ersteinrichtung zu bleiben', zwischenstand, true],
  ['ein neues Gerät ohne Wechsel bleibt im Einstieg, ohne von selbst abzugleichen', null, false],
] as const) {
  test(name, async ({ browser }) => {
    const server = new FakeServer()
    server.pools[USER] = TRAINER
    const { page: trainer } = await device(browser, server, storeOf(person('team-1', 'Tilda')), {}, TRAINER)
    await trainer.goto('/profil', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => server.documents.length, { timeout: 40_000 }).toBe(1)
    const { page } = await device(browser, server, emptyData())
    await page.addInitScript((s) => {
      if (s && !localStorage.getItem('kydon.sync.v1')) localStorage.setItem('kydon.sync.v1', JSON.stringify(s))
    }, state)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const namen = () => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{"athletes":[]}') as { athletes: { name: string }[] }).athletes.map((a) => a.name))
    if (geholt) {
      await expect.poll(namen, { timeout: 40_000 }).toEqual(['Tilda'])
      await expect(page.getByText('Schritt 1 von 6')).toHaveCount(0)
    } else {
      await expect(page.getByText('Schritt 1 von 6')).toBeVisible({ timeout: 20_000 })
      await page.waitForTimeout(6_000)
      await expect(page.getByText('Schritt 1 von 6')).toBeVisible()
      expect(await namen()).toEqual([''])
    }
  })
}
