import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { materializePlan } from '../src/domain/library'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'
import { openDemo, PLAN_OFF_REASON, PLAN_ON } from './helpers'

/**
 * Unabhängige Abnahme: Powerlifting Peaking und HYROX Performance starten nirgends neu,
 * begonnene laufen mit Hinweis weiter. Eigene Wege: jeder Verweis der Bibliothek, eigene Vorlage,
 * veränderte Datei, pausierter Plan, ohne Netz, 8 Sprachen bei 320 px.
 */
test.skip(!PLAN_ON, PLAN_OFF_REASON)
const lies = <T,>(f: string) => JSON.parse(readFileSync(new URL(`../src/data/library/${f}`, import.meta.url), 'utf8')) as T
const index = lies<ProgramIndex>('programIndex.json')
const uebungen = lies<LibraryExercise[]>('exerciseRegistry.json')
const GEHALTEN = ['PLN_PL_PEAK_8W', 'PLN_HYROX_PERF_12W']
const SPRACHEN = ['de', 'en', 'fr', 'es', 'nl', 'sv', 'da', 'nb']
const tag = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const montag = () => tag(-((new Date().getDay() + 6) % 7))
const block = (id: string, extra: Partial<StoredTrainingBlock> = {}): StoredTrainingBlock => ({ ...materializePlan(index.plans.find((p) => p.plan_id === id)!, lies<PlanWeek[]>(`plans/${id}.json`), index, uebungen, { id: `b-${id}`, startDay: montag(), now: new Date().toISOString(), disciplineId: null }), ...extra })

async function setze(page: Page, blocks: StoredTrainingBlock[], locale = 'de') {
  await page.evaluate(([b, l]) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    d.athletes.find((a: { id: string }) => a.id === d.activeAthleteId).trainingBlocks = b
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    localStorage.setItem('kydon.locale', l as string)
  }, [blocks, locale] as const)
}
const bloecke = (page: Page) => page.evaluate(() => { const d = JSON.parse(localStorage.getItem('kydon.data.v1')!); return d.athletes.find((a: { id: string }) => a.id === d.activeAthleteId).trainingBlocks as StoredTrainingBlock[] })
const zu = async (page: Page, pfad: string) => { await page.goto(pfad, { waitUntil: 'domcontentloaded' }); await expect(page.locator('main').first()).toHaveText(/\S{3}/, { timeout: 15_000 }) }

test('Kein Verweis der App führt zum Start: Bibliothek, Suche, Katalog, Start, Sport', async ({ page }) => {
  await openDemo(page)
  await setze(page, [])
  for (const pfad of ['/', '/plan', '/plan/waehlen', '/plan/programme', '/plan/vorlagen', '/plan/start', '/plan/frei/katalog', '/plan/neu', '/sport/hyrox', '/sport/powerlifting', '/suche?q=peaking', '/suche?q=powerlifting', '/suche?q=hyrox%20performance', '/suche?q=wettkampfsimulation']) {
    await zu(page, pfad)
    await page.waitForTimeout(900)
    for (const id of GEHALTEN) {
      await expect(page.locator(`main a[href*="${id}"], main button[data-testid*="${id}"]`), `${pfad} ${id}`).toHaveCount(0)
    }
  }
})

test('Laufenden Plan als Vorlage sichern, beenden, aus der Vorlage neu starten: abgelehnt mit Grund', async ({ page }) => {
  await openDemo(page)
  await setze(page, [block(GEHALTEN[0])])
  await zu(page, '/plan/block')
  await page.getByTestId('save-template-open').click()
  await page.getByTestId('save-template-confirm').click()
  const vorlage = () => page.evaluate(() => { const d = JSON.parse(localStorage.getItem('kydon.data.v1')!); return d.athletes.find((a: { id: string }) => a.id === d.activeAthleteId).planTemplates.length as number })
  await expect.poll(vorlage).toBe(1)
  await page.getByTestId('block-close').click()
  await expect.poll(async () => (await bloecke(page))[0].status).toBe('closed')
  await zu(page, '/plan/vorlagen')
  await page.locator('[data-testid^="my-template-use-"]').click()
  await expect(page.getByTestId('my-templates')).toContainText('zurückgehalten, bis eine Fachperson ihn geprüft hat')
  expect((await bloecke(page)).map((b) => b.status)).toEqual(['closed'])
})

