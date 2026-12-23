import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { plansForRole, planBelongsToRole } from '../src/features/auth/account'
import { COACH_TIERS, TERMIN_PASS_IM_VERKAUF, verkaufsPlaene } from '../src/data/pricing'
import { emptyData } from '../src/lib/store/schema'
import { openColdStart, openGuest, stubAuth } from './helpers'

/**
 * Warten, bis die Punkte den Umriss erreicht haben und der Inhalt steht.
 *
 * Nicht auf eine Zeitspanne gewettet: die Fläche sagt selbst, wo im Übergang
 * sie ist. Vorher ist sie ausdrücklich nicht bedienbar — ein Feld, in das man
 * tippen kann, ohne es zu sehen, wäre eine Falle.
 */
async function formed(page: import('@playwright/test').Page) {
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 10_000 })
}

/**
 * Das Tor.
 *
 * DER TEUERSTE FEHLER AN EINEM ANMELDEBILDSCHIRM wäre nicht ein falsches
 * Layout, sondern ein vorgetäuschter Schutz: es gibt keinen Server, die
 * Eingabe wird nicht geprüft. Wer das nicht sagt, verleitet dazu, ein
 * Passwort einzutippen, das anderswo etwas bewacht. Die ersten Fälle halten
 * deshalb fest, dass der Bildschirm es sagt — und dass kein Passwort im
 * Gerät landet.
 */

