import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'

/**
 * Die Kopien, die der Abgleich vor dem Ersetzen anlegt (W1), in der Oberfläche:
 * Sie gehen mit der Person und mit dem Widerruf, und sie lassen sich sichern
 * und entfernen. Alle Angaben sind erfunden.
 */
const KOPIE = 'kydon.sync.replaced.v1'
const kopie = (id: string, name: string, side: 'server' | 'local', labs: unknown[] = []) => ({ owner: 'u', pool: 'u', at: '2026-12-01T08:00:00.000Z', side, athlete: { id, name, health: { labs } } })
const legen = (page: Page, liste: unknown[]) => page.evaluate(([k, l]) => localStorage.setItem(k as string, JSON.stringify(l)), [KOPIE, liste] as const)
const kopien = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '[]'), KOPIE)

test('Athlet löschen nimmt seine Kopien mit', async ({ page }) => {
  await openGuest(page)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('radio', { name: 'Trainer' }).click()
  await page.getByRole('button', { name: 'Athlet hinzufügen' }).first().click()
  await page.getByRole('textbox', { name: /^Name von/ }).last().fill('Athlet B')
  const ids: string[] = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes.map((a: { id: string }) => a.id))
  await legen(page, [kopie(ids[0], 'A', 'local'), kopie(ids[1], 'B', 'server'), kopie(ids[1], 'B', 'local')])
  await page.getByRole('button', { name: 'Athlet löschen' }).last().click()
  await page.getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
  await expect.poll(async () => (await kopien(page)).map((c: any) => c.athlete.id)).toEqual([ids[0]])
})

test('Widerruf leert die Liste auch in den Kopien', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    localStorage.setItem('kydon.billing.mode', 'on')
    localStorage.setItem('kydon.billing.v1', JSON.stringify({ entitlements: [{ product: 'athlete_elite', status: 'active', currentPeriodEnd: null }], coachGrant: false, checkedAt: null }))
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.athletes[0].profile.birthDate = '1996-01-15'
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await legen(page, [kopie('athlete-1', 'A', 'local', [{ id: 'l1' }]), kopie('anderer', 'B', 'local', [{ id: 'l2' }])])
  await page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
  await page.getByTestId('consent-lab').getByRole('button', { name: 'Widerrufen' }).click()
  await page.getByRole('button', { name: 'Widerrufen und löschen' }).click()
  await expect.poll(async () => (await kopien(page)).map((c: any) => c.athlete.health.labs.length)).toEqual([0, 1])
})

test('Rückfrage mit zwei Wegen; Kopien heissen nach Person und Herkunft und lassen sich entfernen', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    localStorage.setItem('kydon.sync.enabled', 'on')
    localStorage.setItem('kydon.store.owner', JSON.stringify({ id: 'u', proven: true }))
    localStorage.setItem('kydon.sync.v1', JSON.stringify({ seen: {}, conflicts: ['athlete-1'], pool: 'u' }))
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.athletes[0].name = 'Person A'
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
  await legen(page, [kopie('athlete-1', 'Person S', 'server')])
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const panel = page.getByTestId('sync-panel')
  await expect(panel.getByRole('button', { name: 'Diesen Bestand hochladen' })).toBeVisible()
  await expect(panel).toContainText('im Team')
  await expect(panel).toContainText('ersetzt die Datei den ganzen Bestand')
  await panel.getByRole('button', { name: 'Athleten vom Server holen' }).click()
  await expect(panel.getByRole('button', { name: /Person A, dieses Gerät/ })).toBeVisible()
  const laden = page.waitForEvent('download')
  await panel.getByRole('button', { name: /Person S, Server/ }).click()
  await laden
  await panel.getByTestId('sync-replaced').filter({ hasText: 'Person S' }).getByRole('button', { name: 'Entfernen' }).click()
  await panel.getByRole('button', { name: 'Wirklich entfernen' }).click()
  await expect.poll(async () => (await kopien(page)).map((c: any) => c.athlete.name)).toEqual(['Person A'])
})
