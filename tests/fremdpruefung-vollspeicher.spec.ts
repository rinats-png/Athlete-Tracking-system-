import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { FakeServer, TRAINER, USER, blankStore, device, filledStore, syncRun, workout } from './syncServer'

/**
 * Fremdprüfung (docs/sprint/FREMDPRUEFUNG-P0.md) des Zusammenspiels von vollem Gerätespeicher,
 * Kontowechsel, zweitem Fenster und neuer Fassung (`backup.ts`, `AppDataProvider.tsx`).
 * Ist der localStorage voll, steht die letzte Eingabe nur noch in der Zweitschrift. Nur synthetische Daten.
 *
 * M5 und M6 brauchen einen zweiten Bau mit einer um eins höheren Bestandsfassung: KYDON_NAECHSTE=<ordner>.
 */
const NAECHSTE = process.env.KYDON_NAECHSTE
const gewicht = (p: Page) => p.getByLabel('Gewicht', { exact: true })
const schlaf = (p: Page) => p.getByLabel('Schlaf', { exact: true })
const trage = async (feld: ReturnType<typeof gewicht>, wert: string) => { await feld.fill(wert); await feld.blur() }

/** In der Seite: den localStorage auffüllen, bis kein Zeichen mehr passt. */
const auffuellen = (page: Page) => page.evaluate(() => {
  let text = localStorage.getItem('r11.filler') ?? ''
  for (let schritt = 1 << 22; schritt >= 1; schritt = Math.floor(schritt / 2)) for (;;) {
    try { localStorage.setItem('r11.filler', text + 'x'.repeat(schritt)); text += 'x'.repeat(schritt) } catch { break }
  }
})
const platz = (page: Page) => page.evaluate(() => localStorage.removeItem('r11.filler'))
/** Alle Ablagen in IndexedDB, je Schlüssel. */
const ablagen = (page: Page): Promise<Record<string, string>> => page.evaluate(() => new Promise((resolve) => {
  const open = indexedDB.open('kydon')
  open.onsuccess = () => {
    const out: Record<string, string> = {}
    const c = open.result.transaction('snapshots').objectStore('snapshots').openCursor()
    c.onsuccess = () => { if (!c.result) { open.result.close(); return resolve(out) } out[String(c.result.key)] = JSON.stringify(c.result.value); c.result.continue() }
  }
}))
const zweitschrift = async (page: Page) => (await ablagen(page)).current ?? ''
const lokal = (page: Page) => page.evaluate(() => localStorage.getItem('kydon.data.v1') ?? '')
const besitzer = (text: string) => { try { return (JSON.parse(text) as { ownership?: { user: string } }).ownership?.user ?? null } catch { return null } }

async function abmelden(page: Page) {
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click({ timeout: 20_000 })
  await expect(page.getByLabel('E-Mail')).toBeVisible({ timeout: 20_000 })
}
async function anmelden(page: Page) {
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 15_000 })
  await page.getByLabel('E-Mail').fill('pruef@baseline.test')
  await page.getByLabel('Passwort').fill('einLangesPasswort')
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.auth') != null), { timeout: 20_000 }).toBe(true)
  await page.waitForTimeout(800)
}
async function konto(server: FakeServer, context: BrowserContext, user: string) {
  await context.unroute('**/*.supabase.co/**')
  await server.attach(context, user)
}
/** A hat abgeglichen; dann ist das Netz weg und der Speicher voll, und A trägt 77,75 ein. */
async function volles(browser: Parameters<typeof device>[0], ohneWorker = false) {
  const server = new FakeServer()
  server.pools = { [USER]: USER, [TRAINER]: TRAINER }
  const store = filledStore()
  store.athletes[0].name = 'Ada'
  const { page, context } = await device(browser, server, store)
  // Der Worker lieferte dem zweiten Fenster sonst wieder den ersten Bau.
  if (ohneWorker) await context.addInitScript(() => { navigator.serviceWorker.register = () => Promise.reject(new Error('aus')) })
  await syncRun(page, '/tagebuch')
  await expect(gewicht(page)).toBeVisible()
  await page.waitForTimeout(2_000)
  await context.route('**/rest/v1/**', (r) => r.abort())
  return { server, page, context }
}
const eintragen = async (page: Page) => {
  await auffuellen(page)
  await trage(gewicht(page), '77.75')
  await expect.poll(() => zweitschrift(page), { timeout: 10_000 }).toContain('77.75')
  expect(await lokal(page)).not.toContain('77.75')
}
test.beforeEach(() => { test.setTimeout(150_000) })

