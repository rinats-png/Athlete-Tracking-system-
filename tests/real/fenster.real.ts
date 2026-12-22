import { createHash } from 'node:crypto'
import { expect, test, type Locator } from '@playwright/test'
import { AI_CONSENT_VERSION } from '../../supabase/functions/_shared/phrase'
import { abgleichen, abmelden, anmelden, bestand, ungesendet, type Geraet } from './geraet'
import { ausgelaufen } from './handgriffe'
import { befunde, einGeraet, gesundheit, lebende, neu, offen, schichtAbgleichen, trainerMitSchluessel, verknuepfen } from './schicht'
import { ausfuehren, festhalten, konto, rpc, sql, type Konto } from './stack'

/**
 * Das Tor für ausgehende Schreibaufrufe am echten Stack.
 *
 * F: ein Fenster, das noch das frühere Konto zeigt, schreibt nichts in das
 * Konto, das sich inzwischen angemeldet hat. N: die Gegenprobe. Im eigenen
 * Konto müssen alle Wege weiter gehen, auch gleich nach dem Anmelden und wenn
 * der Anmeldeschlüssel gerade erneuert wird.
 */

test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})

const PLAN = { format: 'kydon-plan', version: 1, name: 'Vom Trainer', weeks: 4, phase: 'BUILD', sessions: [{ day: 2, intent: 'MAX_STRENGTH', title: 'Beine', note: '', minutes: 60, ruleId: null, exercises: [] }] }
async function anbieten(trainer: Konto, athlet: string): Promise<string> {
  const r = await rpc(trainer.token, 'offer_plan_assignment', { p_athlete_id: athlet, p_name: 'Vom Trainer', p_payload: PLAN, p_consent_attested: true })
  expect(r.status, 'Ausgangslage: der Plan ist angeboten').toBe(200)
  return r.body as string
}
const zuweisung = (id: string) => sql<{ status: string }>(`select status from public.plan_assignments where id = '${id}'`)[0].status
const kontozeile = (k: Konto) => sql<{ role: string; self_testing: boolean; health_salt: string | null }>(`select role, self_testing, health_salt from public.accounts where id = '${k.id}'`)[0]
const freigaben = (k: Konto) => sql(`select 1 from public.health_shares where owner_id = '${k.id}'`).length
const imTeam = (k: Konto) => sql(`select 1 from public.team_members where user_id = '${k.id}'`).length

/** Ein Team mit offenem Beitrittscode. */
async function teamCode(nr: string): Promise<string> {
  const inhaber = await konto(nr, 'coach')
  ausfuehren(`insert into public.entitlements (user_id, product, status, source, started_at) values ('${inhaber.id}', 'coach_team', 'active', 'pruefung', now())`)
  expect((await rpc(inhaber.token, 'create_team', { p_name: 'Prüfteam' })).status).toBe(200)
  const r = await rpc(inhaber.token, 'create_team_invite', { p_email: null })
  expect(r.status, 'Ausgangslage: Beitrittscode').toBe(200)
  const zeile = (Array.isArray(r.body) ? r.body[0] : r.body) as string | { token: string }
  return typeof zeile === 'string' ? zeile : zeile.token
}

/** Tippen, wenn es sich tippen lässt; ein gesperrter oder verschwundener Knopf ist hier auch recht. */
const versuchen = (knopf: Locator) => knopf.click({ timeout: 6_000 }).then(() => 'getippt', () => 'ging nicht')

/** In einem zweiten Fenster A abmelden und B anmelden; das bisherige bleibt offen, wie es war. */
async function wechselImZweiten(g: Geraet, b: Konto) {
  const altes = g.page
  g.page = await g.context.newPage()
  await abmelden(g)
  await anmelden(g, b)
  await altes.bringToFront()
  return altes
}

