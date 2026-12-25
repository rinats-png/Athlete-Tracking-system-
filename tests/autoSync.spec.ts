import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openGuest } from './helpers'
import { CURRENT_SCHEMA_VERSION } from '../src/lib/store/schema'

/**
 * Konto Pflicht, Abgleich automatisch.
 *
 * Was hier feststeht:
 *   - Mit Konto gleicht die App von selbst ab — niemand muss etwas antippen.
 *   - Ausschalten geht, aber erst nach einem Fenster mit den Folgen; wer
 *     dort «anlassen» wählt, hat nichts verändert.
 *   - Ausgeschaltet geht nichts mehr an den Server.
 *   - Ein fremder Bestand auf dem Gerät wandert nie in ein anderes Konto.
 *   - Eine abgelaufene Anmeldung wird gesagt, nicht verschwiegen.
 */

const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test' }

/** Ein Server, der zuhört und alles aufschreibt. */
async function fakeServer(page: Page, options: { user?: boolean } = {}) {
  const calls: { method: string; url: string }[] = []
  await page.route('**/*.supabase.co/**', async (route) => {
    const req = route.request()
    const url = req.url()
    const json = (status: number, body: unknown) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.includes('/rest/')) calls.push({ method: req.method(), url })

    if (url.includes('/auth/v1/user')) return options.user === false ? json(401, { message: 'unauthorized' }) : json(200, USER)
    if (url.includes('/auth/v1/logout')) return json(204, {})
    if (url.includes('/rest/v1/rpc/my_pool_owner')) return json(200, USER.id)
    if (url.includes('/rest/v1/athlete_documents')) {
      if (req.method() === 'GET') return json(200, [])
      const single = (req.headers()['accept'] ?? '').includes('pgrst.object')
      const row = { revision: 1 }
      return json(201, single ? row : [row])
    }
    if (url.includes('/rest/v1/athlete_series')) return json(req.method() === 'GET' ? 200 : 201, [])
    if (url.includes('/rest/v1/rpc/push_series')) return json(200, (req.postDataJSON() as { p_rows: unknown[] }).p_rows.map((_, i) => ({ status: 'ok', revision: 2 + i })))
    // Alles andere (Stufen, Push, Pläne): leer, nicht abgewiesen.
    if (url.includes('/rest/v1/')) return json(200, [])
    return route.abort()
  })
  return calls
}

/** Ein Ergebnis eintragen, damit es etwas abzugleichen gibt. */
async function measure(page: Page) {
  await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await page.getByLabel(/^Distanz/).fill('3200')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await page.waitForURL('**/ergebnis/**')
}

/** Abgleich wie bei einem echten Menschen: an (der Prüflauf schaltet ihn sonst aus). */
async function syncDefault(page: Page) {
  await page.evaluate(() => localStorage.removeItem('kydon.sync.enabled'))
}

const pushes = (calls: { method: string; url: string }[]) =>
  calls.filter((c) => c.url.includes('athlete_documents') && c.method === 'POST')

test.describe('Mit Konto gleicht die App von selbst ab', () => {
  test('ein Ergebnis geht ohne einen Tipp auf «Abgleichen» in das Konto', async ({ page }) => {
    const calls = await fakeServer(page)
    await openGuest(page)
    await syncDefault(page)
    await measure(page)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect.poll(() => pushes(calls).length, { timeout: 15_000 }).toBeGreaterThan(0)
    // Und das Gerät merkt sich, wem der Bestand gehört.
    expect(await page.evaluate(() => localStorage.getItem('kydon.sync.user'))).toBe(USER.id)
  })

  test('ausgeschaltet geht nichts an den Server', async ({ page }) => {
    const calls = await fakeServer(page)
    await openGuest(page)
    await measure(page)
    // Der Prüflauf startet mit «off» — genau der Zustand nach dem Ausschalten.
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(4000)
    expect(calls.filter((c) => c.url.includes('athlete_')), 'kein Abgleich, wenn ausgeschaltet').toEqual([])
  })
})

