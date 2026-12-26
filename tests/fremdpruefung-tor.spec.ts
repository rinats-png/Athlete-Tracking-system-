import { expect, test, type Browser, type Page } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { grantConsent } from '../src/domain/health'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { stubSession } from './helpers'
import { schreibaufrufe } from './schreibaufrufe'
import { Geraet, KernServer } from './syncKern'
import { AT, FakeServer, TRAINER, USER, device, filledStore, leaveAnyway, syncRun, versperren } from './syncServer'

/**
 * Gegenfälle zum Tor für ausgehende Schreibaufrufe und zur Schranke vor
 * fremdem Bestand (Bericht: docs/sprint/FREMDPRUEFUNG-P0.md, Stände 92a348e4 und 15001be0).
 * Rot heisst: der Fehler ist nachgestellt und noch offen.
 *
 * Gegen den nachgestellten Server; nur synthetische Daten.
 */

test.beforeEach(() => { test.setTimeout(150_000) })

/* ---------- Fremder Bestand auf den Seiten ---------- */

/** Jede Angabe von A trägt einen Wert, den es sonst nirgends gibt. */
const MARKEN = {
  labor: '4817', symptomnotiz: 'QSYMPTOM', zyklusnotiz: 'QZYKLUS', einschraenkung: 'QKREUZBAND', schlaf: '3,7', ruhepuls: '43', koerperfett: '31,9', planpuls: '177',
  /** Untergrenze der höchsten Pulszone, gerechnet aus dem Höchstpuls 199 des eingelesenen Laufs. */
  pulszonen: '183',
}
const MONTAG = (() => { const d = new Date(); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10) })()
const HEUTE = new Date().toISOString().slice(0, 10)

function kranker(): StoredData {
  const store = filledStore()
  const a = store.athletes[0]
  a.name = 'Ada'
  a.profile = { ...a.profile, birthDate: '1998-04-02', onboardingCompletedAt: AT, restingHr: 43, constraints: `${MARKEN.einschraenkung} links` }
  a.health = {
    ...grantConsent(grantConsent(grantConsent(a.health, 'lab', AT), 'symptoms', AT), 'cycle', AT),
    labs: [{ id: 'l1', day: '2026-12-01', marker: 'ferritin', value: 4817, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: AT, updatedAt: AT }],
    symptoms: [{ id: 's1', day: HEUTE, items: [{ key: 'injury', severity: 3 }], note: MARKEN.symptomnotiz, createdAt: AT, updatedAt: AT }],
    cycle: [{ id: 'z1', day: HEUTE, phase: 'luteal', bleeding: null, note: MARKEN.zyklusnotiz, createdAt: AT, updatedAt: AT }],
  }
  a.biometrics = [{ id: 'b1', measuredOn: HEUTE, bodyWeightKg: 70, bodyFatPercent: 31.9, restingHr: 43, createdAt: AT }]
  a.diary = [{ id: 'd1', day: HEUTE, weightKg: 70, sleepHours: 3.7, sleepQuality: 1, energy: 1, stress: 5, soreness: 5, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: AT }]
  a.activities = [{ id: 'k1', source: 'fit', startedAt: `${HEUTE}T06:00:00.000Z`, day: HEUTE, hour: 7, sport: 'run', name: 'Lauf', distanceM: 10_000, movingS: 3000, elapsedS: 3000, avgHr: 187, maxHr: 199, elevM: null, gear: null, calories: null, cadence: null }]
  const session = (day: number) => ({ id: `s${day}`, day, weekFrom: 1, weekTo: 2, kind: 'own', title: `Einheit ${day}`, blocks: [], note: '', ruleId: null, ruleVersion: null, primaryIntent: 'AEROBIC_BASE', evidenceStrength: null, evidenceSpecificity: null, plannedDurationMin: 45, highIntensity: false, retestMetric: '', coachModified: false, coachModificationReason: null })
  a.trainingBlocks = [{ id: 'bf', name: 'Plan', family: 'hybrid', disciplineId: null, phase: 'BUILD', startDay: MONTAG, weeks: 2, retestMetrics: [], templateId: null, assignmentId: null, eventDay: null, sessions: [1, 3, 5].map(session), completions: [{ sessionId: 's1', day: MONTAG, durationMin: 45, rpe: 8, diarySessionId: null, avgHr: 177, maxHr: 178, feedback: null, pain: true, planDay: null, sets: [], swaps: [] }], libraryPlanId: null, libraryVersion: null, planVersion: 1, adjustments: [], moves: [], status: 'active', createdAt: AT, updatedAt: AT }] as unknown as StoredAthlete['trainingBlocks']
  return store
}

