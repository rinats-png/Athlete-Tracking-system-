import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'
import { openStore, trainerDemo } from './trainerDemo'

/**
 * Unabhängige Prüfung Design Teil B (docs/design/FREMDPRUEFUNG-DESIGN-B.md).
 * Nur erfundene Daten. `KYDON_SHOTS=<Ordner>` legt zusätzlich Aufnahmen ab.
 */

const SHOTS = process.env.KYDON_SHOTS
const BREITEN = [320, 390, 820, 1440] as const
const ANSICHTEN: [string, 'trainer' | 'leer', string][] = [
  ['023', 'trainer', '/trainer'],
  ['024', 'trainer', '/trainer/team'],
  ['027', 'leer', '/plan'],
  ['029', 'leer', '/plan/vorlagen'],
  ['030', 'leer', '/plan/vorlagen/@1'],
  ['031', 'leer', '/plan/vorlagen/@1/anpassen'],
  ['032', 'leer', '/plan/kalender'],
  ['033', 'leer', '/plan/eigen'],
  ['035', 'trainer', '/plan/zuweisen'],
  ['036', 'leer', '/plan/entwicklung'],
  ['037', 'leer', '/plan/uebungen'],
  ['038', 'leer', '/plan/uebungen/EX_STR_BAR_001_KNIEBEUGE'],
  ['039', 'leer', '/plan/programme'],
  ['040', 'leer', '/plan/programme/@p'],
  ['042', 'leer', '/plan/block'],
  ['043', 'leer', '/plan/heute'],
  ['044', 'leer', '/suche'],
  ['045', 'leer', '/plan/start'],
  ['046', 'leer', '/plan/frei'],
  ['047', 'leer', '/plan/frei/katalog'],
  ['048', 'leer', '/plan/frei/neu'],
  ['050', 'leer', '/plan/lauf'],
  ['053', 'leer', '/plan/fertig'],
  ['059', 'trainer', '/trainer/gruppentest'],
  ['061', 'trainer', '/trainer/testtag'],
  ['065', 'trainer', '/trainer/gruppenbericht'],
  ['067', 'trainer', '/trainer/nachweis'],
  ['072', 'leer', '/training'],
  ['072t', 'trainer', '/training'],
  ['036t', 'trainer', '/plan/entwicklung'],
  ['088', 'leer', '/team/beitreten?code=ABC123'],
]

async function bereit(page: Page) {
  await expect(page.locator('main h1, main h2').first()).toBeVisible({ timeout: 60_000 })
  await page.waitForTimeout(150)
}

async function ziel(page: Page, pfad: string) {
  if (pfad.includes('@1')) {
    await page.goto('/plan/vorlagen')
    const erste = await page.locator('[data-testid^="tpl-card-"]').first().getAttribute('href')
    pfad = pfad.replace('/plan/vorlagen/@1', erste!)
  }
  if (pfad.includes('@p')) {
    await page.goto('/plan/programme')
    pfad = (await page.locator('main a[href^="/plan/programme/"]').first().getAttribute('href'))!
  }
  await page.goto(pfad)
  await bereit(page)
}

async function einstellen(page: Page, thema: string, sprache: string) {
  await page.evaluate(([t, l]) => {
    localStorage.setItem('kydon.theme', t)
    localStorage.setItem('kydon.locale', l)
  }, [thema, sprache])
  await page.reload()
  await bereit(page)
}

/** Ragt etwas seitlich hinaus, oder ist Text in seinem Kasten abgeschnitten? */
const ueberstand = (page: Page) =>
  page.evaluate(() => {
    const funde: string[] = []
    if (document.documentElement.scrollWidth > window.innerWidth + 1) funde.push(`Seite ${document.documentElement.scrollWidth}>${window.innerWidth}`)
    for (const el of document.querySelectorAll<HTMLElement>('main h1, main h2, main a, main button, main .photo-card span')) {
      if (el.closest('[aria-hidden="true"], .sr-only, table, .rail-fade')) continue
      const s = getComputedStyle(el)
      if (s.display === 'inline' || !el.offsetWidth) continue
      if (el.scrollWidth > el.clientWidth + 2 && s.overflowX !== 'visible' && s.textOverflow !== 'ellipsis') funde.push(`quer: ${el.textContent?.slice(0, 40)}`)
    }
    return funde
  })

