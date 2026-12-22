import { expect, test, type Page, type Request } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { coachTarget, ownProfileOf, roleStep } from '../src/domain/accountAreas'
import { openColdStart, openGuest, stubAuth } from './helpers'

/**
 * Rolle «Beides» (AP-11): serverseitig gespeichert, ein Konto mit zwei
 * Bereichen. Der Server ist nachgestellt; die Migration wird nur statisch
 * gelesen — gegen eine Datenbank geprüft ist sie damit NICHT.
 */

const person = (id: string, name: string, isSelf: boolean, results = 0) => ({
  id,
  name,
  isSelf,
  archived: false,
  results: Array.from({ length: results }) as never[],
})

test.describe('Regeln', () => {
  test('eigenes Profil und Ziel des Trainerbereichs', () => {
    const list = [person('athlete-1', '', true), person('mara', 'Mara', false), person('jonas', 'Jonas', false), person('neu', '', true, 1)]
    expect(ownProfileOf(list)?.id, 'das eigene mit Messungen').toBe('neu')
    expect(ownProfileOf([person('mara', 'Mara', false)])).toBeNull()
    expect(coachTarget(list, 'jonas', 'athlete-1')).toBe('jonas')
    expect(coachTarget(list, null, 'athlete-1'), 'nie das eigene Profil').toBe('mara')
    expect(coachTarget([person('athlete-1', '', true)], null, 'athlete-1'), 'ohne Betreute bleibt es').toBe('athlete-1')
  })

  test('Gerät und Server: was hier gewählt wurde geht hoch, sonst gilt der Server', () => {
    const coachOnly = { role: 'coach' as const, both: false }
    const both = { role: 'coach' as const, both: true }
    const athlete = { role: 'athlete' as const, both: false }
    expect(roleStep({ ...athlete, state: 'pending' }, { role: 'coach', selfTesting: true })).toEqual({ kind: 'push' })
    // Ein «Beides»-Konto von vor der Spalte wird nachgetragen — nie zurückgenommen.
    expect(roleStep(both, { role: 'coach', selfTesting: false })).toEqual({ kind: 'push' })
    expect(roleStep(both, { role: 'coach', selfTesting: null })).toEqual({ kind: 'push' })
    expect(roleStep(athlete, { role: 'coach', selfTesting: true })).toEqual({ kind: 'adopt', next: both })
    expect(roleStep(coachOnly, { role: 'athlete', selfTesting: false }), 'nie bestätigt: nichts wegnehmen').toEqual({ kind: 'none' })
    expect(roleStep({ ...both, state: 'saved' }, { role: 'coach', selfTesting: false })).toEqual({ kind: 'adopt', next: coachOnly })
    expect(roleStep({ ...both, state: 'saved' }, { role: 'coach', selfTesting: null }), 'ohne Spalte bleibt es').toEqual({ kind: 'none' })
  })
})