test('F1 altes Fenster von A, angemeldet ist B: weder Gesundheitsfreigabe noch neue Phrase treffen das Konto von B', async ({ browser }) => {
  const { trainer } = await trainerMitSchluessel(browser, 'f1-tr')
  const { k: a, eins: g } = await einGeraet(browser, 'f1a')
  const b = await konto('f1b')
  await verknuepfen(trainer, a)
  await verknuepfen(trainer, b)
  // B hat selbst schon Gesundheitszeilen und eine Phrase.
  ausfuehren(`insert into public.health_entries (owner_id, athlete_id, entry_id, payload) select '${b.id}', 'von-b', entry_id, payload from public.health_entries where owner_id = '${a.id}'`)
  ausfuehren(`update public.accounts set health_salt = 'SalzVonBSalzVonB', health_verifier = (select health_verifier from public.accounts where id = '${a.id}') where id = '${b.id}'`)
  g.netz = true
  await gesundheit(g)
  await expect(g.page.getByTestId('share-row-lab').getByRole('button', { name: 'Freigeben' })).toBeVisible({ timeout: 20_000 })
  const vorher = { a: kontozeile(a), b: kontozeile(b), zeilenA: lebende(a) }

  const altes = await wechselImZweiten(g, b)
  const freigeben = await versuchen(altes.getByTestId('share-row-lab').getByRole('button', { name: 'Freigeben' }))
  await altes.waitForTimeout(4_000)
  const nachFreigabe = { a: freigaben(a), b: freigaben(b) }
  await versuchen(altes.getByTestId('health-key').getByRole('button', { name: 'Neue Phrase', exact: true }))
  const phrase = await versuchen(altes.getByTestId('health-key').getByRole('button', { name: 'Neue Phrase erzeugen' }))
  await altes.waitForTimeout(4_000)
  const nachher = { a: kontozeile(a), b: kontozeile(b), zeilenA: lebende(a) }
  festhalten('f1', { freigeben, phrase, nachFreigabe, vorher, nachher, zeilenB: lebende(b) })
  expect.soft(nachFreigabe, 'Freigaben auf dem Server').toEqual({ a: 0, b: 0 })
  expect.soft(lebende(b), 'die Zeilen von B stehen noch').toBe(3)
  expect(nachher, 'Phrase und Zeilen beider Konten').toEqual(vorher)
})

test('F2 altes Fenster von A, angemeldet ist B: Rolle und Teambeitritt treffen das Konto von B nicht', async ({ browser }) => {
  const code = await teamCode('f2-inh')
  const [a, b] = [await konto('f2a', 'coach'), await konto('f2b', 'coach')]
  const g = await neu(browser, 'Gerät')
  await anmelden(g, a)
  await abgleichen(g)
  g.netz = true
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(g.page.getByRole('checkbox', { name: /^Beides/ })).toBeVisible({ timeout: 20_000 })
  const teamfenster = await g.context.newPage()
  await teamfenster.goto(`/team/beitreten#${code}`, { waitUntil: 'domcontentloaded' })
  await expect(teamfenster.getByRole('button', { name: 'Beitreten', exact: true })).toBeVisible({ timeout: 20_000 })
  const vorher = { a: kontozeile(a), b: kontozeile(b) }

  const altes = await wechselImZweiten(g, b)
  const sicht = { schalter: await altes.getByRole('checkbox', { name: /^Beides/ }).count(), hinweis: await altes.getByTestId('foreign-store').getAttribute('data-foreign', { timeout: 3_000 }).catch(() => null), seite: (await altes.locator('body').innerText()).slice(0, 300) }
  const rolle = await altes.getByRole('checkbox', { name: /^Beides/ }).click({ timeout: 6_000 }).then(() => 'getippt', (e: Error) => e.message.slice(0, 900))
  await altes.waitForTimeout(6_000)
  await teamfenster.bringToFront()
  const beitritt = await versuchen(teamfenster.getByRole('button', { name: 'Beitreten', exact: true }))
  await teamfenster.waitForTimeout(6_000)
  const ende = { rolle, beitritt, nachher: { a: kontozeile(a), b: kontozeile(b) }, team: { a: imTeam(a), b: imTeam(b) } }
  festhalten('f2', { sicht, vorher, ...ende })
  expect.soft(ende.nachher, 'die Rollen beider Konten').toEqual(vorher)
  expect(ende.team, 'niemand ist beigetreten').toEqual({ a: 0, b: 0 })
})

test('F3 FP11: B sitzt vor dem Bestand von A und nimmt einen Plan an: nichts wird zugesagt, was hier nicht gespeichert wird', async ({ browser }) => {
  const [trainer, a, b] = [await konto('f3-tr', 'coach'), await konto('f3a'), await konto('f3b')]
  const plan = await anbieten(trainer, await verknuepfen(trainer, b))
  const g = await neu(browser, 'Gerät')
  await anmelden(g, a)
  await abgleichen(g)
  await abmelden(g)
  await anmelden(g, b)
  await g.page.goto('/plan', { waitUntil: 'domcontentloaded' })
  await g.page.getByTestId(`offer-open-${plan}`).click({ timeout: 20_000 })
  const annehmen = await versuchen(g.page.getByTestId(`offer-accept-${plan}`))
  await g.page.waitForTimeout(4_000)
  const ende = { annehmen, status: zuweisung(plan), planImBestand: (await bestand(g)).athletes.flatMap((x) => x.trainingBlocks).length, gesichert: (await ungesendet(g)).flatMap((u) => u.data.athletes.flatMap((x) => x.trainingBlocks.map((p) => p.name))) }
  festhalten('f3', ende)
  expect(ende).toEqual({ annehmen: 'getippt', status: 'offered', planImBestand: 0, gesichert: ['Vom Trainer'] })
})

