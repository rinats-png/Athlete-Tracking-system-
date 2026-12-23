import { expect, test, type Page } from '@playwright/test'
import { build } from 'vite'
import { fileURLToPath } from 'node:url'
import { openDemo } from './helpers'

/**
 * KL-1, App-Teil: halber Abbruch, verlorene Antwort, zweites Gerät, Teaminhaber.
 * Nachgebauter Server, nichts geht nach aussen. Braucht einen Bau mit hinterlegtem Projekt (VITE_SUPABASE_*).
 */
const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test' }

interface Server {
  gone: boolean
  dataDeleted: boolean
  writes: string[]
  onDelete: 'half' | 'team' | 'lost_gone' | 'lost_half' | 'lost' | 'refused'
  /** Die Löschung geschieht, während der Abgleich noch liest. */
  deletedWhileReading?: boolean
  /** Der Anmeldedienst ist ab dem Lesen der Dokumente bzw. ab der Löschanfrage nicht erreichbar. */
  authDropsOn?: 'read' | 'delete'
  authDown?: boolean
  /** Die Sitzung läuft ab, während der Abgleich liest. */
  expiresWhileReading?: boolean
  expired?: boolean
  /** Die Ablehnung kommt, nachdem Abos schon beendet sind. */
  lateRefusal?: boolean
  code?: string
}

async function open(page: Page, init: Partial<Server> = {}): Promise<Server> {
  const server: Server = { gone: false, dataDeleted: false, writes: [], onDelete: 'half', ...init }
  await page.route('**/*.supabase.co/**', async (route) => {
    const url = route.request().url()
    const method = route.request().method()
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.includes('/auth/v1/user')) {
      if (server.authDown) return route.abort()
      if (server.expired) return json(403, { code: 'session_not_found', error_code: 'session_not_found', msg: 'Session from session_id claim in JWT does not exist' })
      return server.gone
        ? json(403, { code: 'user_not_found', error_code: 'user_not_found', msg: 'User from sub claim in JWT does not exist' })
        : json(200, { ...USER, app_metadata: server.dataDeleted ? { data_deleted: true } : {} })
    }
    if (url.includes('/auth/v1/logout')) return json(204, {})
    if (url.includes('/functions/v1/delete-account')) {
      if (method === 'OPTIONS') return json(200, {})
      if (server.authDropsOn === 'delete') server.authDown = true
      if (server.onDelete === 'team') return json(409, { error: 'team_has_members', ...(server.lateRefusal ? { subscriptions_ended: true } : {}) })
      if (server.onDelete === 'refused') return json(500, { error: server.code ?? 'delete_failed', ...(server.lateRefusal ? { subscriptions_ended: true } : {}) })
      if (server.onDelete !== 'lost') server.dataDeleted = true
      if (server.onDelete === 'lost_gone') server.gone = true
      return server.onDelete === 'half' ? json(500, { error: 'auth_delete_failed' }) : route.abort()
    }
    if (url.includes('/rest/v1/rpc/my_pool_owner')) return json(200, USER.id)
    if (url.includes('/rest/v1/rpc/')) return json(200, null)
    if (url.includes('/rest/v1/')) {
      if (method === 'GET' || method === 'HEAD') {
        if (server.deletedWhileReading && url.includes('athlete_documents')) server.dataDeleted = true
        if (server.expiresWhileReading && url.includes('athlete_documents')) server.expired = true
        if (server.authDropsOn === 'read' && url.includes('athlete_documents')) server.authDown = true
        return json(200, [])
      }
      if (method !== 'OPTIONS') server.writes.push(`${method} ${new URL(url).pathname}`)
      return json(201, [])
    }
    return route.abort()
  })
  await page.addInitScript((user) => {
    if (sessionStorage.getItem('stub')) return
    sessionStorage.setItem('stub', '1')
    localStorage.setItem('kydon.sync.enabled', 'on')
    localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', refresh_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user }))
  }, USER)
  await openDemo(page)
  // openDemo leert den Speicher; die Sitzung kommt danach noch einmal hinein.
  await page.evaluate(() => sessionStorage.removeItem('stub'))
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  return server
}

async function confirmDelete(page: Page) {
  await page.getByTestId('delete-account').click()
  await page.getByTestId('delete-account-confirm').click()
  return page.getByRole('alertdialog').getByRole('alert')
}

const stillHere = (page: Page) => page.evaluate(() => localStorage.getItem('kydon.account.v1'))
const syncNow = (page: Page) => page.getByRole('button', { name: 'Jetzt abgleichen' }).click()

