import { expect, test } from '@playwright/test'
import { openDemo, openGuest, openDetails } from './helpers'

/**
 * Übersicht und Diagnostik (Konzept §6–§18) als Abläufe: was jemand sieht,
 * wenn er die App öffnet, wo er hinkommt, wenn er testen will, und was
 * nach dem Speichern steht. Jeder Fall hält eine Zusage des Konzepts fest.
 */

test.describe('Übersicht', () => {
  test('ohne Messung stehen die drei Tests zum Start', async ({ page }) => {
    await openGuest(page)
    await expect(page.getByText('Zum Start empfohlen')).toBeVisible()
    const start = page.getByTestId('overview-start').getByRole('link')
    await expect(start).toHaveCount(3)
    // Jede Zeile führt direkt in den Testlauf.
    for (const link of await start.all()) await expect(link).toHaveAttribute('href', /^\/tests\/[a-z0-9_]+$/)
  })

  test('mit Messungen: Leistungsprofil, Stärken, Potenzial, nächster Test, letzte Ergebnisse', async ({ page }) => {
    await openDemo(page)
    await page.goto('/uebersicht', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('overview-profile')).toBeVisible()
    await expect(page.getByText('Deine Stärken')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Entwicklungsmöglichkeiten' }).first()).toBeVisible()
    await expect(page.getByText('Nächster sinnvoller Test')).toBeVisible()
    await expect(page.getByText('Letzte Ergebnisse')).toBeVisible()
  })

  test('die Empfehlung trägt ihre Begründung mit', async ({ page }) => {
    await openDemo(page)
    await page.goto('/uebersicht', { waitUntil: 'domcontentloaded' })
    const karte = page.getByRole('link', { name: /Nächster sinnvoller Test/ })
    await expect(karte).toBeVisible()
    // Eine Empfehlung ohne «warum» ist von einer zufälligen Auswahl nicht
    // zu unterscheiden.
    await expect(karte).not.toHaveText(/^Nächster sinnvoller Test\s*\S+$/)
  })
})

test.describe('Diagnostik', () => {
  test('beginnt mit der Frage, nicht mit der Liste', async ({ page }) => {
    await openGuest(page)
    await page.goto('/diagnostik', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: 'Was möchtest du testen?' })).toBeVisible()
    // Ohne Sportart führt die Hauptkarte zur Wahl; die Fähigkeiten sind Bildkacheln.
    await expect(page.getByTestId('diag-my-sport')).toHaveText('Sportart wählen')
    for (const name of ['Kraft', 'Ausdauer', 'Explosivität', 'Schnelligkeit']) {
      // Kacheln tragen hinter dem Namen den Alternativtext ihres Motivs (Bildregister).
      await expect(page.locator('[data-testid^="diag-area-"]').filter({ hasText: name })).toBeVisible()
    }
    await expect(page.getByRole('link', { name: 'Alle Tests', exact: true })).toBeVisible()
  })

  test('ein Bereich zeigt Testkarten mit Status, Einordnung und Evidenz', async ({ page }) => {
    await openGuest(page)
    await page.goto('/diagnostik/bereich/strength', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1, name: 'Kraft' })).toBeVisible()
    const card = page.locator('article').first()
    await expect(card.getByText('Offen')).toBeVisible()
    // Ohne Messung keine leere Ergebniszeile: «Offen» sagt es schon.
    await expect(card.getByText('Letztes Ergebnis')).toHaveCount(0)
    await expect(card.getByRole('link', { name: 'Test starten' })).toBeVisible()
  })

  test('eine gemessene Testkarte nennt das letzte Ergebnis', async ({ page }) => {
    await openDemo(page)
    await page.goto('/diagnostik/bereich/strength', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('article').filter({ hasNotText: 'Offen' }).first().getByText('Letztes Ergebnis')).toBeVisible()
  })

  test('die Sportseite führt Stand, empfohlene Tests, Filter und Batterien', async ({ page }) => {
    await openDemo(page)
    await page.goto('/sport/functional_fitness', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1, name: 'Functional Fitness' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Deine Werte' })).toBeVisible()
    await expect(page.getByText('Empfohlene Tests')).toBeVisible()
    await page.getByRole('radio', { name: 'Kraft' }).click()
    await expect(page.locator('article').first()).toBeVisible()
    await expect(page.getByText(/Batterien für Functional Fitness/)).toBeVisible()
  })

  test('eine Batterie zählt Fortschritt und legt beim Start einen Termin an', async ({ page }) => {
    await openGuest(page)
    await page.goto('/batterie/general_fitness', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('0 / 6 abgeschlossen')).toBeVisible()
    await page.getByRole('button', { name: 'Batterie starten' }).click()
    await expect(page).toHaveURL(/\/diagnostik\/[^/]+$/)
    await expect(page.getByRole('heading', { name: 'Allgemeine Fitness' })).toBeVisible()
  })

  test('die Testdetailseite zeigt Protokoll, Modus und die wissenschaftliche Grundlage', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/grip_strength/details', { waitUntil: 'domcontentloaded' })
    await openDetails(page)
    await expect(page.getByText('Protokoll').first()).toBeVisible()
    await expect(page.getByText('Testmodus')).toBeVisible()
    await expect(page.getByText('Wissenschaftliche Grundlage')).toBeVisible()
    await expect(page.getByRole('cell', { name: /Referenzgruppe/ }).or(page.getByText('Referenzgruppe'))).toBeVisible()
    await expect(page.getByText(/n = /).first()).toBeVisible()
  })

  test('ohne Referenz sagt die Detailseite das — und erfindet keine', async ({ page }) => {
    // Beispiel war der Unterarmstütz; der hat inzwischen einen Bezugswert
    // aus dem US Army Fitness Test. Der Seilklettergang hat keinen — und
    // genau darum geht es hier: die Seite darf keinen erfinden.
    await openGuest(page)
    await page.goto('/tests/rope_climb/details', { waitUntil: 'domcontentloaded' })
    await openDetails(page)
    await expect(page.getByText(/keine publizierte Referenz/)).toBeVisible()
  })
})

