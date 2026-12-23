import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openDemo, openFirstRun, readDict } from './helpers'
import { DISCIPLINES, type Discipline } from '../src/data/sportProfiles'
import { CATEGORY_SYNONYMS, DISCIPLINE_SYNONYMS } from '../src/data/searchSynonyms'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { normalizeSearch, searchAll, searchSports, sportDocs, testDocs } from '../src/domain/search'
import type { Localized } from '../src/i18n/pick'
import { netz } from './ohneNetz'

/** Unabhängige Abnahme Paket A01 Sportsuche (Auftrag F.2, §12 «SPORTSUCHE»). */

const BILDER = 'test-results/abnahme/a01'
const LANGS = ['de', 'en', 'fr', 'es', 'nl', 'da', 'sv', 'nb'] as const

function inLanguage<T extends { name: Localized }>(items: T[], lang: string): T[] {
  if (lang === 'de' || lang === 'en') return items
  const table = JSON.parse(readFileSync(new URL(`../src/i18n/content/${lang}.json`, import.meta.url), 'utf8')) as Record<string, string>
  return items.map((i) => ({ ...i, name: { ...i.name, [lang]: table[i.name.en] ?? i.name.en } }))
}
const sportsOf = (lang: string): Discipline[] => inLanguage(DISCIPLINES, lang)

/** Erwartet: Disziplin unter den ersten drei, bei «cat:x» die ersten drei aus dem Bereich x. */
function finds(sports: Discipline[], q: string, want: string): boolean {
  const r = searchSports(sports, q)
  if (want.startsWith('cat:')) return r.length > 0 && r.slice(0, 3).every((d) => d.categoryId === want.slice(4))
  return r.slice(0, 3).some((d) => d.id === want)
}

type Words = [string, string][]

/** Eigene Alltagswörter (weder in searchSynonyms.ts noch in searchLanguages.spec.ts), die heute treffen. */
const FOUND: Record<(typeof LANGS)[number], Words> = {
  de: [['Kickbox', 'kickboxing'], ['Kick-Boxen', 'kickboxing'], ['Brust Schwimmen', 'breaststroke'], ['Halb-Marathon', 'half_marathon'], ['Marathn', 'marathon'], ['Fusball', 'football'], ['Vollyball', 'volleyball'], ['  RINGEN ', 'wrestling'], ['Hyrox', 'hyrox'], ['Zeitfahren ', 'time_trial'], ['Freiwaser', 'open_water']],
  en: [['road bike', 'road_race'], ['mountain bike', 'mtb'], ['free style swimming', 'freestyle'], ['BACKSTROKE ', 'backstroke'], ['thai boxing', 'muay_thai'], ['obstacle course', 'ocr'], ['iron man', 'triathlon_ironman'], ['gravel bike', 'gravel'], ['paramedics', 'ems'], ['baskettball', 'basketball'], ['long-jump', 'long_jump'], ['rowing erg', 'rowing']],
  fr: [['nage libre', 'freestyle'], ['lutte', 'wrestling'], ['boxe', 'boxing'], ['kick-boxing', 'kickboxing'], ['cyclisme sur piste', 'track_cycling'], ['contre la montre', 'time_trial'], ['semi marathon', 'half_marathon'], ['saut en longueur', 'long_jump'], ['dos crawle', 'backstroke'], ['Pompiers ', 'firefighter'], ['escrimeur', 'fencing'], ['natation en eau libre', 'open_water']],
  es: [['boxeo', 'boxing'], ['aguas abiertas', 'open_water'], ['ciclismo de montana', 'mtb'], ['ciclismo en pista', 'track_cycling'], ['contrarreloj', 'time_trial'], ['media maraton', 'half_marathon'], ['salto de longitud', 'long_jump'], ['lucha', 'wrestling'], ['espalda', 'backstroke'], ['braza', 'breaststroke'], ['balonmanó', 'handball'], ['policias', 'police']],
  nl: [['worstelen', 'wrestling'], ['boksen', 'boxing'], ['kickboksen', 'kickboxing'], ['vrije slag', 'freestyle'], ['rugslag', 'backstroke'], ['open water zwemmen', 'open_water'], ['tijdrit', 'time_trial'], ['baanwielrennen', 'track_cycling'], ['mountainbiken', 'mtb'], ['halve marathon', 'half_marathon'], ['verspringen', 'long_jump'], ['brandweer', 'firefighter'], ['volleybal', 'volleyball']],
  da: [['brydning', 'wrestling'], ['boksning', 'boxing'], ['fri svømning', 'freestyle'], ['rygcrawl', 'backstroke'], ['brystsvømning', 'breaststroke'], ['åbent vand', 'open_water'], ['enkeltstart', 'time_trial'], ['banecykling', 'track_cycling'], ['halvmaraton', 'half_marathon'], ['længdespring', 'long_jump'], ['brandmand', 'firefighter'], ['styrkeløft', 'powerlifting']],
  sv: [['brottning', 'wrestling'], ['boxning', 'boxing'], ['kickboxning', 'kickboxing'], ['fjärilsim', 'butterfly'], ['öppet vatten simning', 'open_water'], ['tempolopp', 'time_trial'], ['bancykling', 'track_cycling'], ['terrängcykling', 'mtb'], ['halvmaraton', 'half_marathon'], ['längdhopp', 'long_jump'], ['styrkelyft', 'powerlifting'], ['volleyboll', 'volleyball']],
  nb: [['bryting', 'wrestling'], ['boksing', 'boxing'], ['kickboksing', 'kickboxing'], ['fri svømming', 'freestyle'], ['banesykling', 'track_cycling'], ['halvmaraton', 'half_marathon'], ['lengdehopp', 'long_jump'], ['politi', 'police'], ['styrkeløft', 'powerlifting'], ['terrengsykkel', 'mtb'], ['Maraton', 'marathon'], ['Handball ', 'handball']],
}

