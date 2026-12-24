import { expect, test, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { openDemo, PLAN_OFF_REASON, PLAN_ON } from './helpers'

/**
 * TRF-1, Trainerfreigabe: vier getrennte Freigaben, nichts vorausgewählt,
 * Widerruf, Nachweis, unklare Bestandsfreigaben neu erfragen.
 *
 * Teil 1 läuft gegen eine ECHTE, isolierte Datenbank (nur 127.0.0.1):
 *   TRF_DB_URL=postgresql://postgres@127.0.0.1:<Port>/postgres
 * Ohne die Variable wird er übersprungen. Teil 2 fängt den Server ab.
 */
const DB_URL = process.env.TRF_DB_URL
const NEU = 'supabase/migrations/20261223190000_plan_share_consent.sql'

const ATHLET = '00000000-0000-4000-8000-000000000001'
const TRAINER = '00000000-0000-4000-8000-000000000002'
const FREMD = '00000000-0000-4000-8000-000000000003'
const AKTE = '00000000-0000-4000-8000-00000000000a'
const PLAN = { alt: '10000000-0000-4000-8000-000000000001', angebot: '10000000-0000-4000-8000-000000000002' }

/** Nur so viel Supabase, wie die Zuweisungs-Migrationen brauchen. */
const GERUEST = `
  do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  end $$;
  create schema auth; create schema cron;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create function cron.schedule(text, text, text) returns bigint language sql as $$ select 1::bigint $$;
  create table public.athletes (id uuid primary key, user_id uuid, first_name text, last_name text, birth_date date);
  create table public.coach_athlete_links (coach_id uuid, athlete_id uuid, status text);
  grant usage on schema public, auth to anon, authenticated;
  grant select on public.athletes, public.coach_athlete_links to authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
`

test.describe('TRF-1: Datenbank', () => {
  test.skip(!DB_URL, 'TRF_DB_URL fehlt (isolierte lokale Datenbank)')
  test.describe.configure({ mode: 'serial' })

  const name = `trf1_${process.pid}`
  const url = () => DB_URL!.replace(/\/[^/]*$/, `/${name}`)
  const psql = (ziel: string, args: string[]) => execFileSync('psql', [ziel, '-qAtX', '-v', 'ON_ERROR_STOP=1', ...args], { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim()
  const q = (sql: string) => psql(url(), ['-c', sql])
  /** Eine Anweisung als angemeldete Person, mit Zeilenschutz. */
  const als = (uid: string, sql: string) => psql(url(), ['-c', `set test.uid = '${uid}'`, '-c', 'set role authenticated', '-c', sql])
  const zuweisung = (id: string) => q(`select share_done, share_results, share_hr, share_details from public.plan_assignments where id = '${id}'`)
  const gemeldet = () => q(`select planned_day, sets is not null from public.plan_assignment_results where assignment_id = '${PLAN.alt}' order by session_key`)

  test.beforeAll(() => {
    expect(new URL(DB_URL!).hostname, 'nur eine lokale Datenbank').toBe('127.0.0.1')
    psql(DB_URL!, ['-c', `drop database if exists ${name}`])
    psql(DB_URL!, ['-c', `create database ${name}`])
    psql(url(), ['-c', GERUEST])
    for (const f of ['20261005100000_plan_assignments', '20261027100000_plan_assignment_details']) psql(url(), ['-f', `supabase/migrations/${f}.sql`])
    q(`insert into auth.users values ('${ATHLET}'), ('${TRAINER}'), ('${FREMD}');
       insert into public.athletes values ('${AKTE}', '${ATHLET}', 'Test', 'Person', '1990-01-01');
       insert into public.coach_athlete_links values ('${TRAINER}', '${AKTE}', 'active')`)
    // Bestand VOR der neuen Migration: angenommen, «Sätze» nur über die Vorauswahl an, schon gemeldet.
    q(`insert into public.plan_assignments (id, coach_id, athlete_id, name, payload, status, share_done, consent_attested_at)
       values ('${PLAN.alt}', '${TRAINER}', '${AKTE}', 'alt', '{}', 'accepted', true, now()),
              ('${PLAN.angebot}', '${TRAINER}', '${AKTE}', 'angebot', '{}', 'offered', false, now())`)
    als(ATHLET, `select public.report_plan_completion('${PLAN.alt}', 's1', '2026-12-01', 60, 7, null, null, '2026-11-30', '[{"name":"x"}]')`)
    als(ATHLET, `select public.report_plan_moves('${PLAN.alt}', '[{"key":"s2","from":"2026-12-02","to":"2026-12-03"}]')`)
    if (existsSync(NEU)) psql(url(), ['-f', NEU])
  })
  test.afterAll(() => { psql(DB_URL!, ['-c', `drop database if exists ${name} with (force)`]) })

  test('unklare Bestandsfreigabe: Trainer sieht Sätze und Verschiebungen nicht, gelöscht wird nichts', () => {
    expect(als(TRAINER, `select planned_day, sets from public.coach_plan_progress('${PLAN.alt}')`)).toBe('|')
    expect(als(TRAINER, `select count(*) from public.coach_plan_moves('${PLAN.alt}')`)).toBe('0')
    expect(gemeldet()).toBe('2026-11-30|t')
    expect(q(`select count(*) from public.plan_assignment_moves`)).toBe('1')
  })

  test('unklar: neue Meldungen nehmen keine Sätze an und überschreiben die alten nicht', () => {
    als(ATHLET, `select public.report_plan_completion('${PLAN.alt}', 's1', '2026-12-01', 61, 7, null, null)`)
    als(ATHLET, `select public.report_plan_completion('${PLAN.alt}', 's3', '2026-12-05', 40, 5, null, null, '2026-12-04', '[{"name":"y"}]')`)
    expect(gemeldet()).toBe('2026-11-30|t\n|f')
    expect(als(ATHLET, `select public.report_plan_moves('${PLAN.alt}', '[]')`)).toBe('f')
    expect(q(`select count(*) from public.plan_assignment_moves`)).toBe('1')
  })

  test('Angebot aus dem Bestand: Annehmen schaltet «Sätze» nicht ein', () => {
    als(ATHLET, `select public.respond_plan_assignment('${PLAN.angebot}', true, true, false, false)`)
    expect(zuweisung(PLAN.angebot)).toBe('t|f|f|f')
  })

  test('bestätigt: Trainer sieht; die Wahl steht mit Textfassung im Nachweis', () => {
    expect(als(ATHLET, `select public.set_plan_shares('${PLAN.alt}', true, false, false, true, 'fassung-1')`)).toBe('t')
    expect(als(TRAINER, `select count(*) from public.coach_plan_moves('${PLAN.alt}')`)).toBe('1')
    expect(als(TRAINER, `select planned_day from public.coach_plan_progress('${PLAN.alt}') where session_key = 's1'`)).toBe('2026-11-30')
    expect(als(ATHLET, `select share_done, share_details, details_confirmed, text_version from public.plan_share_events where assignment_id = '${PLAN.alt}' order by id desc limit 1`)).toBe('t|t|t|fassung-1')
  })

  test('Nachweis: nur die eigene Person liest, niemand schreibt oder ändert', () => {
    for (const wer of [TRAINER, FREMD]) expect(als(wer, 'select count(*) from public.plan_share_events')).toBe('0')
    expect(() => als(ATHLET, `insert into public.plan_share_events (assignment_id, share_done, share_results, share_hr, share_details, details_confirmed) values ('${PLAN.alt}', true, true, true, true, true)`)).toThrow()
    expect(() => als(ATHLET, 'delete from public.plan_share_events')).toThrow()
    expect(() => als(ATHLET, 'update public.plan_share_events set share_hr = true')).toThrow()
    expect(als(FREMD, `select public.set_plan_shares('${PLAN.alt}', true, true, true, true, 'x')`)).toBe('f')
  })

  test('ohne Antwort zu «Sätze» (null) bleibt der Stand; Widerruf von «Erledigt» nimmt «Sätze» mit und belebt sie nicht wieder', () => {
    als(ATHLET, `select public.set_plan_shares('${PLAN.alt}', true, true, false, null, 'fassung-1')`)
    expect(zuweisung(PLAN.alt)).toBe('t|t|f|t')
    als(ATHLET, `select public.set_plan_assignment_share('${PLAN.alt}', false, false, false)`)
    expect(zuweisung(PLAN.alt)).toBe('f|f|f|f')
    als(ATHLET, `select public.set_plan_assignment_share('${PLAN.alt}', true, false, false)`)
    expect(zuweisung(PLAN.alt)).toBe('t|f|f|f')
    expect(q(`select share_details from public.plan_share_events where assignment_id = '${PLAN.alt}' order by id desc limit 1`)).toBe('f')
  })

  // TRF-a: der Bildschirm ist älter als der Server; gesendet wird nur, was berührt wurde.
  const teil = (done: string, results: string, hr: string, details: string, wer = ATHLET) =>
    als(wer, `select public.set_plan_shares('${PLAN.alt}', ${done}, ${results}, ${hr}, ${details}, 'fassung-2')`)
  const nachweis = () => als(ATHLET, `select share_done, share_results, share_hr, share_details, answered from public.plan_share_events where assignment_id = '${PLAN.alt}' order by id desc limit 1`)

  test('nur der berührte Haken ändert sich; der Nachweis nennt ihn und belebt Widerrufenes nicht', () => {
    teil('true', 'true', 'true', 'true')
    expect(zuweisung(PLAN.alt)).toBe('t|t|t|t')
    expect(teil('null', 'null', 'false', 'null')).toBe('t')
    expect(zuweisung(PLAN.alt)).toBe('t|t|f|t')
    expect(teil('null', 'null', 'null', 'false')).toBe('t')
    expect(zuweisung(PLAN.alt)).toBe('t|t|f|f')
    expect(nachweis()).toBe('t|t|f|f|{details}')
    expect(teil('null', 'false', 'null', 'null')).toBe('t')
    expect(zuweisung(PLAN.alt)).toBe('t|f|f|f')
    expect(teil('null', 'null', 'null', 'true')).toBe('t')
    expect(nachweis()).toBe('t|f|f|t|{details}')
  })

  test('«Erledigt» anderswo widerrufen: ein anderer Haken schaltet es nicht wieder ein und meldet, dass er nicht wirkt', () => {
    expect(teil('false', 'null', 'null', 'null')).toBe('t')
    expect(zuweisung(PLAN.alt)).toBe('f|f|f|f')
    const vorher = q('select count(*) from public.plan_share_events')
    for (const an of [['null', 'true', 'null', 'null'], ['null', 'null', 'true', 'null'], ['null', 'null', 'null', 'true'], ['null', 'null', 'null', 'null']]) expect(teil(an[0], an[1], an[2], an[3])).toBe('f')
    expect(q('select count(*) from public.plan_share_events'), 'nichts geändert, nichts vermerkt').toBe(vorher)
    expect(teil('null', 'null', 'null', 'false')).toBe('t')
    expect(teil('true', 'null', 'null', 'null')).toBe('t')
    expect(zuweisung(PLAN.alt)).toBe('t|f|f|f')
  })

  test('Teilantwort: Fremde und Trainer bewirken nichts', () => {
    for (const wer of [FREMD, TRAINER]) expect(teil('null', 'null', 'true', 'null', wer)).toBe('f')
    expect(zuweisung(PLAN.alt)).toBe('t|f|f|f')
  })
})

// --- Oberfläche ---------------------------------------------------------------

const AID = '11111111-2222-4333-8444-555555555555'
const USER = { id: ATHLET, email: 'pruef@baseline.test' }
const PAYLOAD = { format: 'kydon-plan', version: 1, name: 'Vom Trainer', weeks: 4, phase: 'BUILD', sessions: [{ day: 2, intent: 'MAX_STRENGTH', title: 'Beine', note: '', minutes: 60, ruleId: null, exercises: [] }] }
const zeile = (over = {}) => ({ id: AID, athlete_id: 'ath-1', name: 'Vom Trainer', status: 'offered', share_done: false, share_results: false, share_hr: false, share_details: false, share_details_confirmed_at: null, created_at: '2026-10-05T08:00:00Z', payload: PAYLOAD, ...over })

async function angemeldet(page: Page, offers: unknown[], alterServer = false, antwort: () => boolean = () => true) {
  const calls: { rpc: string; body: Record<string, unknown> }[] = []
  await page.addInitScript((u) => {
    localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'stub', user: u }))
  }, USER)
  await page.route('**/*.supabase.co/**', async (route) => {
    const url = route.request().url()
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.includes('/auth/v1/user')) return json(USER)
    const rpc = /\/rpc\/(\w+)/.exec(url)?.[1]
    if (rpc) {
      calls.push({ rpc, body: JSON.parse(route.request().postData() ?? '{}') })
      if (alterServer && rpc === 'set_plan_shares') return json({ code: 'PGRST202', message: 'nicht vorhanden' }, 404)
      return json(rpc === 'set_plan_shares' ? antwort() : true)
    }
    if (url.includes('/rest/v1/plan_assignments')) return json(url.includes('status=in.') ? offers : [])
    return json([])
  })
  return calls
}

