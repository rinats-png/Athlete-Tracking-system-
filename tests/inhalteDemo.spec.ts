import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'

/**
 * Inhalte mit Demodaten (R11.0): Wochenrückblick (H03), Montagsbrief (H04)
 * und Leistungsprofil (V10). Geprüft wird nicht nur, dass die Karten da sind,
 * sondern was darin steht — jede Zahl ist hier von Hand aus dem Demobestand
 * (src/data/demoSeed.ts) nachgerechnet.
 *
 * Demotagebuch, letzte sieben Tage (heute − 6 … heute):
 *   70 min × RPE 7 = 490, 45 × 6 = 270, Ruhetag, 80 × 8 = 640,
 *   100 × 8 = 800, Ruhetag, 75 × 7 = 525  →  2725 AU, 5 Einheiten,
 *   7 Check-ins (die Lücke im Tagebuch liegt vor diesem Fenster).
 * Countermovement Jump der Demo: 39,4, 41,2 und 42,0 cm. Ein Urteil gibt es ab der
 * fünften Messung: Die Fälle tragen eine vierte (41,5 cm, vor 30 Tagen) nach.
 * Mittel der vier: 41,025 cm.
 */

const DAY = 86_400_000
const dateDe = (d: Date) => new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d)

async function messeCmj(page: Page, cm: string, vorTagen?: number) {
  await page.goto('/tests/countermovement_jump', { waitUntil: 'domcontentloaded' })
  if (vorTagen) await page.getByLabel('Datum', { exact: true }).fill(new Date(Date.now() - vorTagen * DAY).toISOString().slice(0, 10))
  await page.getByLabel(/Sprunghöhe/).first().fill(cm)
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await page.waitForURL('**/ergebnis/**')
}