test.describe('Ausschalten nur mit Blick auf die Folgen', () => {
  test('das Fenster nennt, was dann nicht mehr geht — «anlassen» ändert nichts', async ({ page }) => {
    await fakeServer(page)
    await openGuest(page)
    await syncDefault(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })

    await page.getByRole('button', { name: 'Abgleich ausschalten' }).click()
    const dialog = page.getByTestId('sync-off-dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('heading', { name: 'Was dann nicht mehr geht' })).toBeVisible()
    await expect(dialog.getByTestId('sync-off-backup')).toContainText('Keine Sicherung mehr')
    await expect(dialog.getByTestId('sync-off-devices')).toContainText('anderen Geräte')
    await expect(dialog.getByTestId('sync-off-coach')).toContainText('Trainer sieht nur noch')
    await expect(dialog.getByTestId('sync-off-plans')).toContainText('Pläne und Anpassungen')
    await expect(dialog.getByTestId('sync-off-server')).toContainText('nicht gelöscht')

    await dialog.getByRole('button', { name: 'Abgleich anlassen' }).click()
    await expect(dialog).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('kydon.sync.enabled'))).not.toBe('off')
    await expect(page.getByRole('button', { name: 'Abgleich ausschalten' })).toBeVisible()
  })

  test('«trotzdem ausschalten» hält an und sagt, seit wann', async ({ page }) => {
    await fakeServer(page)
    await openGuest(page)
    await syncDefault(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })

    await page.getByRole('button', { name: 'Abgleich ausschalten' }).click()
    await page.getByTestId('sync-off-confirm').click()

    expect(await page.evaluate(() => localStorage.getItem('kydon.sync.enabled'))).toBe('off')
    expect(await page.evaluate(() => localStorage.getItem('kydon.sync.pausedAt'))).not.toBeNull()
    await expect(page.getByTestId('sync-paused')).toContainText('ausgeschaltet')

    await page.getByRole('button', { name: 'Abgleich wieder einschalten' }).click()
    expect(await page.evaluate(() => localStorage.getItem('kydon.sync.enabled'))).toBe('on')
    expect(await page.evaluate(() => localStorage.getItem('kydon.sync.pausedAt'))).toBeNull()
  })
})

test.describe('Was der Abgleich nicht allein lösen kann, wird gesagt', () => {
  /*
   * Seit K-043 legt die App einen fremden Bestand beim Start auf den Platz seines Kontos (`lib/store/place.ts`). Ungelöst,
   * und damit zu melden, ist nur noch, wenn das misslingt.
   */
  for (const platz of [false, true])
    test(`ein fremder Bestand wandert nie in ein anderes Konto${platz ? ': er liegt beiseite' : ', und wird gemeldet, wenn er sich nicht beiseite legen lässt'}`, async ({ page }) => {
      const calls = await fakeServer(page)
      const bodies: string[] = []
      page.on('request', (r) => void (r.url().includes('/rest/') && r.method() !== 'GET' && bodies.push(r.postData() ?? '')))
      await openGuest(page)
      await measure(page)
      expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1'))).toContain('3200')
      await page.evaluate(() => {
        localStorage.removeItem('kydon.sync.enabled')
        localStorage.setItem('kydon.sync.user', '00000000-0000-4000-8000-0000000000ff')
      })
      if (!platz)
        await page.addInitScript(() => {
          const put = IDBObjectStore.prototype.put
          IDBObjectStore.prototype.put = function (v: unknown, k?: IDBValidKey) { if (String(k).startsWith('parked:')) throw new DOMException('voll', 'QuotaExceededError'); return put.call(this, v, k) }
        })
      await page.reload({ waitUntil: 'domcontentloaded' })
      if (!platz) await expect(page.getByTestId('sync-attention')).toHaveAttribute('data-kind', 'otherAccount', { timeout: 10_000 })
      else await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.data.v1') ?? ''), { timeout: 10_000 }).not.toContain('3200')
      await page.waitForTimeout(4000)
      expect(pushes(calls), 'nichts geschrieben').toEqual([])
      expect(bodies.join(), 'nichts davon gesendet').not.toContain('3200')
      const parked = await page.evaluate(() => new Promise<string>((resolve, reject) => {
        const open = indexedDB.open('kydon')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const all = open.result.transaction('snapshots').objectStore('snapshots').get('parked:00000000-0000-4000-8000-0000000000ff')
          all.onsuccess = () => (open.result.close(), resolve(JSON.stringify(all.result ?? null)))
        }
      }))
      const here = await page.evaluate(() => localStorage.getItem('kydon.data.v1') ?? '')
      expect((platz ? parked : here).includes('3200'), 'nichts ging verloren').toBe(true)
    })

  test('eine abgelaufene Anmeldung bittet um eine neue', async ({ page }) => {
    await fakeServer(page, { user: false })
    await openGuest(page)
    await syncDefault(page)
    await page.reload({ waitUntil: 'domcontentloaded' })
    const notice = page.getByTestId('sync-attention')
    await expect(notice).toHaveAttribute('data-kind', 'signedOut', { timeout: 10_000 })
    await expect(notice.getByRole('button', { name: 'Neu anmelden' })).toBeVisible()
  })
})