/** Gebräuchliche Wörter, die heute NICHTS (oder nicht die Sportart) finden — SOLL: treffen. */
const MISSING: Record<(typeof LANGS)[number], Words> = {
  de: [['Schmetterlingsschwimmen', 'butterfly'], ['Säbelfechten', 'fencing'], ['Degenfechten', 'fencing'], ['Berglauf', 'trail_running'], ['Bundeswehr', 'military'], ['Ringkampf', 'wrestling'], ['Karateka', 'karate']],
  en: [['wrestler', 'wrestling'], ['fencer', 'fencing'], ['jogging', 'cat:running']],
  fr: [['judoka', 'judo'], ['vélo tout terrain', 'mtb'], ['armée de terre', 'military']],
  es: [['estilo libre', 'freestyle'], ['natación libre', 'freestyle'], ['soldado', 'military']],
  nl: [],
  da: [['landevejscykling', 'road_race'], ['kickboksning', 'kickboxing']],
  sv: [['landsvägscykling', 'road_race'], ['fritt simsätt', 'freestyle']],
  nb: [['landeveissykling', 'road_race'], ['temporitt', 'time_trial']],
}

test.describe('A01 Fachlogik', () => {
  const banned = new Set([...Object.values(DISCIPLINE_SYNONYMS).flat(), ...Object.values(CATEGORY_SYNONYMS).flat()].map((x) => normalizeSearch(x)))

  for (const lang of LANGS) {
    test(`eigene Alltagswörter treffen (${lang})`, () => {
      const own = FOUND[lang].filter(([q]) => !banned.has(normalizeSearch(q)))
      expect(own.length, 'mindestens zehn eigene Wörter').toBeGreaterThanOrEqual(10)
      const sports = sportsOf(lang)
      expect(FOUND[lang].filter(([q, want]) => !finds(sports, q, want)).map(([q]) => q)).toEqual([])
    })
  }

  for (const lang of LANGS.filter((l) => MISSING[l].length > 0)) {
    test(`gebräuchliche Wörter ohne Treffer (${lang})`, () => {
      const sports = sportsOf(lang)
      expect(MISSING[lang].filter(([q, want]) => !finds(sports, q, want)).map(([q]) => q)).toEqual([])
    })
  }

  test('Wörter aus F.2: Reihenfolge je Begriff, ß wie ss', () => {
    const top = (q: string) => searchSports(DISCIPLINES, q)
    for (const q of ['Lauf', 'Laufen', 'swim', 'swimming', 'Schwimmen', 'Radsport', 'cycling']) {
      expect(top(q).length, q).toBeGreaterThan(0)
    }
    expect(top('5-km-Lauf')[0].id).toBe('run_5k_discipline')
    expect(top('Freistil').map((d) => d.id)).toEqual(['freestyle', 'wrestling'])
    for (const q of ['swim', 'swimming', 'Schwimmen']) expect(top(q).map((d) => d.id), q).not.toContain('wrestling')
    for (const [a, b] of [['Fußball', 'Fussball'], ['Straßenrennen', 'Strassenrennen']]) {
      expect(top(a).map((d) => d.id)).toEqual(top(b).map((d) => d.id))
      expect(top(a).length).toBeGreaterThan(0)
    }
    for (const q of ['Freistilringen', 'Freistil Ringen', 'Ringen Freistil', 'freestyle wrestling']) expect(top(q).map((d) => d.id), q).toEqual(['wrestling'])
  })

  test('Fehltreffer: Unsinn und fremde Sportarten bleiben leer, Verwechslungen in richtiger Reihenfolge', () => {
    for (const q of ['asdfgh', 'zzzz', 'blabla', 'Tennis', 'Golf', 'Yoga', 'Eishockey', 'Tischtennis', 'Wasserball', 'Gewichtheben', 'Laufband', 'Schwimmbad', 'Surfen', 'Curling']) {
      expect(searchSports(DISCIPLINES, q).map((d) => d.id), q).toEqual([])
    }
    const ids = (q: string) => searchSports(DISCIPLINES, q).map((d) => d.id)
    expect(ids('Boxen')[0]).toBe('boxing')
    expect(ids('Kickboxen')).toEqual(['kickboxing'])
    expect(ids('Judo')).toEqual(['judo'])
    expect(ids('Ju-Jutsu')).toEqual(['ju_jutsu'])
    expect(ids('Ju Jitsu')[0]).toBe('ju_jutsu')
    expect(ids('Rudern')).toEqual(['rowing'])
    expect(ids('Handball')).toEqual(['handball'])
    expect(ids('Volleyball')).toEqual(['volleyball'])
  })

  test('«Laufen» findet wie «Lauf» auch Lauftests', () => {
    const docs = [...testDocs(TEST_CATALOG, DISCIPLINES), ...sportDocs(DISCIPLINES)]
    const tests = (q: string) => searchAll(docs, q).filter((h) => h.doc.kind === 'test').map((h) => h.doc.id)
    expect(tests('Lauf')).toContain('run_5k')
    expect(tests('Laufen')).toContain('run_5k')
  })
})

