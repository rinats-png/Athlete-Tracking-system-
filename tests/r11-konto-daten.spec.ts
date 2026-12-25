import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { plansForRole } from '../src/features/auth/account'
import { openGuest, readDict } from './helpers'
import { USER } from './syncServer'

/**
 * R11 (K01, K05, V11): Stufenwahl in allen Sprachen, Kontolöschung und
 * Export/Import über die Oberfläche — nur mit den isolierten Prüfdaten aus
 * `openGuest`, ohne echten Dienst.
 */

/** Den Bestand des Prüfgeräts um einen erkennbaren Namen ergänzen. */
async function nameAthlete(page: Page, firstName: string) {
  await page.evaluate((name) => {
    const raw = JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{}')
    raw.athletes[0].profile.firstName = name
    localStorage.setItem('kydon.data.v1', JSON.stringify(raw))
  }, firstName)
}

const storedName = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{}')?.athletes?.[0]?.profile?.firstName ?? null)

test.describe('Stufenwahl bei der Registrierung (K01, Regel 10)', () => {
  test('jede Preiszeile hat in allen acht Sprachen einen Text; die Zahlen kommen unverändert aus der Preisliste', () => {
    const keys = new Set([...plansForRole('athlete'), ...plansForRole('coach')].map((p) => p.price.key))
    for (const lang of ['de', 'en', 'fr', 'es', 'nl', 'da', 'nb', 'sv']) {
      const dict = readDict(lang)
      for (const key of keys) expect(dict.auth?.planPrice?.[key], `${lang}: auth.planPrice.${key}`).toBeTruthy()
    }
    const plus = plansForRole('athlete').find((p) => p.id === 'plus')!
    expect(plus.price).toEqual({ key: 'yearly', amount: 49, count: null })
    // Kein deutscher Satz mehr in einer Zeichenkette der Datenschicht
    // (Kommentare dürfen deutsch bleiben).
    const source = readFileSync('src/features/auth/account.ts', 'utf-8')
    expect(source).not.toMatch(/['"`][^'"`\n]*(kostenlos|einmalig|gemessene Athleten|€)/)
  })

  test('die Stufenwahl spricht Englisch, wenn die App Englisch spricht', async ({ page }) => {
    await page.route('**fonts.g**', (route) => route.abort())
    await page.context().route('**/*.supabase.co/**', (route) => route.abort())
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => {
      localStorage.clear()
      localStorage.setItem('kydon.locale', 'en')
      localStorage.setItem('kydon.intro', 'off')
      localStorage.setItem('kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }))
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 10_000 })
    await page.getByRole('tab', { name: 'Create account' }).click()
    await page.getByRole('button', { name: /I want to test myself/ }).click()
    await expect(page.getByText('free, permanently')).toBeVisible()
    await expect(page.getByText('49 € / year')).toBeVisible()
    await expect(page.getByText(/kostenlos|Jahr/)).toHaveCount(0)
  })
})

/** Vor «Dein Konto besteht noch» fragt die App beim Anmeldedienst nach; ohne Antwort lässt sie offen, was gelöscht ist. */
const kontoSteht = (page: Page) =>
  page.route('**/auth/v1/user', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify({ id: USER, aud: 'authenticated', role: 'authenticated', email: 'pruef@baseline.test', app_metadata: {}, user_metadata: {} }) }))