test('M1 Speicher voll, A trägt ein und meldet sich ab; B meldet sich an und schaut sich um; A kommt zurück: die Eingabe ist noch da', async ({ browser }) => {
  const { server, page, context } = await volles(browser)
  await eintragen(page)
  await abmelden(page)
  await konto(server, context, TRAINER)
  await context.route('**/rest/v1/**', (r) => r.abort())
  await anmelden(page)
  await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('foreign-store')).toBeVisible()
  await page.waitForTimeout(3_000)
  const z = await zweitschrift(page)
  console.log(`M1 unter B: Zweitschrift 77.75 ${z.includes('77.75')}, gehört A ${besitzer(z) === USER}; localStorage ${(await lokal(page)).includes('77.75')}`)
  await abmelden(page)
  await konto(server, context, USER)
  await anmelden(page)
  await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  await expect(gewicht(page)).toHaveValue('77,75', { timeout: 20_000 })
  await platz(page)
  await syncRun(page, '/tagebuch')
  await expect(gewicht(page)).toHaveValue('77,75', { timeout: 20_000 })
})

test('M2 Speicher voll, A trägt ein; B beginnt den eigenen Bestand: die Eingabe von A bleibt gesichert oder B wird aufgehalten, und bei B steht sie nie', async ({ browser }) => {
  const { server, page, context } = await volles(browser)
  await eintragen(page)
  await abmelden(page)
  await konto(server, context, TRAINER)
  await anmelden(page)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('foreign-begin').click()
  await page.waitForTimeout(6_000)
  const alle = await ablagen(page)
  const wo = Object.entries(alle).filter(([, v]) => v.includes('77.75')).map(([k]) => k.replace(/:.*/, ''))
  const l = await lokal(page)
  const text = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ')
  console.log(`M2 77.75 liegt in ${JSON.stringify(wo)}; localStorage von A ${l.includes('Ada')}; laufende Zweitschrift gehört ${besitzer(alle.current ?? '') === USER ? 'A' : 'B/niemand'}; Liste ${await page.evaluate(() => localStorage.getItem('kydon.unsent.v1'))}; «${text.slice(0, 160)}»`)
  expect(wo.length, 'die Eingabe von A liegt noch irgendwo').toBeGreaterThan(0)
  expect(server.documents.filter((d) => JSON.stringify(d).includes('Ada') && (d as { pool_id?: string }).pool_id === TRAINER)).toEqual([])
  if (!l.includes('Ada')) expect(besitzer(alle.current ?? '') === USER, 'die laufende Zweitschrift gehört nicht A').toBe(false)
})

test('M3 Speicher voll, zwei Fenster: in einem meldet sich B an; das andere zeigt noch A: keines schreibt dem anderen etwas in die Zweitschrift', async ({ browser }) => {
  const { server, page, context } = await volles(browser)
  const zwei = await context.newPage()
  await zwei.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  await expect(gewicht(zwei)).toBeVisible()
  await zwei.waitForTimeout(1_000)
  await eintragen(page)
  await expect(gewicht(zwei)).toHaveValue('77,75', { timeout: 10_000 })
  // `zwei` behält eine zurückgehaltene Eingabe von A und wird dann vom Kontowechsel überholt.
  await trage(schlaf(zwei), '6.35')
  await expect.poll(() => zweitschrift(page), { timeout: 10_000 }).toContain('6.35')
  await abmelden(page)
  await konto(server, context, TRAINER)
  await context.route('**/rest/v1/**', (r) => r.abort())
  await anmelden(page)
  await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('foreign-store')).toBeVisible()
  await trage(schlaf(page), '4.15').catch(() => undefined)
  await page.waitForTimeout(3_000)
  const alle = await ablagen(page)
  console.log(`M3 Zweitschrift 77.75 ${alle.current.includes('77.75')}, 6.35 ${alle.current.includes('6.35')}, 4.15 ${alle.current.includes('4.15')}, gehört A ${besitzer(alle.current) === USER}; Ablagen ${Object.keys(alle).map((k) => k.replace(/:.*/, ''))}`)
  expect([alle.current.includes('77.75'), alle.current.includes('6.35'), alle.current.includes('4.15'), besitzer(alle.current)]).toEqual([true, true, false, USER])
  await abmelden(page)
  await konto(server, context, USER)
  await anmelden(page)
  await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  await expect(gewicht(page)).toHaveValue('77,75', { timeout: 20_000 })
  await expect(schlaf(page)).toHaveValue('6,35')
})

