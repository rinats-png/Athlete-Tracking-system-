import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'

/**
 * R7: Struktur für Bildschirmleser auf den Kernseiten — genau eine sichtbare
 * H1, jedes sichtbare Bedienelement hat einen Namen, jedes sichtbare Bild ein
 * alt-Attribut (leer für Schmuck). Der volle Lauf über alle Routen steht in
 * mockups/r7-barriere.spec.ts; hier die Auswahl, die jeder Testlauf prüft.
 */
async function audit(page: Page) {
  return page.evaluate(() => {
    const vis = (e: Element) => {
      const r = e.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[aria-hidden="true"],[inert]')
    }
    const name = (e: Element) =>
      (
        e.getAttribute('aria-label') ||
        (e.getAttribute('aria-labelledby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ') ||
        (e as HTMLInputElement).labels?.[0]?.textContent ||
        (e as HTMLElement).innerText ||
        e.getAttribute('title') ||
        (e as HTMLInputElement).placeholder ||
        ''
      ).trim()
    const controls = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=switch], [role=tab]')].filter(vis)
    return {
      h1: [...document.querySelectorAll('h1')].filter(vis).length,
      unnamed: controls.filter((c) => !name(c)).map((c) => c.outerHTML.slice(0, 120)),
      imgNoAlt: [...document.querySelectorAll('img:not([alt])')].filter(vis).map((i) => (i as HTMLImageElement).src),
    }
  })
}

const ATHLETE = ['/', '/woche', '/ernaehrung', '/training', '/diagnostik', '/profil', '/verlauf', '/plan', '/plan/eigen', '/tagebuch']
const COACH = ['/', '/trainer', '/trainer/team', '/trainer/testtag', '/trainer/kiosk', '/trainer/vergleich']

test('Athlet: eine H1, benannte Bedienelemente, Bilder mit alt', async ({ page }) => {
  test.setTimeout(90_000)
  await openDemo(page)
  for (const path of ATHLETE) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await page.locator('h1').first().waitFor()
    const a = await audit(page)
    expect(a.h1, `${path}: H1`).toBe(1)
    expect(a.unnamed, `${path}: ohne Namen`).toEqual([])
    expect(a.imgNoAlt, `${path}: ohne alt`).toEqual([])
  }
})

test('Trainer: eine H1, benannte Bedienelemente, Bilder mit alt', async ({ page }) => {
  test.setTimeout(90_000)
  await openDemo(page)
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const twin = JSON.parse(JSON.stringify(store.athletes[0]))
    twin.id = 'a-1'
    twin.name = 'Liam'
    store.athletes.push(twin)
    store.role = 'coach'
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
  for (const path of COACH) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await page.locator('h1').first().waitFor()
    const a = await audit(page)
    expect(a.h1, `${path}: H1`).toBe(1)
    expect(a.unnamed, `${path}: ohne Namen`).toEqual([])
    expect(a.imgNoAlt, `${path}: ohne alt`).toEqual([])
  }
})

/** R7: der Aktionsfächer ist per Tastatur erreichbar — Fokus hinein beim Öffnen, zurück bei Escape. */
test('Aktionsfächer: Fokus wandert hinein und mit Escape zurück', async ({ page }) => {
  await openDemo(page)
  const toggle = page.getByRole('button', { name: 'Schnellaktionen öffnen' }).filter({ visible: true })
  await toggle.focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? '')).toMatch(/^orb-/)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Schnellaktionen öffnen' }).filter({ visible: true })).toBeFocused()
})