test.describe('Uhr und Sitzung', () => {
  /** Geräteuhr verschieben; `__uhr` ändert sie später. */
  const shiftClock = (page: Page, days: number) =>
    page.addInitScript((days) => {
      const Real = Date
      const shift = () => Number(sessionStorage.getItem('__uhr') ?? days) * 864e5
      class Shifted extends Real {
        constructor(...a: unknown[]) {
          if (a.length === 0) super(Real.now() + shift())
          else super(...(a as [number]))
        }
        static now() {
          return Real.now() + shift()
        }
      }
      ;(globalThis as { Date: DateConstructor }).Date = Shifted as unknown as DateConstructor
    }, days)

  /** Der Dienst nennt den Ablauf in SEINER Zeit. */
  async function tokens(page: Page, answer: 'fresh' | 'revoked') {
    const seen: string[] = []
    await page.route('**/auth/v1/token**', (route) => {
      seen.push(route.request().url())
      if (answer === 'revoked') return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'refresh_token_not_found', message: 'Invalid Refresh Token' }) })
      const now = Math.floor(Date.now() / 1000)
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: `t${seen.length}`, refresh_token: `r${seen.length}`, token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, user: USER }) })
    })
    return seen
  }

  for (const days of [3, -3]) {
    test(`Uhr ${days} Tage verstellt: höchstens eine Auffrischung, keine Endlosschleife`, async ({ page }) => {
      await fakeServer(page)
      const seen = await tokens(page, 'fresh')
      await openGuest(page)
      await syncDefault(page)
      await page.evaluate(() => {
        const s = JSON.parse(localStorage.getItem('kydon.auth')!)
        localStorage.setItem('kydon.auth', JSON.stringify({ ...s, expires_at: Math.floor(Date.now() / 1000) + 3600 }))
      })
      await shiftClock(page, days)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(6000)
      expect(seen.length).toBe(1)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(4000)
      expect(seen.length, 'auch nach dem nächsten Start nicht').toBe(1)
      await expect(page.getByTestId('sync-attention')).toHaveCount(0)
      // Uhr wieder richtig: einmal auffrischen, dann Ruhe.
      await page.evaluate(() => sessionStorage.setItem('__uhr', '0'))
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(5000)
      expect(seen.length).toBe(2)
    })
  }

  test('der Dienst hat die Sitzung beendet: Hinweis, Bestand bleibt, App bleibt offen', async ({ page }) => {
    await fakeServer(page)
    await tokens(page, 'revoked')
    await openGuest(page)
    await syncDefault(page)
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('kydon.auth')!)
      localStorage.setItem('kydon.auth', JSON.stringify({ ...s, expires_at: Math.floor(Date.now() / 1000) - 10 }))
    })
    const store = await page.evaluate(() => localStorage.getItem('kydon.data.v1'))
    for (let i = 0; i < 2; i++) {
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('sync-attention')).toHaveAttribute('data-kind', 'signedOut', { timeout: 10_000 })
    }
    expect(await page.evaluate(() => localStorage.getItem('kydon.auth')), 'die Sitzung ist weg').toBeNull()
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes)).toEqual(JSON.parse(store!).athletes)
    // Neu anmelden führt zum Tor und ist kein Hinweis mehr.
    await page.getByRole('button', { name: 'Neu anmelden' }).click()
    await expect(page.getByRole('tab', { name: 'Anmelden' })).toBeVisible({ timeout: 10_000 })
    expect(await page.evaluate(() => localStorage.getItem('kydon.auth.lost'))).toBeNull()
  })
})

