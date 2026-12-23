import { expect, test, type Page } from '@playwright/test'
import { APP_LOCALES } from '../src/i18n/locales'
import { coreSlugs, disciplineById } from '../src/data/sportProfiles'
import { TEST_BY_SLUG } from '../src/data/testCatalog'
import { emptyData } from '../src/lib/store/schema'
import { resetState } from './helpers'
import { netz } from './ohneNetz'

/**
 * Unabhängige Abnahme P9: Anforderungslücke ohne Rangfolge.
 *
 * Zurzeit trägt KEINE der hinterlegten Referenzen eine Einstufung (geprüft über
 * alle Einträge und Sportarten). Achsen mit Vergleich gibt es deshalb mit
 * echten Messungen nicht, und die Bildschirme dazu sind sonst nicht zu sehen.
 * Der Prüfbau schiebt Achsenwerte aus `localStorage['abnahme.achsen']` unter:
 *
 *   git apply tests/abnahme-hilfen/achsen-einschub.patch
 *   bash scripts/cloud/bau.sh <ausgabe>
 *   git apply -R tests/abnahme-hilfen/achsen-einschub.patch
 *   KYDON_ACHSENBAU=1 bash scripts/cloud/lauf.sh … tests/abnahme-profil-p9.spec.ts
 *
 * Belegt wird damit die Anzeige, nicht die Berechnung der Achsenwerte.
 * Ohne Prüfbau wird die Datei übersprungen; das ist kein Nachweis.
 */
test.skip(!process.env.KYDON_ACHSENBAU, 'braucht den Prüfbau mit untergeschobenen Achsenwerten')

type Achsen = Record<string, [number, string, number]>
/** Profilreihenfolge HYROX. */
const NAMEN = { endurance: 'Ausdauer', strength_endurance: 'Kraftausdauer', relative_strength: 'Relativkraft' }
const DREI: Achsen = { strength_endurance: [30, 'Gruppe A', 3], relative_strength: [45, 'Gruppe B', 3], endurance: [20, 'Gruppe C', 3], max_strength: [60, 'Gruppe A', 3], power: [70, 'Gruppe A', 3] }
/** Siebte HYROX-Achse; ungemessen hätte sie auf der Karte Vorrang vor dem niedrigsten Stand. */
const TRAGEN: Achsen = { load_carriage: [50, 'Gruppe F', 3] }
/** Dieselben Achsen offen, die Werte vertauscht. */
const GETAUSCHT: Achsen = { ...DREI, strength_endurance: [45, 'Gruppe A', 3], relative_strength: [20, 'Gruppe B', 3], endurance: [30, 'Gruppe C', 3] }
const EINE: Achsen = { ...DREI, strength_endurance: [80, 'Gruppe A', 3], relative_strength: [75, 'Gruppe B', 3] }

const messung = (slug: string, i: number) => {
  const t = TEST_BY_SLUG.get(slug)!
  const values: Record<string, number> = {}
  for (const f of t.fields) if (f.required !== false) values[f.key] = Math.round((f.min ?? 1) + ((f.max ?? 100) - (f.min ?? 1)) * 0.3)
  const v = values[t.primaryMetric] ?? 10
  const at = new Date(Date.now() - (5 + i * 10) * 864e5).toISOString()
  return { id: `${slug}-${i}`, testSlug: slug, performedAt: at, createdAt: at, values, metrics: { [t.primaryMetric]: v }, score: v, bodyWeightKg: 80, ageYears: 26, sex: 'male', assessmentId: null, photo: null, notes: '', attempts: [], attemptSelection: null, protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] }, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' } }
}

async function lade(page: Page, achsen: Achsen, locale = 'de', theme = 'dark') {
  await resetState(page)
  const d = emptyData()
  Object.assign(d.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '2000-03-01', disciplineId: 'hyrox', sportCategoryId: 'hybrid', trainingAgeYears: 5, sessionsPerWeek: 4, maxHr: 190 })
  d.athletes[0].results = coreSlugs(disciplineById('hyrox')!).flatMap((s) => [messung(s, 0), messung(s, 1), messung(s, 2)]) as never
  await page.evaluate(([x, a, l, t]) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(x))
    localStorage.setItem('kydon.mode', 'guest')
    localStorage.setItem('kydon.locale', l as string)
    localStorage.setItem('kydon.theme', t as string)
    localStorage.setItem('abnahme.achsen', JSON.stringify(a))
  }, [d, achsen, locale, theme] as const)
}
const knoepfe = (page: Page) => page.getByTestId('focus-chips').getByRole('button')
const karten = (page: Page) => page.locator('[data-testid="overview-profile"] + ul > li')