test.describe('Konto löschen über die Oberfläche (K05)', () => {
  test('erst nach Bestätigung des Servers wird das Gerät geräumt; der Aufruf trägt keine Kennung', async ({ page }) => {
    await openGuest(page)
    await nameAthlete(page, 'Loeschprobe')
    let calls = 0
    let auth = ''
    let body = ''
    await page.route('**/functions/v1/delete-account', async (route) => {
      calls += 1
      auth = route.request().headers()['authorization'] ?? ''
      body = route.request().postData() ?? ''
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, removed: {} }) })
    })
    await kontoSteht(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('delete-account').click()
    await expect(page.getByRole('alertdialog')).toContainText('Konto und alle Daten löschen?')
    await page.getByTestId('delete-account-confirm').click()
    await expect(page.getByRole('button', { name: 'Passwort vergessen?' })).toBeVisible()
    expect(calls).toBe(1)
    expect(auth).toMatch(/^Bearer /)
    expect(body).not.toContain('00000000-0000-4000-8000-000000000001')
    const left = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('kydon.data') || k === 'kydon.account.v1' || k === 'kydon.auth'))
    expect(left).toEqual([])
  })

  test('schlägt der Server fehl, bleibt alles liegen und die Meldung sagt es', async ({ page }) => {
    await openGuest(page)
    await nameAthlete(page, 'Bleibtprobe')
    await page.route('**/functions/v1/delete-account', (route) =>
      route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'billing_cancel_failed' }) }),
    )
    await kontoSteht(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('delete-account').click()
    await page.getByTestId('delete-account-confirm').click()
    await expect(page.getByRole('alertdialog').getByRole('alert')).toContainText(/dein Konto besteht noch/i)
    expect(await storedName(page)).toBe('Bleibtprobe')
    expect(await page.evaluate(() => localStorage.getItem('kydon.account.v1'))).not.toBeNull()
  })

  test('Stripe gestört: ehrliche Meldung, nichts entfernt, ein neuer Versuch genügt', async ({ page }) => {
    await openGuest(page)
    await nameAthlete(page, 'Zweitversuch')
    let calls = 0
    await page.route('**/functions/v1/delete-account', (route) =>
      route.fulfill(++calls === 1
        ? { status: 502, contentType: 'application/json', body: JSON.stringify({ error: 'billing_cancel_failed' }) }
        : { status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, removed: {} }) }),
    )
    await kontoSteht(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('delete-account').click()
    await page.getByTestId('delete-account-confirm').click()
    await expect(page.getByRole('alertdialog').getByRole('alert')).toContainText(/dein Konto besteht noch/i)
    expect(await storedName(page)).toBe('Zweitversuch')
    await page.getByTestId('delete-account-confirm').click()
    await expect(page.getByRole('button', { name: 'Passwort vergessen?' })).toBeVisible()
    expect(calls).toBe(2)
  })

  test('ohne Netz geht keine Anfrage hinaus: «Keine Verbindung», nichts wird entfernt (R12.1a, K05)', async ({ page, context }) => {
    await openGuest(page)
    await nameAthlete(page, 'Netzprobe')
    await kontoSteht(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('delete-account').click()
    await context.setOffline(true)
    await page.getByTestId('delete-account-confirm').click()
    await expect(page.getByRole('alertdialog').getByRole('alert')).toContainText('Keine Verbindung')
    expect(await storedName(page)).toBe('Netzprobe')
    expect(await page.evaluate(() => localStorage.getItem('kydon.account.v1'))).not.toBeNull()
  })
})

test.describe('Export und Import im Profil (V11)', () => {
  test('der Export ist eine vollständige Datei, und ihr Import stellt den Stand wieder her', async ({ page }) => {
    await openGuest(page)
    await nameAthlete(page, 'Exportprobe')
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportieren' }).click()])
    expect(download.suggestedFilename()).toMatch(/^kydon-export-\d{4}-\d{2}-\d{2}\.json$/)
    const file = await download.path()
    const text = readFileSync(file!, 'utf-8')
    const parsed = JSON.parse(text)
    expect(parsed.format).toBe('KYDON_DATA_EXPORT')
    expect(text).toContain('Exportprobe')
    // Keine Zugangsdaten im Export (§50).
    expect(text).not.toContain('refresh_token')

    // Bestand verändern, dann die Datei wieder einlesen.
    await nameAthlete(page, 'Zwischenstand')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByLabel('Importieren').setInputFiles({ name: 'kydon-export.json', mimeType: 'application/json', buffer: Buffer.from(text) })
    // Geändertes kommt nur auf ausdrückliche Auswahl zurück.
    expect(await storedName(page)).toBe('Zwischenstand')
    await page.getByTestId('restore-all-changed').check()
    await page.getByTestId('restore-apply').click()
    await expect.poll(() => storedName(page)).toBe('Exportprobe')
    await expect(page.getByRole('alert')).toHaveCount(0)
  })

  test('eine fremde oder kaputte Datei wird abgelehnt, der Bestand bleibt unberührt', async ({ page }) => {
    await openGuest(page)
    await nameAthlete(page, 'Unberuehrt')
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const input = page.getByLabel('Importieren')
    await input.setInputFiles({ name: 'kaputt.json', mimeType: 'application/json', buffer: Buffer.from('{ kein json') })
    await expect(page.getByRole('alert')).toContainText('kein gültiges JSON')
    await input.setInputFiles({ name: 'fremd.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ format: 'ANDERE_APP', data: {} })) })
    await expect(page.getByRole('alert')).toContainText('kein KYDON-Export')
    expect(await storedName(page)).toBe('Unberuehrt')
  })

  // R11.10 S-10: Importe lesen keine Datei über 25 MB ein — weder die
  // Sicherung im Profil noch die CSV-Tabelle. Die Datei wird gar nicht erst
  // in den Arbeitsspeicher gelesen; der Bestand bleibt unberührt.
  test('eine zu grosse Importdatei wird vor dem Einlesen abgewiesen', async ({ page }) => {
    await openGuest(page)
    await nameAthlete(page, 'Grenzfall')
    const big = Buffer.alloc(25 * 1024 * 1024 + 1, 0x20)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByLabel('Importieren').setInputFiles({ name: 'riesig.json', mimeType: 'application/json', buffer: big })
    await expect(page.getByRole('alert')).toContainText('Die Datei ist zu groß.')
    expect(await storedName(page)).toBe('Grenzfall')

    await page.goto('/profil/import', { waitUntil: 'domcontentloaded' })
    await page.setInputFiles('input[type="file"]', { name: 'riesig.csv', mimeType: 'text/csv', buffer: big })
    await expect(page.getByText('Die Datei ist zu groß.')).toBeVisible()
  })
})