test('Pausiert neben einem anderen Plan: fortsetzen geht, der Hinweis steht danach da', async ({ page }) => {
  await openDemo(page)
  await setze(page, [block('PLN_HYROX_BASE_8W'), block(GEHALTEN[1], { status: 'paused' })])
  await zu(page, '/plan')
  await expect(page.getByTestId('plan-withheld-note')).toHaveCount(0)
  await page.getByTestId(`plan-continue-b-${GEHALTEN[1]}`).click()
  await expect(page.getByTestId('plan-withheld-note')).toContainText('Entlastungswochen')
  expect((await bloecke(page)).find((b) => b.libraryPlanId === GEHALTEN[1])!.status).toBe('active')
})

for (const thema of ['light', 'dark'] as const)
  test(`8 Sprachen, 320 px, ${thema}: Bibliothek, Einzelseite und laufender Plan ohne Überlauf, Schlüssel und axe-Fehler`, async ({ page }) => {
    test.setTimeout(240_000)
    await page.setViewportSize({ width: 320, height: 640 })
    await page.emulateMedia({ colorScheme: thema })
    await openDemo(page)
    const gesehen = new Set<string>()
    const breit: string[] = []
    for (const l of SPRACHEN) {
      await setze(page, [block(GEHALTEN[1])], l)
      for (const [pfad, ziel] of [['/plan/programme', '[data-testid="prog-withheld"]'], [`/plan/programme/${GEHALTEN[0]}`, 'main'], ['/plan/block', '[data-testid="plan-withheld-note"]'], ['/plan', '[data-testid="plan-withheld-note"]']]) {
        await zu(page, pfad)
        const teil = page.locator(ziel).first()
        await expect(teil, `${l} ${pfad}`).toBeVisible()
        await page.waitForTimeout(300)
        const text = await teil.innerText()
        expect(text, `${l} ${pfad}`).not.toMatch(/\b(prog|plan|lib)\.[a-zA-Z]+|\{\{/)
        if (pfad === '/plan/block') { expect(gesehen.has(text), `${l}: Text gleich wie in anderer Sprache`).toBe(false); gesehen.add(text) }
        const zuBreit = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        if (zuBreit > 0) breit.push(`${l} ${pfad}: ${zuBreit} px`)
      }
      if (l === 'de' || l === 'fr') for (const [pfad, ziel] of [['/plan/programme', '[data-testid="prog-withheld"]'], ['/plan/block', '[data-testid="plan-withheld-note"]']]) {
        await zu(page, pfad)
        await expect(page.locator(ziel)).toBeVisible()
        expect((await new AxeBuilder({ page }).include(ziel).analyze()).violations.map((v) => v.id), `${l} ${pfad}`).toEqual([])
      }
    }
    expect(gesehen.size).toBe(8)
    // Die Einzelseite ist PZ-1, eigener Fall unten.
    expect(breit.filter((b) => !b.includes('/plan/programme/PLN_'))).toEqual([])
  })

test('320 px: die Einzelseite des zurückgehaltenen Plans läuft nicht über', async ({ page }) => {
  test.fail(true, 'Mangel PZ-1: lange Titelwörter werden nicht getrennt (de 5, nb 22, da 23 px)')
  await page.setViewportSize({ width: 320, height: 640 })
  await openDemo(page)
  const breit: string[] = []
  for (const l of SPRACHEN) {
    await setze(page, [], l)
    await zu(page, `/plan/programme/${GEHALTEN[0]}`)
    await expect(page.locator('html')).toHaveAttribute('lang', l)
    await page.waitForTimeout(400)
    const n = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (n > 0) breit.push(`${l} ${n}`)
  }
  expect(breit).toEqual([])
})