/** Freischalten: deutsche Oberfläche, Bestand leer, Sprache/Schema wählbar. */
async function setup(page: Page, opts: { lang?: string; theme?: 'light' | 'dark'; width?: number } = {}) {
  if (opts.width) await page.setViewportSize({ width: opts.width, height: 800 })
  await openDemo(page)
  await page.evaluate(({ lang, theme }) => {
    localStorage.setItem('kydon.locale', lang)
    localStorage.setItem('kydon.theme', theme)
  }, { lang: opts.lang ?? 'de', theme: opts.theme ?? 'light' })
}

const noOverflow = async (page: Page, label: string) => {
  const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
  expect(w[0], `${label}: Seite breiter als Fenster`).toBeLessThanOrEqual(w[1])
}

/** Sportzeilen in den Listen: Knöpfe mit aria-pressed innerhalb einer Liste. */
const rows = (page: Page) => page.locator('li > button[aria-pressed]')

/** Zeilen der Liste aus dem Einstieg und dem Profil (direkt unter dem Suchfeld). */
const listRows = (page: Page) => page.locator('label:has(input[type=search]) + div li > button[aria-pressed]')

async function openSelector(page: Page, dict: Record<string, any>) {
  const change = page.getByRole('button', { name: dict.tests.changeSport })
  await change.or(page.getByPlaceholder(dict.tests.searchSportPlaceholder)).first().waitFor()
  if (await change.isVisible()) await change.click()
}

