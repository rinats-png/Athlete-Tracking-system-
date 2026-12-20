import { test } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { openDemo } from '../tests/helpers'

/**
 * R10.5 (docs/redesign.md «R10»): Service Worker, Bildcache und Offline gegen
 * den Produktionsbau. Übungsdatenbank einmal mit Netz öffnen, dann Netz
 * trennen und neu laden: Liste und gesehene Freisteller müssen aus dem Cache
 * kommen; eine Messung (Satz erfassen) startet offline. Keine Prüfung —
 * Ergebnis in design/redesign/r10/offline.json.
 */
test('Offline: Datenbank, Freisteller aus dem Cache, Training startet', async ({ page, context }) => {
  test.setTimeout(120_000)
  await openDemo(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/plan/uebungen', { waitUntil: 'load' })
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  // Kontrolle durch den Worker erst nach einem Neuladen.
  await page.reload({ waitUntil: 'load' })
  await page.getByTestId('exdb-list').waitFor()
  await page.waitForTimeout(1500)
  const online = await page.evaluate(async () => {
    const c = await caches.open('testbilder')
    const keys = (await c.keys()).map((r) => new URL(r.url).pathname)
    return { kontrolliert: !!navigator.serviceWorker.controller, cacheNamen: await caches.keys(), bilderImCache: keys.filter((k) => k.startsWith('/uebungen/')).length }
  })
  await context.setOffline(true)
  await page.reload({ waitUntil: 'load' })
  await page.getByTestId('exdb-list').waitFor()
  await page.waitForTimeout(800)
  const offline = await page.evaluate(() => {
    const bottom = innerHeight
    const imgs = [...document.querySelectorAll<HTMLImageElement>('[data-testid^="exdb-item-"] img')].filter((i) => i.getBoundingClientRect().bottom <= bottom)
    return { liste: document.querySelectorAll('[data-testid^="exdb-item-"]').length, sichtbareBilder: imgs.length, geladen: imgs.filter((i) => i.complete && i.naturalWidth > 0).length }
  })
  // Übungsdetail und freies Training offline
  await page.goto('/plan/uebungen/EX_SPD_093_A_SKIP_B_SKIP', { waitUntil: 'load' })
  const detail = await page.getByTestId('exercise-detail').waitFor({ timeout: 15_000 }).then(() => true, () => false)
  await page.goto('/plan/frei/neu', { waitUntil: 'load' })
  await page.getByTestId('free-search').fill('Kniebeuge')
  await page.getByTestId('free-add-EX_STR_BAR_001_KNIEBEUGE').click()
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('setlog-stage-close').click()
  await page.getByTestId('setlog-focus-weightKg').fill('92,5')
  await page.getByTestId('setlog-focus-reps').fill('5')
  await page.getByTestId('setlog-done-set').click()
  const training = await page.getByTestId('rest-next').innerText()
  await context.setOffline(false)
  writeFileSync('design/redesign/r10/offline.json', JSON.stringify({ online, offline, detailOffline: detail, trainingOffline: training }, null, 2))
})