/** A arbeitet und meldet sich ab; am selben Gerät meldet sich B an. */
async function uebergabe(browser: Browser, store: StoredData, extra: Record<string, string> = {}, vorher?: (page: Page, server: FakeServer) => Promise<void>) {
  const server = new FakeServer()
  server.pools = { [USER]: USER, [TRAINER]: TRAINER }
  const { page, context } = await device(browser, server, store, extra)
  await syncRun(page)
  await vorher?.(page, server)
  // Seit K-043 kommt der Bestand von A beim Wechsel beiseite. Hier geht das nicht: er liegt noch da, wie früher immer.
  await versperren(page)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await leaveAnyway(page)
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 20_000 })
  await context.unroute('**/*.supabase.co/**')
  await server.attach(context, TRAINER)
  const anmelden = async () => {
    await page.getByLabel('E-Mail').fill('pruef@baseline.test')
    await page.getByLabel('Passwort').fill('einLangesPasswort')
    await page.getByRole('button', { name: 'Anmelden' }).click()
    await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.auth') != null), { timeout: 20_000 }).toBe(true)
    await page.waitForTimeout(500)
  }
  await anmelden()
  return { server, page, context }
}

const SEITEN = ['/', '/woche', '/brief', '/fragen', '/uebersicht', '/performance', '/cockpit', '/belastung', '/hinweise', '/tagebuch', '/checkin', '/training', '/analyse/laeufe', '/analyse', '/plan', '/plan/block', '/plan/heute', '/verlauf', '/verlauf/werte', '/verlauf/kalender', '/gesundheit', '/beobachtung', '/hrv-messung', '/peakweek', '/fuel', '/ernaehrung', '/bericht', '/einseiter', '/profil']

