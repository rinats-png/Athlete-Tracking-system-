import { expect, test } from '@playwright/test'
import { openColdStart, openDemo } from './helpers'
import { WHATS_NEW } from '../src/data/whatsNew'
import { initWhatsNew, isFirstStart, latestReleaseId, pendingReleases, unseenReleases } from '../src/features/whatsNew/whatsNewState'
import { readFileSync } from 'node:fs'

/** «Neu bei KYDON»: einmal je neuem Stand, nie beim Erststart, nie zweimal. */

const rel = (id: string) => ({ id, items: ['a'] })

test.describe('Erststart (Logik mit Speicher-Attrappe)', () => {
  const fake = (entries: Record<string, string>) => {
    const m = new Map(Object.entries(entries))
    ;(globalThis as any).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
    return m
  }
  test('weder Marke noch Bestand: Erststart, kein Hinweis, nichts geschrieben', async () => {
    const m = fake({})
    initWhatsNew()
    expect(isFirstStart()).toBe(true)
    expect(pendingReleases()).toEqual([])
    expect(m.size).toBe(0)
  })
  test('Bestand ohne Marke (Update): Hinweis steht an', async () => {
    fake({ 'kydon.data.v1': '{}' })
    initWhatsNew()
    expect(isFirstStart()).toBe(false)
    expect(pendingReleases().length).toBe(WHATS_NEW.length)
  })
  test('Marke gleich dem neuesten Stand: nichts', async () => {
    fake({ 'kydon.data.v1': '{}', 'kydon.whatsnew.seen': WHATS_NEW[0].id })
    initWhatsNew()
    expect(pendingReleases()).toEqual([])
  })
})

test.describe('Logik', () => {
  test('ohne Marke sind alle Stände neu, neueste zuerst', () => {
    const list = [rel('2026-09-30'), rel('2026-10-15'), rel('2026-08-01')]
    expect(unseenReleases(null, list).map((r) => r.id)).toEqual(['2026-10-15', '2026-09-30', '2026-08-01'])
  })
  test('mit Marke nur, was danach kam; gleicher Stand ergibt nichts', () => {
    const list = [rel('2026-09-30'), rel('2026-10-15')]
    expect(unseenReleases('2026-09-30', list).map((r) => r.id)).toEqual(['2026-10-15'])
    expect(unseenReleases('2026-10-15', list)).toEqual([])
  })
  test('eine Marke jenseits aller Stände (Rückschritt) ergibt nichts', () => {
    expect(unseenReleases('2027-01-01', [rel('2026-09-30')])).toEqual([])
  })
  test('Zähler am selben Tag ordnet richtig', () => {
    expect(unseenReleases('2026-09-30', [rel('2026-09-30'), rel('2026-09-30.2')]).map((r) => r.id)).toEqual(['2026-09-30.2'])
  })
  test('latestReleaseId, Kennungen eindeutig, jeder Eintrag in allen Sprachen', () => {
    expect(latestReleaseId([])).toBeNull()
    const ids = WHATS_NEW.map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const lang of ['de', 'en', 'fr', 'es', 'nl', 'sv', 'nb', 'da']) {
      // Die Texte liegen im Hauptteil (Dialog auf der Startseite), neue dürfen noch im Zusatzteil stehen.
      const lies = (datei: string) => (JSON.parse(readFileSync(`src/i18n/${datei}.json`, 'utf-8')).whatsNew?.items ?? {}) as Record<string, string>
      const items = { ...lies(`${lang}.extra`), ...lies(lang) }
      for (const r of WHATS_NEW) for (const k of r.items) expect(items[k], `${lang}.${k}`).toBeTruthy()
    }
  })
})

test.describe('Im Bildschirm', () => {
  test('Erststart: kein Hinweis, und beim Start wird nichts geschrieben (Gerät leeren bleibt sauber)', async ({ page }) => {
    await openColdStart(page)
    await expect(page.getByTestId('whats-new')).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('kydon.whatsnew.seen'))).toBeNull()
  })

  test('Update mit vorhandenem Bestand: einmal sichtbar, Schliessen setzt die Marke, kein zweites Mal', async ({ page }) => {
    await openDemo(page)
    await page.evaluate(() => localStorage.removeItem('kydon.whatsnew.seen'))
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const dlg = page.getByTestId('whats-new')
    await expect(dlg).toBeVisible()
    await expect(dlg).toContainText('Neu bei KYDON:')
    // Ohne Marke ist jeder Stand neu: alle Einträge, nicht nur der jüngste.
    await expect(page.getByTestId('whats-new-list').locator('li')).toHaveCount(WHATS_NEW.flatMap((r) => r.items).length)
    await dlg.getByRole('button', { name: 'Verstanden' }).click()
    await expect(dlg).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('kydon.whatsnew.seen'))).toBe(WHATS_NEW[0].id)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    await expect(page.getByTestId('whats-new')).toHaveCount(0)
  })

  test('Escape schliesst ebenfalls und merkt sich den Stand', async ({ page }) => {
    await openDemo(page)
    await page.evaluate(() => localStorage.setItem('kydon.whatsnew.seen', '2020-01-01'))
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('whats-new')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('whats-new')).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('kydon.whatsnew.seen'))).toBe(WHATS_NEW[0].id)
  })

  test('neuer Stand später: erscheint erneut nur für die Differenz', async ({ page }) => {
    await openDemo(page)
    // Simuliert: zuletzt gesehen war ein älterer Stand → der aktuelle ist neu.
    await page.evaluate(() => localStorage.setItem('kydon.whatsnew.seen', '2026-01-01'))
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('whats-new')).toBeVisible()
  })

  test('ohne Netz: der nachgeladene Hinweis kommt aus dem Vorrat', async ({ page, context }) => {
    await openDemo(page)
    // Erst nach einem weiteren Laden steuert der Service Worker die Seite.
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    await page.reload({ waitUntil: 'load' })
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
    await page.evaluate(() => localStorage.removeItem('kydon.whatsnew.seen'))
    await context.setOffline(true)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('whats-new')).toContainText('Neu bei KYDON:')
    await context.setOffline(false)
  })
})
