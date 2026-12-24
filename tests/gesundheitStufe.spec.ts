import { readFile } from 'node:fs/promises'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { grantConsent } from '../src/domain/health'
import type { StoredData, StoredHealth } from '../src/lib/store/localStore'
import { FakeServer, TRAINER, USER, device, type Row } from './syncServer'
import { person, storeOf } from './syncKern'

/**
 * Widerruf, Entzug, Löschen und Ausgeben der eigenen Gesundheitsangaben hängen
 * weder an der Stufe noch am Alter; Erfassen und Auswerten bleiben dahinter.
 *
 * Gegen den nachgestellten Server; nur synthetische Daten.
 */

test.beforeEach(() => { test.setTimeout(90_000) })

const AT = '2026-12-01T08:00:00.000Z'
const base = (id: string, day: string) => ({ id, day, note: '', createdAt: AT, updatedAt: AT })
const lab = (id: string, value: number) => ({ ...base(id, '2026-12-01'), marker: 'ferritin', value, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false })

function start(change: (store: StoredData) => void = () => undefined): StoredData {
  const a = person('athlete-1', 'Ada')
  const consents = (['lab', 'symptoms', 'cycle', 'selfImage', 'meds'] as const).reduce<StoredHealth>((h, c) => grantConsent(h, c, AT), a.health)
  const store = storeOf({
    ...a,
    profile: { ...a.profile, birthDate: '1998-04-02', onboardingCompletedAt: AT },
    health: {
      ...consents,
      labs: [lab('l1', 11), lab('l2', 22)],
      symptoms: [{ ...base('s1', '2026-12-02'), items: [{ key: 'headache', severity: 2 }] }],
      cycle: [{ ...base('c1', '2026-12-03'), phase: 'luteal', bleeding: 1 }],
      selfImage: [{ ...base('i1', '2026-12-04'), bodyImage: 6, libido: 5 }],
      meds: [{ id: 'm1', kind: 'supplement', name: 'Kreatin', dose: '5 g', from: '2026-12-01', to: null, note: '', createdAt: AT, updatedAt: AT }],
    } as StoredHealth,
    peakWeeks: [{ id: 'p1', name: 'Kantonale', eventDate: '2026-12-12', note: '', createdAt: AT, updatedAt: AT, days: [{ ...base('d1', '2026-12-10'), stage: 'peak', weightKg: 71.2, lookIndex: 7, giComfort: 2, posingMin: 20 }] }],
  } as StoredData['athletes'][0])
  change(store)
  return store
}
const BILLING = (paid: boolean) => ({ 'kydon.billing.mode': 'on', 'kydon.billing.v1': JSON.stringify({ entitlements: paid ? [{ product: 'athlete_elite', status: 'active', currentPeriodEnd: null }] : [], coachGrant: false, checkedAt: null }) })
const share = (category: string): Row => ({ owner_id: USER, coach_id: TRAINER, athlete_id: 'athlete-1', category, envelope: 'x', payload: 'v1.x', updated_at: '2026-12-02T08:00:00.000Z' })

async function open(browser: Browser, store = start(), paid = false, path = '/gesundheit') {
  const server = new FakeServer()
  server.shares = [share('lab'), share('meds')]
  const { page } = await device(browser, server, store, BILLING(paid))
  // Das Konto mit seinem Schlüssel und die Käufe führt der nachgestellte Server nicht.
  const account: Row = { id: USER, health_salt: null, health_verifier: null }
  await page.route(/\/rest\/v1\/accounts/, (route) => {
    if (route.request().method() === 'PATCH') Object.assign(account, route.request().postDataJSON() as Row)
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify((route.request().headers().accept ?? '').includes('pgrst.object') ? account : [account]) })
  })
  await page.route(/\/rest\/v1\/entitlements/, async (route) => route.fulfill({ json: await page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.billing.v1')!).entitlements as { product: string }[]).map((e) => ({ product: e.product, status: 'active', current_period_end: null }))) }))
  await page.route(/\/rest\/v1\/rpc\/my_coaches/, (route) => route.fulfill({ json: [{ coach_id: TRAINER, display_name: 'Trainer', has_envelope: true }] }))
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  return { server, page }
}
const healthOf = (page: Page): Promise<StoredHealth> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].health)
const ids = async (page: Page, list: 'labs' | 'symptoms' | 'cycle' | 'selfImage' | 'meds') => (await healthOf(page))[list].map((e) => e.id)
const entries = (page: Page, category: string) => page.getByTestId(`entries-${category}`)

