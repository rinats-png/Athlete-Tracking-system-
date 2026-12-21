import { test, expect } from '@playwright/test'
import { beobachte } from './helfer'

test('Startseite: keine Konsolen- oder Laufzeitfehler, keine fehlgeschlagenen Anfragen', async ({ page }) => {
  const b = beobachte(page)
  await page.goto('/', { waitUntil: 'networkidle' })
  expect(b.fehler).toEqual([])
  expect(b.anfragenFehl).toEqual([])
})

test('Kampagnenseite /go/: keine Fehler', async ({ page }) => {
  const b = beobachte(page)
  await page.goto('/go/', { waitUntil: 'networkidle' })
  expect(b.fehler).toEqual([])
  expect(b.anfragenFehl).toEqual([])
})

test('jedes Bild hat ein alt-Attribut (leer bei dekorativen Bildern)', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' })
  const ohne = await page.$$eval('img', (els) => els.filter((e) => !e.hasAttribute('alt')).map((e) => e.getAttribute('src')))
  expect(ohne).toEqual([])
})

test('interne Anker zeigen auf vorhandene Ziele', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' })
  const kaputt = await page.$$eval('a[href^="#"]', (as) =>
    as
      .map((a) => a.getAttribute('href') || '')
      .filter((h) => h.length > 1 && !document.getElementById(h.slice(1)))
  )
  expect(kaputt).toEqual([])
})

test('alle lokalen Ressourcen der Startseite antworten mit HTTP 200', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })
  const urls = await page.evaluate(() => {
    const s = new Set<string>()
    document.querySelectorAll('img[src], source[src], video[src], script[src], link[href][rel*="icon"], link[rel="stylesheet"], video[poster]').forEach((e) => {
      const v = (e as HTMLElement).getAttribute('src') || (e as HTMLElement).getAttribute('href') || (e as HTMLElement).getAttribute('poster') || ''
      if (v) s.add(new URL(v, location.href).href)
    })
    return [...s]
  })
  const schlecht: string[] = []
  for (const u of urls) {
    const r = await page.request.get(u)
    if (!r.ok()) schlecht.push(`${r.status()} ${u}`)
  }
  expect(schlecht).toEqual([])
})

test('Marke: Signet und Wortmarke aus den 17B-Originalen in Kopf und Fußzeile', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' })
  const kopf = await page.$$eval('.site-header .brand img', (i) => i.map((x) => x.getAttribute('src')))
  const fuss = await page.$$eval('.site-footer__brand img', (i) => i.map((x) => x.getAttribute('src')))
  expect(kopf).toEqual(['brand/17b/signet.svg', 'brand/17b/wortmarke.svg'])
  expect(fuss).toEqual(['brand/17b/signet.svg', 'brand/17b/wortmarke.svg'])
})