test('F4 B sieht die Laborwerte von A nicht, und wenn A zurückkommt, sind sie auf Gerät und Server unverändert da', async ({ browser }) => {
  const { k: a, eins: g, phrase } = await einGeraet(browser, 'f4a')
  const b = await konto('f4b')
  const labor = async () => JSON.stringify((await bestand(g)).athletes[0].health)
  const vorher = await labor()
  await abmelden(g)
  await anmelden(g, b)
  await g.page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await expect(g.page.getByTestId('foreign-store')).toBeVisible({ timeout: 20_000 })
  const sichtbar = /Ferritin|\b48\b|\b52\b/.test(await g.page.locator('main').innerText())
  // B versucht zu ändern, was es vor sich hat, und geht durch die App.
  await versuchen(g.page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }))
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await versuchen(g.page.getByRole('checkbox', { name: /^Beides/ }))
  await g.page.waitForTimeout(5_000)
  const beiB = await labor()
  await abmelden(g)
  await anmelden(g, a)
  await schichtAbgleichen(g, phrase)
  festhalten('f4', { sichtbar, gleich: beiB === vorher, server: lebende(a), zeilenB: lebende(b), danach: await befunde(g) })
  expect.soft(sichtbar, 'B sieht Laborwerte von A').toBe(false)
  expect.soft(beiB, 'der Bestand auf dem Gerät bleibt unverändert').toBe(vorher)
  expect({ geraet: await befunde(g), server: lebende(a), b: lebende(b) }).toEqual({ geraet: [48, 52], server: 3, b: 0 })
})

/** Den Anmeldeschlüssel ablaufen lassen: beim nächsten Seitenaufruf holt die App einen neuen. */
async function schluesselAbgelaufen(g: Geraet) {
  await g.page.goto('/icon-192.png')
  return g.page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.auth')!)
    s.expires_at = Math.floor(Date.now() / 1000) - 60
    localStorage.setItem('kydon.auth', JSON.stringify(s))
    return s.access_token as string
  })
}
const schluessel = (g: Geraet) => g.page.evaluate(() => JSON.parse(localStorage.getItem('kydon.auth')!).access_token as string)

/** Vor jedem Weg entweder frisch angemeldet oder mit abgelaufenem Schlüssel. */
async function auftakt(art: 'frisch' | 'erneuert', g: Geraet, k: Konto) {
  if (art === 'frisch') {
    await abmelden(g)
    await anmelden(g, k)
    return async () => {}
  }
  const alt = await schluesselAbgelaufen(g)
  return async () => expect(await schluessel(g), 'der Anmeldeschlüssel ist erneuert').not.toBe(alt)
}