async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)
}

for (const [nr, bestand, pfad] of ANSICHTEN) {
  test(`${nr} ${pfad}: Breiten, hell/dunkel, lange Sprache, axe, Tastatur`, async ({ page }) => {
    test.setTimeout(240_000)
    const fehler: string[] = []
    page.on('pageerror', (e) => fehler.push(e.message))
    if (bestand === 'trainer') await openStore(page, trainerDemo())
    else await openGuest(page)
    await ziel(page, pfad)

    for (const thema of ['light', 'dark']) {
      await einstellen(page, thema, 'de')
      for (const breite of BREITEN) {
        await page.setViewportSize({ width: breite, height: breite < 500 ? 844 : 960 })
        await page.waitForTimeout(120)
        expect.soft(await ueberstand(page), `${thema} ${breite}`).toEqual([])
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/${nr}-${thema}-${breite}.png` })
      }
      await page.setViewportSize({ width: 390, height: 844 })
      expect.soft(await axe(page), `axe ${thema}`).toEqual([])
    }
    for (const sprache of ['fr', 'nl', 'da']) {
      await einstellen(page, 'light', sprache)
      await page.setViewportSize({ width: 320, height: 700 })
      expect.soft(await ueberstand(page), `${sprache} 320`).toEqual([])
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${nr}-${sprache}-320.png`, fullPage: true })
    }

    // Tastatur: jedes sichtbare Bedienelement im Inhalt ist erreichbar.
    await einstellen(page, 'light', 'de')
    await page.setViewportSize({ width: 390, height: 844 })
    const erwartet = await page.evaluate(() => {
      let n = 0
      for (const el of document.querySelectorAll<HTMLElement>('main a[href], main button:not([disabled]), main input:not([disabled]):not([type=hidden]), main select, main textarea, main summary')) {
        if (!el.checkVisibility({ visibilityProperty: true }) || el.tabIndex < 0 || el.closest('.sr-only')) continue
        // Radiogruppen haben nur einen Haltepunkt.
        if (el instanceof HTMLInputElement && el.type === 'radio') continue
        el.dataset.tabpruefung = '1'
        n++
      }
      return n
    })
    for (let i = 0; i < erwartet + 60; i++) {
      await page.keyboard.press('Tab')
      await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null
        if (el?.dataset.tabpruefung) el.dataset.tabpruefung = 'ok'
      })
    }
    expect.soft(await page.locator('[data-tabpruefung="1"]').evaluateAll((els) => els.map((e) => e.outerHTML.slice(0, 90))), 'mit Tab nicht erreicht').toEqual([])
    expect.soft(fehler, 'Seitenfehler').toEqual([])
  })
}

/* --- Gezielte Fälle zu Coach-Rechten und Zuordnung --- */

const langerName = 'Maximiliane-Theodora Hohenberg-Schwarzenfels'

