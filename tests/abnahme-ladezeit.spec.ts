import { expect, test, type Page } from '@playwright/test'
import { openDemo, openGuest } from './helpers'
import { netz } from './ohneNetz'

/**
 * Unabhängig: Was zeigt die App, solange der Zusatzteil des Wörterbuchs fehlt?
 * Geprüft auf cloud/s-training-ladezeit (45e990c4); ohne diese Änderung sind die
 * Fälle «ohne Zusatzteil» und «Vorrat» rot.
 */
type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
const SPRACHEN = ['de', 'en', 'es', 'fr', 'da', 'nb', 'nl', 'sv']
const roh = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const t = [document.body.innerText, ...[...document.querySelectorAll('[aria-label],[title],[placeholder],img[alt]')].flatMap((e) => ['aria-label', 'title', 'placeholder', 'alt'].map((a) => e.getAttribute(a) ?? ''))].join('\n')
    return [...new Set(t.match(/\b[a-z][a-zA-Z]+(?:\.[a-zA-Z_0-9]+)+\b/g) ?? [])].filter((x) => !/^(www|kydon)\.|\.(de|com|csv|json|ch|org|ts|test)$/.test(x))
  })
for (const [name, start] of [['leer', openGuest], ['Demo', openDemo]] as const)
  for (const l of name === 'leer' ? SPRACHEN : ['de', 'sv'])
    test.describe(() => {
      test.use({ serviceWorkers: 'block' })
      test(`${name}, ${l}: Start und Diagnostik zeigen ohne Zusatzteil keine Schlüsselnamen`, async ({ page }) => {
        await start(page)
        await page.evaluate((x) => localStorage.setItem('kydon.locale', x), l)
        let offen = 0
        await page.route(/\/assets\/\w\w\.extra-[^/]*\.js$/, () => { offen++ })
        for (const pfad of ['/', '/diagnostik']) {
          await page.goto(pfad, { waitUntil: 'domcontentloaded' })
          await expect(page.locator('main h1').first()).toBeVisible()
          await page.waitForTimeout(5000)
          await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)))
          expect.soft(await roh(page), pfad).toEqual([])
        }
        expect(offen).toBeGreaterThan(0)
      })
    })

/** Sammelt alle 40 ms Schlüsselnamen, auch wenn sie nur kurz aufblitzen. */
async function lauschen(page: Page) {
  await page.addInitScript(() => {
    const w = window as Any
    w.__roh = []
    setInterval(() => {
      const t = [document.body?.innerText ?? '', ...[...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label') ?? '')].join('\n')
      for (const m of t.match(/\b[a-z][a-zA-Z]+(?:\.[a-zA-Z_0-9]+)+\b/g) ?? []) if (!w.__roh.includes(m)) w.__roh.push(m)
    }, 40)
  })
}
const gesammelt = (page: Page): Promise<string[]> => page.evaluate(() => (window as Any).__roh.filter((x: string) => !/^(www|kydon)\.|\.(de|com|csv|json|ch|org|ts|test)$/.test(x)))
const sprache = (page: Page, l: string) => page.evaluate((x) => localStorage.setItem('kydon.locale', x), l)
const trainer = (page: Page) =>
  page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    s.role = 'coach'
    Object.assign(s.athletes[0], { name: 'Erste Person', isSelf: false })
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    const acc = JSON.parse(localStorage.getItem('kydon.account.v1')!)
    localStorage.setItem('kydon.account.v1', JSON.stringify({ ...acc, role: 'coach' }))
  })

for (const rolle of ['Athlet', 'Trainer'] as const)
  for (const l of ['de', 'fr'])
    test.describe(() => {
      test.use({ serviceWorkers: 'block' })
      test(`Langsames Netz, ${rolle}, ${l}: Start und jedes Ziel der Leiste ohne aufblitzende Schlüssel`, async ({ page }) => {
        await openGuest(page)
        if (rolle === 'Trainer') await trainer(page)
        await sprache(page, l)
        await lauschen(page)
        await page.route(/\/assets\/\w\w(\.extra)?-[^/]*\.js$/, async (r) => { await new Promise((f) => setTimeout(f, r.request().url().includes('extra') ? 2500 : 300)); await r.continue() })
        await page.goto('/', { waitUntil: 'domcontentloaded' })
        // Telefon und Tablet: Leiste unten. Ab 1024 px: dieselben Ziele in der Kopfzeile.
        const breit = (page.viewportSize()?.width ?? 0) >= 1024
        const leiste = (breit ? page.locator('header nav') : page.locator('nav').last()).getByRole('button')
        await expect(leiste.first()).toBeVisible()
        const n = await leiste.count()
        expect(n).toBeGreaterThan(3)
        for (let i = 1; i < n; i++) { await leiste.nth(i).click(); await page.waitForTimeout(i === 1 ? 3500 : 700) }
        expect(await gesammelt(page)).toEqual([])
        await expect(page.locator('html')).toHaveAttribute('lang', l)
      })
    })

