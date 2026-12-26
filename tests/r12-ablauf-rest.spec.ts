import { expect, test, type Page } from '@playwright/test'
import { openGuest, profileEntry, ADVICE_ON, ADVICE_OFF_REASON } from './helpers'
import { bestand, messen, profilAngaben, profilOeffnen, tagebuchEintrag, ueberMehr } from './r12-ablauf-helfer'

/**
 * R12.1b (Nachtrag) – Abläufe über die Oberfläche: Sportmodul (E14),
 * Fuel-Kontext und Gewichtsklasse (N05), Energiebedarf und Mahlzeiten
 * (N03), Höchstalter der Coach-Empfehlung (C18), Sprachwechsel (X01).
 */

/** Hauptsportart im Profil wählen (Name wie in der Liste, z. B. «Marathon»). */
async function sportWaehlen(page: Page, name: string) {
  await profilOeffnen(page)
  const knopf = page.getByRole('button', { name: /ändern/i }).first()
  await knopf.scrollIntoViewIfNeeded()
  await knopf.click()
  await page.getByRole('button', { name: new RegExp(`^${name}\\s*\\d+ Kerntests`) }).click()
}

test.describe('Sportmodul (E14)', () => {
  test('ohne Sportart führt der Weg ins Profil; mit Sportart stehen die Kennzahlen da, eine Messung zählt, Neuladen bleibt', async ({ page }) => {
    await openGuest(page)
    // Die Analyse zeigt ihre Auswertungen erst mit einer Messung.
    await profilAngaben(page, 'Männlich', '1995-03-02')
    await messen(page, 'countermovement_jump', [40])
    await ueberMehr(page, 'Analyse')
    await page.getByRole('link', { name: /Die Zahlen deiner Sportart/ }).click()
    await expect(page.getByText('Keine Sportart im Profil')).toBeVisible()
    await expect(page.locator('main').getByRole('link', { name: 'Profil' }).first()).toBeVisible()

    await sportWaehlen(page, 'Marathon')
    expect((await bestand(page)).athletes[0].profile.sportCategoryId).toBe('running')

    await ueberMehr(page, 'Analyse')
    await page.getByRole('link', { name: /Die Zahlen deiner Sportart/ }).click()
    const panel = page.getByTestId('sport-module')
    await expect(panel).toBeVisible()
    await expect(panel.getByText(/^0 von \d+ gemessen$/)).toBeVisible()
    expect(await panel.innerText()).not.toMatch(/avg_power_w|watts_per_kg|_w\b/)
    await expect(page.getByTestId('sport-module-scope')).toContainText('sagt diese App nicht')

    await messen(page, 'cooper_12min', [3000])
    await ueberMehr(page, 'Analyse')
    await page.getByRole('link', { name: /Die Zahlen deiner Sportart/ }).click()
    await expect(page.getByTestId('sport-module').getByText(/^[1-9]\d* von \d+ gemessen$/)).toBeVisible()

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('sport-module').getByText(/^[1-9]\d* von \d+ gemessen$/)).toBeVisible()
  })
})

async function zuFuel(page: Page) {
  await ueberMehr(page, 'Fuel')
  await expect(page).toHaveURL(/\/fuel$/)
}

test.describe('Fuel-Kontext und Gewichtsklasse (N05)', () => {
  test('Marathon: Hitze ergänzt Hinweise, ohne die Spanne zu ändern; Judo: Gewichtsklasse und Turniertag; Sportwechsel bleibt nach Neuladen', async ({ page }) => {
    await openGuest(page)
    await sportWaehlen(page, 'Marathon')
    await zuFuel(page)
    const plan = page.getByTestId('fuel-plan')
    await expect(page.getByTestId('fuel-context')).toHaveCount(0)
    await expect(page.getByTestId('fuel-weightclass')).toHaveCount(0)
    const vorher = await page.getByTestId('fuel-plan-during').innerText()
    await plan.getByRole('button', { name: 'heiss' }).click()
    // Ohne Geburtsdatum fehlt der Koffein-Hinweis (tests/schutz-alter.spec.ts).
    await expect(page.getByTestId('fuel-context').locator('[data-note]')).toHaveCount(2)
    expect(await page.getByTestId('fuel-plan-during').innerText()).toBe(vorher)
    // Zurück auf «normal»: die Hinweise verschwinden wieder.
    await plan.getByRole('button', { name: /normal/i }).click()
    await expect(page.getByTestId('fuel-context')).toHaveCount(0)

    await sportWaehlen(page, 'Judo')
    await zuFuel(page)
    await expect(page.getByTestId('fuel-weightclass')).toBeVisible()
    await expect(page.getByTestId('fuel-tournament')).toHaveCount(0)
    await page.getByTestId('fuel-plan').getByRole('button', { name: /Wettkampf/ }).click()
    await expect(page.getByTestId('fuel-tournament')).toBeVisible()
    // Der Hinweis zur Gewichtsklasse ist ausdrücklich keine Anleitung zum Gewichtmachen.
    await expect(page.getByTestId('fuel-weightclass')).toContainText('keine Anleitung')
    expect((await page.locator('main').innerText()).toLowerCase()).not.toMatch(/sauna|entwässer/)

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('fuel-weightclass')).toBeVisible()
    expect((await bestand(page)).athletes[0].profile.disciplineId).toBe('judo')
  })
})