/** Text und Feldinhalte der Seite. */
const zuSehen = (page: Page) => page.evaluate(() => `${document.body.innerText}\n${[...document.querySelectorAll('input,textarea')].map((e) => (e as HTMLInputElement).value).join('\n')}`)
async function funde(page: Page, seiten = SEITEN) {
  const out: string[] = []
  for (const seite of seiten) {
    await page.goto(seite, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(1_300)
    const text = await zuSehen(page)
    for (const [name, wert] of Object.entries(MARKEN)) {
      if (new RegExp(`(?<![\\d.,:])${wert.replace(',', '[.,]')}(?![\\d:]|[.,][1-9])`).test(text.replace(/(\d)[.’'](\d{3})\b/g, '$1$2'))) out.push(`${seite}: ${name}`)
    }
  }
  return out
}

test('T0 Gegenprobe: A selbst sieht seine Angaben auf den Seiten', async ({ browser }) => {
  const server = new FakeServer()
  const { page } = await device(browser, server, kranker())
  await syncRun(page)
  const gesehen = await funde(page)
  console.log(`A sieht: ${gesehen.join(' | ')}`)
  for (const name of ['labor', 'einschraenkung', 'schlaf', 'ruhepuls', 'koerperfett', 'pulszonen']) expect(gesehen.some((f) => f.endsWith(name)), name).toBe(true)
})

test('T1 Rundgang als B vor dem Bestand von A: nichts Gesundheitsnahes auf den Seiten', async ({ browser }) => {
  const { page } = await uebergabe(browser, kranker())
  const gesehen = await funde(page)
  console.log(`B sieht: ${gesehen.join(' | ')}`)
  expect(gesehen).toEqual([])
})

/** Was nur der Trainer sieht, und die Suche mit den Angaben als Suchwort. */
const TRAINERSEITEN = ['/trainer', '/trainer/team', '/trainer/wochenbericht', '/trainer/gruppenbericht', '/trainer/heatmap', '/trainer/vergleich', '/trainer/nachweis', '/trainer/testtag', '/trainer/gruppentest', '/trainer/kiosk', '/suche', '/suche?q=QKREUZBAND', '/suche?q=ferritin', '/', '/hinweise']
/** Der Wochenbericht sagt, was er aus Check-ins und Tagebuch weiss, in Sätzen ohne Merkwert. */
async function wochenbericht(page: Page) {
  await page.goto('/trainer/wochenbericht', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('report-body')).toBeVisible({ timeout: 20_000 })
  return page.getByTestId('report-body').innerText()
}

test('T10 Trainermodus als B: Trainerseiten, Wochenbericht und Suche zeigen nichts Gesundheitsnahes von A', async ({ browser }) => {
  const store = kranker()
  store.role = 'coach'
  store.athletes[0].isSelf = false
  let beiA = ''
  const { page } = await uebergabe(browser, store, {}, async (first) => {
    beiA = await wochenbericht(first)
    console.log(`A, Wochenbericht: ${beiA.replace(/\n+/g, ' | ')}`)
    console.log(`A sieht: ${(await funde(first, TRAINERSEITEN)).join(' | ')}`)
  })
  expect(beiA, 'Gegenprobe: A hat einen Check-in').toMatch(/Check-in an 1/)
  // Für B gibt es hier niemanden, also auch keinen Bericht.
  await page.goto('/trainer/wochenbericht', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Noch keine Athleten' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('report-body')).toHaveCount(0)
  const gesehen = await funde(page, TRAINERSEITEN)
  console.log(`B sieht: ${gesehen.join(' | ')}`)
  // Das Suchwort selbst steht im Suchfeld, das ist kein Fund.
  expect(gesehen.filter((f) => !f.startsWith('/suche?q=QKREUZBAND'))).toEqual([])
})

test('T2 Export als B: nichts von A in der Datei', async ({ browser }) => {
  const { page } = await uebergabe(browser, kranker())
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('foreign-store')).toBeVisible({ timeout: 20_000 })
  const datei = page.waitForEvent('download')
  await page.getByRole('button', { name: /export/i }).first().click()
  const text = readFileSync(await (await datei).path(), 'utf-8')
  expect(text, 'gar nichts von A').not.toContain('Ada')
  expect(['4817', MARKEN.symptomnotiz, MARKEN.zyklusnotiz].filter((m) => text.includes(m))).toEqual([])
})

test('T3 Athletendatei im Trainermodus: B bekommt den Athleten von A nicht', async ({ browser }) => {
  const store = kranker()
  store.role = 'coach'
  const { page } = await uebergabe(browser, store)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('foreign-store')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('delete-account')).toBeVisible()
  // Als Muster, sonst zählt die Sprachauswahl mit («SvenskaDansk»).
  await expect(page.getByText(/Ada/)).toHaveCount(0)
  const ausgeben = page.getByRole('button', { name: 'Athlet ausgeben' })
  if (!(await ausgeben.count())) return
  const datei = page.waitForEvent('download')
  await ausgeben.first().click()
  const text = readFileSync(await (await datei).path(), 'utf-8')
  expect(text, 'gar nichts von A').not.toContain('Ada')
  expect(['"value": 4817', MARKEN.symptomnotiz, MARKEN.zyklusnotiz, '"sleepHours": 3.7', '"pain": true'].filter((m) => text.includes(m))).toEqual([])
})

test('T4 Quarantäne: B kann die abgewiesenen Gesundheitseinträge von A nicht als Datei speichern', async ({ browser }) => {
  const store = kranker()
  // Ein Laborwert, den die Prüfung abweist.
  store.athletes[0].health.labs.push({ ...store.athletes[0].health.labs[0], id: 'l2', day: 'kaputt', note: 'QLABORNOTIZ' })
  const { page } = await uebergabe(browser, store, {}, async (first) => {
    // Der Abgleich schreibt den Bestand ohne den abgewiesenen Eintrag; hier liegt noch einer.
    await first.evaluate((s) => localStorage.setItem('kydon.data.v1', s), JSON.stringify(store))
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('foreign-store')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1_500)
  const knopf = page.getByTestId('rejected-notice').getByRole('button')
  if (!(await knopf.count())) return
  const datei = page.waitForEvent('download')
  await knopf.click()
  expect(readFileSync(await (await datei).path(), 'utf-8').includes('QLABORNOTIZ'), 'Rohwert von A in der Datei').toBe(false)
})

test('T5 B löscht sein eigenes Konto: der Bestand von A, der noch nicht oben ist, bleibt', async ({ browser }) => {
  const { server, page, context } = await uebergabe(browser, filledStore(), {}, async (first) => {
    // Der Dienst nimmt nichts mehr an: die letzte Notiz liegt nur auf diesem Gerät.
    await first.context().route('**/rest/v1/**', (r) => r.abort())
    await first.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      s.athletes[0].notes = 'QNURHIER'
      localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    })
  })
  // Das Räumen leert auch die Marke des Prüfgeräts (`device`): ohne sie legte der Prüfaufbau den Bestand neu an.
  await page.evaluate(() => { const leeren = Storage.prototype.clear; Storage.prototype.clear = function () { const war = this === sessionStorage; leeren.call(this); if (war) sessionStorage.setItem('geraet', '1') } })
  await context.addInitScript(() => { const leeren = Storage.prototype.clear; Storage.prototype.clear = function () { const war = this === sessionStorage; leeren.call(this); if (war) sessionStorage.setItem('geraet', '1') } })
  await context.route('**/functions/v1/delete-account', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '{"ok":true}' }))
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('foreign-store')).toBeVisible({ timeout: 20_000 })
  expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1')?.includes('QNURHIER')), 'vor dem Löschen liegt er da').toBe(true)
  expect(JSON.stringify(server.documents).includes('QNURHIER'), 'auf dem Server liegt er nicht').toBe(false)
  await page.getByTestId('delete-account').click()
  const warnung = await page.getByRole('alertdialog').innerText()
  await page.getByTestId('delete-account-confirm').click()
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 20_000 })
  const bleibt = await page.evaluate(async () => {
    if (JSON.stringify({ ...localStorage }).includes('QNURHIER')) return true
    const db = await new Promise<IDBDatabase | null>((done) => { const r = indexedDB.open('kydon'); r.onsuccess = () => done(r.result); r.onerror = () => done(null) })
    if (!db) return false
    for (const name of [...db.objectStoreNames]) {
      const all = await new Promise<unknown[]>((done) => { const r = db.transaction(name).objectStore(name).getAll(); r.onsuccess = () => done(r.result); r.onerror = () => done([]) })
      try { if (JSON.stringify(all).includes('QNURHIER')) return true } catch { /* Schlüssel lassen sich nicht lesen */ }
    }
    return false
  })
  console.log(`Warnung vor dem Löschen: ${warnung.replace(/\s+/g, ' ')}`)
  expect(bleibt || /ander(es|en) Konto/i.test(warnung), 'erhalten, oder wenigstens gewarnt').toBe(true)
})