test('023 Kopfzeile: gleiche lange Namen bleiben bei 320 und 390 unterscheidbar (Kennung sichtbar)', async ({ page }) => {
  test.setTimeout(240_000)
  const store = trainerDemo()
  for (const a of [store.athletes[1], store.athletes[2]]) a.name = langerName
  ;(store as { activeAthleteId: string }).activeAthleteId = store.athletes[1].id
  await openStore(page, store)
  for (const breite of [320, 390]) {
    await page.setViewportSize({ width: breite, height: 844 })
    await page.goto('/trainer')
    await bereit(page)
    const sicht = await page.evaluate((name) => {
      const code = [...document.querySelectorAll<HTMLElement>('header span')].find((s) => /^#[A-Z0-9]+$/.test(s.textContent ?? ''))
      if (!code) return `keine Kennung in der Kopfzeile (${name})`
      const kasten = code.closest('.line-clamp-2')!.getBoundingClientRect()
      const k = code.getBoundingClientRect()
      return k.bottom <= kasten.bottom + 1 ? 'sichtbar' : `abgeschnitten: Kennung endet bei ${Math.round(k.bottom)}, Kasten bei ${Math.round(kasten.bottom)}`
    }, langerName)
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/023-gleichnamig-${breite}.png` })
    expect.soft(sicht, `${breite}px`).toBe('sichtbar')
  }
})

test('059 Liste vor der Testwahl kennzeichnet, wer ohne Einwilligung nicht gemessen wird', async ({ page }) => {
  const store = trainerDemo()
  const ohne = store.athletes.find((a) => a.id === 'kader-mira')!
  ohne.consent = null as never
  await openStore(page, store)
  await page.goto('/trainer/gruppentest')
  const liste = page.getByTestId('group-roster')
  await expect(liste).toBeVisible()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/059-ohne-einwilligung.png`, fullPage: true })
  await expect(liste.locator('li', { hasText: 'Mira Kaya' })).toContainText(/Einwilligung|gesperrt|nicht/i)
})

test('024 Zahl der Athleten auf der Teamkarte entspricht der Liste, die gemessen werden kann', async ({ page }) => {
  await openStore(page, trainerDemo())
  await page.goto('/trainer/gruppentest')
  const titel = await page.getByTestId('group-roster').locator('h2').textContent()
  await page.goto('/trainer/team')
  await expect(page.getByTestId('team-hub')).toContainText(`Athleten: ${titel!.split('·')[1].trim()}`)
})

test('045 Schnellstart führt zu Lauf und Uhr', async ({ page }) => {
  await openGuest(page)
  for (const [id, url] of [['start-quick-run', /\/plan\/lauf$/], ['start-quick-clock', /\/plan\/uhr$/]] as const) {
    await page.goto('/plan/start')
    await page.getByTestId(id).press('Enter')
    await expect(page).toHaveURL(url)
  }
})

test('061 leer: Haupttaste öffnet das Formular per Tastatur', async ({ page }) => {
  test.setTimeout(240_000)
  await openStore(page, trainerDemo())
  await page.goto('/trainer/testtag')
  await page.getByRole('button', { name: 'Testtag anlegen' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Anlegen', exact: true })).toBeVisible()
})

test('023 Athletenliste steht ohne Wischen da, Sprung zu den Werkzeugen per Tastatur', async ({ page }) => {
  test.setTimeout(240_000)
  await openStore(page, trainerDemo())
  await page.goto('/trainer')
  await page.locator('main table tbody tr').first().waitFor({ timeout: 90_000 })
  for (const [breite, hoehe] of [[320, 700], [390, 844]]) {
    await page.setViewportSize({ width: breite, height: hoehe })
    const sichtbar = await page.locator('main table tbody tr').evaluateAll((rs) => {
      const unten = window.innerHeight - 80
      return rs.filter((r) => r.getBoundingClientRect().bottom <= unten).length
    })
    console.log(`023 sichtbare Personenzeilen ${breite}x${hoehe}: ${sichtbar}`)
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/023-liste-${breite}.png` })
    if (breite === 390) expect.soft(sichtbar, 'mindestens eine Person ohne Wischen').toBeGreaterThan(0)
  }
  await page.getByRole('link', { name: 'Werkzeuge', exact: true }).press('Enter')
  await expect(page.locator('#werkzeuge')).toBeInViewport()
})

test('047 Katalogsuche ohne Treffer sagt das', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/frei/katalog')
  await page.getByTestId('free-catalog-search').fill('zzzz')
  await expect(page.locator('main [data-testid^="free-plan-"]')).toHaveCount(0)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/047-ohne-treffer.png` })
  await expect(page.getByTestId('free-catalog').getByText(/kein\S* (Plan|Treffer|Einheit)|nichts gefunden/i)).toBeVisible()
})
