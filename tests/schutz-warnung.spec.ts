import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { openGuest, PLAN_ON, PLAN_OFF_REASON } from './helpers'

/**
 * Sicherheitshinweise an Übungen: Nacken, Partner, Sturz, Höhe und
 * Schwangerschaft (docs/forschung/referenzdb/UEBUNGEN-PRUEFUNG.md, Punkte 1
 * und 3). KYDON-Regel, nicht wissenschaftlich geprüft. Nur Anzeige: nichts
 * wird gefragt oder gespeichert, keine Dosis und keine Auswahl ändert sich.
 */

const KINDS = ['cervical_load', 'partner_contact', 'head_contact_fall', 'fall_from_height', 'pregnancy'] as const

async function detail(page: Page, id: string) {
  await openGuest(page)
  await page.goto(`/plan/uebungen/${id}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('exercise-detail')).toBeVisible()
  return page.getByTestId('ex-safety')
}

const FAELLE = [
  ['Nacken', 'EX_BW_040_PIKE_PUSH_UP_HANDSTAND_LIEGE', 'cervical_load', 'Halswirbelsäule'],
  ['Partner', 'EX_SPD_096_REAKTIVE_BALL_PARTNER_RICHTU', 'partner_contact', 'Zeichen zum Stoppen'],
  ['Sturz', 'EX_BW_041_PISTOL_SQUAT', 'head_contact_fall', 'Sturzgefahr'],
  ['Höhe', 'EX_PLYO_053_DEPTH_JUMP', 'fall_from_height', 'Höhe'],
  ['Schwangerschaft', 'EX_STR_BAR_005_BANKDRUCKEN', 'pregnancy', 'Bei Schwangerschaft'],
] as const

for (const [name, id, kind, wort] of FAELLE) {
  test(`Übungsdetail: Hinweis ${name}`, async ({ page }) => {
    const box = await detail(page, id)
    await expect(box.locator(`[data-caution="${kind}"]`)).toContainText(wort)
    await expect(box).toContainText('KYDON-Regel, nicht wissenschaftlich geprüft')
    // Hinweis ja, Abfrage nein: die App erhebt keine Gesundheitsangabe.
    await expect(box.locator('input, button, select, textarea')).toHaveCount(0)
  })
}

test('Übungsdetail: ohne Zuordnung kein Sicherheitshinweis, Belastungshinweis bleibt', async ({ page }) => {
  await expect(await detail(page, 'EX_STR_ACC_024_BEINSTRECKER')).toHaveCount(0)
  await expect(page.getByTestId('ex-caution')).toContainText('Knie')
})

test('Zuordnung: nur vorhandene Übungen, alte Kennungen eingeschlossen', async () => {
  const { SAFETY_BY_EXERCISE, safetyCautions } = await import('../src/domain/exerciseCaution')
  const { EXERCISES } = await import('../src/data/exercises')
  const registry = JSON.parse(readFileSync('src/data/library/exerciseRegistry.json', 'utf-8')) as { id: string }[]
  const known = new Set([...registry.map((e) => e.id), ...EXERCISES.map((e) => e.key)])
  for (const id of Object.keys(SAFETY_BY_EXERCISE)) expect(known.has(id), id).toBe(true)
  expect(safetyCautions('box_jump')).toEqual(safetyCautions('EX_PLYO_052_BOX_JUMP'))
  expect(safetyCautions('glute_bridge')).toEqual(['pregnancy'])
  expect(safetyCautions(null)).toEqual([])
  // Ein künftiger Datenbankeintrag mit diesen Schlüsseln wird nicht verschluckt.
  expect(safetyCautions('EX_NEU', ['knee_load', 'partner_contact'])).toEqual(['partner_contact'])
})

test('Texte in allen 8 Sprachen, je mit sichtbarer Regelkennzeichnung', async () => {
  const marker: Record<string, string> = { de: 'nicht wissenschaftlich geprüft', en: 'not scientifically reviewed', es: 'no revisada', fr: 'non vérifiée', nl: 'niet wetenschappelijk', sv: 'inte vetenskapligt', da: 'efterprøvet', nb: 'ikke vitenskapelig' }
  for (const [lang, word] of Object.entries(marker)) {
    const { lib } = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf-8'))
    for (const k of KINDS) {
      expect(lib.caution[k], `${lang} ${k}`).toBeTruthy()
      expect(lib.cautionShort[k], `${lang} ${k} kurz`).toBeTruthy()
    }
    expect(lib.safetyRule, lang).toContain(word)
    expect(lib.safetyTitle, lang).toBeTruthy()
  }
})

test('Übungsliste: Kurzschild vor den Belastungsschildern', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/uebungen', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('exdb-search').fill('Depth')
  await expect(page.getByTestId('exdb-item-EX_PLYO_053_DEPTH_JUMP')).toContainText('Sturzgefahr')
  await expect(page.getByTestId('exdb-item-EX_PLYO_053_DEPTH_JUMP')).toContainText('Höhe')
})

test('Programmansicht: Hinweise der gezeigten Woche und Schild an der Übung', async ({ page }) => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  await openGuest(page)
  await page.goto('/plan/programme/PLN_RUN5K_BASE_8W', { waitUntil: 'domcontentloaded' })
  const weeks = page.getByTestId('prog-weeks')
  await expect(weeks.getByTestId('safety-note')).toContainText('Zeichen zum Stoppen')
  await expect(weeks.getByTestId('safety-note')).toContainText('KYDON-Regel')
  await expect(weeks.getByTestId('safety-tags-EX_BW_042_NORDIC_HAMSTRING_CURL').first()).toContainText('Partner')
})

test('Freies Training: Hinweis beim Zusammenstellen, im Vollbild und im Satz-Log', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('safety-note')).toHaveCount(0)
  await page.getByTestId('free-search').fill('Pistol')
  await page.getByTestId('free-add-EX_BW_041_PISTOL_SQUAT').click()
  await expect(page.getByTestId('free-picks').getByTestId('safety-note')).toContainText('Sturzgefahr')
  await page.getByTestId('free-build-start').click()
  await expect(page.getByTestId('setlog-stage-safety')).toContainText('Sturzgefahr')
  await page.getByTestId('setlog-stage-close').click()
  await expect(page.getByTestId('set-logger').getByTestId('safety-note')).toContainText('KYDON-Regel')
  await expect(page.getByTestId('safety-tags-EX_BW_041_PISTOL_SQUAT')).toContainText('Sturzgefahr')
})