test.describe('Ergebnis', () => {
  test('mit passender Gruppe stehen Wert, Referenz, Einordnung und Benchmark', async ({ page }) => {
    await openGuest(page)
    // Profil und Messung für eine Referenz: männlich, 28, Sprung auf der Kontaktmatte.
    await page.evaluate(() => {
      const store = JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{}')
      Object.assign(store.athletes[0].profile, { sex: 'male', birthDate: '1998-01-01' })
      const at = '2026-12-01T09:00:00.000Z'
      store.athletes[0].results = [{ id: 'sprung', testSlug: 'countermovement_jump', performedAt: at, createdAt: at, values: { jumpHeightCm: 35 }, metrics: { jumpHeightCm: 35 }, score: 35, bodyWeightKg: 80, ageYears: 28, sex: 'male', assessmentId: null, photo: null, notes: '', attempts: [], attemptSelection: null, protocol: { version: null, method: 'contact_mat', tester: '', deviation: '', abortReason: '', invalidAttempts: [] }, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' } }]
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    })
    await page.goto('/ergebnis/sprung?ansicht=vergleich', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('result-views')).toBeVisible()
    await expect(page.getByText('Mit wem du verglichen wirst')).toBeVisible()
    await expect(page.getByText('Deine Einordnung')).toBeVisible()
    await page.getByTestId('result-benchmarks').locator('summary').first().click()
    await expect(page.getByText('Benchmarking')).toBeVisible()
  })

  test('ohne jede Vergleichsgruppe steht der Grund, aber weder Skala noch leeres Benchmarking', async ({ page }) => {
    await openGuest(page)
    // Wandsitz: keine Referenz, auch keine gesperrte. (Die Unterarmstütze hat seit dem Referenzstand vom 23.12. Gruppen.)
    await page.goto('/tests/wall_sit_hold', { waitUntil: 'domcontentloaded' })
    await page.getByPlaceholder('min').first().fill('1')
    await page.getByPlaceholder('sek').first().fill('30')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await expect(page).toHaveURL(/\/ergebnis\//)
    await expect(page.getByTestId('result-comparison')).toContainText('keine belastbare Referenz')
    await expect(page.getByText('Deine Einordnung')).toHaveCount(0)
    await expect(page.getByText('Benchmarking')).toHaveCount(0)
  })
})

/**
 * EIN WEG ZU MESSEN.
 *
 * Gemessener Fehler: wer eine Batterie laufen hatte und den Test aus dem
 * Katalog startete, bekam ein Ergebnis, das nirgends dazugehörte — der
 * Termin blieb offen, obwohl gemessen worden war. Der laufende Termin wird
 * jetzt vorgeschlagen, sichtbar und abwählbar.
 */
test.describe('Ein Weg zu messen', () => {
  test('ein Einzeltest wird dem laufenden Termin zugeschlagen, sichtbar und abwählbar', async ({
    page,
  }) => {
    await openGuest(page)
    await page.evaluate(() => {
      const raw = localStorage.getItem('kydon.data.v1')!
      const store = JSON.parse(raw)
      store.athletes[0].assessments = [
        {
          id: 'a1',
          title: 'Grundlagen',
          batterySlug: null,
          performedOn: new Date().toISOString().slice(0, 10),
          status: 'in_progress',
          plannedTestSlugs: ['plank_hold'],
          readiness: null,
          nextAssessmentOn: null,
          createdAt: new Date().toISOString(),
          completedAt: null,
        },
      ]
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    })
    await page.goto('/tests/plank_hold', { waitUntil: 'domcontentloaded' })

    const box = page.getByRole('checkbox', { name: /Grundlagen/ })
    await expect(box, 'die Zuordnung muss sichtbar sein, nicht still').toBeVisible()
    await expect(box).toBeChecked()
    await box.uncheck()
    await expect(box).not.toBeChecked()
  })

  test('ohne laufenden Termin fragt nichts danach', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/plank_hold', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('checkbox', { name: /Termin/ })).toHaveCount(0)
  })
})

test.describe('Diagnostik als Bibliothek', () => {
  test('eine Gerätekachel führt in den gefilterten Katalog, der Filter lässt sich lösen', async ({ page }) => {
    await openDemo(page)
    await page.goto('/diagnostik', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('diag-gear-noGear').click()
    await expect(page).toHaveURL(/\/tests\?filter=noGear/)
    await expect(page.getByRole('heading', { name: 'Passende Tests' })).toBeVisible()
    await expect(page.getByTestId('catalog-rest').getByRole('link', { name: /Kniebeuge/ })).toHaveCount(0)
    await page.getByRole('button', { name: 'Filter «Ohne Geräte» entfernen' }).click()
    await expect(page.getByRole('heading', { name: 'Übriger Katalog' })).toBeVisible()
  })

  test('das Filtersymbol im Suchfeld öffnet die Filter', async ({ page }) => {
    await openDemo(page)
    await page.goto('/diagnostik', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('diag-filter').click()
    const sheet = page.getByTestId('catalog-sheet')
    await sheet.getByRole('button', { name: /Schon gemacht/ }).click()
    await sheet.getByTestId('catalog-sheet-apply').click()
    await expect(page.getByRole('heading', { name: 'Passende Tests' })).toBeVisible()
  })
})
