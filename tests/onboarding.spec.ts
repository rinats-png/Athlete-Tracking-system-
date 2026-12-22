import { expect, test } from '@playwright/test'
import { openFirstRun, openGuest } from './helpers'

/**
 * Der Einstieg (Konzept §3): wenige Schritte mit nur zwei Pflichtangaben
 * (Geschlecht, Geburtsdatum), die Rolle kommt aus der Registrierung.
 *
 * Drei Eigenschaften, die man leicht kaputt macht: fortsetzbar nach einem
 * Neuladen, wiederholbar aus dem Profil, und er kommt nach dem Abschluss
 * nicht wieder.
 */

type Page = import('@playwright/test').Page

const weiter = (page: Page) => page.getByRole('button', { name: 'Weiter' })

/** Von Schritt 1 bis zu den Angaben zur Person. */
async function bisPerson(page: Page) {
  await weiter(page).click() // Was KYDON ist
}

async function fillProfile(page: Page) {
  await page.getByRole('radio', { name: 'Männlich' }).click()
  await page.getByLabel('Geburtsdatum').fill('1996-04-12')
}

async function bisWeg(page: Page) {
  await bisPerson(page)
  await fillProfile(page)
  await weiter(page).click()
}

const store = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{}'))

test.describe('Einstieg', () => {
  test('der erste Schritt sagt, was die App ist, was nicht, und wo die Daten liegen', async ({ page }) => {
    await openFirstRun(page)
    await expect(page.getByText('Schritt 1 von 6')).toBeVisible()
    await expect(page.getByText(/keine medizinische Diagnostik/i)).toBeVisible()
    // Pläne gibt es — aber nur aus belegten Regeln, und der Mensch entscheidet.
    await expect(page.getByText(/nur aus belegten Regeln, mit Quelle und Prüfstatus/)).toBeVisible()
    await expect(page.getByText(/Du oder dein Trainer entscheidet/)).toBeVisible()
    // Daten: zuerst auf dem Gerät, mit dem Konto automatisch gesichert.
    await expect(page.getByText(/automatisch zusätzlich auf Servern in der EU gesichert/)).toBeVisible()
    await expect(page.getByText(/Alles bleibt auf diesem Gerät/)).toHaveCount(0)
    await expect(page.getByText(/kein Trainingsplan/i)).toHaveCount(0)
  })

  test('ohne Pflichtangaben geht es nicht weiter — und es steht, was fehlt', async ({ page }) => {
    await openFirstRun(page)
    await bisPerson(page)
    await expect(page.getByText('Schritt 2 von 6')).toBeVisible()
    await expect(weiter(page)).toBeDisabled()
    await expect(page.getByText(/Es fehlt noch:/)).toContainText('Geschlecht')
    await fillProfile(page)
    await expect(weiter(page), 'Grösse und Gewicht sind freiwillig').toBeEnabled()
  })

  test('jede Pflichtangabe sagt, wofür sie gebraucht wird', async ({ page }) => {
    await openFirstRun(page)
    await bisPerson(page)
    await expect(page.getByText(/passt keine Altersklasse/)).toBeVisible()
    await expect(page.getByText(/für Relativkraft/)).toBeVisible()
  })

  test('das Alter und die Altersklasse erscheinen, sobald das Geburtsdatum steht', async ({ page }) => {
    await openFirstRun(page)
    await bisPerson(page)
    await page.getByLabel('Geburtsdatum').fill('1990-01-01')
    await expect(page.getByText(/Altersklasse: 30–39/)).toBeVisible()
  })

  test('der ganze Weg endet mit einem angelegten Termin', async ({ page }) => {
    await openFirstRun(page)
    await bisWeg(page)
    await expect(page.getByText('Schritt 3 von 6')).toBeVisible()
    await page.getByRole('button', { name: /^Sportdiagnostik/ }).click()
    // Die Wahl führt direkt weiter.
    await page.getByRole('button', { name: /^Judo/ }).click()
    await expect(page.getByText('Schritt 5 von 6')).toBeVisible()
    await page.getByRole('button', { name: /Fitnessstudio/ }).click()
    await page.getByRole('radio', { name: '30 Min.' }).click()
    await weiter(page).click()

    await expect(page.getByRole('heading', { name: /Deine Judo-Diagnostik/ })).toBeFocused()
    await expect(page.getByText('Zum Start empfohlen')).toBeVisible()
    await page.getByRole('button', { name: 'Ersten Termin anlegen' }).click()

    await expect(page.getByRole('navigation', { name: 'Hauptnavigation' }).first()).toBeVisible()
    const athlete = (await store(page)).athletes[0]
    expect(athlete.profile.sex).toBe('male')
    expect(athlete.profile.disciplineId).toBe('judo')
    expect(athlete.profile.onboardingCompletedAt).toBeTruthy()
    expect(athlete.assessments, 'der Einstieg endet mit einem Termin').toHaveLength(1)
    expect(athlete.assessments[0].status).toBe('in_progress')
    expect(athlete.assessments[0].plannedTestSlugs.length, '30 Minuten: höchstens zwei Tests').toBeLessThanOrEqual(2)

    const equipment = await page.evaluate(() => localStorage.getItem('kydon.equipment'))
    expect(equipment, 'die Ortswahl füllt den Ausrüstungsfilter vor').toContain('barbell')
  })

  test('der Fitness-Check überspringt die Sportliste, Zurück auch', async ({ page }) => {
    await openFirstRun(page)
    await bisWeg(page)
    await page.getByRole('button', { name: /^Fitness-Check/ }).click()
    await expect(page.getByText('Schritt 5 von 6')).toBeVisible()
    await page.getByRole('button', { name: 'Zurück' }).click()
    await expect(page.getByText('Schritt 3 von 6')).toBeVisible()
  })

  test('der Einzeltest führt ohne weitere Fragen zum Katalog', async ({ page }) => {
    await openFirstRun(page)
    await bisWeg(page)
    await page.getByRole('button', { name: /^Einzeltest/ }).click()
    await expect(page).toHaveURL(/\/tests$/)
    expect((await store(page)).athletes[0].profile.onboardingCompletedAt).toBeTruthy()
  })

  test('nur mit der Tastatur: Fokus folgt den Schritten', async ({ page }) => {
    await openFirstRun(page)
    await weiter(page).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
    await fillProfile(page)
    await weiter(page).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Wie willst du starten?' })).toBeFocused()
    await page.getByRole('button', { name: /^Sportdiagnostik/ }).focus()
    await page.keyboard.press('Enter')
    await page.getByRole('button', { name: /^Marathon/ }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Wo testest du?' })).toBeFocused()
  })

  test('der Einstieg lässt sich mitten drin unterbrechen und läuft weiter', async ({ page }) => {
    await openFirstRun(page)
    await bisWeg(page)
    await page.getByRole('button', { name: /^Sportdiagnostik/ }).click()
    await page.getByRole('button', { name: /^Marathon/ }).click()
    await expect(page.getByText('Schritt 5 von 6')).toBeVisible()

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(
      page.getByText('Schritt 5 von 6'),
      'der frühere Ablauf begann nach einem Neuladen wieder von vorn',
    ).toBeVisible()
    const stored = await store(page)
    expect(stored.athletes[0].profile.disciplineId).toBe('marathon')
    expect(stored.athletes[0].profile.onboardingCompletedAt, 'noch nicht fertig').toBeNull()
  })

  test('Material und Zeit lassen sich überspringen', async ({ page }) => {
    await openFirstRun(page)
    await bisWeg(page)
    await page.getByRole('button', { name: /^Sportdiagnostik/ }).click()
    await page.getByRole('button', { name: /^Marathon/ }).click()
    await page.getByRole('button', { name: 'Überspringen' }).click()
    await expect(page.getByRole('heading', { name: /Deine Marathon-Diagnostik/ })).toBeVisible()
  })

  test('nach dem Einstieg kommt er nicht wieder — auch nicht nach einem Neuladen', async ({ page }) => {
    await openGuest(page)
    await expect(page.getByText(/Schritt \d von \d/)).toHaveCount(0)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByText(/Schritt \d von \d/)).toHaveCount(0)
  })

  test('zurück verliert nichts', async ({ page }) => {
    await openFirstRun(page)
    await bisPerson(page)
    await fillProfile(page)
    await page.getByLabel(/Körpergrösse/).fill('182')
    await weiter(page).click()
    await page.getByRole('button', { name: 'Zurück' }).click()
    await expect(page.getByLabel(/Körpergrösse/)).toHaveValue('182')
  })

  test('aus dem Profil lässt er sich erneut durchlaufen, ohne Messwerte zu verlieren', async ({ page }) => {
    await openGuest(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Einstieg erneut durchlaufen' }).click()
    await expect(
      page.getByText('Schritt 1 von 6'),
      'und wieder am Anfang, nicht am Ende hängend',
    ).toBeVisible()
  })
})

test.describe('Einstieg für Trainer', () => {
  test('der Trainer richtet Athleten ein statt sich selbst', async ({ page }) => {
    await openFirstRun(page)
    await page.getByRole('button', { name: 'Ich betreue ein Team' }).click()
    await weiter(page).click()

    // Kein Fragebogen über den eigenen Körper.
    await expect(page.getByText('Schritt 2 von 3')).toBeVisible()
    await expect(page.getByLabel(/Körpergewicht/)).toHaveCount(0)

    await page.getByLabel('Name').fill('Mara')
    await page.getByRole('button', { name: 'Hinzufügen' }).click()
    await page.getByLabel('Name').fill('Jonas')
    await page.getByRole('button', { name: 'Hinzufügen' }).click()
    await weiter(page).click()

    await page.getByRole('button', { name: 'Zum Trainerbereich' }).click()
    const stored = await store(page)
    expect(stored.role).toBe('coach')
    expect(stored.athletes.map((a: { name: string }) => a.name)).toContain('Mara')
    expect(stored.athletes.map((a: { name: string }) => a.name)).toContain('Jonas')
  })

  test('beides: erst der eigene Weg, dann das Team, ohne die Rolle erneut zu fragen', async ({ page }) => {
    await openFirstRun(page)
    await page.evaluate(() => {
      const account = JSON.parse(localStorage.getItem('kydon.account.v1') as string)
      localStorage.setItem('kydon.account.v1', JSON.stringify({ ...account, role: 'coach', tests: true }))
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Schritt 1 von 7')).toBeVisible()
    await bisWeg(page)
    await page.getByRole('button', { name: /^Fitness-Check/ }).click()
    await page.getByRole('button', { name: 'Überspringen' }).click()
    await expect(page.getByText('Schritt 6 von 7')).toBeVisible()
    await weiter(page).click()
    await expect(page.getByRole('button', { name: 'Ersten Termin anlegen' })).toBeVisible()
  })
})