test.describe('Wochenrückblick mit Demodaten (H03)', () => {
  test('Zeitraum, Last, Check-ins und überfällige Tests stimmen mit dem Tagebuch', async ({ page }) => {
    await openDemo(page)
    await page.goto('/woche')
    const now = new Date()
    await expect(page.getByTestId('week-review')).toContainText(`${dateDe(new Date(now.getTime() - 6 * DAY))} bis ${dateDe(now)}`)

    const load = page.getByTestId('week-load')
    await expect(load).toContainText('2.725 AU')
    // Vier Wochen Tagebuch fehlen (die Demo hat 13 Einträge): kein Vergleich, keine Wertung.
    await expect(load).toContainText('Für einen Vergleich müssen diese Woche und die vier Wochen davor vollständig sein')

    const activity = page.getByTestId('week-activity')
    await expect(activity).toContainText('7/7')
    await expect(activity).toContainText('0 neue Messungen')

    // Ohne Messung in dieser Woche wird nichts verneint, sondern das gesagt.
    await expect(page.getByTestId('week-win')).toContainText('Diese Woche keine Messung mit Ergebnis.')

    // Alle Demotests liegen ein halbes Jahr zurück: überfällig, mit Tagen.
    const due = page.getByTestId('week-review-due')
    await expect(due).toContainText('Klimmzüge maximal')
    await expect(due).toContainText(/\d+ Tage überfällig/)
    expect(await page.getByTestId('week-review').innerText()).not.toMatch(/week\.|\{\{|NaN|undefined/)
  })

  test('eine neue Messung über der Schwankung erscheint als Fortschritt und zählt mit', async ({ page }) => {
    await openDemo(page)
    // 48 / 41,025 − 1 = 17,0 % — mehr als die Schwankung der Messungen davor.
    await messeCmj(page, '41.5', 30)
    await messeCmj(page, '48')
    await page.goto('/woche')
    const win = page.getByTestId('week-win')
    await expect(win).toContainText('Countermovement Jump')
    await expect(win).toContainText('+17,0 %')
    await expect(win).toContainText(/über der Messschwankung \(Grenze \d+,\d\s%\)/)
    await expect(page.getByTestId('week-activity')).toContainText('1 neue Messungen')
  })

  test('eine Messung innerhalb der Schwankung gilt nicht als Fortschritt', async ({ page }) => {
    await openDemo(page)
    // 42,5 / 41,025 − 1 = 3,6 % — unter der Schwankung.
    await messeCmj(page, '41.5', 30)
    await messeCmj(page, '42.5')
    await page.goto('/woche')
    await expect(page.getByTestId('week-win')).toContainText('Kein beurteilter Test hat sich über die Messschwankung hinaus verändert (beurteilt: 1).')
    await expect(page.getByTestId('week-activity')).toContainText('1 neue Messungen')
  })
})

test.describe('Montagsbrief mit Demodaten (H04)', () => {
  test('Datenlage, Last, Check-ins, Wettkampf und nächste Messung', async ({ page }) => {
    await openDemo(page)
    await page.goto('/brief')
    await expect(page.getByTestId('brief-form')).toContainText(/Datenlage deiner Messungen: 5 von 6 Kerntests in den letzten 18 Monaten gemessen\./)
    await expect(page.getByTestId('brief-finding')).toContainText('Diese Woche keine Messung mit Ergebnis.')
    const load = page.getByTestId('brief-load')
    await expect(load).toContainText('Diese Woche 2.725 AU. Für einen Vergleich fehlen Angaben im Tagebuch.')
    await expect(load).toContainText('Check-in an 7 Tagen.')
    // Der Demowettkampf liegt 70 Tage voraus.
    await expect(page.getByTestId('brief-plan')).toContainText('Noch 70 Tage bis «Landesmeisterschaft».')
    await expect(page.getByTestId('brief-next')).toContainText(/Klimmzüge maximal ist seit \d+ Tagen fällig\./)
    // Ohne eigenes Wochenziel keine Gegenüberstellung.
    await expect(page.getByTestId('brief-plan')).not.toContainText('geplanten')
  })

  test('Befund nach neuer Messung und Wochenziel aus dem Profil', async ({ page }) => {
    await openDemo(page)
    await messeCmj(page, '41.5', 30)
    await messeCmj(page, '48')

    await page.goto('/profil')
    const target = page.getByTestId('weekly-target-settings')
    await target.getByLabel('Ziel Einheiten').fill('4')
    await target.getByLabel('Ziel Last').fill('3000')
    await target.getByLabel('Ziel Last').blur()

    await page.goto('/brief')
    await expect(page.getByTestId('brief-finding')).toContainText(/Countermovement Jump: 17,0\s% besser, über der Messschwankung \(belegt ab \d+,\d\s%\)\./)
    const plan = page.getByTestId('brief-plan')
    // Fünf Einheiten in den letzten sieben Tagen, 2725 AU.
    await expect(plan).toContainText('Einheiten: 5 von 4 geplanten.')
    await expect(plan).toContainText('Last: 2.725 AU bei einem Ziel von 3.000 AU.')
    await expect(plan).toContainText('KYDON stellt nur gegenüber und bewertet nicht.')
    // Das Ziel ist gespeichert, nicht nur angezeigt.
    await page.reload()
    await expect(page.getByTestId('brief-plan')).toContainText('Einheiten: 5 von 4 geplanten.')
  })
})

test.describe('Leistungsprofil mit Demodaten (V10)', () => {
  test('Abdeckung, fehlender Kerntest und Dimensionen', async ({ page }) => {
    await openDemo(page)
    await page.goto('/performance')
    await expect(page.getByTestId('perf-confidence')).toContainText('5 von 6 Kerntests in den letzten 18 Monaten gemessen.')
    const coverage = page.getByTestId('perf-coverage')
    await expect(coverage).toContainText('5 von 6 Kerntests')
    await expect(page.getByTestId('perf-missing')).toContainText('Es fehlen: Uchi-komi Fitness Test.')
    // Griffhang und Gi-Griffhang haben keine geprüfte Referenz mehr: gemessen,
    // aber ohne Perzentil — und das steht so da.
    await expect(page.getByTestId('perf-change')).toContainText('Noch keine belegte Veränderung.')
    // Dieselbe Empfehlung wie auf der Startseite: die fällige Wiederholung.
    await expect(page.getByTestId('perf-next')).toContainText('Klimmzüge')
    await page.getByRole('radio', { name: 'Vergleich' }).click()
    await expect(page.getByTestId('dim-strength_endurance')).toContainText('ohne Einstufung')
    await expect(page.getByTestId('dim-strength_endurance')).not.toContainText(/P\d/)
    await expect(page.getByTestId('perf-strongest')).not.toContainText(/P\d/)
  })

  test('Messungen verändern das Profil: belegte Veränderung und vollständige Abdeckung', async ({ page }) => {
    await openDemo(page)
    await messeCmj(page, '41.5', 30)
    await messeCmj(page, '48')
    await page.goto('/tests/uchi_komi_fitness_test', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/Wiederholungen/).first().fill('110')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')

    await page.goto('/performance')
    await expect(page.getByTestId('perf-coverage')).toContainText('6 von 6 Kerntests')
    await expect(page.getByTestId('perf-missing')).toHaveCount(0)
    await expect(page.getByTestId('perf-change')).toContainText('Countermovement Jump')
    await expect(page.getByTestId('perf-change')).toContainText('über der Messschwankung, besser')
    expect(await page.getByRole('main').innerText()).not.toMatch(/perf\.|performance\.|\{\{|NaN/)
  })
})