async function mitBlock(page: Page) {
  await openDemo(page)
  await page.evaluate((id) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    const now = new Date().toISOString()
    d.athletes[0].trainingBlocks = [{ id: 'x', name: 'Vom Trainer', family: null, disciplineId: null, phase: 'BUILD', startDay: '2026-10-05', weeks: 4, retestMetrics: [], templateId: null, assignmentId: id, eventDay: null, sessions: [], completions: [], status: 'active', createdAt: now, updatedAt: now }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, AID)
  await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
}

async function oeffneAngebot(page: Page) {
  await openDemo(page)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    d.athletes[0].trainingBlocks = []
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  })
  await page.goto('/plan', { waitUntil: 'domcontentloaded' })
  await page.getByTestId(`offer-open-${AID}`).click()
}

test.describe('TRF-1: Oberfläche', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)

  test('Angebot: keine der vier vorausgewählt, Erklärung da; Annehmen mit «Erledigt» allein gibt keine Sätze frei', async ({ page }) => {
    const calls = await angemeldet(page, [zeile()])
    await oeffneAngebot(page)
    await page.getByTestId('offer-share-done').check()
    for (const k of ['results', 'hr', 'details']) await expect(page.getByTestId(`offer-share-${k}`)).not.toBeChecked()
    await expect(page.getByTestId('offer-basis')).toContainText('Einwilligung')
    await page.getByTestId(`offer-accept-${AID}`).click()
    await expect(page.getByTestId(`offer-${AID}`)).toHaveCount(0)
    await expect.poll(() => calls.find((c) => c.rpc === 'set_plan_shares')?.body).toMatchObject({ p_done: true, p_results: false, p_hr: false, p_details: false, p_text: expect.any(String) })
  })

  test('Angebot: angehakte Sätze werden ausdrücklich freigegeben; alter Server bekommt die alten Aufrufe', async ({ page }) => {
    const calls = await angemeldet(page, [zeile()], true)
    await oeffneAngebot(page)
    await page.getByTestId('offer-share-done').check()
    await page.getByTestId('offer-share-details').check()
    await page.getByTestId(`offer-accept-${AID}`).click()
    await expect.poll(() => calls.find((c) => c.rpc === 'set_plan_assignment_details')?.body).toEqual({ p_id: AID, p_on: true })
  })

  test('unklare Bestandsfreigabe: nachgefragt, nicht angehakt; andere Haken lassen sie unberührt', async ({ page }) => {
    const calls = await angemeldet(page, [zeile({ status: 'accepted', share_done: true, share_details: true })])
    await mitBlock(page)
    await expect(page.getByTestId('share-details-unclear')).toBeVisible()
    await expect(page.getByTestId('share-details')).not.toBeChecked()
    await page.getByTestId('share-results').click()
    await expect(page.getByTestId('share-results')).toBeChecked()
    expect(calls.filter((c) => c.rpc === 'set_plan_shares').pop()!.body).toMatchObject({ p_done: null, p_results: true, p_hr: null, p_details: null })
    expect(calls.some((c) => c.rpc === 'set_plan_assignment_details')).toBe(false)
    await page.getByTestId('share-details-keep').click()
    await expect(page.getByTestId('share-details-unclear')).toHaveCount(0)
    await expect(page.getByTestId('share-details')).toBeChecked()
    expect(calls.filter((c) => c.rpc === 'set_plan_shares').pop()!.body).toMatchObject({ p_done: null, p_results: null, p_hr: null, p_details: true })
  })

  test('unklare Bestandsfreigabe: ablehnen widerruft', async ({ page }) => {
    const calls = await angemeldet(page, [zeile({ status: 'accepted', share_done: true, share_details: true })])
    await mitBlock(page)
    await page.getByTestId('share-details-stop').click()
    await expect(page.getByTestId('share-details-unclear')).toHaveCount(0)
    expect(calls.filter((c) => c.rpc === 'set_plan_shares').pop()!.body).toMatchObject({ p_done: null, p_results: null, p_hr: null, p_details: false })
  })

  test('«Erledigt» anderswo widerrufen: Einschalten hier wird abgelehnt, gemeldet, und der Bildschirm zeigt den Stand des Servers', async ({ page }) => {
    const stand = zeile({ status: 'accepted', share_done: true })
    await angemeldet(page, [stand], false, () => stand.share_done)
    await mitBlock(page)
    await expect(page.getByTestId('share-done')).toBeChecked()
    stand.share_done = false
    await page.getByTestId('share-hr').click()
    await expect(page.getByTestId('shares-message')).toBeVisible()
    await expect(page.getByTestId('share-done')).not.toBeChecked()
    await expect(page.getByTestId('share-hr')).not.toBeChecked()
  })

  test('alter Server: Teiländerung geht vom frischen Stand aus, nicht vom Bildschirm; «Sätze» allein lässt die anderen in Ruhe', async ({ page }) => {
    const stand = zeile({ status: 'accepted', share_done: true, share_results: true, share_hr: true, share_details: true, share_details_confirmed_at: undefined })
    const calls = await angemeldet(page, [stand], true)
    await mitBlock(page)
    await expect(page.getByTestId('share-hr')).toBeChecked()
    stand.share_hr = false // anderswo widerrufen
    await page.getByTestId('share-results').click()
    await expect(page.getByTestId('share-results')).not.toBeChecked()
    expect(calls.filter((c) => c.rpc === 'set_plan_assignment_share').map((c) => c.body)).toEqual([{ p_id: AID, p_done: true, p_results: false, p_hr: false }])
    await page.getByTestId('share-details').click()
    await expect(page.getByTestId('share-details')).not.toBeChecked()
    expect(calls.filter((c) => c.rpc === 'set_plan_assignment_share')).toHaveLength(1)
    expect(calls.filter((c) => c.rpc === 'set_plan_assignment_details').map((c) => c.body)).toEqual([{ p_id: AID, p_on: false }])
  })
})
