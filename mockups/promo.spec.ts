import { test } from '@playwright/test'
import { openDemo } from '../tests/helpers'

/**
 * Bildschirme für den Promo-Film 9:16 (keine Prüfung): deutsche Oberfläche,
 * dunkel, Demo-Daten, ganze Seiten (zum Scrollen im Telefonrahmen).
 * Aufruf: PROMO_OUT=<ordner> npx playwright test -c playwright.mockups.config.ts mockups/promo.spec.ts --project=phone
 */
const OUT = process.env.PROMO_OUT ?? 'mockups-promo'

test('Promo-Bildschirme', async ({ page }) => {
  page.setDefaultTimeout(20_000)
  await page.emulateMedia({ colorScheme: 'dark' })
  await openDemo(page)
  const go = async (path: string) => {
    await page.evaluate(() => { localStorage.setItem('kydon.locale', 'de'); localStorage.setItem('kydon.theme', 'dark') })
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
    await page.waitForTimeout(1200)
  }
  const rects: Record<string, unknown> = {}
  const shot = async (name: string) => {
    await page.screenshot({ path: `${OUT}/${name}.png` })
    // Ganze Seite ohne die fest stehende Leiste (sie läge sonst mitten im Bild);
    // der Film setzt die Leiste aus der normalen Aufnahme wieder unten an.
    const hidden = await page.evaluate(() => {
      const list = [...document.querySelectorAll<HTMLElement>('body *')].filter((el) => getComputedStyle(el).position === 'fixed' && !el.closest('header'))
      list.forEach((el) => { el.dataset.promoHidden = el.style.visibility; el.style.visibility = 'hidden' })
      return list.length
    })
    await page.screenshot({ path: `${OUT}/${name}-full.png`, fullPage: true })
    if (hidden) await page.evaluate(() => document.querySelectorAll<HTMLElement>('[data-promo-hidden]').forEach((el) => { el.style.visibility = el.dataset.promoHidden ?? ''; delete el.dataset.promoHidden }))
    // Lage der Abschnitte (Seitenkoordinaten in CSS-Pixeln), damit der Film
    // Karten einzeln einfliegen und das beste Element nach vorn holen kann.
    rects[name] = await page.evaluate(() => {
      const box = (el: Element) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y + window.scrollY, w: r.width, h: r.height } }
      const main = document.querySelector('main') ?? document.body
      let root: Element = main
      while (root.children.length === 1) root = root.children[0]
      const blocks = [...root.children].map((el) => ({ ...box(el), text: (el.textContent ?? '').trim().slice(0, 60) })).filter((b) => b.h > 20)
      const header = document.querySelector('header')
      const nav = [...document.querySelectorAll('nav')].find((n) => !n.closest('header'))
      return { blocks, header: header ? box(header) : null, nav: nav ? box(nav) : null, page: { w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight } }
    })
  }
  for (const [path, name] of [
    ['/', 'heute'],
    ['/tests', 'katalog'],
    ['/tests/countermovement_jump/details', 'cmj'],
    ['/performance', 'profil'],
    ['/verlauf', 'verlauf'],
    ['/plan/programme', 'programme'],
    ['/plan/uebungen', 'uebungen'],
    ['/plan', 'plan'],
    ['/training', 'training'],
    ['/trainer', 'trainer'],
  ] as const) {
    try {
      await go(path)
      await shot(name)
    } catch (e) {
      console.log('übersprungen', path, String(e).slice(0, 120))
    }
  }
  const ids: string[] = await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    return d.athletes[0].results.filter((r: { score: number | null }) => r.score != null).map((r: { id: string }) => r.id).reverse()
  })
  // Suche mit echtem Ergebnis (für die Tipp-Szene): leer und mit «Sprint».
  try {
    await go('/suche')
    rects['suche-input'] = await page.locator('main input').first().evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y + window.scrollY, w: r.width, h: r.height } })
    await shot('suche-leer')
    await go('/suche?q=Sprint')
    await shot('suche')
  } catch (e) {
    console.log('Suche übersprungen', String(e).slice(0, 160))
  }
  if (ids[0]) {
    await go(`/ergebnis/${ids[0]}`)
    await shot('ergebnis')
  }
  const { writeFileSync } = await import('node:fs')
  writeFileSync(`${OUT}/rects.json`, JSON.stringify(rects, null, 1))
})