for (const why of ['Stufe', 'Alter'] as const) {
  const closed = (browser: Browser) => (why === 'Stufe' ? open(browser) : open(browser, start((s) => { s.athletes[0].profile.birthDate = null }), true))
  const gate = why === 'Stufe' ? 'gate-health' : 'health-age-gate'

  test(`${why}: einzelne Angaben ansehen, löschen und alles ausgeben; erfassen und auswerten bleiben zu`, async ({ browser }) => {
    const { page } = await closed(browser)
    await expect(page.getByTestId(gate)).toBeVisible({ timeout: 20_000 })
    const lines: Record<string, RegExp> = { lab: /Ferritin · 22,00 µg\/l/, symptoms: /Kopf\S* 2/, cycle: /Blutung 1/, selfImage: /Körperbild 6/, meds: /Kreatin · 5 g/ }
    for (const [category, text] of Object.entries(lines)) {
      await entries(page, category).locator('summary').click()
      await expect(entries(page, category)).toContainText(text)
    }
    await entries(page, 'lab').locator('[data-entry="l1"]').getByRole('button', { name: 'Löschen' }).click()
    await expect.poll(() => ids(page, 'labs')).toEqual(['l2'])
    for (const [category, list] of [['symptoms', 'symptoms'], ['cycle', 'cycle'], ['selfImage', 'selfImage'], ['meds', 'meds']] as const) {
      await entries(page, category).getByRole('button', { name: 'Löschen' }).click()
      await expect.poll(() => ids(page, list)).toEqual([])
    }
    const file = page.waitForEvent('download')
    await page.getByTestId('health-entries').getByRole('button', { name: /exportieren|Export/ }).click()
    const text = await readFile((await (await file).path())!, 'utf8')
    // Die Kennung des Gelöschten steht noch in der Löschmarke, sein Wert nirgends.
    expect((JSON.parse(text) as { data: StoredData }).data.athletes[0].health.labs.map((l) => l.id)).toEqual(['l2'])
    expect(text).not.toContain('"value": 11')
    for (const id of ['lab-panel', 'symptom-panel', 'cycle-panel', 'selfimage-panel', 'meds-panel', 'photo-panel', 'lab-form']) await expect(page.getByTestId(id)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Einwilligen' })).toHaveCount(0)
  })

  test(`${why}: Einwilligung widerrufen und Freigabe zurückziehen`, async ({ browser }) => {
    const { server, page } = await closed(browser)
    await expect(page.getByTestId('share-row-meds')).toBeVisible({ timeout: 20_000 })
    const row = page.getByTestId('share-row-meds')
    await row.getByRole('button').click()
    await row.getByRole('alert').getByRole('button').first().click()
    await expect.poll(() => server.shares.map((s) => s.category)).toEqual(['lab'])
    await expect(page.getByTestId('consent-photos'), 'nie erteilt: hier gibt es nichts zu tun').toHaveCount(0)
    const consent = page.getByTestId('consent-lab')
    await consent.getByRole('button', { name: 'Widerrufen', exact: true }).click()
    await consent.getByRole('button', { name: 'Widerrufen und löschen' }).click()
    await expect.poll(() => ids(page, 'labs')).toEqual([])
    await expect(consent).toHaveCount(0)
    await expect.poll(() => server.shares, 'der Widerruf nimmt die Freigabe mit').toEqual([])
  })
}

test('ohne Stufe geht Gelöschtes auch aus der Zweitschrift, und ganz löschen lässt sie sich auch', async ({ browser }) => {
  const { server, page } = await open(browser, start(), true)
  const key = page.getByTestId('health-key')
  await key.getByRole('button', { name: 'Phrase erzeugen' }).click({ timeout: 20_000 })
  await key.getByRole('checkbox').check()
  await key.getByRole('button', { name: 'Schlüssel anlegen' }).click()
  await key.getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await expect(key.getByRole('status')).toBeVisible({ timeout: 20_000 })
  const alive = () => server.health.filter((r) => !r.deleted_at).length
  const before = alive()
  expect(before, 'sieben Einträge und die Einwilligungen').toBe(8)
  await page.evaluate((v) => localStorage.setItem('kydon.billing.v1', v), BILLING(false)['kydon.billing.v1'])
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('gate-health')).toBeVisible({ timeout: 20_000 })
  await entries(page, 'lab').locator('summary').click()
  await entries(page, 'lab').locator('[data-entry="l1"]').getByRole('button', { name: 'Löschen' }).click()
  await expect.poll(() => ids(page, 'labs')).toEqual(['l2'])
  await key.getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await expect.poll(alive, { timeout: 20_000 }).toBe(before - 1)
  await key.getByRole('button', { name: 'Zweitschrift löschen' }).click()
  await key.getByRole('alert').getByRole('button').click()
  await expect.poll(alive, { timeout: 20_000 }).toBe(0)
  await expect(key, 'eine neue entsteht hier nicht').toHaveCount(0)
})