for (const rolle of ['Athlet', 'Trainer'] as const)
  test(`Ohne Netz nach dem ersten Besuch, ${rolle}: alle Sprachen, Start, Diagnostik, Plan, Mehr`, async ({ page, context }) => {
    test.setTimeout(120_000)
    await openGuest(page)
    if (rolle === 'Trainer') await trainer(page)
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await lauschen(page)
    await netz(context, false)
    const titel = new Set<string>()
    for (const l of SPRACHEN) {
      await sprache(page, l)
      for (const pfad of ['/', '/diagnostik', '/plan', '/mehr']) {
        await page.goto(pfad, { waitUntil: 'domcontentloaded' })
        await expect(page.locator('main h1').first()).toBeVisible()
        await page.waitForTimeout(500)
        expect.soft(await gesammelt(page), `${l} ${pfad}`).toEqual([])
        if (pfad === '/diagnostik') titel.add((await page.locator('main').innerText()).slice(0, 400))
      }
    }
    expect(titel.size).toBe(SPRACHEN.length)
  })

test.describe(() => {
  test.use({ serviceWorkers: 'block' })
  test('Vorrat scheitert einmal: das Ziel lädt beim Antippen trotzdem', async ({ page }) => {
    await openGuest(page)
    await lauschen(page)
    let zu = true
    await page.route(/\/assets\/(PerformanceScreen|PlanHubScreen|de\.extra)-[^/]*\.js$/, (r) => (zu ? r.abort() : r.continue()))
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main h1').first()).toBeVisible()
    await page.waitForTimeout(5000)
    zu = false
    const leiste = page.locator('nav').last().getByRole('button')
    const n = await leiste.count()
    for (let i = 1; i < n; i++) { await leiste.nth(i).click(); await page.waitForTimeout(900); await expect(page.locator('main h1').first()).toBeVisible() }
    expect(await gesammelt(page)).toEqual([])
  })
})

test.describe(() => {
  test.use({ serviceWorkers: 'block' })
  test('Sprachwechsel bei langsamem Netz: keine Schlüssel, am Ende ganz in der neuen Sprache', async ({ page }) => {
    test.setTimeout(90_000)
    await openGuest(page)
    await lauschen(page)
    // Hauptteil, Ausweichsprache und Zusatzteil kommen in wechselnder Reihenfolge.
    let k = 0
    await page.route(/\/assets\/\w\w(\.extra)?-[^/]*\.js$/, async (r) => { await new Promise((f) => setTimeout(f, [1500, 200, 900][k++ % 3])); await r.continue() })
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    for (const l of ['sv', 'en', 'nb', 'fr', 'de', 'es']) {
      const wahl = page.locator('main select').filter({ has: page.locator('option[value="sv"]') }).first()
      await wahl.selectOption(l)
      await page.waitForTimeout(3500)
      await expect(page.locator('html')).toHaveAttribute('lang', l)
    }
    expect(await gesammelt(page)).toEqual([])
    const spaet = await page.locator('main').innerText()
    await page.reload({ waitUntil: 'domcontentloaded' })
    // Bis zu fünf Dateien nacheinander, je nach Reihenfolge knapp unter oder über 4,5 s: warten, bis etwas dasteht.
    await expect.poll(async () => (await page.locator('main').innerText().catch(() => '')).length, { timeout: 15_000 }).toBeGreaterThan(0)
    await page.waitForTimeout(1000)
    expect((await page.locator('main').innerText()).split('\n')).toEqual(spaet.split('\n'))
  })
})

