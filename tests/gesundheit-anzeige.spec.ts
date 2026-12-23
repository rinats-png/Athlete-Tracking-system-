import { expect, test } from '@playwright/test'
import { grantConsent } from '../src/domain/health'
import type { StoredData } from '../src/lib/store/localStore'
import { FakeServer, USER, device } from './syncServer'
import { person, storeOf } from './syncKern'

/** Die andere Fassung eines Gesundheitseintrags, wie sie im Profil steht. Nur synthetische Daten. */
const AT = '2026-12-01T08:00:00.000Z'

test('eine Sicherung aus dem Gesundheitsabgleich nennt den Tag des Eintrags und lässt sich verwerfen', async ({ browser }) => {
  test.setTimeout(90_000)
  const a = person('athlete-1', 'Ada')
  const ada = { ...a, profile: { ...a.profile, birthDate: '1998-04-02', onboardingCompletedAt: AT } }
  const { page } = await device(browser, new FakeServer(), storeOf(ada))
  const lab = { id: 'l1', day: '2026-11-28', marker: 'ferritin', value: 22, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: AT, updatedAt: AT }
  const copy: StoredData = storeOf({ ...ada, health: { ...grantConsent(a.health, 'lab', AT), labs: [lab] } } as typeof ada)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => page.evaluate(async () => (await indexedDB.databases()).some((d) => d.name === 'kydon')), { timeout: 15_000 }).toBe(true)
  await page.evaluate(async ({ copy, at, user }) => {
    const db = await new Promise<IDBDatabase>((done) => { const o = indexedDB.open('kydon'); o.onsuccess = () => done(o.result) })
    await new Promise<void>((done) => {
      const tx = db.transaction('snapshots', 'readwrite')
      tx.objectStore('snapshots').put(copy, `unsent:${at}`)
      tx.oncomplete = () => done()
    })
    db.close()
    localStorage.setItem('kydon.unsent.v1', JSON.stringify([{ at, count: 1, user, owner: '', health: true, who: { names: ['Ada'], more: 0 } }]))
  }, { copy, at: '2026-12-10T08:00:00.000Z', user: USER })
  await page.reload({ waitUntil: 'domcontentloaded' })
  const row = page.getByTestId('sync-unsent')
  await expect(row).toContainText('zwei Geräte denselben Gesundheitseintrag', { timeout: 20_000 })
  await expect(row).toContainText(/28\.\s?(11\.|Nov)/)
  await row.getByTestId('sync-unsent-ask').click()
  await row.getByTestId('sync-unsent-drop').click()
  await expect(row).toHaveCount(0)
})
