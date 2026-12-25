import { expect, test, type Browser, type Page, type Route } from '@playwright/test'
import { stubSession } from './helpers'
import { FakeServer, TRAINER, USER, device, filledStore, leaveAnyway, versperren } from './syncServer'

/**
 * Push am geteilten Gerät: die Anmeldung beim Browser endet mit dem Abmelden,
 * das nächste Konto liest keine Nachrichten des vorigen und kann Push selbst
 * einschalten. Kommt das erste zurück, wird es gefragt.
 *
 * Browser und Server sind nachgebildet: der Browser vergibt je Anmeldung eine
 * neue Adresse, der Server zeigt und ändert nur eigene Zeilen und lehnt eine
 * fremde Adresse ab (`push_subscriptions`: eigene Zeilen, `endpoint` eindeutig).
 */

test.beforeEach(() => { test.setTimeout(120_000) })

interface Row { user_id: string; endpoint: string }

class PushServer extends FakeServer {
  push: Row[] = []
  /** Kein Netz zu dieser Tabelle. */
  down = false
  tokens: string[] = []
  protected async handle(route: Route, user: string) {
    const req = route.request()
    const url = new URL(req.url())
    if (!url.pathname.endsWith('/push_subscriptions')) return super.handle(route, user)
    if (this.down) return route.abort('internetdisconnected')
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    const wanted = url.searchParams.get('endpoint')?.replace(/^eq\./, '')
    const mine = this.push.filter((r) => r.user_id === user && (!wanted || r.endpoint === wanted))
    if (req.method() === 'DELETE') {
      this.tokens.push(req.headers().authorization ?? '')
      this.push = this.push.filter((r) => !mine.includes(r))
      return json(200, [])
    }
    if (req.method() === 'POST') {
      const row = req.postDataJSON() as Row
      const there = this.push.find((r) => r.endpoint === row.endpoint)
      if (row.user_id !== user || (there && there.user_id !== user)) return json(403, { code: '42501', message: 'new row violates row-level security policy' })
      if (!there) this.push.push(row)
      return json(201, [])
    }
    return (req.headers().accept ?? '').includes('pgrst.object') ? (mine[0] ? json(200, mine[0]) : json(406, { code: 'PGRST116', details: 'The result contains 0 rows', message: 'no rows' })) : json(200, mine)
  }
}

/** Der Browser: Erlaubnis erteilt, höchstens eine Anmeldung, jede mit neuer Adresse. */
function browserPush(): void {
  const KEY = 'pruefung.push'
  type S = { now: string | null; n: number; slow?: number; stuck?: boolean }
  const read = () => JSON.parse(localStorage.getItem(KEY) ?? '{"now":null,"n":0}') as S
  const write = (p: Partial<S>) => localStorage.setItem(KEY, JSON.stringify({ ...read(), ...p }))
  const sub = (endpoint: string) => ({
    endpoint,
    toJSON: () => ({ endpoint, keys: { p256dh: 'p', auth: 'a' } }),
    unsubscribe: async () => {
      if (read().stuck) return new Promise<boolean>(() => undefined)
      const had = read().now === endpoint
      if (had) write({ now: null })
      return had
    },
  })
  let first = true
  const pushManager = {
    getSubscription: async () => {
      const { now, slow, stuck } = read()
      if (stuck) return new Promise(() => undefined)
      if (slow && first) {
        first = false
        await new Promise((r) => setTimeout(r, slow))
      }
      return now ? sub(now) : null
    },
    subscribe: async () => {
      const { now, n } = read()
      if (now) return sub(now)
      write({ now: `https://push.invalid/${n + 1}`, n: n + 1 })
      return sub(read().now!)
    },
  }
  const registration = { pushManager, update: async () => undefined, addEventListener: () => undefined }
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { getRegistration: async () => registration, getRegistrations: async () => [], ready: Promise.resolve(registration), register: async () => registration, addEventListener: () => undefined, removeEventListener: () => undefined, controller: null } })
  Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'granted' })
  Notification.requestPermission = async () => 'granted'
}

async function start(browser: Browser, as = USER, extra: Record<string, string> = {}, before?: string) {
  const server = new PushServer()
  server.pools = { [USER]: USER, [TRAINER]: TRAINER }
  const { page, context } = await device(browser, server, filledStore(), extra, as)
  await context.addInitScript(browserPush)
  // Das Gerät war schon angemeldet, bevor die Seite aufgeht.
  if (before) await context.addInitScript((now) => { if (!localStorage.getItem('pruefung.push')) localStorage.setItem('pruefung.push', JSON.stringify({ now, n: 0 })) }, before)
  return { server, page, context }
}
/** Liest im Fenster; lädt es gerade neu (nach dem Leeren und Löschen), dann im neu geladenen. */
async function lies<T>(page: Page, read: () => T): Promise<T> {
  try {
    return await page.evaluate(read)
  } catch (error) {
    if (!String(error).includes('Execution context was destroyed')) throw error
    await page.waitForLoadState('load')
    return page.evaluate(read)
  }
}
const inBrowser = (page: Page) => lies(page, () => (JSON.parse(localStorage.getItem('pruefung.push') ?? '{}') as { now?: string | null }).now ?? null)
const setBrowser = (page: Page, patch: Record<string, unknown>) => page.evaluate((p) => localStorage.setItem('pruefung.push', JSON.stringify({ ...JSON.parse(localStorage.getItem('pruefung.push') ?? '{"now":null,"n":0}'), ...p })), patch)
const marks = (page: Page) => lies(page, () => Object.keys(localStorage).filter((k) => k.startsWith('kydon.push')).sort())
const panel = (page: Page) => page.getByTestId('push-panel')
const offer = (page: Page) => page.getByTestId('push-offer')