test('ohne Stufe und ohne Angaben steht nur die Schranke', async ({ browser }) => {
  const { page } = await open(browser, start((s) => {
    s.athletes[0].health = person('x', 'x').health
    s.athletes[0].peakWeeks = []
  }))
  await expect(page.getByTestId('gate-health')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1_000)
  for (const id of ['health-entries', 'health-consent', 'health-key']) await expect(page.getByTestId(id)).toHaveCount(0)
  await page.goto('/peakweek', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('gate-peakWeek')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('Noch kein Wettkampf angelegt.')).toHaveCount(0)
})

test('Peak Week ohne Stufe: lesen und löschen, nichts Neues', async ({ browser }) => {
  const { page } = await open(browser, start(), false, '/peakweek')
  await expect(page.getByTestId('gate-peakWeek')).toBeVisible({ timeout: 20_000 })
  const weeks = (): Promise<{ days: unknown[] }[]> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].peakWeeks)
  await expect(page.getByTestId('peak-day-2026-12-10')).toContainText('71,2 kg')
  await expect(page.getByRole('button', { name: 'Neuer Wettkampf' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Tag eintragen' })).toHaveCount(0)
  await page.getByTestId('peak-day-2026-12-10').getByRole('button', { name: 'Löschen' }).click()
  await expect.poll(async () => (await weeks())[0].days.length).toBe(0)
  await page.getByTestId('peak-p1').getByRole('button', { name: 'Löschen' }).click()
  await expect.poll(weeks).toEqual([])
})

test('mit Stufe lassen sich auch einzelne Tage von Symptomen, Zyklus und Körperbild löschen', async ({ browser }) => {
  const { page } = await open(browser, start(), true)
  await expect(page.getByTestId('symptom-panel')).toBeVisible({ timeout: 20_000 })
  await expect(entries(page, 'lab'), 'Laborwerte haben ihren Abschnitt').toHaveCount(0)
  for (const category of ['symptoms', 'cycle', 'selfImage'] as const) {
    await entries(page, category).locator('summary').click()
    await entries(page, category).getByRole('button', { name: 'Löschen' }).click()
    await expect.poll(() => ids(page, category)).toEqual([])
  }
  expect(await ids(page, 'labs')).toEqual(['l1', 'l2'])
})

test('im Team ist offen, wer die eigene Person ist: Der Abgleich ruht, und der Bildschirm sagt es, bis es feststeht', async ({ browser }) => {
  const { server, page } = await open(browser, start(), true)
  const key = page.getByTestId('health-key')
  await key.getByRole('button', { name: 'Phrase erzeugen' }).click({ timeout: 20_000 })
  await key.getByRole('checkbox').check()
  await key.getByRole('button', { name: 'Schlüssel anlegen' }).click()
  await key.getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await expect(key.getByText('hochgeladen')).toBeVisible({ timeout: 20_000 })
  await expect(key.getByTestId('health-self-unknown')).toHaveCount(0)
  await expect.poll(() => server.documents.some((d) => d.owner_id === USER), { timeout: 20_000 }).toBe(true)
  // Im Team, und das eigene Konto sagt nicht, wer sie dort ist.
  await page.goto('about:blank')
  const eigenes = server.documents.filter((d) => d.owner_id === USER)
  server.documents = [server.stamp({ ...structuredClone(eigenes[0]), owner_id: TRAINER, athlete_id: 'n1' })]
  server.pools[USER] = TRAINER
  const zeilen = structuredClone(server.health)
  await page.addInitScript(([owner, me]) => {
    const state = JSON.parse(localStorage.getItem('kydon.sync.v1') ?? '{}')
    if (state.pool === me) localStorage.setItem('kydon.sync.v1', JSON.stringify({ ...state, pool: owner, self: null, born: null }))
  }, [TRAINER, USER] as const)
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  const hinweis = key.getByTestId('health-self-unknown')
  await expect(hinweis).toContainText('Darum ruht der Abgleich deiner Gesundheitsdaten', { timeout: 20_000 })
  await key.getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await expect(key.getByRole('button', { name: 'Jetzt abgleichen' })).toBeEnabled({ timeout: 20_000 })
  await expect(hinweis).toBeVisible()
  await expect(key.getByRole('alert'), 'gesagt wird es einmal').toHaveCount(0)
  expect(server.health).toEqual(zeilen)
  server.documents.push(...eigenes)
  await key.getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await expect(hinweis).toHaveCount(0, { timeout: 20_000 })
})

test('im Team ohne Personenkennung: Der Bildschirm fragt, schlägt nichts vor, und nach der Antwort läuft der Abgleich', async ({ browser }) => {
  const { server, page } = await open(browser, start(), true)
  const key = page.getByTestId('health-key')
  await key.getByRole('button', { name: 'Phrase erzeugen' }).click({ timeout: 20_000 })
  await key.getByRole('checkbox').check()
  await key.getByRole('button', { name: 'Schlüssel anlegen' }).click()
  await key.getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await expect(key.getByText('hochgeladen')).toBeVisible({ timeout: 20_000 })
  await expect.poll(() => server.documents.some((d) => d.owner_id === USER), { timeout: 20_000 }).toBe(true)
  await page.goto('about:blank')
  const eigene = server.documents.find((d) => d.owner_id === USER)!
  eigene.person_uid = null
  for (const [id, name] of [['n1', 'Ada'], ['n2', 'Cem']]) server.documents.push(server.stamp({ ...structuredClone(eigene), owner_id: TRAINER, athlete_id: id, document: { ...(eigene.document as object), id, name } }))
  server.pools[USER] = TRAINER
  await page.addInitScript(([owner, me]) => {
    const state = JSON.parse(localStorage.getItem('kydon.sync.v1') ?? '{}')
    if (state.pool === me) localStorage.setItem('kydon.sync.v1', JSON.stringify({ ...state, pool: owner, self: null }))
  }, [TRAINER, USER] as const)
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  const frage = key.getByTestId('health-self-question')
  await expect(frage.getByText('Welcher Eintrag im Team bist du?')).toBeVisible({ timeout: 20_000 })
  const ich = frage.getByRole('radio', { name: /^Ada/ })
  await expect(ich).toBeVisible({ timeout: 20_000 })
  for (const r of await frage.getByRole('radio').all()) await expect(r).not.toBeChecked()
  await expect(frage.getByRole('button', { name: 'Antwort speichern' })).toBeDisabled()
  await ich.check()
  await frage.getByRole('button', { name: 'Antwort speichern' }).click()
  await expect(frage).toHaveCount(0, { timeout: 20_000 })
  await expect(key.getByTestId('health-self-unknown')).toHaveCount(0)
  // Entscheidung 2 vom 24.12.: Die Antwort gilt am Gerät und lässt sich berichtigen. Sie schreibt niemandem eine Kennung fest.
  expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.sync.v1')!) as { self: string }).self)).toBe('n1')
  await expect(key.getByRole('button', { name: 'Das stimmt nicht' })).toBeVisible()
  const kennung = (owner: string, id: string) => server.documents.find((d) => d.owner_id === owner && d.athlete_id === id)!.person_uid
  expect([kennung(TRAINER, 'n1'), kennung(TRAINER, 'n2'), kennung(USER, eigene.athlete_id as string)]).toEqual([null, null, null])
})