for (const pfad of ['/plan/pruefung', '/plan/neu']) {
  test(`${pfad}: mehrere offene Achsen, keine Vorauswahl, die Wahl wirkt; Tastatur, 320 px`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 })
    await lade(page, DREI)
    await page.goto(pfad)
    await expect(knoepfe(page)).toHaveText(Object.values(NAMEN))
    for (const k of await knoepfe(page).all()) {
      await expect(k).toHaveAttribute('aria-pressed', 'false')
      const b = (await k.boundingBox())!
      expect(b.height).toBeGreaterThanOrEqual(44)
      expect(b.x + b.width).toBeLessThanOrEqual(320)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    await expect(page.getByRole('group', { name: 'Schwerpunkt wählen' })).toBeVisible()

    const wirkung = pfad === '/plan/pruefung' ? page.getByTestId('coach-reasons').first() : page.getByTestId('plan-sessions')
    const vorher = await wirkung.innerText()
    expect(vorher).not.toMatch(/Lücke:|VO₂max/)
    await knoepfe(page).nth(0).focus()
    await page.keyboard.press('Enter')
    await expect(knoepfe(page).nth(0)).toHaveAttribute('aria-pressed', 'true')
    await expect(wirkung).toContainText(pfad === '/plan/pruefung' ? 'Ausdauer' : 'VO₂max')
    // Zurücknehmen stellt den Ausgangszustand her.
    await page.keyboard.press('Space')
    await expect(knoepfe(page).nth(0)).toHaveAttribute('aria-pressed', 'false')
    await expect(wirkung).toHaveText(vorher.replace(/\s+/g, ' ').trim(), { useInnerText: true })
  })
}

test('Eine einzige offene Achse: keine Wahl nötig, sie wird genannt', async ({ page }) => {
  await lade(page, EINE)
  await page.goto('/plan/pruefung')
  await expect(page.getByTestId('coach-reasons').first()).toContainText('Ausdauer')
  await expect(page.getByTestId('focus-chips')).toHaveCount(0)
  await page.goto('/performance')
  await expect(page.getByTestId('perf-gap')).toContainText('Ausdauer')
})

test('Reihenfolge und Nennung hängen nicht von der Höhe der Werte ab; keine Rang- und keine Hebelzahl', async ({ page }) => {
  const stand = async (a: Achsen) => {
    await lade(page, a)
    const r: Record<string, string[]> = {}
    for (const p of ['/uebersicht', '/analyse']) {
      await page.goto(p)
      const zeilen = page.locator('[data-testid^="lever-row-"]')
      await expect(zeilen.first()).toBeVisible()
      r[p] = await zeilen.evaluateAll((z) => z.map((x) => x.getAttribute('data-testid')!))
      expect(await page.getByTestId('lever-panel').innerText()).not.toMatch(/Hebel|Rang \d|Priorität|(^|\n)\s*\d[.)]\s*(\n|$)/i)
    }
    await page.goto('/performance')
    r.dim = await page.locator('[data-testid^="dim-"]').evaluateAll((z) => z.map((x) => x.getAttribute('data-testid')!))
    r.offen = [await page.getByTestId('perf-gap').innerText()]
    await page.goto('/')
    await page.getByTestId('today-gap').locator('summary, button').first().click()
    r.heute = [await page.getByTestId('today-gap').innerText()]
    return r
  }
  const a = await stand(DREI)
  const b = await stand(GETAUSCHT)
  expect(b).toEqual(a)
  expect(a['/analyse'].slice(0, 3)).toEqual(['lever-row-endurance', 'lever-row-strength_endurance', 'lever-row-relative_strength'])
  for (const text of [a.offen[0], a.heute[0]]) expect(text).toContain('Ausdauer, Kraftausdauer, Relativkraft. Den Schwerpunkt wählst du.')
})

test('«Niedrigster Stand» kommt aus einer Gruppe, auch wenn in einer anderen ein tieferer Wert steht', async ({ page }) => {
  await lade(page, { ...DREI, ...TRAGEN, relative_strength: [20, 'Gruppe B', 3], endurance: [48, 'Gruppe A', 3] })
  await page.goto('/analyse')
  const karte = page.getByTestId('analysis-potential')
  await expect(karte).toContainText('Kraftausdauer')
  await expect(karte).toContainText('Gruppe A')
  await expect(karte).not.toContainText('Relativkraft')
  // Je Gruppe nur eine Achse: gar keine Aussage.
  await lade(page, { strength_endurance: [30, 'Gruppe A', 3], relative_strength: [45, 'Gruppe B', 3], endurance: [20, 'Gruppe C', 3], max_strength: [60, 'Gruppe D', 3], power: [70, 'Gruppe E', 3], load_carriage: [50, 'Gruppe F', 3] })
  await page.goto('/analyse')
  await expect(karte).toContainText('mindestens zwei Achsen mit derselben Vergleichsgruppe')
})

