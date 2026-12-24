import { expect, test, type Browser } from '@playwright/test'
import { person, storeOf } from './syncKern'
import { device, FakeServer, USER, type Row } from './syncServer'

/**
 * Teamverwaltung: Was Trainer gelöscht haben, holt der Inhaber zurück oder löscht es endgültig (Entscheidung 6 vom 24.12.).
 * Dazu die Meldung einer falschen Zuordnung (19:00). Nachgestellter Server, erfundene Daten.
 */
const vor = (tage: number) => new Date(Date.now() - tage * 86_400_000).toISOString()
const zeile = (id: string, title: string): Row => ({ athlete_id: 'b1', kind: 'workout', entry_id: id, day: '2026-12-05', payload: { id, title, day: '2026-12-05', durationMin: 30, exercises: [] }, deleted_at: vor(2) })

async function auf(browser: Browser, rolle: 'owner' | 'coach', antwort: 'da' | 'alt' | 'fehler' = 'da') {
  const jetzt = new Date().toISOString()
  const status = { pool_owner: rolle === 'owner' ? USER : 'jemand', is_owner: rolle === 'owner', product: 'coach_team', limit: 30, seats: 2, measured: 2, window_start: vor(100), over_limit_since: null, auto_upgrade: false, interval: 'yearly', period_end: vor(-200), scheduled_product: null, has_subscription: true,
    team: { id: 't1', name: 'Halle', role: rolle, open_invites: 0, members: [{ user_id: USER, role: rolle, name: 'Ich', joined_at: jetzt }] } }
  const store = storeOf(person('athlete-1', 'Ada'), person('b1', 'Bea'))
  const { page } = await device(browser, new FakeServer(), { ...store, role: 'coach' } as typeof store, { 'kydon.billing.mode': 'on', 'kydon.coachStatus.v1': JSON.stringify({ raw: status, checkedAt: jetzt }) })
  const lage = { rows: [zeile('w1', 'Sprint'), zeile('w2', 'Zug')], parts: [{ id: 'k1', athlete_id: 'b1', kind: '', entry_id: '', lost: { trainingBlocks: [{ id: 'tb1', name: 'Kantonal', startDay: '2026-11-02', weeks: 4, sessions: [], completions: [] }] }, kept_at: vor(1) }] as Row[], rufe: [] as Row[], lesen: 0, antwort }
  await page.route(/\/rest\/v1\/rpc\/my_coach_status/, (r) => r.fulfill({ json: status }))
  await page.route(/\/rest\/v1\/(athlete_series\?.*for_owner|athlete_kept)/, (r) => {
    lage.lesen++
    if (lage.antwort === 'alt') return r.fulfill({ status: 400, json: { code: '42703', message: 'column does not exist' } })
    if (lage.antwort === 'fehler') return r.fulfill({ status: 500, json: { message: 'x' } })
    return r.fulfill({ json: r.request().url().includes('athlete_kept') ? lage.parts : lage.rows })
  })
  await page.route(/\/rest\/v1\/rpc\/(restore|finalize)_trainer_deleted/, (r) => {
    const args = r.request().postDataJSON() as { p_rows: { entry_id: string }[] | null; p_parts: string[] | null }
    lage.rufe.push({ name: /rpc\/(\w+?)_/.exec(r.request().url())![1], ...args })
    const [n, m] = [lage.rows.length, lage.parts.length]
    lage.rows = args.p_rows ? lage.rows.filter((z) => !args.p_rows!.some((p) => p.entry_id === z.entry_id)) : []
    lage.parts = args.p_parts ? lage.parts.filter((z) => !args.p_parts!.includes(String(z.id))) : []
    return r.fulfill({ json: { status: 'ok', rows: n - lage.rows.length, parts: m - lage.parts.length } })
  })
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('team-panel')).toBeVisible({ timeout: 20_000 })
  return { page, lage, box: page.getByTestId('team-deleted') }
}

test('der Inhaber holt einen Eintrag zurück und löscht den Rest nach Rückfrage endgültig', async ({ browser }) => {
  const { lage, box } = await auf(browser, 'owner')
  await expect(box.getByTestId('team-deleted-item')).toHaveCount(3, { timeout: 20_000 })
  await expect(box).toContainText('Bea')
  await expect(box).toContainText('Kantonal')
  await box.getByTestId('team-deleted-item').filter({ hasText: 'Sprint' }).getByRole('button', { name: 'Zurückholen' }).click()
  await expect(box.getByRole('status')).toContainText('Zurückgeholt', { timeout: 20_000 })
  await expect(box.getByTestId('team-deleted-item')).toHaveCount(2)
  expect(lage.rufe).toEqual([{ name: 'restore', p_athlete_id: 'b1', p_rows: [{ kind: 'workout', entry_id: 'w1' }], p_parts: [] }])
  await box.getByRole('button', { name: 'Alles endgültig löschen …' }).click()
  expect(lage.rufe).toHaveLength(1)
  await box.getByRole('alertdialog').getByRole('button', { name: 'Abbrechen' }).click()
  await box.getByRole('button', { name: 'Alles endgültig löschen …' }).click()
  await box.getByRole('alertdialog').getByRole('button', { name: 'Endgültig löschen' }).click()
  await expect(box.getByTestId('team-deleted-item')).toHaveCount(0, { timeout: 20_000 })
  await expect(box.getByRole('status')).toContainText('Endgültig gelöscht')
  expect(lage.rufe[1]).toEqual({ name: 'finalize', p_athlete_id: 'b1', p_rows: null, p_parts: null })
})