test.describe('Migration (statisch)', () => {
  const sql = readFileSync('supabase/migrations/20261222120000_account_both.sql', 'utf8')
  const code = sql.replace(/^\s*--.*$/gm, '')

  test('RLS in derselben Migration, nur die eigene Kontozeile', () => {
    expect(code).toContain('alter table public.accounts enable row level security')
    const policies = [...code.matchAll(/create policy (\w+) on public\.(\w+)([\s\S]*?);/g)]
    expect(policies.length).toBeGreaterThan(0)
    for (const [, name, table, body] of policies) {
      expect(table, name).toBe('accounts')
      expect(body, name).toContain('(select auth.uid()) = id')
    }
  })

  test('keine automatische Freigabe: kein Recht, keine Verknüpfung, keine Freigabezeile', () => {
    expect(code).not.toMatch(/\bgrant\b/i)
    const inserted = [...code.matchAll(/insert into public\.(\w+)/g)].map((m) => m[1]).sort()
    expect(inserted).toEqual(['accounts', 'athletes', 'profiles'])
    expect(code).toContain('revoke execute on function public.handle_new_user() from public, anon, authenticated')
    expect(code).toContain('revoke execute on function public.pool_measured_count(uuid, timestamptz) from public, anon, authenticated')
  })

  test('das eigene Profil zählt bei «Beides» nicht in der Trainerstufe', () => {
    const count = code.slice(code.indexOf('function public.pool_measured_count'))
    expect(count).toMatch(/and not \([\s\S]*a\.self_testing[\s\S]*'isSelf'[\s\S]*'name'/)
  })
})

/** Ein «Beides»-Konto mit eigenem Profil und einer betreuten Person. */
async function openBoth(page: Page, account: Record<string, unknown> = {}) {
  await openGuest(page)
  await page.evaluate((extra) => {
    const stored = JSON.parse(localStorage.getItem('kydon.account.v1') as string)
    localStorage.setItem('kydon.account.v1', JSON.stringify({ ...stored, role: 'coach', tests: true, ...extra }))
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    data.athletes.push({ ...data.athletes[0], id: 'mara-1', name: 'Mara', isSelf: false })
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  }, account)
  await page.reload({ waitUntil: 'domcontentloaded' })
}

const where = (page: Page) =>
  page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    return `${data.role}:${data.activeAthleteId}`
  })
const account = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.account.v1') as string))
const area = (page: Page, name: string) => page.getByRole('radiogroup', { name: 'Bereich' }).getByRole('radio', { name })

test.describe('Zwei Bereiche', () => {
  test('jederzeit wechselbar, und der Bereich bleibt nach dem Neuladen', async ({ page }) => {
    await openBoth(page)
    await expect(area(page, 'Athletenbereich')).toHaveAttribute('aria-checked', 'true')

    await area(page, 'Trainerbereich').click()
    await expect.poll(() => where(page)).toBe('coach:mara-1')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(area(page, 'Trainerbereich')).toHaveAttribute('aria-checked', 'true')

    await area(page, 'Athletenbereich').click()
    await expect.poll(() => where(page)).toBe('solo:athlete-1')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(area(page, 'Athletenbereich'), 'nicht zurück auf Trainer gezwungen').toHaveAttribute('aria-checked', 'true')
    expect(await where(page)).toBe('solo:athlete-1')
  })

  test('das eigene Profil steht weder in der Auswahl noch in der Athletenliste', async ({ page }) => {
    await openBoth(page)
    await area(page, 'Trainerbereich').click()
    await page.locator('header button[aria-haspopup="listbox"]').click()
    const options = page.getByRole('listbox').getByRole('option')
    await expect(options).toHaveCount(1)
    await expect(options.first()).toContainText('Mara')

    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('textbox', { name: /^Name von/ })).toHaveCount(1)
    await expect(page.getByRole('checkbox', { name: /^Beides/ })).toBeChecked()
  })

  test('passt auf 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await openBoth(page)
    await expect(area(page, 'Trainerbereich')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  })

  test('ein bestehendes Konto schaltet «Beides» im Profil ein und wieder aus', async ({ page }) => {
    await openGuest(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const both = page.getByRole('checkbox', { name: /^Beides/ })
    await both.check()
    await expect(area(page, 'Athletenbereich')).toHaveAttribute('aria-checked', 'true')
    // Der Server ist nicht erreichbar: die Wahl gilt und wird nachgeholt.
    expect(await account(page)).toMatchObject({ role: 'coach', tests: true, roleState: 'pending' })

    await both.uncheck()
    await expect.poll(() => account(page)).toMatchObject({ role: 'athlete', tests: false })
  })
})

const row = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })

test.describe('Serverseitig', () => {
  test('die Registrierung gibt «Beides» mit', async ({ page }) => {
    await stubAuth(page)
    await openColdStart(page)
    await expect(page.locator('[data-state="formed"]')).toBeVisible({ timeout: 8000 })
    await page.getByRole('tab', { name: 'Konto anlegen' }).click()
    await page.getByRole('button', { name: /^Beides/ }).click()
    await page.getByRole('button', { name: 'Später entscheiden' }).click()
    await page.getByLabel('E-Mail').fill('sam@example.org')
    await page.getByLabel('Passwort').fill('einLangesPasswort')
    const signup = page.waitForRequest((r) => r.url().includes('/auth/v1/signup'))
    await page.getByRole('button', { name: 'Konto anlegen' }).click()
    expect((await signup).postDataJSON().data).toMatchObject({ role: 'coach', self_testing: true })
  })

  async function signIn(page: Page) {
    await openColdStart(page)
    await expect(page.locator('[data-state="formed"]')).toBeVisible({ timeout: 8000 })
    await page.getByLabel('E-Mail').fill('pruef@baseline.test')
    await page.getByLabel('Passwort').fill('einLangesPasswort')
    await page.getByRole('button', { name: 'Anmelden' }).click()
    await expect(page.getByRole('button', { name: /Eigenen Bestand anlegen/ })).toBeVisible({ timeout: 10_000 })
  }

  test('ein weiteres Gerät erhält die Rolle bei der Anmeldung', async ({ page }) => {
    await stubAuth(page)
    await page.route('**/rest/v1/accounts**', (route) => route.fulfill(row([{ role: 'coach', self_testing: true }])))
    await signIn(page)
    expect(await account(page)).toMatchObject({ role: 'coach', tests: true, roleState: 'saved' })
  })

  test('ohne die Migration bleibt die Rolle erhalten', async ({ page }) => {
    await stubAuth(page)
    // Die alte Datenbank kennt die Spalte nicht; die Registrierung steht in den Anmelde-Metadaten.
    await page.route('**/auth/v1/token**', (route) =>
      route.fulfill(row({ access_token: 'stub', token_type: 'bearer', expires_in: 3600, refresh_token: 'stub', user: { id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test', user_metadata: { role: 'coach', self_testing: true } } })),
    )
    await page.route('**/rest/v1/accounts**', (route) =>
      route.request().url().includes('self_testing')
        ? route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: '42703', message: 'column accounts.self_testing does not exist' }) })
        : route.fulfill(row([{ role: 'coach' }])),
    )
    await signIn(page)
    expect(await account(page)).toMatchObject({ role: 'coach', tests: true })
  })

  test('ein früheres «Beides»-Konto wird beim Start nachgetragen — ohne irgendeine Freigabe', async ({ page }) => {
    const writes: Request[] = []
    page.on('request', (r) => {
      if (r.url().includes('/rest/v1/') && !['GET', 'HEAD', 'OPTIONS'].includes(r.method())) writes.push(r)
    })
    await openGuest(page)
    await page.route('**/rest/v1/accounts**', (route) =>
      route.fulfill(row(route.request().method() === 'GET' ? [{ role: 'coach', self_testing: false }] : [{ id: '00000000-0000-4000-8000-000000000001' }])),
    )
    await page.route('**/rest/v1/profiles**', (route) => route.fulfill({ status: 204, body: '' }))
    await page.evaluate(() => {
      const stored = JSON.parse(localStorage.getItem('kydon.account.v1') as string)
      localStorage.setItem('kydon.account.v1', JSON.stringify({ ...stored, role: 'coach', tests: true }))
      localStorage.removeItem('kydon.sync.enabled')
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect.poll(async () => (await account(page)).roleState).toBe('saved')
    const patch = writes.find((r) => r.method() === 'PATCH' && r.url().includes('/rest/v1/accounts'))
    expect(patch?.postDataJSON()).toEqual({ role: 'coach', self_testing: true })
    expect(writes.map((r) => r.url()).filter((u) => /coach_athlete|health_share|team|shared_checkins/.test(u))).toEqual([])
  })
})