test('M4 Speicher voll: A trägt ein, die Anmeldung läuft ab und A meldet sich neu an; danach gleicht das Gerät ab: die Eingabe kommt an', async ({ browser }) => {
  const { server, page, context } = await volles(browser)
  await eintragen(page)
  await page.evaluate(() => localStorage.removeItem('kydon.auth'))
  await auffuellen(page)
  await page.reload()
  await page.waitForTimeout(2_000)
  await platz(page)
  await page.evaluate((s) => localStorage.setItem('kydon.auth', s), JSON.stringify((await import('./helpers')).stubSession(undefined, USER)))
  await konto(server, context, USER)
  await context.unroute('**/rest/v1/**')
  await syncRun(page, '/tagebuch')
  await expect(gewicht(page)).toHaveValue('77,75', { timeout: 20_000 })
  await expect.poll(() => JSON.stringify([server.documents, server.series]).includes('77.75'), { timeout: 20_000 }).toBe(true)
})

test('M7 Speicher voll: B hat den eigenen Bestand begonnen und trägt ein, daneben steht noch das verdeckte Fenster von A: es übernimmt nichts und überschreibt nichts', async ({ browser }) => {
  const { server, page, context } = await volles(browser)
  const zwei = await context.newPage()
  await zwei.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  await expect(gewicht(zwei)).toBeVisible()
  await zwei.waitForTimeout(1_000)
  await eintragen(page)
  await abmelden(page)
  await konto(server, context, TRAINER)
  await context.route('**/rest/v1/**', (r) => r.abort())
  await anmelden(page)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('foreign-begin').click()
  await expect.poll(() => lokal(page), { timeout: 15_000 }).not.toContain('Ada')
  await page.waitForTimeout(1_500)
  // Das Einrichten von B ist hier nicht die Frage.
  const mein = blankStore()
  mein.athletes[0].name = 'Tomke'
  await page.evaluate((d) => { localStorage.setItem('kydon.data.v1', d); localStorage.setItem('kydon.mode', 'own') }, JSON.stringify(mein))
  await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  await expect(gewicht(page)).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1_500)
  await auffuellen(page)
  await trage(gewicht(page), '91.75')
  await expect.poll(() => zweitschrift(page), { timeout: 10_000 }).toContain('91.75')
  await zwei.waitForTimeout(1_500)
  const imAlten = await gewicht(zwei).inputValue().catch(() => 'weg')
  await zwei.close({ runBeforeUnload: true })
  await page.waitForTimeout(1_500)
  const z = await zweitschrift(page)
  console.log(`M7 im Fenster von A «${imAlten}»; Zweitschrift 91.75 ${z.includes('91.75')}, Ada ${z.includes('Ada')}, gehört B ${besitzer(z) === TRAINER}`)
  expect(imAlten).not.toBe('91,75')
  await page.reload()
  await expect(gewicht(page)).toHaveValue('91,75', { timeout: 20_000 })
})

test('M8 Speicher voll, beim Neustart ist das Netz da und ein anderes Gerät hat Neues: beides steht danach da und die Eingabe kommt im Konto an', async ({ browser }) => {
  const { server, page, context } = await volles(browser)
  const dort = filledStore()
  dort.athletes[0].workouts.push(workout('w-neu', 'Neu von dort'))
  await eintragen(page)
  const { page: anderes } = await device(browser, server, dort)
  await syncRun(anderes, '/tagebuch')
  await expect.poll(() => JSON.stringify([server.documents, server.series]).includes('w-neu'), { timeout: 30_000 }).toBe(true)
  await context.unroute('**/rest/v1/**')
  await page.reload()
  await page.waitForTimeout(12_000)
  console.log(`M8 Gewicht ${await gewicht(page).inputValue()}, Neues von dort in der Zweitschrift ${(await zweitschrift(page)).includes('w-neu')}; Server 77.75 ${JSON.stringify([server.documents, server.series]).includes('77.75')}; Hinweis ${await page.locator('[data-testid="sync-attention"]').getAttribute('data-kind', { timeout: 1_000 }).catch(() => null)}`)
  await expect(gewicht(page)).toHaveValue('77,75')
  await platz(page)
  await syncRun(page, '/tagebuch')
  await expect(gewicht(page)).toHaveValue('77,75', { timeout: 20_000 })
  expect(await lokal(page)).toContain('w-neu')
  await expect.poll(() => JSON.stringify([server.documents, server.series]).includes('77.75'), { timeout: 20_000 }).toBe(true)
})

/** Ein Fenster mit dem nächsten Bau (Bestandsfassung +1), im selben Browser und unter derselben Adresse. */
async function neueFassung(context: BrowserContext, pfad: string) {
  const p = await context.newPage()
  await p.route((u) => u.port === new URL(page0(context).url()).port && !u.pathname.startsWith('/rest'), async (route) => {
    const u = new URL(route.request().url())
    const f = path.join(NAECHSTE!, u.pathname)
    const datei = u.pathname !== '/' && path.extname(f) && existsSync(f) ? f : path.join(NAECHSTE!, 'index.html')
    const art = ({ '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.json': 'application/json' } as Record<string, string>)[path.extname(datei)] ?? 'application/octet-stream'
    await route.fulfill({ body: readFileSync(datei), contentType: art })
  })
  await p.goto(pfad, { waitUntil: 'domcontentloaded' })
  return p
}
const page0 = (c: BrowserContext) => c.pages()[0]
const fassung = async (page: Page) => (JSON.parse(await zweitschrift(page)) as { data: { version: number } }).data.version

