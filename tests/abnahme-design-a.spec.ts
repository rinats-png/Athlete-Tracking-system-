import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { openDemo, openGuest } from './helpers'

/**
 * Unabhängige Prüfung Designumsetzung Teil A (docs/design/FREMDPRUEFUNG-DESIGN-A.md).
 * Ergänzt design-a.spec.ts um die dort fehlenden Ansichten, lange Namen, Sprachen,
 * den leeren Bestand und unbekannte Kennungen. Nur erfundene Daten.
 */
const FEST = [
  '/verlauf/werte', '/verlauf/erinnerungen', '/verlauf/kalender', '/diagnostik', '/diagnostik/bereich/strength',
  '/diagnostik/termine', '/sport/judo', '/batterie/judo_performance_check', '/diagnostik/neu', '/tests',
  '/analyse/jahr', '/community', '/profil/import', '/uebersicht', '/brief', '/cockpit', '/peakweek', '/sportmodul',
  '/sportanalyse', '/einseiter', '/fragen', '/hinweise', '/bericht', '/tagebuch',
]

/** Die Ansichten mit Kennung aus dem Demobestand: Termin, Abschluss, Ergebnis, Terminbericht. */
async function mitKennung(page: Page) {
  const { termin, ergebnis } = await page.evaluate(() => {
    const a = JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0]
    return { termin: a.assessments[0].id as string, ergebnis: a.results[0].id as string }
  })
  return [`/diagnostik/${termin}`, `/diagnostik/${termin}/abschluss`, `/ergebnis/${ergebnis}`, `/bericht/${termin}`]
}

async function oeffne(page: Page, pfad: string) {
  await page.goto(pfad, { waitUntil: 'load' })
  await expect(page.locator('main h1').first(), pfad).toBeAttached({ timeout: 20_000 })
  // Nachgeladene Bildschirme: warten, bis mehr als die Überschrift dasteht.
  await page.waitForTimeout(250)
}

const ueberlauf = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

/** Text, der abgeschnitten wird (Auslassung oder verdeckter Überhang) oder rechts aus dem Fenster ragt. */
const abgeschnitten = (page: Page) => page.evaluate(() => {
  const funde: string[] = []
  for (const el of document.querySelectorAll<HTMLElement>('main *')) {
    if (!el.innerText?.trim() || el.closest('.sr-only, [aria-hidden="true"], svg, select')) continue
    const s = getComputedStyle(el)
    if (s.position === 'absolute' && el.clientWidth <= 1) continue
    let rollt = false
    for (let p: HTMLElement | null = el.parentElement; p && p.tagName !== 'MAIN'; p = p.parentElement) {
      if (['auto', 'scroll'].includes(getComputedStyle(p).overflowX)) rollt = true
    }
    const gekappt = ['hidden', 'clip'].includes(s.overflowX) && el.scrollWidth > el.clientWidth + 1
    const geklemmt = s.webkitLineClamp !== 'none' && el.scrollHeight > el.clientHeight + 1
    const draussen = !rollt && el.children.length === 0 && el.getBoundingClientRect().right > innerWidth + 1
    if (gekappt || geklemmt || draussen) funde.push(`${gekappt ? 'gekappt' : geklemmt ? 'geklemmt' : 'draussen'}: ${el.tagName} «${el.innerText.trim().slice(0, 60)}»`)
  }
  return funde
})