test('halber Abbruch: sagt, was weg ist, und behauptet nicht «nichts entfernt»', async ({ page }) => {
  await open(page)
  const alert = await confirmDelete(page)
  await expect(alert).toContainText('Daten auf dem Server sind gelöscht')
  await expect(alert).not.toContainText('nichts entfernt')
  expect(await stillHere(page)).not.toBeNull()
})

test('zweiter Anlauf nach halbem Abbruch scheitert: auch dann nicht «nichts entfernt»', async ({ page }) => {
  await open(page, { dataDeleted: true, onDelete: 'refused' })
  await expect(await confirmDelete(page)).toContainText('Daten auf dem Server sind gelöscht')
})

test('der Server lehnt vorher ab: die alte Meldung bleibt', async ({ page }) => {
  await open(page, { onDelete: 'refused' })
  await expect(await confirmDelete(page)).toContainText('nichts entfernt')
})

test('Antwort verloren, Konto weg: gilt als erledigt, das Gerät wird geleert', async ({ page }) => {
  await open(page, { onDelete: 'lost_gone' })
  await page.getByTestId('delete-account').click()
  await page.getByTestId('delete-account-confirm').click()
  // Erst den gewollten Seitenwechsel abwarten: mitten darin lässt sich der Speicher nicht lesen.
  await page.waitForURL((url) => url.pathname === '/')
  await expect.poll(() => stillHere(page)).toBeNull()
})

test('Antwort verloren, Konto noch da: halb gelöscht wird erkannt', async ({ page }) => {
  await open(page, { onDelete: 'lost_half' })
  await expect(await confirmDelete(page)).toContainText('Daten auf dem Server sind gelöscht')
})

test('Antwort verloren, nichts erkennbar: offen, keine Behauptung', async ({ page }) => {
  await open(page, { onDelete: 'lost' })
  const alert = await confirmDelete(page)
  await expect(alert).toContainText('Ob etwas gelöscht wurde, ist offen')
  await expect(alert).not.toContainText('nichts entfernt')
})

test('Teaminhaber mit Mitgliedern: verständliche Meldung', async ({ page }) => {
  await open(page, { onDelete: 'team' })
  await expect(await confirmDelete(page)).toContainText('Team hat noch weitere Mitglieder')
  expect(await stillHere(page)).not.toBeNull()
})

test('Gegenprobe: ein gewöhnlicher Abgleich lädt hoch', async ({ page }) => {
  const server = await open(page)
  await syncNow(page)
  await expect.poll(() => server.writes.length).toBeGreaterThan(0)
})

test('zweites Gerät nach halbem Abbruch: lädt nichts hoch und sagt warum', async ({ page }) => {
  const server = await open(page, { dataDeleted: true })
  await syncNow(page)
  await expect(page.getByText('Es wird nichts hochgeladen')).toBeVisible()
  expect(server.writes).toEqual([])
})

test('Löschung während eines laufenden Abgleichs: danach wird nichts geschrieben', async ({ page }) => {
  const server = await open(page, { deletedWhileReading: true })
  await syncNow(page)
  await expect(page.getByText('Es wird nichts hochgeladen')).toBeVisible()
  expect(server.writes).toEqual([])
})

test('Netzausfall im Abgleich beim lebenden Konto: keine Rede von Löschung', async ({ page }) => {
  const server = await open(page, { authDropsOn: 'read' })
  await syncNow(page)
  await expect(page.getByText('Keine Verbindung. Der Abgleich holt es nach')).toBeVisible()
  await expect(page.getByText('Es wird nichts hochgeladen')).toHaveCount(0)
  expect(server.writes).toEqual([])
})

for (const code of ['delete_failed', 'billing_cancel_failed']) {
  test(`${code} und Zustand nicht abfragbar: keine Behauptung «nichts entfernt»`, async ({ page }) => {
    await open(page, { onDelete: 'refused', code, authDropsOn: 'delete' })
    const alert = await confirmDelete(page)
    await expect(alert).toContainText('Ob etwas gelöscht wurde, ist offen')
    await expect(alert).not.toContainText('nichts entfernt')
  })
}

test('spätes 409 nach beendeten Abos: die Meldung nennt das', async ({ page }) => {
  await open(page, { onDelete: 'team', lateRefusal: true })
  const alert = await confirmDelete(page)
  await expect(alert).toContainText('Team hat noch weitere Mitglieder')
  await expect(alert).toContainText('Abo wurde bereits beendet')
})

