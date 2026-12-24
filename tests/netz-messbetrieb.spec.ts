import { test, expect, type Page, type BrowserContext } from '@playwright/test'

/**
 * Lokaler Messbetrieb (R13.22-P): auf der Prüfseite darf die App nichts nach außen senden.
 *
 * Geprüft wird über alle Zustände, die das Netz berühren: angemeldet und abgemeldet,
 * Abgleich an und aus, Einwilligung erteilt und verweigert. Jede Anfrage an einen
 * fremden Host wird gezählt; die Anfragen selbst bleiben abgewiesen. Das Gegenbeispiel
 * (Startseite mit Konto und Abgleich) muss Anfragen zeigen, sonst prüft der Test nichts.
 */

const LOKAL = ['127.0.0.1', 'localhost']

async function vorbereiten(ctx: BrowserContext, o: { konto: boolean; sync: 'on' | 'off'; einwilligung: 'granted' | 'denied' }) {
  await ctx.addInitScript((opt) => {
    if (sessionStorage.getItem('netz-test')) return
    sessionStorage.setItem('netz-test', '1')
    localStorage.setItem('kydon.theme', 'dark')
    localStorage.setItem('kydon.locale', 'de')
    localStorage.setItem('kydon.intro', 'off')
    localStorage.setItem('kydon.whatsnew.seen', '9999-12-31')
    localStorage.setItem('kydon.sync.enabled', opt.sync)
    localStorage.setItem('kydon.analytics.consent.v1', JSON.stringify({ state: opt.einwilligung, at: '2026-01-01T00:00:00.000Z' }))
    if (opt.konto) {
      localStorage.setItem('kydon.account.v1', JSON.stringify({ name: 'Netztest', email: 'netz@test.invalid', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null }))
      localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', refresh_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: '00000000-0000-4000-8000-000000000002', email: 'netz@test.invalid' } }))
    }
  }, o)
  await ctx.route('**/*', (route) => {
    const u = new URL(route.request().url())
    if (LOKAL.includes(u.hostname) || u.protocol === 'data:' || u.protocol === 'blob:') return route.continue()
    return route.abort()
  })
}

function fremdeAnfragen(page: Page): string[] {
  const liste: string[] = []
  page.on('request', (r) => {
    const u = new URL(r.url())
    if (!LOKAL.includes(u.hostname) && u.protocol !== 'data:' && u.protocol !== 'blob:') liste.push(`${r.method()} ${u.hostname}${u.pathname}`)
  })
  return liste
}

const faelle = [
  { name: 'abgemeldet, ohne Einwilligung', o: { konto: false, sync: 'on' as const, einwilligung: 'denied' as const } },
  { name: 'angemeldet, Abgleich aus', o: { konto: true, sync: 'off' as const, einwilligung: 'denied' as const } },
  { name: 'angemeldet, Abgleich an', o: { konto: true, sync: 'on' as const, einwilligung: 'denied' as const } },
  { name: 'angemeldet, Abgleich an, Einwilligung erteilt', o: { konto: true, sync: 'on' as const, einwilligung: 'granted' as const } },
]

test.describe('Lokaler Messbetrieb: keine Anfragen nach außen auf der Prüfseite', () => {
  // Wie der Messablauf (scripts/pixel/lib/ablauf.mjs): Demo öffnen, über das Profil
  // zur Prüfseite. Gezählt wird ab dem Sprung auf die Prüfseite, nicht der Start davor.
  for (const f of faelle) {
    test(`Prüfseite sendet nichts (${f.name})`, async ({ context, page }) => {
      await vorbereiten(context, f.o)
      const anfragen = fremdeAnfragen(page)
      if (f.o.konto) {
        await page.goto('/', { waitUntil: 'domcontentloaded' })
        const demo = page.getByRole('button', { name: /Demo ansehen/ })
        await demo.click({ timeout: 30_000 })
        // Der Demo-Modus gilt erst, wenn der Beispielsatz nachgeladen ist: erst dann weiterspringen.
        await demo.waitFor({ state: 'detached' })
        await page.goto('/profil', { waitUntil: 'domcontentloaded' })
        await page.getByTestId('profile-devicecheck').waitFor({ timeout: 30_000 })
        // Das Profil lädt noch seine eigenen Anfragen; die fallen nicht in die Messung.
        await page.waitForTimeout(4000)
        anfragen.length = 0
        await page.getByTestId('profile-devicecheck').click()
        await expect(page).toHaveURL(/\/profil\/pruefmodus$/)
      } else {
        await page.goto('/profil/pruefmodus', { waitUntil: 'domcontentloaded' })
      }
      await page.waitForTimeout(4000)
      expect(anfragen).toEqual([])
    })
  }

  // Kalter Start direkt auf der Prüfseite: Die Anfragen der Oberfläche beim Laden zählen mit.
  for (const f of faelle.filter((x) => x.o.konto)) {
    test(`Kalter Start auf der Prüfseite sendet nichts (${f.name})`, async ({ context, page }) => {
      await vorbereiten(context, f.o)
      const anfragen = fremdeAnfragen(page)
      await page.goto('/profil/pruefmodus', { waitUntil: 'domcontentloaded' })
      await page.getByRole('button', { name: /Demo ansehen/ }).click({ timeout: 10_000 }).catch(() => undefined)
      await page.waitForTimeout(4000)
      expect(anfragen).toEqual([])
    })
  }

  test('Gegenprobe: Startseite mit Konto und Einwilligung sendet nach außen', async ({ context, page }) => {
    await vorbereiten(context, { konto: true, sync: 'on', einwilligung: 'granted' })
    const anfragen = fremdeAnfragen(page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: /Demo ansehen/ }).click({ timeout: 30_000 })
    await page.waitForTimeout(4000)
    expect(anfragen.length).toBeGreaterThan(0)
  })
})