test.describe('Was der Bildschirm über sich sagt', () => {
  test('er nennt, dass nichts geprüft und nichts gespeichert wird', async ({ page }) => {
    await openColdStart(page)
    await formed(page)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('KYDON')
    // Seit es einen Server gibt, sagt der Bildschirm etwas anderes — aber
    // dieselbe Sache: was mit den Eingaben passiert und was nicht.
    await expect(page.getByText(/KYDON braucht ein Konto/)).toBeVisible()
    await expect(page.getByText(/nicht auf diesem Gerät gespeichert/).first()).toBeVisible()
  })

  test('kein Passwort landet im Gerät', async ({ page }) => {
    await stubAuth(page)
    await openColdStart(page)
    await formed(page)
    await page.getByLabel('E-Mail').fill('mensch@example.org')
    await page.getByLabel('Passwort').fill('einSehrGeheimesWort')
    await page.getByRole('button', { name: 'Anmelden' }).click()
    await page.waitForTimeout(2000)

    const gespeichert = await page.evaluate(() => JSON.stringify(localStorage))
    expect(gespeichert).toContain('mensch@example.org')
    expect(
      gespeichert,
      'ein Passwort im Speicher, das nichts prüft, wäre das Schlechteste aus beiden Welten',
    ).not.toContain('einSehrGeheimesWort')
  })

  test('das Konto-Modell kennt gar kein Passwortfeld', () => {
    const code = readFileSync('src/features/auth/account.ts', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(/password|passwort|hash|secret/i.test(code)).toBe(false)
  })
})

test.describe('Ohne Konto kommt niemand weiter', () => {
  test('der Kaltstart zeigt das Tor, nicht die App', async ({ page }) => {
    await openColdStart(page)
    await formed(page)
    await expect(page.getByRole('tab', { name: 'Anmelden' })).toBeVisible()
    // Die App liegt dahinter — kein Weg daran vorbei.
    await expect(page.getByRole('button', { name: /Eigenen Bestand anlegen/ })).toHaveCount(0)
  })

  test('ein direkter Aufruf einer Route führt trotzdem zum Tor', async ({ page }) => {
    await openColdStart(page)
    await formed(page)
    await page.goto('/analyse', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('KYDON')
  })
})

test.describe('Registrierung', () => {
  test('Rolle, Stufe, Zugang — in dieser Reihenfolge', async ({ page }) => {
    // Ohne Bestätigungslage: der Dienst gibt hier eine Sitzung zurück.
    await stubAuth(page)
    await openColdStart(page)
    await formed(page)
    await page.getByRole('tab', { name: 'Konto anlegen' }).click()

    await expect(page.getByText('Wofür benutzt du KYDON?')).toBeVisible()
    await page.getByRole('button', { name: /Ich betreue ein Team/ }).click()

    // Der Trainer sieht Trainerstufen, nicht Report-Kontingente.
    await expect(page.getByText('Coach S')).toBeVisible()
    await expect(page.getByText('Einzelreport')).toHaveCount(0)
    await expect(page.getByText(/Noch kann nichts gekauft werden/)).toBeVisible()
    await page.getByRole('button', { name: /Coach Team/ }).click()
    await page.getByRole('button', { name: 'Weiter' }).click()

    await page.getByLabel('Name').fill('Sam Trainer')
    await page.getByLabel('E-Mail').fill('sam@example.org')
    await page.getByLabel('Passwort').fill('einLangesPasswort')
    await page.getByRole('button', { name: 'Konto anlegen' }).click()

    // Der Dienst schickt eine Bestätigungsmail und gibt KEINE Sitzung zurück.
    // Das ist der normale Weg, und der Bildschirm sagt es.
    await expect(page.getByRole('heading', { name: 'Bestätige deine E-Mail' })).toBeVisible()
    await expect(page.getByText(/sam@example.org/)).toBeVisible()
  })

  test('die Stufe lässt sich überspringen', async ({ page }) => {
    // Eine erzwungene Kaufentscheidung vor dem ersten Messwert wäre eine
    // Zumutung — zumal nichts abgerechnet wird.
    await openColdStart(page)
    await formed(page)
    await page.getByRole('tab', { name: 'Konto anlegen' }).click()
    await page.getByRole('button', { name: /Ich möchte mich testen/ }).click()
    await page.getByRole('button', { name: 'Später entscheiden' }).click()
    await expect(page.getByLabel('Name')).toBeVisible()
  })
})

test.describe('Rückweg von der Bestätigungsseite', () => {
  test('führt zur Anmeldung, die E-Mail steht schon da', async ({ page }) => {
    await stubAuth(page)
    await openColdStart(page)
    await formed(page)
    await page.getByRole('tab', { name: 'Konto anlegen' }).click()
    await page.getByRole('button', { name: /^Beides/ }).click()
    await page.getByRole('button', { name: 'Später entscheiden' }).click()
    await page.getByLabel('E-Mail').fill('sam@example.org')
    await page.getByLabel('Passwort').fill('einLangesPasswort')
    await page.getByRole('button', { name: 'Konto anlegen' }).click()
    await page.getByRole('button', { name: 'Zurück zur Anmeldung' }).click()
    await expect(page.getByRole('tab', { name: 'Anmelden' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByLabel('E-Mail')).toHaveValue('sam@example.org')
  })
})

test.describe('Stufen und Rollen', () => {
  test('jede Rolle sieht nur ihre eigenen Stufen', () => {
    // Der Termin-Pass ist nicht im aktiven Verkauf (D04): er fehlt bei der Wahl, solange der Schalter aus ist.
    expect(plansForRole('athlete').map((p) => p.id)).toEqual(verkaufsPlaene().map((b) => b.id))
    expect(plansForRole('athlete').map((p) => p.id).includes('termin')).toBe(TERMIN_PASS_IM_VERKAUF)
    expect(plansForRole('coach').map((p) => p.id)).toEqual(COACH_TIERS.map((t) => t.id))
  })

  test('eine Stufe der anderen Rolle gilt nicht', () => {
    // Sonst stünde beim Athleten eine Trainerstufe — etwa nach einem von
    // Hand veränderten Speicher.
    expect(planBelongsToRole('coach_team', 'athlete')).toBe(false)
    expect(planBelongsToRole('plus', 'athlete')).toBe(true)
    expect(planBelongsToRole(null, 'coach')).toBe(true)
  })
})

test.describe('Der Übergang', () => {
  test('nach der Anmeldung kommt die Sequenz, dann der Einstieg', async ({ page }) => {
    await stubAuth(page)
    await openColdStart(page)
    await formed(page)
    await page.evaluate(() => localStorage.setItem('kydon.intro', 'on'))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await formed(page)
    await page.getByLabel('E-Mail').fill('mensch@example.org')
    await page.getByLabel('Passwort').fill('einLangesPasswort')
    await page.getByRole('button', { name: 'Anmelden' }).click()

    // Die Auflösung der Fläche geht in die Sequenz über.
    await expect(page.getByRole('dialog', { name: 'Einführungssequenz' })).toBeVisible({
      timeout: 6000,
    })
    await page.getByRole('button', { name: 'Überspringen' }).click()
    await expect(page.getByRole('button', { name: /Eigenen Bestand anlegen/ })).toBeVisible()
  })
})

test.describe('Abmelden', () => {
  test('räumt das Konto, nicht die Messwerte', async ({ page }) => {
    // §32: die Werte gehören dem Menschen, nicht der Anmeldung. Ein
    // Abmelden, das den Bestand mitnimmt, wäre ein Datenverlust auf Knopfdruck.
    const { openDemo } = await import('./helpers')
    await openDemo(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const vorher = await page.evaluate(() => localStorage.getItem('kydon.data.v1'))
    expect(vorher).not.toBeNull()

    // `exact`, weil daneben «Abmelden und Gerät leeren» steht — der Weg für
    // geteilte Geräte. Ohne die genaue Übereinstimmung träfe die Suche beide,
    // und ausgerechnet dieser Fall prüft, dass der Bestand bleibt.
    await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('KYDON')

    const konto = await page.evaluate(() => localStorage.getItem('kydon.account.v1'))
    const bestand = await page.evaluate(() => localStorage.getItem('kydon.data.v1'))
    expect(konto).toBeNull()
    expect(bestand, 'der Bestand überlebt das Abmelden').toBe(vorher)
  })

  test('das Profil zeigt, wer angemeldet ist', async ({ page }) => {
    const { openGuest } = await import('./helpers')
    await openGuest(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Angemeldet als Prueflauf')).toBeVisible()
    await expect(page.getByText(/Deine Messwerte bleiben hier liegen/)).toBeVisible()
  })
})

test.describe('Die Rolle aus der Registrierung', () => {
  test('wer sich als Trainer anmeldet, findet den Trainerbereich vor', async ({ page }) => {
    await openColdStart(page)
    await formed(page)
    await page.evaluate(() =>
      localStorage.setItem(
        'kydon.account.v1',
        JSON.stringify({
          name: 'Sam',
          email: 'sam@example.org',
          role: 'coach',
          planId: 'coach_start',
          createdAt: '2026-01-01T00:00:00.000Z',
        }),
      ),
    )
    // Konto allein reicht nicht mehr: das Tor will auch eine Anmeldung.
    await page.evaluate(() => {
      localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', refresh_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test' } }))
      localStorage.setItem('kydon.sync.enabled', 'off')
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: /Eigenen Bestand anlegen/ }).click()
    await page.waitForTimeout(600)
    const bestand = await page.evaluate(() => localStorage.getItem('kydon.data.v1'))
    expect(bestand).toContain('"role":"coach"')
  })
})

test.describe('Der Anmeldedienst', () => {
  test('ein falsches Passwort wird benannt, nicht durchgewinkt', async ({ page }) => {
    await stubAuth(page, { signIn: 'invalid' })
    await openColdStart(page)
    await formed(page)
    await page.getByLabel('E-Mail').fill('mensch@example.org')
    await page.getByLabel('Passwort').fill('falsch')
    await page.getByRole('button', { name: 'Anmelden' }).click()

    await expect(page.getByRole('alert')).toContainText('E-Mail oder Passwort stimmt nicht')
    // Und niemand kommt trotzdem hinein.
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('KYDON')
  })

  test('eine bereits vergebene E-Mail wird NICHT benannt (Account Enumeration)', async ({ page }) => {
    await stubAuth(page, { signUp: 'taken' })
    await openColdStart(page)
    await formed(page)
    await page.getByRole('tab', { name: 'Konto anlegen' }).click()
    await page.getByRole('button', { name: /Ich möchte mich testen/ }).click()
    await page.getByRole('button', { name: 'Später entscheiden' }).click()
    await page.getByLabel('E-Mail').fill('schon@da.example')
    await page.getByLabel('Passwort').fill('einLangesPasswort')
    await page.getByRole('button', { name: 'Konto anlegen' }).click()

    // Bis zum 10.09. stand hier «Zu dieser E-Mail gibt es schon ein Konto».
    // Das ist eine Auskunft über einen fremden Menschen an jemanden, der sie
    // nicht haben soll — bei einer App mit Gesundheitsbezug ist schon die
    // Mitgliedschaft eine Information. Der Bildschirm zeigt jetzt dieselbe
    // Antwort wie bei einer erfolgreichen Registrierung.
    await expect(page.getByRole('heading', { name: /Bestätige deine E-Mail/ })).toBeVisible()
    await expect(page.locator('body')).not.toContainText('schon ein Konto')
  })
})

test.describe('Anmelden bei vollem Gerätespeicher', () => {
  const fuellen = (behalten: boolean) => {
    if (!behalten) localStorage.removeItem('kydon.reserve')
    let text = ''
    for (let n = 1 << 22; n >= 1; n = Math.floor(n / 2))
      for (;;) {
        try {
          localStorage.setItem('fuellung', text + 'x'.repeat(n))
          text += 'x'.repeat(n)
        } catch {
          break
        }
      }
  }
  const anmelden = async (page: Page, behalten: boolean) => {
    await stubAuth(page)
    await openColdStart(page)
    // Voll wird ein Gerät durch seinen Bestand; ohne einen hält die App auch keinen Platz frei.
    await page.evaluate((d) => localStorage.setItem('kydon.data.v1', d), JSON.stringify(emptyData()))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.locator('[data-state="formed"]')).toBeVisible({ timeout: 8000 })
    await page.evaluate(fuellen, behalten)
    await page.getByLabel('E-Mail').fill('pruef@baseline.test')
    await page.getByLabel('Passwort').fill('einLangesPasswort')
    await page.getByRole('button', { name: 'Anmelden' }).click()
  }

  test('bis aufs letzte Zeichen voll: Die Anmeldung gelingt und übersteht das Neuladen', async ({ page }) => {
    await anmelden(page, true)
    const weiter = page.getByRole('button', { name: /Eigenen Bestand anlegen/ })
    await expect(weiter).toBeVisible({ timeout: 10_000 })
    await page.reload()
    await expect(weiter).toBeVisible({ timeout: 10_000 })
  })

  test('fehlt auch der freigehaltene Platz, steht der Grund da und der Knopf ist wieder frei', async ({ page }) => {
    await anmelden(page, false)
    await expect(page.getByRole('alert')).toContainText('Der Speicher dieser App ist voll', { timeout: 10_000 })
    await expect(page.getByRole('button', { name: 'Anmelden' })).toBeEnabled()
  })

  test('der Platz wird erst freigehalten, wenn ein Bestand auf dem Gerät liegt', async ({ page }) => {
    const platz = () => page.evaluate(() => localStorage.getItem('kydon.reserve')?.length ?? 0)
    await openColdStart(page)
    await expect(page.locator('[data-state="formed"]')).toBeVisible({ timeout: 8000 })
    expect(await platz()).toBe(0)
    await openGuest(page)
    await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.data.v1') != null)).toBe(true)
    await expect.poll(platz).toBeGreaterThan(0)
  })
})