test.describe('Konto Pflicht', () => {
  test('ein Gerätekonto ohne Anmeldung kommt nicht herein', async ({ page }) => {
    await openGuest(page)
    await page.evaluate(() => localStorage.removeItem('kydon.auth'))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('tab', { name: 'Anmelden' })).toBeVisible({ timeout: 10_000 })
    // Der Bestand bleibt dabei liegen — er gehört dem Menschen, nicht der Anmeldung.
    expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1'))).not.toBeNull()
  })

  test('es gibt keinen Weg mehr an der Anmeldung vorbei', () => {
    const code = readFileSync('src/features/auth/AuthScreen.tsx', 'utf8')
    // Ohne Dienst kein Konto nur auf dem Gerät, sondern eine Meldung.
    expect(code).not.toMatch(/if \(!isSupabaseConfigured\(\)\) \{\s*onDone\(/)
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain('if (!account || !(hasStoredSession() || sessionLost()))')
  })
})

test.describe('Nach einem Schemawechsel', () => {
  // Ein Stand von vor den Revisionen (ohne Schemavermerk) und ein gemeinsamer
  // Stand, den eine ältere Bestandsfassung bis Revision 5 gelesen hat.
  const older = {
    'kydon.sync.v1': (id: string) => ({ seen: {}, seriesSyncedAt: '2026-10-01T00:00:00.000Z', pool: id }),
    'kydon.sync.base.v1': (id: string) => ({ pool: id, schema: 50, cursor: 5, documents: {}, series: {}, conflicts: [] }),
  }
  for (const [key, state] of Object.entries(older)) {
    test(`holt das Gerät die Zeitreihen einmal vollständig nach, danach nur Neues (${key})`, async ({ page }) => {
      const calls = await fakeServer(page)
      await page.route('**/rest/v1/sync_revisions**', (route) => {
        const row = { revision: 7, purged_through: 0 }
        const single = (route.request().headers()['accept'] ?? '').includes('pgrst.object')
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(single ? row : [row]) })
      })
      await openGuest(page)
      await page.evaluate(
        ({ id, key, value }) => {
          localStorage.setItem('kydon.sync.user', id)
          localStorage.setItem(key, value)
        },
        { id: USER.id, key, value: JSON.stringify(state(USER.id)) },
      )
      await syncDefault(page)
      const reads = () => calls.filter((c) => c.method === 'GET' && c.url.includes('athlete_series?') && c.url.includes('payload')).map((c) => c.url)
      const base = () => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.sync.base.v1') ?? 'null') as { schema: number; cursor: number } | null)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect.poll(() => reads().length, { timeout: 15_000 }).toBeGreaterThan(0)
      expect(reads()[0]).toContain('revision=gt.0&')
      await expect.poll(base).toMatchObject({ schema: CURRENT_SCHEMA_VERSION, cursor: 7 })
      const before = reads().length
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect.poll(() => reads().length, { timeout: 15_000 }).toBeGreaterThan(before)
      expect(reads().at(-1)).toContain('revision=gt.7&')
    })
  }
})