test('ein Trainer im Team sieht davon nichts und fragt nicht danach', async ({ browser }) => {
  const { page, lage, box } = await auf(browser, 'coach')
  await page.waitForTimeout(3_000)
  await expect(box).toHaveCount(0)
  expect(lage.lesen).toBe(0)
})

test('ein Server ohne diesen Weg: nichts zu sehen; keine Antwort: das steht da, mit neuem Versuch', async ({ browser }) => {
  const alt = await auf(browser, 'owner', 'alt')
  await expect.poll(() => alt.lage.lesen, { timeout: 20_000 }).toBeGreaterThan(0)
  await expect(alt.box).toHaveCount(0)
  const { lage, box } = await auf(browser, 'owner', 'fehler')
  await expect(box).toContainText('liess sich nicht nachsehen', { timeout: 30_000 })
  lage.antwort = 'da'
  await box.getByRole('button', { name: 'Noch einmal nachsehen' }).click()
  await expect(box.getByTestId('team-deleted-item')).toHaveCount(3, { timeout: 20_000 })
})

test('falsche Zuordnung: anhalten und melden, ohne Namen; umgehängt oder gelöscht wird nichts', async ({ browser }) => {
  const { page, lage } = await auf(browser, 'owner')
  const box = page.getByTestId('wrong-person')
  await box.getByRole('button', { name: 'Kein Zugang zum anderen Konto? Melden' }).click()
  await box.getByRole('button', { name: 'Abgleich auf diesem Gerät anhalten' }).click()
  await expect(box.getByTestId('wrong-person-paused')).toContainText('Die Kopie im Konto bleibt')
  expect(await page.evaluate(() => localStorage.getItem('kydon.sync.enabled'))).toBe('off')
  await box.getByRole('combobox').selectOption('b1')
  const text = await box.getByTestId('report-mapping').locator('pre').innerText()
  expect(text).toContain(USER)
  expect(text).not.toContain('Bea')
  expect(lage.rufe).toEqual([])
})

test('Umzug beantragen: Name vorher, danach nur «wartet», und zurückziehen geht', async ({ browser }) => {
  const { page } = await auf(browser, 'owner')
  const rufe: string[] = []
  let zeilen: Row[] = []
  await page.route(/\/rest\/v1\/person_moves/, (r) => r.fulfill({ json: zeilen }))
  await page.route(/\/rest\/v1\/rpc\/(preview_person_move|request_person_move|withdraw_person_request)/, (r) => {
    const name = r.request().url().split('/').pop()!
    rufe.push(name)
    if (name === 'preview_person_move') return r.fulfill({ json: { status: 'ok', name: 'Cem', series: 2, sensitive: false, athlete_id: 'x' } })
    if (name === 'withdraw_person_request') zeilen = []
    else zeilen = [{ id: 'm1', person_uid: 'u-cem', from_owner: 'jemand', from_athlete: 'x', offered_at: vor(0), expires_at: vor(-14), requested_at: vor(0), accepted_at: null, rejected_at: null, cancelled_at: null }]
    return r.fulfill({ json: name === 'withdraw_person_request' ? { status: 'ok' } : { status: 'requested', move: 'm1', expires_at: vor(-14) } })
  })
  const box = page.getByTestId('person-move')
  await box.getByRole('button', { name: 'Für dieses Konto beantragen' }).click()
  await box.getByRole('textbox').fill('code')
  await box.getByRole('button', { name: 'Ansehen' }).click()
  await expect(box.getByRole('alertdialog')).toContainText('Cem')
  expect(rufe).toEqual(['preview_person_move'])
  await box.getByRole('button', { name: 'Umzug beantragen' }).click()
  await expect(box.getByTestId('person-move-done')).toContainText('noch nichts umgezogen')
  await expect(box.getByTestId('person-moves')).toContainText('wartet auf die Prüfung')
  expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.data.v1')!) as { athletes: unknown[] }).athletes.length)).toBe(2)
  await box.getByRole('button', { name: 'Zurückziehen' }).click()
  await expect(box.getByTestId('person-moves')).toHaveCount(0)
})