test.describe('Energiebedarf und Mahlzeiten (N03)', () => {
  test('Profil und Gewicht ergeben den berechneten Umsatz; PAL bleibt nach Neuladen; Mahlzeit anlegen, abbrechen, ungültig, löschen', async ({ page }) => {
    await openGuest(page)
    // 30 Jahre alt (sicher über dem Geburtstag), 182 cm, 90 kg.
    const jetzt = new Date()
    const geburt = `${jetzt.getFullYear() - 30}-${String(jetzt.getMonth() + 1).padStart(2, '0')}-01`
    await profilAngaben(page, 'Männlich', geburt)
    await page.getByLabel('Körpergrösse').fill('182')
    await ueberMehr(page, /Tagebuch/)
    await tagebuchEintrag(page, { gewicht: '90' })

    await zuFuel(page)
    await page.getByTestId('fuel-to-nutrition').click()
    const ref = page.getByTestId('nutrition-reference')
    await expect(ref).toContainText('Mifflin-St Jeor')
    await page.getByRole('radio', { name: 'Sehr aktiv' }).click()
    // Ab dem Monatsersten ist die Person 30: 1892,5 × 1,725 = 3.265 (oder 1892,5 − 5 kcal je Jahr bei Geburtstagsversatz).
    await expect(ref).toContainText('Grundumsatz')
    await expect(ref).toContainText('3.2')
    await expect(ref).toContainText('kein Ziel')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('radio', { name: 'Sehr aktiv' })).toBeChecked()
    expect((await bestand(page)).athletes[0].nutrition.pal).toBe(1.725)

    // Abbruch: das Auswahlfenster schliessen legt nichts an.
    await page.getByRole('button', { name: 'Mahlzeit eintragen' }).click()
    await page.getByRole('button', { name: '+ Frühstück' }).click()
    await page.getByRole('button', { name: 'Schliessen' }).click()
    await expect(page.getByTestId('meal-breakfast')).toHaveCount(0)
    expect((await bestand(page)).athletes[0].meals ?? []).toHaveLength(0)

    // Ungültige Menge: 0 g wird nicht übernommen.
    await page.getByRole('button', { name: 'Mahlzeit eintragen' }).click()
    await page.getByRole('button', { name: '+ Frühstück' }).click()
    await page.getByLabel('Lebensmittel suchen').fill('hafer')
    await page.getByRole('option', { name: /Haferflocken \(zart\)/ }).click()
    await page.getByLabel('Gramm', { exact: true }).fill('0')
    await expect(page.getByRole('button', { name: 'Übernehmen' })).toBeDisabled()

    // Gültig: 80 g → 298 kcal; nach Neuladen noch da; Löschen räumt den Eintrag.
    await page.getByLabel('Gramm', { exact: true }).fill('80')
    await expect(page.getByTestId('food-preview')).toContainText('298 kcal')
    await page.getByRole('button', { name: 'Übernehmen' }).click()
    await expect(page.getByTestId('meal-breakfast')).toContainText('80 g · 298 kcal')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByTestId('meal-breakfast-toggle').click()
    await expect(page.getByTestId('meal-breakfast')).toContainText('Haferflocken (zart)')
    await page.getByRole('button', { name: /Entfernen: Haferflocken/ }).click()
    await expect(page.getByTestId('meal-breakfast')).toHaveCount(0)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('meal-breakfast')).toHaveCount(0)
  })
})