test('Kennungsansichten: Breiten, hell und dunkel, axe', async ({ page }) => {
  test.setTimeout(400_000)
  await openDemo(page)
  const seiten = ['/diagnostik', ...(await mitKennung(page))]
  const funde: string[] = []
  for (const theme of ['light', 'dark']) {
    await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
    for (const pfad of seiten) {
      for (const width of [320, 390, 820, 1440]) {
        await page.setViewportSize({ width, height: 844 })
        await oeffne(page, pfad)
        if ((await ueberlauf(page)) > 0) funde.push(`${theme} ${width} ${pfad}: Überlauf`)
        if (width === 390) {
          const { violations } = await new AxeBuilder({ page }).analyze()
          funde.push(...violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${theme} ${pfad}: ${v.id}`))
        }
      }
    }
  }
  expect(funde).toEqual([])
})

const LANG = 'Maximiliane-Charlotte Oberhinterwaldnerschwarzenbergerfelder'
for (const sprache of ['de', 'nl', 'fr']) {
  test(`320 px, ${sprache}, langer Name: kein Überlauf, nichts abgeschnitten`, async ({ page }) => {
    test.setTimeout(400_000)
    await openDemo(page)
    await page.evaluate(([name, l]) => {
      const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      s.athletes[0].name = name
      localStorage.setItem('kydon.data.v1', JSON.stringify(s))
      localStorage.setItem('kydon.locale', l!)
    }, [LANG, sprache])
    await page.setViewportSize({ width: 320, height: 700 })
    const funde: string[] = []
    for (const pfad of [...FEST, ...(await mitKennung(page))]) {
      await oeffne(page, pfad)
      const u = await ueberlauf(page)
      if (u > 0) funde.push(`${pfad}: Überlauf ${u}`)
      funde.push(...(await abgeschnitten(page)).map((f) => `${pfad}: ${f}`))
    }
    expect(funde).toEqual([])
  })
}

test('Leerer Bestand: keine Fehler, keine Platzhalterwerte, kein Überlauf', async ({ page }) => {
  test.setTimeout(400_000)
  const fehler: string[] = []
  page.on('pageerror', (e) => fehler.push(`${page.url()}: ${e.message}`))
  await openGuest(page)
  await page.setViewportSize({ width: 320, height: 700 })
  const funde: string[] = []
  for (const pfad of FEST) {
    await oeffne(page, pfad)
    const text = await page.locator('main').innerText()
    console.log(`LEER ${pfad} :: ${text.replace(/\s+/g, ' ').slice(0, 260)}`)
    const u = await ueberlauf(page)
    if (u > 0) funde.push(`${pfad}: Überlauf ${u}`)
    // «nicht null» ist deutscher Wortlaut im Tagebuch, kein Platzhalter.
    const m = text.replace(/nicht null/g, '').match(/\bNaN\b|\bundefined\b|\bnull\b|Invalid Date|\{\{|Infinity/)
    if (m) funde.push(`${pfad}: ${m[0]}`)
  }
  expect([...funde, ...fehler]).toEqual([])
})

test('Unbekannte Kennungen: Seite statt Absturz', async ({ page }) => {
  test.setTimeout(200_000)
  const fehler: string[] = []
  page.on('pageerror', (e) => fehler.push(`${page.url()}: ${e.message}`))
  await openDemo(page)
  for (const pfad of ['/ergebnis/gibt-es-nicht', '/diagnostik/gibt-es-nicht', '/diagnostik/gibt-es-nicht/abschluss', '/bericht/gibt-es-nicht', '/sport/gibt-es-nicht', '/batterie/gibt-es-nicht', '/diagnostik/bereich/gibt-es-nicht']) {
    await page.goto(pfad, { waitUntil: 'load' })
    await expect(page.locator('main h1'), pfad).toBeVisible()
    const text = (await page.locator('body').innerText()).replace(/\s+/g, ' ')
    console.log(`UNBEKANNT ${pfad} -> ${new URL(page.url()).pathname} :: ${text.slice(0, 220)}`)
    expect(text.length, pfad).toBeGreaterThan(30)
  }
  expect(fehler).toEqual([])
})

/*
 * Befunde dieser Prüfung. `test.fail`: der Fall beschreibt das Soll und ist heute rot;
 * wird der Befund behoben, meldet Playwright das, und die Zeile `test.fail` entfällt.
 */
test('Befund: Peak Week lädt bei gesperrtem Bereich nicht zum Terminfestlegen ein', async ({ page }) => {
  test.fail()
  await openGuest(page)
  await oeffne(page, '/peakweek')
  await expect(page.locator('main')).toContainText('bleibt der Bereich zu')
  await expect(page.getByTestId('peak-hero')).toHaveCount(0)
})

test('Befund: Sportanalyse schickt eine Judoperson nicht zur HYROX-Simulation', async ({ page }) => {
  test.fail()
  await openDemo(page)
  await oeffne(page, '/sportanalyse')
  await expect(page.getByTestId('analysis-hero').getByRole('link')).not.toHaveAttribute('href', '/tests/hyrox_simulation')
})

test('Befund: «Eintrag hinzufügen» im Kalender öffnet den gewählten Tag', async ({ page }) => {
  test.fail()
  await openDemo(page)
  await page.clock.setFixedTime(new Date('2026-12-23T09:30:00+01:00'))
  await oeffne(page, '/verlauf/kalender')
  await page.getByRole('main').getByRole('button', { name: /^05\. Dez/ }).first().click()
  await page.getByRole('link', { name: /Eintrag hinzufügen/ }).click()
  await expect(page.getByTestId('diary-week')).toBeVisible()
  await expect(page.locator('main')).toContainText('05. Dez. 2026')
})

test('Befund: ohne jeden Eintrag keine grosse Last «0 AU» als Messwert', async ({ page }) => {
  test.fail()
  await openGuest(page)
  for (const [pfad, id] of [['/cockpit', 'cockpit-load'], ['/brief', 'brief-load']] as const) {
    await oeffne(page, pfad)
    await expect(page.getByTestId(id), pfad).not.toContainText(/(^|\s)0\s*AU/)
  }
})