for (const locale of APP_LOCALES) {
  test(`${locale}: Wahl übersetzt, 320 px, hell und dunkel`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 })
    for (const theme of ['light', 'dark']) {
      await lade(page, DREI, locale, theme)
      for (const pfad of ['/plan/pruefung', '/plan/neu', '/analyse']) {
        await page.goto(pfad)
        const feld = page.getByTestId(pfad === '/analyse' ? 'lever-panel' : 'focus-chips')
        await expect(feld).toBeVisible()
        const text = await feld.innerText()
        expect(text).not.toMatch(/\b(plan|lever|dimensions)\.\w+/)
        if (locale !== 'de') expect(text).not.toMatch(/Schwerpunkt|Achsen|Kraftausdauer|Rangfolge/)
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${pfad} ${theme}`).toBeLessThanOrEqual(320)
      }
    }
  })
}

test('Ohne Netz bleibt die Wahl bedienbar', async ({ page, context }) => {
  await lade(page, DREI)
  await page.goto('/plan/pruefung')
  await expect(knoepfe(page)).toHaveCount(3)
  // Der WebKit-Bau hier meldet keinen bereiten Service Worker: dort nur ohne Netz weiterbedienen, NICHT neu laden. Das Neuladen bleibt in WebKit ohne Nachweis.
  const neuLaden = test.info().project.name !== 'webkit'
  if (neuLaden) {
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload()
    await expect(knoepfe(page)).toHaveCount(3)
  }
  await netz(context, false)
  if (neuLaden) await page.reload()
  await knoepfe(page).nth(1).click()
  await expect(page.getByTestId('coach-reasons').first()).toContainText('Kraftausdauer')
  await netz(context, true)
})

test.describe('Mängel', () => {
  test('PR-1: Trotz belegter offener Achsen steht «Noch ist keine Lücke belegt», auch nach der Wahl', async ({ page }) => {
    test.fail(true, 'Mangel PR-1: PlanGateScreen kennt die Wahl nicht und hält mehrere Lücken für keine')
    await lade(page, DREI)
    await page.goto('/plan/pruefung')
    await expect(knoepfe(page)).toHaveCount(3)
    await expect(page.getByTestId('plan-alternatives')).toBeVisible()
    await expect(page.getByTestId('plan-alternatives')).not.toContainText('Noch ist keine Lücke belegt', { timeout: 2000 })
  })

  test('PR-2: Die Wertkarten der Übersicht reihen Achsen verschiedener Gruppen nach Höhe', async ({ page }) => {
    test.fail(true, 'Mangel PR-2: ratedAxes sortiert Perzentile über Vergleichsgruppen hinweg und lässt die niedrigen weg')
    const folge = async (a: Achsen) => {
      await lade(page, a)
      await page.goto('/uebersicht')
      await expect(karten(page)).toHaveCount(3)
      return karten(page).evaluateAll((z) => z.map((x) => x.textContent!.replace(/[\d.,]+/g, '').trim()))
    }
    const ohne = { strength_endurance: DREI.strength_endurance, relative_strength: DREI.relative_strength, endurance: DREI.endurance }
    const erste = await folge(ohne)
    expect(await folge({ ...ohne, strength_endurance: [45, 'Gruppe A', 3], relative_strength: [20, 'Gruppe B', 3], endurance: [30, 'Gruppe C', 3] })).toEqual(erste)
  })

  test('PR-3: Eine offene Achse steht zugleich unter «Deine Stärken» und als «Niedrigster Stand»', async ({ page }) => {
    test.fail(true, 'Mangel PR-3: comparableAxes(...).slice(0, 2) nennt bei zwei Achsen beide «Stärke», auch unter der Referenzmitte')
    await lade(page, { strength_endurance: [30, 'Gruppe A', 3], endurance: [48, 'Gruppe A', 3], relative_strength: [45, 'Gruppe B', 3], max_strength: [45, 'Gruppe C', 3], power: [45, 'Gruppe D', 3], ...TRAGEN })
    await page.goto('/analyse')
    await expect(page.getByTestId('analysis-potential')).toContainText('Kraftausdauer')
    const text = await page.locator('main').first().innerText()
    const staerken = text.match(/Deine Stärken([\s\S]*?)Empfehlung/i)
    expect(staerken, 'Feld gefunden').not.toBeNull()
    expect(staerken![1]).not.toContain('Kraftausdauer')
  })

  test('PR-4: Ohne Wahl nennt der Planvorschlag Tage und Daten als Grund, nicht die fehlende Wahl', async ({ page }) => {
    test.fail(true, 'Mangel PR-4: plan-none verschweigt, dass erst ein Schwerpunkt gewählt werden muss')
    await lade(page, DREI)
    await page.goto('/plan/neu')
    await expect(page.getByTestId('plan-none')).toBeVisible()
    await expect(page.getByTestId('plan-none')).toContainText(/Schwerpunkt|wähl(e|st)/, { timeout: 2000 })
  })

  test('PR-5: Trifft der beste Plan die gewählte Achse nicht, sagt das niemand', async ({ page }) => {
    test.fail(true, 'Mangel PR-5: die Wahl tauscht still einen Alternativplan ein; weder dort noch beim besten Plan steht ein Bezug zur Wahl')
    await lade(page, DREI)
    await page.goto('/plan/pruefung')
    await expect(knoepfe(page)).toHaveCount(3)
    await knoepfe(page).nth(2).click()
    await expect(knoepfe(page).nth(2)).toHaveAttribute('aria-pressed', 'true')
    const text = (await page.getByTestId('coach-rec').innerText()).replace(await page.getByTestId('focus-chips').innerText(), '')
    expect(text).toContain('HYROX')
    expect(text).toContain('Relativkraft')
  })
})