test.describe('A01 Oberfläche', () => {
  test('Testbereich: Treffer mit Bereich, Freistil vor Ringen, Tastatur wählt', async ({ page }) => {
    await setup(page)
    await page.goto('/tests', { waitUntil: 'domcontentloaded' })
    const dict = readDict('de')
    await openSelector(page, dict)
    const input = page.getByPlaceholder(dict.tests.searchSportPlaceholder)
    await input.fill('Freistil')
    await expect(rows(page)).toHaveCount(2)
    await expect(rows(page).nth(0)).toContainText('Freistil')
    await expect(rows(page).nth(0)).toContainText('Schwimmen')
    await expect(rows(page).nth(1)).toContainText('Ringen')
    await expect(rows(page).nth(1)).toContainText('Kampfsport')
    for (const [q, first] of [['5-km-Lauf', '5 km'], ['swim', 'Freiwasser'], ['ss', ''], ['Fussball', 'Fußball']] as const) {
      await input.fill(q)
      expect(await rows(page).count(), q).toBeGreaterThan(0)
      if (first) await expect(rows(page).first()).toContainText(first)
    }
    await input.fill('qqqxyz')
    await expect(rows(page)).toHaveCount(0)
    await expect(page.getByText('qqqxyz', { exact: false })).toBeVisible()
    // Tastatur: vom Suchfeld mit Tab auf den ersten Treffer, Enter wählt.
    await input.fill('Judo')
    await input.focus()
    await page.keyboard.press('Tab')
    // Suchfelder haben in Chromium ein eigenes Löschkreuz; spätestens der zweite Tab steht auf der Zeile.
    if (!(await rows(page).first().evaluate((el) => el === document.activeElement))) await page.keyboard.press('Tab')
    await expect(rows(page).first()).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByText(dict.tests.yourSport, { exact: true })).toBeVisible()
    await expect(page.locator('main')).toContainText('Judo')
  })

  test('Einstieg: dieselbe Suche, Auswahl per Tastatur', async ({ page }) => {
    const dict = readDict('de')
    await openFirstRun(page)
    const next = page.getByRole('button', { name: dict.onboarding.next })
    await next.click()
    await page.getByRole('radio', { name: dict.profile.male, exact: true }).click()
    await page.getByLabel(dict.profile.birthDate).fill('1996-04-12')
    await next.click()
    await page.getByRole('button', { name: new RegExp(`^${dict.onboarding.way.options.sport.label}`) }).click()
    const input = page.getByPlaceholder(dict.onboarding.sport.searchPlaceholder)
    await input.fill('Freistil')
    await expect(listRows(page)).toHaveCount(2)
    await expect(listRows(page).nth(0)).toContainText('Schwimmen')
    await expect(listRows(page).nth(1)).toContainText('Kampfsport')
    await input.fill('cycling')
    await expect(listRows(page).first()).toContainText('Radsport')
    await input.fill('Ringen')
    await expect(listRows(page)).toHaveCount(1)
    await input.focus()
    await page.keyboard.press('Tab')
    if (!(await listRows(page).first().evaluate((el) => el === document.activeElement))) await page.keyboard.press('Tab')
    await expect(listRows(page).first()).toBeFocused()
    await page.keyboard.press('Space')
    // Die Wahl führt weiter zum Schritt «Material und Zeit»; das Suchfeld ist weg.
    await expect(input).toHaveCount(0)
  })

  test('Profil: Hauptsportart und weitere Sportarten suchen', async ({ page }) => {
    const dict = readDict('de')
    await setup(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: dict.profile.changeMain }).click()
    const input = page.getByPlaceholder(dict.onboarding.sport.searchPlaceholder)
    await input.fill('Radsport')
    await expect(listRows(page)).toHaveCount(5)
    await input.fill('Freistil')
    await expect(listRows(page).nth(0)).toContainText('Schwimmen')
    await listRows(page).nth(0).click()
    await page.getByRole('button', { name: dict.profile.addAdditional }).click()
    const more = page.getByPlaceholder(dict.onboarding.sport.searchPlaceholder)
    await more.fill('Freistil')
    // Die Hauptsportart ist ausgeschlossen, übrig bleibt Ringen.
    await expect(listRows(page)).toHaveCount(1)
    await expect(listRows(page).first()).toContainText('Ringen')
  })

  test('Suche: Sporttreffer, Freistil zuerst, Ringen danach, keine Treffer bei Unsinn', async ({ page }) => {
    await setup(page)
    await page.goto('/suche?q=Freistil', { waitUntil: 'domcontentloaded' })
    const sports = page.getByTestId('search-group-sport').locator('li')
    await expect(sports).toHaveCount(2)
    await expect(sports.nth(0).getByTestId('search-sport-freestyle')).toBeVisible()
    await expect(sports.nth(1).getByTestId('search-sport-wrestling')).toBeVisible()
    await page.getByTestId('search-input').fill('asdfgh')
    await expect(page.getByTestId('search-none')).toBeVisible()
    await expect(page.getByTestId('search-group-sport')).toHaveCount(0)
  })

  test('Suche: Sporttreffer nennen den Sportbereich (Freistil: Schwimmen)', async ({ page }) => {
    await setup(page)
    await page.goto('/suche?q=Freistil', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('search-sport-freestyle')).toContainText('Schwimmen', { timeout: 4000 })
    await expect(page.getByTestId('search-sport-wrestling')).toContainText('Kampfsport', { timeout: 4000 })
  })

  test('Suche: «Freistil» mischt unter Tests keine Ringer-Tests unter die Schwimmtests', async ({ page }) => {
    await setup(page)
    await page.goto('/suche?q=Freistil', { waitUntil: 'domcontentloaded' })
    const links = page.getByTestId('search-group-test').locator('[data-testid^="search-test-"]')
    await expect(links.first()).toBeVisible()
    const ids = await links.evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!))
    expect(ids.length).toBeGreaterThan(1)
    expect(ids.filter((id) => !id.startsWith('search-test-swim') && !id.includes('tethered'))).toEqual([])
  })

  for (const [lang, q, id] of [
    ['fr', 'lutte', 'wrestling'], ['es', 'lucha', 'wrestling'], ['nl', 'vrije slag', 'freestyle'], ['da', 'åbent vand', 'open_water'],
    ['sv', 'fjärilsim', 'butterfly'], ['nb', 'bryting', 'wrestling'], ['en', 'half marathon', 'half_marathon'], ['de', 'Kraul', 'freestyle'],
  ] as const) {
    test(`Suche in der Sprache ${lang}: «${q}» nach Kaltstart`, async ({ page }) => {
      await setup(page, { lang })
      await page.goto(`/suche?q=${encodeURIComponent(q)}`, { waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId(`search-sport-${id}`)).toBeVisible()
    })
  }

  for (const theme of ['light', 'dark'] as const) {
    test(`320 px ${theme}: Testbereich und Suche ohne Überlauf`, async ({ page }) => {
      const dict = readDict('de')
      await setup(page, { theme, width: 320 })
      await page.goto('/suche?q=Triathlon', { waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('search-sport-triathlon_70_3')).toBeVisible()
      await noOverflow(page, 'suche')
      await page.getByTestId('search-group-sport').scrollIntoViewIfNeeded()
      await page.screenshot({ path: `${BILDER}/suche-320-${theme}.png` })
      await page.goto('/tests', { waitUntil: 'domcontentloaded' })
      await openSelector(page, dict)
      const input = page.getByPlaceholder(dict.tests.searchSportPlaceholder)
      await input.fill('Freistil')
      await expect(rows(page)).toHaveCount(2)
      await noOverflow(page, 'tests')
      await input.scrollIntoViewIfNeeded()
      await page.screenshot({ path: `${BILDER}/tests-320-${theme}.png` })
    })
  }

  test('320 px: jede Sportart in der Auswahlliste bleibt unterscheidbar (8 Sprachen)', async ({ page }) => {
    test.setTimeout(150_000)
    await setup(page, { width: 320 })
    const cut: string[] = []
    for (const lang of LANGS) {
      const dict = readDict(lang)
      await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
      await page.goto('/profil', { waitUntil: 'domcontentloaded' })
      await page.getByRole('button', { name: dict.profile.changeMain }).click()
      await expect(listRows(page).first()).toBeVisible()
      await noOverflow(page, `profil ${lang}`)
      if (lang === 'de') {
        await listRows(page).first().scrollIntoViewIfNeeded()
        await page.getByPlaceholder(dict.onboarding.sport.searchPlaceholder).fill('Triathlon')
        await page.screenshot({ path: `${BILDER}/profil-triathlon-320.png` })
        await page.getByPlaceholder(dict.onboarding.sport.searchPlaceholder).fill('')
      }
      cut.push(...(await listRows(page).evaluateAll((els, l) => els.flatMap((el) => {
        const name = el.querySelector('span.min-w-0 > span') as HTMLElement | null
        return name && name.scrollWidth > name.clientWidth + 1 ? [`${l}: ${name.textContent}`] : []
      }), lang)))
    }
    test.info().annotations.push({ type: 'abgeschnitten', description: cut.join(' | ') || 'keine' })
    console.log('ABGESCHNITTEN', cut.join(' | '))
  })

  test('320 px: die Triathlon-Varianten sind in der Auswahlliste lesbar verschieden', async ({ page }) => {
    const dict = readDict('de')
    await setup(page, { width: 320 })
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: dict.profile.changeMain }).click()
    await page.getByPlaceholder(dict.onboarding.sport.searchPlaceholder).fill('Triathlon')
    await expect(listRows(page)).toHaveCount(4)
    const cut = await listRows(page).evaluateAll((els) => els.flatMap((el) => {
      const name = el.querySelector('span.min-w-0 > span') as HTMLElement
      return name.scrollWidth > name.clientWidth + 1 ? [name.textContent] : []
    }))
    expect(cut).toEqual([])
  })

  test('ohne Netz: Suche nach Neuladen', async ({ page, context }) => {
    await setup(page)
    await page.goto('/suche', { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    await page.reload({ waitUntil: 'load' })
    await page.getByTestId('search-input').fill('Judo')
    await expect(page.getByTestId('search-sport-judo')).toBeVisible()
    await netz(context, false)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByTestId('search-input').fill('Freistilringen')
    await expect(page.getByTestId('search-sport-wrestling')).toBeVisible()
    await expect(page.getByTestId('search-sport-freestyle')).toHaveCount(0)
  })
})

test('A01-Nachtrag: allgemeine Ausdauertests erscheinen bei jeder Sportart desselben Bereichs', async ({ page }) => {
  await openDemo(page)
  for (const [q, ids] of [
    ['Trail running', ['lactate_step_test', 'hr_drift_test']],
    ['Marathon', ['hr_drift_test']],
    ['Half marathon', ['lactate_step_test']],
  ] as const) {
    await page.goto(`/suche?q=${encodeURIComponent(q)}`, { waitUntil: 'domcontentloaded' })
    const group = page.getByTestId('search-group-test')
    await expect(group.locator('[data-testid^="search-test-"]').first()).toBeVisible()
    const more = group.getByRole('button')
    if (await more.count()) await more.first().click()
    for (const id of ids) await expect(group.getByTestId(`search-test-${id}`), `${q}: ${id}`).toBeVisible()
  }
})