for (const art of ['frisch', 'erneuert'] as const) {
  const wann = art === 'frisch' ? 'gleich nach dem Anmelden' : 'mit abgelaufenem Anmeldeschlüssel'
  test(`N1 eigenes Konto, ${wann}: Freigabe, Entzug und neue Phrase gehen durch`, async ({ browser }) => {
    const { trainer, liest } = await trainerMitSchluessel(browser, `n1${art}-tr`)
    const { k, eins: g, phrase } = await einGeraet(browser, `n1${art}`)
    await verknuepfen(trainer, k)
    const danach = await auftakt(art, g, k)
    await schichtAbgleichen(g, phrase)
    await danach()
    g.netz = true
    await gesundheit(g)
    const zeile = g.page.getByTestId('share-row-lab')
    await zeile.getByRole('button', { name: 'Freigeben' }).click({ timeout: 20_000 })
    await expect(zeile.getByRole('button', { name: 'Zurückziehen' })).toBeVisible({ timeout: 20_000 })
    expect([freigaben(k), await liest()], 'freigegeben und lesbar').toEqual([1, true])
    await zeile.getByRole('button', { name: 'Zurückziehen' }).click()
    await zeile.getByRole('alert').getByRole('button').first().click()
    await expect.poll(() => freigaben(k), { timeout: 15_000, message: 'zurückgezogen' }).toBe(0)
    const salz = kontozeile(k).health_salt
    await g.page.getByTestId('health-key').getByRole('button', { name: 'Neue Phrase', exact: true }).click()
    await g.page.getByTestId('health-key').getByRole('button', { name: 'Neue Phrase erzeugen' }).click()
    await expect.poll(() => kontozeile(k).health_salt, { timeout: 20_000, message: 'neue Phrase' }).not.toBe(salz)
    await g.page.reload({ waitUntil: 'domcontentloaded' })
    await g.page.getByTestId('health-key').getByRole('button', { name: 'Jetzt abgleichen' }).click({ timeout: 20_000 })
    await expect.poll(() => lebende(k), { timeout: 30_000, message: 'alles wieder auf dem Server' }).toBe(3)
  })

  test(`N2 eigenes Konto, ${wann}: Plan annehmen, Kalender-Abo, KI-Widerruf und Rolle gehen durch`, async ({ browser }) => {
    const [trainer, k] = [await konto(`n2${art}-tr`, 'coach'), await konto(`n2${art}`)]
    const plan = await anbieten(trainer, await verknuepfen(trainer, k))
    ausfuehren(`insert into public.calendar_feeds (user_id, token_hash, ics) values ('${k.id}', '${createHash('sha256').update(k.id).digest('hex')}', E'BEGIN:VCALENDAR\\r\\nX-PRUEFUNG:unberuehrt\\r\\nEND:VCALENDAR')`)
    ausfuehren(`insert into public.ai_consents (user_id, version, age_confirmed) values ('${k.id}', '${AI_CONSENT_VERSION}', true)`)
    const g = await neu(browser, 'Gerät')
    await anmelden(g, k)
    await abgleichen(g)
    await g.page.evaluate((version) => localStorage.setItem('kydon.ai.consent.v1', JSON.stringify({ state: 'granted', version, at: new Date().toISOString(), serverPending: false })), AI_CONSENT_VERSION)
    const danach = await auftakt(art, g, k)
    g.netz = true
    await g.page.goto('/plan', { waitUntil: 'domcontentloaded' })
    await g.page.getByTestId(`offer-open-${plan}`).click({ timeout: 20_000 })
    await g.page.getByTestId(`offer-accept-${plan}`).click()
    await expect.poll(() => zuweisung(plan), { timeout: 15_000, message: 'angenommen' }).toBe('accepted')
    await danach()
    await expect.poll(async () => (await bestand(g)).athletes.flatMap((x) => x.trainingBlocks.map((p) => p.name))).toEqual(['Vom Trainer'])
    for (let i = 0; i < 2; i++) {
      await g.page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
      await expect(g.page.getByTestId('cal-feed')).toBeVisible({ timeout: 20_000 })
      await g.page.waitForTimeout(4_000)
    }
    const abo = sql<{ ics: string }>(`select ics from public.calendar_feeds where user_id = '${k.id}'`)[0].ics
    expect.soft(abo.includes('BEGIN:VEVENT') && !abo.includes('X-PRUEFUNG:unberuehrt'), 'das Abo trägt den Plan').toBe(true)
    await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await g.page.getByTestId('ai-withdraw').click({ timeout: 20_000 })
    await expect.poll(() => sql<{ weg: boolean }>(`select withdrawn_at is not null as weg from public.ai_consents where user_id = '${k.id}'`)[0].weg, { timeout: 15_000, message: 'KI-Widerruf auf dem Server' }).toBe(true)
    await g.page.getByRole('checkbox', { name: /^Beides/ }).click()
    await expect.poll(() => kontozeile(k).self_testing, { timeout: 15_000, message: 'Rolle auf dem Server' }).toBe(true)
  })

  test(`N3 eigenes Konto, ${wann}: Teambeitritt geht durch`, async ({ browser }) => {
    const code = await teamCode(`n3${art}-inh`)
    const k = await konto(`n3${art}`, 'coach')
    const g = await neu(browser, 'Gerät')
    await anmelden(g, k)
    await abgleichen(g)
    const danach = await auftakt(art, g, k)
    g.netz = true
    await g.page.goto(`/team/beitreten#${code}`, { waitUntil: 'domcontentloaded' })
    const seit = g.anfragen.length
    await g.page.getByRole('button', { name: 'Beitreten', exact: true }).click({ timeout: 20_000 })
    await expect.poll(() => imTeam(k), { timeout: 30_000, message: 'im Team' }).toBe(1)
    await danach()
    await ausgelaufen(g, seit)
  })
}