/* ---------- Bestand ohne Eigentümer ---------- */

test('T6 Altbestand ohne Eigentümer: für das angemeldete Konto ist kein Nebenweg gesperrt', async () => {
  const server = new KernServer()
  const g = await Geraet.neu(server, filledStore(), USER)
  g.k.openTabFor(USER)
  expect(g.speicher.getItem('kydon.sync.user')).toBeNull()
  const gesendet: string[] = []
  const alt = server.request.bind(server)
  server.request = async (user, input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url
    if (url.includes('/auth/')) return alt(user, input, init)
    if ((init.method ?? 'GET') !== 'GET') gesendet.push(url)
    return new Response(init.method && init.method !== 'GET' ? '[{}]' : '[]', { status: 200, headers: { 'content-type': 'application/json' } })
  }
  const w = g.k.nebenwege
  const wege: [string, () => Promise<unknown>][] = [
    ['Abo', () => w.enableFeed('BEGIN:VEVENT')],
    ['Check-ins', () => w.publishCheckins([{ day: HEUTE, energy: 3, soreness: 3, stress: 3 }])],
    ['Plan zuweisen', () => w.offerAssignment('x', 'Plan', {}, true)],
    ['Erledigtes', () => w.reportCompletion('x', { key: 's', day: HEUTE, durationMin: 30, rpe: 5, avgHr: null, maxHr: null })],
    ['Freigabe beenden', () => w.withdrawCheckins()],
    ['KI-Einwilligung', () => g.k.grantAiConsent(true)],
  ]
  for (const [name, ruf] of wege) {
    gesendet.length = 0
    await ruf()
    expect(gesendet.length, name).toBeGreaterThan(0)
  }
})

test('T7 Abgemeldet geöffnet, dann im selben Speicher angemeldet: der Gast wird nicht ausgesperrt', async () => {
  const server = new KernServer()
  const g = await Geraet.neu(server, filledStore(), USER)
  g.speicher.removeItem('kydon.auth')
  g.k.openTabFor(null)
  g.speicher.setItem('kydon.auth', JSON.stringify(stubSession(undefined, USER)))
  g.k.claimStore(USER)
  server.request = async (_u, input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url
    return new Response(url.includes('/auth/') ? JSON.stringify(stubSession(undefined, USER).user) : init.method && init.method !== 'GET' ? '[{}]' : '[]', { status: 200, headers: { 'content-type': 'application/json' } })
  }
  expect(await g.k.grantAiConsent(true)).toBe(true)
})