test.describe('vorab.js', () => {
  test.use({ serviceWorkers: 'block' })
  for (const l of ['de', 'fr'])
    test(`fehlt oder nennt es veraltete Dateien, startet die App trotzdem, ${l}`, async ({ page }) => {
      await openGuest(page)
      await sprache(page, l)
      await lauschen(page)
      for (const art of ['fehlt', 'veraltet']) {
        await page.route('**/vorab.js', (r) => art === 'fehlt' ? r.fulfill({ status: 404, body: '' })
          : r.fulfill({ contentType: 'text/javascript', body: "for (const f of ['fr-alt.js','en-alt.js','CoachToday-alt.js']) { const e = document.createElement('link'); e.rel = 'modulepreload'; e.href = '/assets/' + f; document.head.appendChild(e) }" }))
        await page.goto('/', { waitUntil: 'domcontentloaded' })
        await expect(page.locator('main h1').first()).toBeVisible()
        await expect(page.locator('html')).toHaveAttribute('lang', l)
        await page.unroute('**/vorab.js')
      }
      expect(await gesammelt(page)).toEqual([])
    })
  test('bricht das vorgezogene Laden einer Sprachdatei ab, kommt die Sprache trotzdem', async ({ page }) => {
    await openGuest(page)
    await sprache(page, 'fr')
    let n = 0
    await page.route(/\/assets\/fr-[^/]*\.js$/, (r) => (n++ === 0 ? r.abort() : r.continue()))
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main h1').first()).toHaveText(/^(Bonjour|Bonne journée|Bonsoir)/)
  })
  for (const ms of [300, 2_000])
  test(`ist der erste Abruf der Sprachdatei noch unterwegs, wenn die App sie braucht, und bricht nach ${ms} ms ab, kommt die Sprache trotzdem`, async ({ page }) => {
    await openGuest(page)
    await sprache(page, 'fr')
    const gesehen = new Set<string>()
    await page.route(/\/assets\/fr-[^/]*\.js$/, async (r) => {
      if (gesehen.has(r.request().url())) return r.continue()
      gesehen.add(r.request().url())
      await new Promise((f) => setTimeout(f, ms))
      await r.abort()
    })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main h1').first()).toHaveText(/^(Bonjour|Bonne journée|Bonsoir)/, { timeout: 10_000 })
    expect(gesehen.size).toBeGreaterThan(0)
  })
  test('reisst auf einem ausgelasteten Gerät das Wörterbuch ab, kommt die Sprache trotzdem gleich', async ({ page }) => {
    // Dort läuft die App vor `vorab.js`: ihr eigener Abruf ist der erste. Und der Zusatzteil lässt
    // auf sich warten, dessen Ankunft sonst nebenbei einen neuen Versuch anstösst.
    await openGuest(page)
    await page.route(/\/assets\/fr\.extra-[^/]*\.js$/, () => {})
    await sprache(page, 'fr')
    await page.route('**/vorab.js', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }))
    let abgerissen = 0
    await page.route(/\/assets\/fr-[^/]*\.js$/, async (r) => {
      const antwort = await r.fetch()
      if (abgerissen > 0 || !(await antwort.text()).includes('Aperçu')) return r.fulfill({ response: antwort })
      abgerissen++
      // Der erste Versuch läuft noch, wenn die Inhalte ankommen: sie stossen ebenfalls keinen neuen an.
      await new Promise((f) => setTimeout(f, 1500))
      await r.abort()
    })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main h1').first()).toBeVisible({ timeout: 10_000 })
    await expect(page.locator('main h1').first()).toHaveText(/^(Bonjour|Bonne journée|Bonsoir)/)
    expect(abgerissen).toBe(1)
  })
  test('antwortet vorab.js nicht, startet die App trotzdem', async ({ page }) => {
    await openGuest(page)
    await page.route('**/vorab.js', () => {})
    await page.goto('/', { waitUntil: 'commit' })
    await expect(page.locator('main h1').first()).toBeVisible({ timeout: 8000 })
  })
})

test('Die Lizenztexte öffnen sich auch mit laufendem Service Worker und ohne Netz, nicht die App', async ({ page, context }) => {
  await openGuest(page)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await netz(context, false)
  await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('body')).toContainText('MuscleMap')
  await expect(page.locator('#root')).toHaveCount(0)
  await netz(context, true)
})
