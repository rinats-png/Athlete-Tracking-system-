import { expect, test } from '@playwright/test'
import { FakeServer, athlete, changeElsewhere, device, filledStore, syncRun, syncState } from './syncServer'

/** Dasselbe in der echten App (docs/sync/KORREKTURVORSCHLAG.md, A7): Die Seite endet, sobald der geholte Bestand gespeichert ist. */
test('geholt, die App schliesst zwischen Bestand und gemeinsamem Stand, dort geleert: es bleibt leer', async ({ browser }) => {
  test.fail(true, 'Offen: Entwurf in docs/sync/entwurf-abbruch.patch, noch nicht eingebaut.')
  test.setTimeout(120_000)
  const server = new FakeServer()
  const { context, page } = await device(browser, server, filledStore())
  await syncRun(page)
  await page.goto('about:blank')
  changeElsewhere(server, () => ({ notes: 'geholt' }))
  // Nach dem Bestand mit dem Geholten nimmt der Gerätespeicher nichts mehr an, als wäre die Seite weg.
  await page.addInitScript(() => {
    if (sessionStorage.getItem('zu')) return
    let zu = false
    const [set, remove] = [Storage.prototype.setItem, Storage.prototype.removeItem]
    Storage.prototype.setItem = function (k: string, v: string) {
      if (zu) return
      set.call(this, k, v)
      if (this === localStorage && k === 'kydon.data.v1' && v.includes('geholt')) {
        zu = true
        set.call(sessionStorage, 'zu', '1')
      }
    }
    Storage.prototype.removeItem = function (k: string) {
      if (!zu) remove.call(this, k)
    }
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('zu')), { timeout: 20_000 }).toBe('1')
  await page.goto('about:blank')
  changeElsewhere(server, () => ({ notes: '' }))
  // Nicht `syncRun`: Von einer leeren Seite aus kennt es den vorigen Zeitpunkt nicht und wartet auf nichts.
  const vorher = Date.now()
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect.poll(async () => Date.parse((await syncState(page)).lastSyncedAt ?? '') > vorher, { timeout: 20_000 }).toBe(true)
  expect((await athlete(page)).notes).toBe('')
  expect(server.documents.map((d) => (d.document as { notes: string }).notes)).toEqual([''])
  await context.close()
})