async function enable(page: Page) {
  await page.goto('/verlauf/erinnerungen', { waitUntil: 'domcontentloaded' })
  await panel(page).getByRole('button', { name: 'Push einschalten' }).click()
  await expect(panel(page)).toContainText('Push ist auf diesem Gerät eingeschaltet.')
}
async function signOut(page: Page, button = 'Abmelden') {
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: button, exact: true }).click()
}
const signedOut = leaveAnyway
async function signIn(page: Page, server: PushServer, as: string) {
  await page.context().unroute('**/*.supabase.co/**')
  await server.attach(page.context(), as)
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 15_000 })
  await page.getByLabel('E-Mail').fill('pruef@baseline.test')
  await page.getByLabel('Passwort').fill('einLangesPasswort')
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.auth') != null), { timeout: 20_000 }).toBe(true)
  await page.waitForTimeout(500)
}

test('abgemeldet: der Browser ist ab-, die Adresse am Server gelöscht, und das zweite Konto schaltet Push selbst ein', async ({ browser }) => {
  const { server, page } = await start(browser)
  await enable(page)
  expect(server.push).toEqual([expect.objectContaining({ user_id: USER, endpoint: 'https://push.invalid/1' })])
  // Der Bestand des ersten bleibt im Weg: so ist das zweite ohne eigene Einrichtung in der App.
  await versperren(page)
  await signOut(page)
  await signedOut(page)
  await expect.poll(() => inBrowser(page)).toBeNull()
  await expect.poll(() => server.push).toEqual([])
  expect(server.tokens[0]).toMatch(/^Bearer .+/)
  await signIn(page, server, TRAINER)
  // Dem zweiten wird nichts angeboten: es hatte hier nie Push.
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('foreign-begin')).toBeVisible()
  await expect(offer(page)).toHaveCount(0)
  await enable(page)
  expect(server.push).toEqual([expect.objectContaining({ user_id: TRAINER, endpoint: 'https://push.invalid/2' })])
})

test('ohne Netz abgemeldet: am Gerät ist Push aus; kommt das Konto wieder, geht die alte Adresse, und Push wird angeboten', async ({ browser }) => {
  const { server, page } = await start(browser)
  await enable(page)
  server.down = true
  await signOut(page)
  await signedOut(page)
  await expect.poll(() => inBrowser(page)).toBeNull()
  expect(server.push).toHaveLength(1)
  server.down = false
  await signIn(page, server, USER)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => server.push).toEqual([])
  expect(await inBrowser(page)).toBeNull()
  await expect(offer(page)).toBeVisible()
  await offer(page).getByRole('button', { name: 'Push einschalten' }).click()
  await expect(offer(page)).toHaveCount(0)
  expect(server.push).toEqual([expect.objectContaining({ user_id: USER, endpoint: 'https://push.invalid/2' })])
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1_500)
  await expect(offer(page)).toHaveCount(0)
  expect(server.push).toHaveLength(1)
})

test('«Nicht jetzt»: das Angebot kommt nicht wieder, und Push bleibt aus', async ({ browser }) => {
  const { server, page } = await start(browser)
  await enable(page)
  await signOut(page)
  await signedOut(page)
  await signIn(page, server, USER)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await offer(page).getByRole('button', { name: 'Nicht jetzt' }).click()
  await expect(offer(page)).toHaveCount(0)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1_500)
  await expect(offer(page)).toHaveCount(0)
  expect(await inBrowser(page)).toBeNull()
  expect(await marks(page)).toEqual([])
})