for (const danach of ['bleibt voll', 'wieder Platz'] as const)
  test(`M5 Speicher voll, im anderen Fenster läuft die neue Fassung und trägt ein; das alte Fenster trägt danach ein (${danach}): die Eingabe der neuen Fassung bleibt`, async ({ browser }) => {
    test.skip(!NAECHSTE, 'braucht KYDON_NAECHSTE')
    const { page, context } = await volles(browser, true)
    const alt = JSON.parse(await lokal(page)).version as number
    await auffuellen(page)
    const neu = await neueFassung(context, '/tagebuch')
    await expect(gewicht(neu)).toBeVisible({ timeout: 20_000 })
    await neu.waitForTimeout(1_500)
    await trage(gewicht(neu), '88.25')
    await expect.poll(() => zweitschrift(neu), { timeout: 10_000 }).toContain('88.25')
    expect(await fassung(neu), 'der zweite Bau läuft').toBe(alt + 1)
    const vorher = `localStorage Fassung +${JSON.parse(await lokal(neu)).version - alt}, Zweitschrift +${(await fassung(neu)) - alt}`
    await page.waitForTimeout(1_000)
    const hinweis = await page.getByTestId('outdated-window').count()
    if (danach === 'wieder Platz') await platz(page)
    await page.bringToFront()
    await trage(schlaf(page), '6.35')
    await page.waitForTimeout(3_000)
    const z = await zweitschrift(neu)
    console.log(`M5 ${danach}: ${vorher}; Hinweis im alten Fenster ${hinweis}; danach 88.25 in Zweitschrift ${z.includes('88.25')}, im localStorage ${(await lokal(neu)).includes('88.25')}, im neuen Fenster ${await gewicht(neu).inputValue()}; Zweitschrift Fassung +${(await fassung(neu)) - alt}`)
    await neu.reload()
    await expect(gewicht(neu)).toHaveValue('88,25', { timeout: 15_000 })
  })

test('M6 Speicher voll, die neue Fassung hat eingetragen und ist zu; das alte Fenster wird neu geladen und trägt ein: die Eingabe der neuen Fassung bleibt', async ({ browser }) => {
  test.skip(!NAECHSTE, 'braucht KYDON_NAECHSTE')
  const { page, context } = await volles(browser, true)
  await auffuellen(page)
  const neu = await neueFassung(context, '/tagebuch')
  await expect(gewicht(neu)).toBeVisible({ timeout: 20_000 })
  await neu.waitForTimeout(1_500)
  await trage(gewicht(neu), '88.25')
  await expect.poll(() => zweitschrift(neu), { timeout: 10_000 }).toContain('88.25')
  expect(await fassung(neu), 'der zweite Bau läuft').toBe(JSON.parse(await lokal(page)).version + 1)
  await page.reload()
  await expect(gewicht(page)).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1_500)
  const hinweis = [await page.getByTestId('outdated-window').count(), await page.getByTestId('newer-version-notice').count(), await gewicht(page).inputValue()]
  await trage(schlaf(page), '6.35')
  await page.waitForTimeout(3_000)
  console.log(`M6 Hinweise/Gewicht alt ${JSON.stringify(hinweis)}; 88.25 in Zweitschrift ${(await zweitschrift(neu)).includes('88.25')}`)
  await neu.reload()
  await expect(gewicht(neu)).toHaveValue('88,25', { timeout: 15_000 })
})

test('M9 Speicher bis aufs letzte Zeichen voll, abgemeldet: die Anmeldung gelingt oder sagt, woran es liegt', async ({ browser }) => {
  const { server, page, context } = await volles(browser)
  await eintragen(page)
  await abmelden(page)
  await auffuellen(page)
  await konto(server, context, USER)
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 15_000 })
  await page.getByLabel('E-Mail').fill('pruef@baseline.test')
  await page.getByLabel('Passwort').fill('einLangesPasswort')
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await page.waitForTimeout(8_000)
  const drin = await page.evaluate(() => localStorage.getItem('kydon.auth') != null)
  const text = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ')
  console.log(`M9 angemeldet ${drin}; «${text.slice(330, 1500)}»`)
  expect(drin || /Gerätespeicher|Speicher ist voll/.test(text)).toBe(true)
  expect((await zweitschrift(page)).includes('77.75'), 'die Eingabe liegt noch da').toBe(true)
})