test('Sitzung läuft mitten im Abgleich ab: Anmeldehinweis, auch beim nächsten Druck', async ({ page }) => {
  const server = await open(page, { expiresWhileReading: true })
  for (let press = 0; press < 2; press++) {
    await syncNow(page)
    await expect(page.getByText('Dafür musst du angemeldet sein.')).toBeVisible()
    await expect(page.getByText('Keine Verbindung. Der Abgleich holt es nach')).toHaveCount(0)
    await expect(page.getByText('Es wird nichts hochgeladen')).toHaveCount(0)
  }
  expect(server.writes).toEqual([])
})

for (const code of ['delete_failed', 'billing_cancel_failed']) {
  test(`${code} nach beendetem Abo: die Meldung nennt das Abo`, async ({ page }) => {
    await open(page, { onDelete: 'refused', code, lateRefusal: true })
    await expect(await confirmDelete(page)).toContainText('Abo wurde bereits beendet')
  })
}

test('zweites Fenster: nach dem Räumen schreibt eine Eingabe nichts zurück', async ({ page }) => {
  await open(page)
  const second = await page.context().newPage()
  await second.route('**/*.supabase.co/**', (route) => route.abort())
  await second.goto('/profil', { waitUntil: 'domcontentloaded' })
  const name = second.getByLabel('Vorname').first()
  await name.waitFor()
  await page.getByTestId('sign-out-wipe').click()
  await page.getByTestId('sign-out-wipe-confirm').click()
  await page.getByRole('button', { name: /Demo ansehen/ }).or(page.getByRole('button', { name: /Anmelden/ })).first().waitFor()
  await name.fill('Zurueck', { timeout: 3000 }).then(() => name.press('Tab')).catch(() => {})
  await second.waitForTimeout(500)
  expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1')?.includes('Zurueck') ?? false)).toBe(false)
})

/** Die übrigen Wege, die von selbst hochladen: Check-ins für den Trainer und die Push-Termine. */
async function uploads(dataDeleted: boolean): Promise<string[]> {
  const fake = `export const isSupabaseConfigured = () => true; export const getSupabase = async () => globalThis.__supabase`
  const entry = fileURLToPath(new URL('../src/lib/', import.meta.url))
  const out = (await build({
    configFile: false,
    logLevel: 'silent',
    resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
    build: { write: false, minify: false, ssr: true, rollupOptions: { input: 'virtual:ein', output: { format: 'cjs' } } },
    ssr: { noExternal: true },
    plugins: [
      {
        name: 'ein',
        enforce: 'pre',
        resolveId: (id) => (id === 'virtual:ein' ? '\0ein' : /(^|\/)client$/.test(id) ? '\0client' : null),
        load: (id) =>
          id === '\0client' ? fake : id === '\0ein' ? `export { publishCheckins } from '${entry}supabase/checkinShare'; export { syncPushDue, syncPushAgenda, saveNotifyCoach } from '${entry}push'` : null,
      },
    ],
  })) as { output: { code?: string }[] }
  const writes: string[] = []
  const user = { id: 'u1', app_metadata: dataDeleted ? { data_deleted: true } : {} }
  const table = (name: string) => {
    const chain: Record<string, unknown> = {}
    for (const m of ['select', 'eq']) chain[m] = () => chain
    chain.maybeSingle = async () => ({ data: null })
    chain.upsert = async () => (writes.push(name), { error: null })
    return chain
  }
  const scope = { auth: { getUser: async () => ({ data: { user } }), getSession: async () => ({ data: { session: { user } } }) }, from: table }
  const mod = { exports: {} as Record<string, (...a: unknown[]) => Promise<unknown>> }
  const g = globalThis as unknown as Record<string, unknown>
  g.__supabase = scope
  g.localStorage = { getItem: () => 'on' }
  try {
    new Function('module', 'exports', out.output[0].code!)(mod, mod.exports)
    await mod.exports.publishCheckins([{ day: '2026-09-01', sleep: 3, soreness: 3, stress: 3, mood: 3, energy: 3 }])
    await mod.exports.syncPushDue('2026-09-01')
    await mod.exports.syncPushAgenda('competition', '2026-09-01')
    await mod.exports.saveNotifyCoach(true)
  } finally {
    delete g.__supabase
    delete g.localStorage
  }
  return writes
}

test('Check-ins und Push-Termine: nach halbem Abbruch wird nichts neu angelegt', async () => {
  expect(await uploads(false)).toEqual(expect.arrayContaining(['push_due', 'push_prefs']))
  expect(await uploads(true)).toEqual([])
})