for (const wipe of [false, true]) {
  test(`der Browser antwortet nicht: ${wipe ? 'Abmelden und Leeren' : 'das Abmelden'} wartet nicht; zu Ende geht es beim nächsten Start, vor der Anmeldung`, async ({ browser }) => {
    const { page } = await start(browser)
    await enable(page)
    await setBrowser(page, { stuck: true })
    if (wipe) {
      await page.goto('/profil', { waitUntil: 'domcontentloaded' })
      // Mit dem Sitzungsspeicher ginge auch die Marke, und der Prüfstand legte beim Neuladen den Ausgangsbestand wieder hin.
      await page.evaluate(() => { const clear = Storage.prototype.clear; Storage.prototype.clear = function () { clear.call(this); sessionStorage.setItem('geraet', '1') } })
      await page.getByTestId('sign-out-wipe').click()
      await page.getByTestId('sign-out-wipe-confirm').click()
      // Nach dem Leeren beginnt die App ganz vorn.
      await expect.poll(() => lies(page, () => (localStorage.getItem('kydon.data.v1') ?? '').includes('Erste Einheit')), { timeout: 20_000 }).toBe(false)
      await page.waitForURL(/\/$/)
      await page.waitForLoadState('load')
      expect(await marks(page)).toEqual(['kydon.push.leaving.v1'])
    } else {
      await signOut(page)
      await signedOut(page)
    }
    expect(await inBrowser(page)).toBe('https://push.invalid/1')
    await setBrowser(page, { stuck: false })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => inBrowser(page)).toBeNull()
    await expect.poll(async () => (await marks(page)).includes('kydon.push.leaving.v1')).toBe(false)
  })
}

test('ohne Abmelden sitzt ein anderes Konto da: Push des vorigen endet, und es kann seines einschalten', async ({ browser }) => {
  const { server, page } = await start(browser)
  await enable(page)
  await versperren(page)
  // Die Sitzung von A ging verloren, angemeldet hat sich B.
  await page.context().unroute('**/*.supabase.co/**')
  await server.attach(page.context(), TRAINER)
  await page.evaluate((s) => localStorage.setItem('kydon.auth', s), JSON.stringify(stubSession(undefined, TRAINER)))
  await page.goto('/verlauf/erinnerungen', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => inBrowser(page)).toBeNull()
  await enable(page)
  expect(server.push.map((r) => r.user_id)).toEqual([USER, TRAINER])
  expect(new Set(server.push.map((r) => r.endpoint)).size).toBe(2)
})

test('von früher eingeschaltet, ohne Vermerk wer: gehört es einem anderen Konto, endet es, sonst bleibt es', async ({ browser }) => {
  for (const owner of [TRAINER, USER]) {
    const { server, page, context } = await start(browser, USER, { 'kydon.push.v1': 'on' }, 'https://push.invalid/alt')
    server.push = [{ user_id: owner, endpoint: 'https://push.invalid/alt' }]
    await page.goto('/verlauf/erinnerungen', { waitUntil: 'domcontentloaded' })
    if (owner === USER) {
      await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.push.v1'))).toContain(USER)
      expect(await inBrowser(page)).toBe('https://push.invalid/alt')
      await expect(panel(page)).toContainText('Push ist auf diesem Gerät eingeschaltet.')
    } else {
      await expect.poll(() => inBrowser(page)).toBeNull()
      expect(server.push, 'fremde Zeilen fasst niemand an').toHaveLength(1)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await enable(page)
    }
    await context.close()
  }
})

test('neu eingeschaltet, während das Abmelden vom letzten Mal noch hängt: die neue Anmeldung bleibt', async ({ browser }) => {
  const { server, page } = await start(browser, USER, { 'kydon.push.leaving.v1': 'true' }, 'https://push.invalid/alt')
  await page.goto('/profil/ueber', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => inBrowser(page)).toBeNull()
  await page.evaluate(() => localStorage.setItem('kydon.push.leaving.v1', 'true'))
  await setBrowser(page, { slow: 6_000 })
  await enable(page)
  await page.waitForTimeout(6_500)
  expect(await inBrowser(page)).toBe('https://push.invalid/1')
  expect(server.push).toHaveLength(1)
  expect(await marks(page)).toEqual(['kydon.push.v1'])
})

test('Konto gelöscht: auch der Browser ist abgemeldet', async ({ browser }) => {
  const { page, context } = await start(browser)
  await context.route('**/functions/v1/delete-account', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }))
  await enable(page)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('delete-account').click()
  await page.getByTestId('delete-account-confirm').click()
  await expect.poll(() => inBrowser(page), { timeout: 20_000 }).toBeNull()
  await expect.poll(() => marks(page)).toEqual([])
})

for (const mode of ['own', 'demo']) {
  test(mode === 'demo' ? 'in der Demo meldet das Gerät keine Termine: Beispieldaten ersetzen nicht, was der Server kennt' : 'Gegenprobe: im eigenen Bestand meldet es sie', async ({ browser }) => {
    const { page, context } = await start(browser, USER, { 'kydon.mode': mode, 'kydon.push.v1': JSON.stringify({ user: USER, endpoint: 'https://push.invalid/1' }) }, 'https://push.invalid/1')
    const sent: string[] = []
    context.on('request', (r) => { if (r.method() !== 'GET' && r.method() !== 'OPTIONS' && /\/push_(due|agenda|training)/.test(r.url())) sent.push(`${r.method()} ${new URL(r.url()).pathname}`) })
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('[data-state="formed"], main').first()).toBeAttached({ timeout: 20_000 })
    await page.waitForTimeout(5_000)
    expect(await page.evaluate(() => localStorage.getItem('kydon.mode'))).toBe(mode)
    if (mode === 'demo') expect(sent).toEqual([])
    else expect(sent.length).toBeGreaterThan(0)
  })
}