/* ---------- Die Suche im Quelltext ---------- */

/** Die Suche, mit der `ausgehend.spec.ts` arbeitet — nicht abgeschrieben. */
const suche = (text: string): string[] => schreibaufrufe(text).map((a) => a.text)

const SCHREIBWEISEN: Record<string, string> = {
  'Vergleichsfall wie im Bestand': "await supabase.from('push_due').upsert(row)",
  'mit Fragezeichen (so stand es bis zuletzt in push.ts)': "await supabase?.from('push_subscriptions').delete().eq('endpoint', e)",
  'mit Ausrufezeichen': "await supabase!.from('push_due').upsert(row)",
  'Client aus einem Aufruf': "await (await getSupabase())!.from('push_due').upsert(row)",
  'doppelte Anführungszeichen': 'await supabase.from("push_due").upsert(row)',
  'Tabelle in einer Konstanten': 'await supabase.from(TABELLE).upsert(row)',
  'rpc mit Fragezeichen': "await supabase?.rpc('respond_plan_assignment', args)",
  'rpc mit Typangabe': "await supabase.rpc<Row>('respond_plan_assignment', args)",
  'Funktion mit Fragezeichen': "await supabase?.functions.invoke('phrase', { body })",
  'Funktionen herausgezogen': "const { functions } = supabase; await functions.invoke('phrase', { body })",
  'fetch an den Dienst': "await fetch(`${url}/rest/v1/push_due`, { method: 'POST', body })",
}
for (const [name, zeile] of Object.entries(SCHREIBWEISEN)) {
  test(`T8 Suche nach Schreibaufrufen findet: ${name}`, () => {
    expect(suche(zeile).length).toBeGreaterThan(0)
  })
}

test('T9 Zweite Suche über den Syntaxbaum: heute geht kein weiterer Schreibaufruf am Tor vorbei', () => {
  const root = path.resolve(import.meta.dirname, '../src')
  const SCHREIBT = new Set(['insert', 'upsert', 'update', 'delete'])
  const LIEST = ['my_coaches', 'envelope_public_of', 'coach_shared_checkins', 'coach_plan_moves', 'coach_plan_progress', 'push_my_athletes', 'my_coach_plan_grant', 'my_coach_status', 'is_analytics_admin', 'my_pool_owner', 'my_account_deletion', 'my_data_deleted_at', 'linked_to_coach', 'team_goal_board']
  const vorbei: string[] = []
  for (const datei of readdirSync(root, { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f))) {
    const quelle = ts.createSourceFile(datei, readFileSync(path.join(root, datei), 'utf-8'), ts.ScriptTarget.Latest, true)
    const besuche = (n: ts.Node, imTor: boolean) => {
      let tor = imTor
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) {
        const was = n.expression.name.text
        if (was === 'send') tor = true
        const kette = n.expression.expression.getText(quelle)
        const name = n.arguments[0]?.getText(quelle).replace(/['"`]/g, '') ?? ''
        const trifft = (SCHREIBT.has(was) && /\.from\(|table\(\)|^table$/.test(kette)) || (was === 'rpc' && !LIEST.includes(name)) || (was === 'invoke' && /functions/.test(kette)) || was === 'updateUser' || was === 'sendBeacon'
        if (trifft && !imTor) vorbei.push(`${datei}: ${was} ${name}`.slice(0, 90))
      }
      if (ts.isCallExpression(n) && n.expression.getText(quelle) === 'fetch' && /method/.test(n.arguments[1]?.getText(quelle) ?? '')) vorbei.push(`${datei}: fetch`)
      ts.forEachChild(n, (c) => besuche(c, tor))
    }
    besuche(quelle, false)
  }
  console.log(vorbei.join('\n'))
  // `consentGrant` bekommt das Tor als `send` übergeben; dass es jeder Aufrufer tut, prüft ausgehend.spec.ts.
  const erlaubt = /^lib\/(supabase\/(sync|healthSync|sensitiveConsent|consentGrant|accountRole|auth|analyticsAdmin)|analytics)\.ts:/
  expect(vorbei.filter((v) => !erlaubt.test(v))).toEqual([])
})