test.describe('Höchstalter der Coach-Empfehlung (C18)', () => {
  test('über Training → Plan wählen → berechnen: Standard und Wert je Test einstellen, Grenze, zurücksetzen, nach Neuladen erhalten', async ({ page }) => {
    test.skip(!ADVICE_ON, ADVICE_OFF_REASON)
    await openGuest(page)
    await sportWaehlen(page, 'Judo')
    await ueberMehr(page, /Training/)
    await page.getByTestId('hub-choose').click()
    await page.getByTestId('way-computed').click()
    await expect(page.getByTestId('coach-rec')).toBeVisible()
    await expect(page.getByTestId('coach-rec')).toContainText('120 Tage')
    const erster = (await page.locator('[data-testid^="coach-test-"]').first().getAttribute('data-testid'))!.replace('coach-test-', '')
    await expect(page.getByTestId(`coach-test-${erster}`)).toHaveAttribute('data-max', '120')

    await page.getByTestId('coach-maxage-open').click()
    const sheet = page.getByTestId('maxage-sheet')
    await expect(sheet).toContainText('14 bis 730 Tage')
    // Eingabe unter der Grenze: sie wird auf 14 gesetzt, nicht übernommen als 5.
    await page.getByTestId('maxage-default-toggle').click()
    await page.getByTestId('maxage-default-input').fill('5')
    await page.getByTestId('maxage-default-input').press('Enter')
    await expect(page.getByTestId('maxage-default-toggle')).toContainText('14 Tage')
    await page.getByTestId('maxage-default-input').fill('60')
    await page.getByTestId('maxage-default-input').press('Enter')
    await expect(page.getByTestId('maxage-default-toggle')).toContainText('60 Tage')
    // Wert für einen Test überschreiben.
    await page.getByTestId(`maxage-test-${erster}-toggle`).click()
    await page.getByTestId(`maxage-test-${erster}-input`).fill('200')
    await page.getByTestId(`maxage-test-${erster}-input`).press('Enter')
    await expect(page.getByTestId(`maxage-test-${erster}-toggle`)).toContainText('Eigener Wert')
    await page.getByTestId('maxage-sheet-close').click()
    await expect(page.getByTestId(`coach-test-${erster}`)).toHaveAttribute('data-max', '200')

    // Neuladen: die Einstellung bleibt.
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId(`coach-test-${erster}`)).toHaveAttribute('data-max', '200')

    // Zurücksetzen: zuerst der eine Test, dann alles.
    await page.getByTestId('coach-maxage-open').click()
    await page.getByTestId(`maxage-test-${erster}-toggle`).click()
    await page.getByTestId(`maxage-test-${erster}-reset`).click()
    await expect(page.getByTestId(`maxage-test-${erster}-toggle`)).toContainText('60 Tage')
    await page.getByTestId('maxage-reset-all').click()
    await expect(page.getByTestId('maxage-default-toggle')).toContainText('120 Tage')
    await page.getByTestId('maxage-sheet-close').click()
    await expect(page.getByTestId(`coach-test-${erster}`)).toHaveAttribute('data-max', '120')
  })
})

test.describe('Acht Sprachen (X01)', () => {
  test('Sprache im Profil wechseln: Oberfläche und Dokumentsprache folgen, nach Neuladen erhalten, Messdaten bleiben, zurück auf Deutsch', async ({ page }) => {
    await openGuest(page)
    await profilAngaben(page, 'Männlich', '1995-03-02')
    await messen(page, 'countermovement_jump', [40])
    await profilOeffnen(page)
    const wahl = page.getByTestId('language-select')
    await wahl.scrollIntoViewIfNeeded()
    const profilName: Record<string, string> = { en: 'Profile', fr: 'Profil', es: 'Perfil', nl: 'Profiel', da: 'Profil', nb: 'Profil', sv: 'Profil' }
    // Ab lg ist der Eintrag ausgeblendet (Kopfzeile mit Bereichen) und hat keinen zugänglichen
    // Namen; dort wird seine übersetzte Beschriftung geprüft.
    const breit = (page.viewportSize()?.width ?? 0) >= 1024
    const heisst = async (name: string) =>
      breit ? expect(profileEntry(page)).toHaveAttribute('aria-label', name) : expect(profileEntry(page)).toHaveAccessibleName(name)
    for (const [code, name] of Object.entries(profilName)) {
      await wahl.selectOption(code)
      await expect(page.locator('html')).toHaveAttribute('lang', new RegExp(`^${code}`))
      await heisst(name)
    }
    // Eine Sprache bleibt nach dem Neuladen.
    await wahl.selectOption('en')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.locator('html')).toHaveAttribute('lang', /^en/)
    await expect(page.getByTestId('language-select')).toHaveValue('en')
    // Die Messung ist unberührt von der Sprache.
    expect((await bestand(page)).athletes[0].results).toHaveLength(1)
    await page.getByTestId('language-select').selectOption('de')
    await expect(page.locator('html')).toHaveAttribute('lang', /^de/)
    await heisst('Profil')
  })
})
