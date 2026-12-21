import { test, expect } from '@playwright/test'

const UTM = 'utm_source=shirt&utm_medium=qr&utm_campaign=frankfurt_2027&utm_content=athlete_001'

test('/go/ mit Kampagnenparametern: Website-Link trägt utm_*, ohne Weiterleitung', async ({ page }) => {
  await page.goto(`/go/?${UTM}&lang=de`, { waitUntil: 'load' })
  await expect(page.locator('#web')).toHaveAttribute('href', new RegExp('utm_campaign=frankfurt_2027'))
  expect(page.url()).toContain('/go/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')
})

test('Ziel nicht festgelegt (leer): App-Knopf verborgen, Hinweis sichtbar', async ({ page }) => {
  await page.goto(`/go/?${UTM}`, { waitUntil: 'load' })
  await expect(page.locator('#app')).toBeHidden()
  await expect(page.locator('#app-fehlt')).toBeVisible()
})

test('Ziel später gesetzt: App-Knopf erscheint, utm_* wird weitergereicht', async ({ page }) => {
  await page.route('**/go/ziel.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ app: 'https://beispiel.invalid/app/' }) }))
  await page.goto(`/go/?${UTM}`, { waitUntil: 'load' })
  const app = page.locator('#app')
  await expect(app).toBeVisible()
  const href = await app.getAttribute('href')
  expect(href).toContain('https://beispiel.invalid/app/')
  expect(href).toContain('utm_medium=qr')
  expect(href).toContain('utm_content=athlete_001')
})

test('unsicheres Ziel (javascript:, http:) wird verworfen', async ({ page }) => {
  for (const app of ['javascript:alert(1)', 'http://beispiel.invalid/app']) {
    await page.route('**/go/ziel.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ app }) }))
    await page.goto('/go/', { waitUntil: 'load' })
    await expect(page.locator('#app')).toBeHidden()
  }
})

test('fehlende ziel.json: Seite bleibt benutzbar', async ({ page }) => {
  await page.route('**/go/ziel.json', (r) => r.fulfill({ status: 404, body: 'nicht gefunden' }))
  await page.goto('/go/', { waitUntil: 'load' })
  await expect(page.locator('#web')).toBeVisible()
  await expect(page.locator('#app-fehlt')).toBeVisible()
})

test('Parameter ohne utm_-Präfix und Schadwerte werden nicht übernommen', async ({ page }) => {
  await page.goto('/go/?utm_source=%3Cscript%3E&foo=bar&utm_medium=qr', { waitUntil: 'load' })
  const href = await page.locator('#web').getAttribute('href')
  expect(href).not.toContain('%3Cscript')
  expect(href).not.toContain('foo=bar')
  expect(href).toContain('utm_medium=qr')
})

test('unbekannte Sprache fällt auf Englisch zurück', async ({ page }) => {
  await page.goto('/go/?lang=xx', { waitUntil: 'load' })
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})
