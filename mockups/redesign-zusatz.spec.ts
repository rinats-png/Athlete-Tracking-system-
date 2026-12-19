import { test, type Page } from '@playwright/test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { openDemo, openGuest, stubAuth } from '../tests/helpers'

/**
 * Abnahme des Redesigns (docs/redesign.md, R5), Ergänzung zu
 * redesign-alle.spec.ts: die Prüfgruppen aus design/redesign/pruefung/
 * zusatz.csv, die keine eigene Route sind — Testtag im Detail, offene
 * Schicht (Orb, Belegschublade, Dialog), Freischaltung, Admin, leerer
 * Bestand — in Hell und Dunkel; dazu ein Überlaufdurchgang über alle festen
 * Routen in den sieben weiteren Sprachen (390 px) und auf Deutsch bei 360 px.
 * Keine Prüfung, ein Beleglauf: das Ergebnis steht in <SHOTS>/zusatz.json.
 *
 * Aufruf: SHOTS=<ordner> npx playwright test -c playwright.mockups.config.ts mockups/redesign-zusatz.spec.ts --project=phone
 */
const OUT = process.env.SHOTS ?? 'mockups-zusatz'
const STATIC = readFileSync(new URL('../design/redesign/pruefung/routen.csv', import.meta.url), 'utf8')
  .replace(/^\uFEFF/, '')
  .split('\n')
  .slice(1)
  .map((l) => l.split(';')[0]?.replace(/"/g, ''))
  .filter((p): p is string => !!p && !p.includes(':') && !p.startsWith('/trainer') && p !== '/plan/zuweisen' && !p.startsWith('/admin'))

async function settle(page: Page) {
  await page.locator('main h1, [role="dialog"] h2, h1').first().waitFor({ timeout: 6_000 }).catch(() => undefined)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
}

async function overflow(page: Page) {
  return page.evaluate(() => {
    const w = document.documentElement.clientWidth
    const wide = [...document.querySelectorAll('main *, [role="dialog"] *')]
      .map((e) => ({ e, r: e.getBoundingClientRect().right }))
      .filter((x) => x.r > w + 1)
      .sort((a, b) => b.r - a.r)
      .slice(0, 1)
      .map((x) => `${x.e.tagName.toLowerCase()}.${String(x.e.className).slice(0, 80)} «${(x.e.textContent ?? '').trim().slice(0, 40)}»`)[0]
    return { overflow: document.documentElement.scrollWidth - w, wide: wide ?? '' }
  })
}

async function theme(page: Page, t: 'light' | 'dark') {
  await page.emulateMedia({ colorScheme: t, reducedMotion: 'reduce' })
  await page.evaluate((x) => localStorage.setItem('kydon.theme', x), t)
}

type Shot = { group: string; name: string; theme: string; ok: boolean; note: string; overflow?: number; wide?: string }

for (const t of ['light', 'dark'] as const) {
  test(`Zusatzgruppen · ${t}`, async ({ page }) => {
    test.setTimeout(600_000)
    page.setDefaultTimeout(8_000)
    await page.setViewportSize({ width: 390, height: 844 })
    const dir = `${OUT}/zusatz-${t}`
    mkdirSync(dir, { recursive: true })
    const rows: Shot[] = []
    const snap = async (group: string, name: string, work: () => Promise<void>) => {
      try {
        await work()
        await page.waitForTimeout(400)
        const o = await overflow(page)
        await page.screenshot({ path: `${dir}/${name}.png`, scale: 'css' })
        rows.push({ group, name, theme: t, ok: true, note: '', ...o })
      } catch (e) {
        rows.push({ group, name, theme: t, ok: false, note: String(e).slice(0, 160) })
      }
    }

    // Leerer eigener Bestand: Sonderzustände der Hauptbereiche.
    await openGuest(page)
    await theme(page, t)
    for (const p of ['/', '/verlauf', '/diagnostik', '/plan', '/ernaehrung', '/woche', '/tests']) {
      await snap('App-weite Sonderzustände', `leer${p.replace(/\//g, '_') || '_start'}`, async () => {
        await page.goto(p, { waitUntil: 'domcontentloaded' })
        await settle(page)
      })
    }
    // Abgleich ausschalten: der Bestätigungsdialog.
    await snap('Konto und lokale Synchronisierung', 'sync-aus-dialog', async () => {
      // Der Prüfstart schaltet den Abgleich aus; hier gilt der Normalfall (an).
      await page.evaluate(() => localStorage.removeItem('kydon.sync.enabled'))
      await page.goto('/profil', { waitUntil: 'domcontentloaded' })
      await settle(page)
      await page.getByRole('button', { name: 'Abgleich ausschalten' }).click()
      await page.getByTestId('sync-off-dialog').waitFor()
    })

    // Demobestand: Orb, Belegschublade, Freischaltung.
    await openDemo(page)
    await theme(page, t)
    // Der Orb gehört zur Kopfzeile ab lg; auf dem Telefon ist «+» im Dock der Weg zur Diagnose.
    await snap('ActionOrb', 'orb-offen-1280', async () => {
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.goto('/', { waitUntil: 'domcontentloaded' })
      await settle(page)
      await page.getByRole('banner').getByRole('button', { name: 'Schnellaktionen öffnen' }).click()
      await page.locator('[data-testid^="orb-"]').first().waitFor()
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await snap('Sheet und EvidenceDrawer', 'belegschublade', async () => {
      await page.goto('/fuel', { waitUntil: 'domcontentloaded' })
      await settle(page)
      await page.getByTestId('evidence-open').first().scrollIntoViewIfNeeded()
      await page.getByTestId('evidence-open').first().click()
      await page.getByTestId('evidence-drawer').waitFor()
    })
    // Vergessene Einheit: nach 5 h ohne Tipp gesichert, mit Hinweis.
    await snap('ForgottenNotice und DataLoadNotice', 'vergessene-einheit', async () => {
      const H = 3600_000
      await page.evaluate((h) => localStorage.setItem('kydon.workout.active.v1', JSON.stringify({ v: 1, kind: 'plan', title: 'Rad lang', path: '/plan/heute?s=x&d=2026-10-28', pausedMs: 0, pausedAt: null, restEnd: null, data: null, startedAt: Date.now() - 5 * h - 60_000, lastActiveAt: Date.now() - 5 * h - 60_000, plannedMin: 240 })), H)
      await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
      await page.getByTestId('forgotten-notice').waitFor()
    })
    // Ein kaputter Tagebucheintrag im Bestand: er fällt weg, der Hinweis sagt es.
    await snap('ForgottenNotice und DataLoadNotice', 'bestand-teilweise', async () => {
      await page.evaluate(() => {
        const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
        d.athletes[0].diary = [...d.athletes[0].diary, { id: 'kaputt', day: 'kein Datum' }]
        localStorage.setItem('kydon.data.v1', JSON.stringify(d))
      })
      await page.goto('/', { waitUntil: 'domcontentloaded' })
      await page.getByTestId('data-load-notice').waitFor()
      await page.getByTestId('data-load-notice').scrollIntoViewIfNeeded()
    })
    await openDemo(page)
    await theme(page, t)
    await snap('BillingProvider, Gate und CoachPlanPanel', 'plan-pruefung', async () => {
      await page.goto('/plan/pruefung', { waitUntil: 'domcontentloaded' })
      await settle(page)
    })

    // Trainer mit drei Athleten: Testtag anlegen und öffnen.
    await openGuest(page)
    await theme(page, t)
    await snap('Trainer-Testtag', 'testtag-detail', async () => {
      await page.goto('/profil', { waitUntil: 'domcontentloaded' })
      await page.getByRole('radio', { name: 'Trainer' }).click()
      await page.getByRole('textbox', { name: /^Name von/ }).first().fill('Athlet A')
      for (const name of ['Athlet B', 'Athlet C']) {
        await page.getByRole('button', { name: 'Athlet hinzufügen' }).first().click()
        await page.getByRole('textbox', { name: /^Name von/ }).last().fill(name)
      }
      await page.goto('/trainer/testtag', { waitUntil: 'domcontentloaded' })
      await page.getByRole('button', { name: 'Testtag anlegen' }).click()
      await page.getByLabel('Bezeichnung').fill('Vereinstest')
      await page.getByLabel('Batterie').selectOption({ label: 'Allgemeine Fitness' })
      await page.getByRole('button', { name: 'Anlegen', exact: true }).click()
      await page.getByRole('link', { name: 'Öffnen' }).first().click()
      await page.getByRole('heading', { name: 'Vereinstest' }).waitFor()
      await settle(page)
    })

    // Admin: Auswertung mit Rundnachricht (Antworten des Dienstes nachgestellt).
    const page2 = await page.context().newPage()
    await page2.setViewportSize({ width: 390, height: 844 })
    await stubAuth(page2)
    const rpc: Record<string, unknown> = {
      is_analytics_admin: true,
      push_my_athletes: [],
      analytics_summary: { total_events: 0, unique_people: 0, signed_in_people: 0, sessions: 0 },
      analytics_top_events: [],
      analytics_pages: [],
      analytics_retention: null,
      analytics_event_names: [],
      analytics_event_log: [],
      analytics_funnel: [],
    }
    for (const [name, value] of Object.entries(rpc)) {
      await page2.route(`**/rest/v1/rpc/${name}`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(value) }))
    }
    await page2.goto('/', { waitUntil: 'domcontentloaded' })
    await page2.emulateMedia({ colorScheme: t, reducedMotion: 'reduce' })
    await page2.evaluate((x) => {
      localStorage.setItem('kydon.theme', x)
      localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', refresh_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: '00000000-0000-4000-8000-000000000001', email: 'admin@example.org' } }))
    }, t)
    try {
      await page2.goto('/admin/analytics', { waitUntil: 'domcontentloaded' })
      await page2.getByTestId('admin-broadcast').waitFor()
      await page2.getByTestId('admin-broadcast').scrollIntoViewIfNeeded()
      await page2.waitForTimeout(500)
      await page2.screenshot({ path: `${dir}/admin-rundnachricht.png`, scale: 'css' })
      rows.push({ group: 'AdminBar und AdminBroadcast', name: 'admin-rundnachricht', theme: t, ok: true, note: page2.url() })
    } catch (e) {
      rows.push({ group: 'AdminBar und AdminBroadcast', name: 'admin-rundnachricht', theme: t, ok: false, note: `${page2.url()} ${String(e).slice(0, 120)}` })
    }
    await page2.close()

    writeFileSync(`${dir}/zusatz.json`, JSON.stringify(rows, null, 1))
  })
}

/** Überlauf je Sprache (390 px) und auf Deutsch bei 360 px; Bild nur bei Überlauf. */
for (const [lang, width] of [['en', 390], ['fr', 390], ['es', 390], ['nl', 390], ['da', 390], ['sv', 390], ['nb', 390], ['de', 360]] as const) {
  test(`Überlauf · ${lang} · ${width}`, async ({ page }) => {
    test.setTimeout(600_000)
    page.setDefaultTimeout(8_000)
    await page.setViewportSize({ width, height: width === 360 ? 800 : 844 })
    await openDemo(page)
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
    await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
    const dir = `${OUT}/sprache-${lang}-${width}`
    mkdirSync(dir, { recursive: true })
    const rows: { route: string; landed: string; overflow: number; wide: string }[] = []
    for (const p of STATIC) {
      try {
        await page.goto(p, { waitUntil: 'domcontentloaded' })
        await settle(page)
        const o = await overflow(page)
        const landed = await page.evaluate(() => location.pathname)
        rows.push({ route: p, landed, ...o })
        if (o.overflow > 0 || o.wide) await page.screenshot({ path: `${dir}/${p.replace(/\//g, '_') || '_start'}.png`, scale: 'css' })
      } catch (e) {
        rows.push({ route: p, landed: 'Fehler', overflow: -1, wide: String(e).slice(0, 120) })
      }
    }
    writeFileSync(`${dir}/ueberlauf.json`, JSON.stringify(rows, null, 1))
  })
}
