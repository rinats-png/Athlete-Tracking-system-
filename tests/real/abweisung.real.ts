import { expect, test } from '@playwright/test'
import { abgleichen, anmelden, bestand, messen, ruhe, syncStand, werte, type Geraet } from './geraet'
import { bestandSetzen } from './handgriffe'
import { befund, befunde, befundLoeschen, einGeraet, gesundheit, laborErlaubt, laborWiderrufen, neu, offen, schichtAbgleichen, schichtAnstossen, serverLabor, trainerMitSchluessel, verknuepfen, zweiGeraete } from './schicht'
import { API, APP, ausfuehren, dokumente, festhalten, konto, rpc, sql } from './stack'

/**
 * Prüfung eines Vorschlags, kein Teil des Produkts: Was geschieht mit der alten
 * App (Schema 42), wenn der Server ihren Abgleich zurückweist?
 *
 * Braucht REAL_FASSUNGEN=1, REAL_ALT_BAUM und REAL_ABWEISUNG=http://127.0.0.1:<port>:
 * ein zweites PostgREST an derselben Datenbank mit `PGRST_DB_PRE_REQUEST=probe.fassung`
 * (`abweisung.sql`). Es weist mit 426 ab, was in X-Client-Info nicht «kydon-schema/53»
 * oder höher nennt; die alte App nennt dort nur ihre Bibliothek.
 */
const PROBE = process.env.REAL_ABWEISUNG ?? ''
test.skip(process.env.REAL_FASSUNGEN !== '1' || !process.env.REAL_ALT_BAUM || !/^http:\/\/127\.0\.0\.1:\d+$/.test(PROBE), 'REAL_ABWEISUNG fehlt')
test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})

type Modus = 'tabellen' | 'schreiben' | 'alles'
/** Ab jetzt spricht das Gerät mit der abweisenden Schnittstelle. Zurück kommt, was abgewiesen wurde. */
async function abweisen(g: Geraet, modus: Modus) {
  const abgewiesen: string[] = []
  await g.context.route(`${API}/rest/v1/**`, async (route) => {
    if (!g.netz) return route.fallback()
    const u = new URL(route.request().url())
    const pfad = u.pathname.replace('/rest/v1', '')
    const r = await route.fetch({ url: `${PROBE}${pfad}${u.search}`, headers: { ...route.request().headers(), 'x-probe-modus': modus } })
    if (r.status() === 426) abgewiesen.push(`${route.request().method()} ${pfad}`)
    await route.fulfill({ response: r })
  })
  return abgewiesen
}
/** Auch die neue App spricht weiter mit der abweisenden Schnittstelle: sie kommt nur durch, weil sie ihre Nummer nennt. */
const aktualisieren = async (g: Geraet) => {
  await g.context.route(`${APP}/**`, (route) => route.continue({ headers: { ...route.request().headers(), 'x-fassung': 'neu' } }))
  await g.page.goto('/', { waitUntil: 'domcontentloaded' })
  await g.page.waitForTimeout(1_000)
}
/** Schicht abgleichen, ohne Erfolg zu verlangen. Zurück kommt, was dasteht. */
async function versuchen(g: Geraet, phrase: string) {
  await schichtAnstossen(g, phrase)
  await ruhe(g)
  const feld = g.page.getByTestId('health-key')
  const text = { fertig: await feld.getByRole('status').allInnerTexts(), fehler: await feld.getByRole('alert').allInnerTexts() }
  g.netz = false
  return text
}
const merkstand = (g: Geraet) => g.page.evaluate(() => localStorage.getItem('kydon.health.sync.v1'))

test('V1 Lesen und Schreiben abgewiesen: Neues bleibt auf dem Gerät, die alte App sagt es, nach dem Aktualisieren kommt es an', async ({ browser }) => {
  const { k, eins, phrase } = await einGeraet(browser, 'v1')
  const abgewiesen = await abweisen(eins, 'tabellen')
  await befund(eins, 61, '2026-07-02')
  await messen(eins, 3111)
  const stand = await merkstand(eins)
  const schicht = await versuchen(eins, phrase)
  const vorher = (await syncStand(eins)).lastSyncedAt
  await abgleichen(eins, { warten: false, online: true })
  const profil = (await eins.page.locator('main').innerText()).match(/[^\n]*(?:abgeglichen|geklappt|Verbindung|hochgeladen|Abgleich)[^\n]*/gi)
  eins.netz = false
  const alt = { schicht, profil, merkstandGleich: (await merkstand(eins)) === stand, abgleichGleich: (await syncStand(eins)).lastSyncedAt === vorher, befunde: await befunde(eins), werte: await werte(eins), server: (await serverLabor(k, phrase)).lebend }
  await aktualisieren(eins)
  await abgleichen(eins)
  await schichtAbgleichen(eins, phrase)
  const neuer = { befunde: await befunde(eins), werte: await werte(eins), server: (await serverLabor(k, phrase)).lebend, dokument: dokumente(k.id).map((d) => (d.document.results ?? []).map((r) => r.score)) }
  festhalten('v1', { abgewiesen, alt, neuer })
  expect(alt.befunde).toEqual([48, 52, 61])
  expect(alt.werte).toEqual([3000, 3111])
  expect(alt.server, 'nichts kam an').toEqual([48, 52])
  expect(alt.schicht.fertig, 'kein falsches «fertig»').toEqual([])
  expect(neuer).toEqual({ befunde: [48, 52, 61], werte: [3000, 3111], server: [48, 52, 61], dokument: [[3000, 3111]] })
})

test('V2 gelöscht und abgewiesen, dann aktualisiert', async ({ browser }) => {
  const { k, eins, phrase } = await einGeraet(browser, 'v2')
  await abweisen(eins, 'tabellen')
  await befundLoeschen(eins, 48)
  const schicht = await versuchen(eins, phrase)
  const alt = { schicht, befunde: await befunde(eins) }
  await aktualisieren(eins)
  await abgleichen(eins)
  await schichtAbgleichen(eins, phrase)
  festhalten('v2', { alt, neuer: { befunde: await befunde(eins), server: (await serverLabor(k, phrase)).lebend } })
  expect(alt.befunde).toEqual([52])
  expect(schicht.fertig, 'die alte App behauptet nicht mehr, sie sei fertig').toEqual([])
})

for (const modus of ['tabellen', 'schreiben'] as const)
  test(`V3 Widerruf in der Lage von E6, abgewiesen wird ${modus === 'tabellen' ? 'Lesen und Schreiben' : 'nur Schreiben'}: gilt der Widerruf auf dem Gerät weiter?`, async ({ browser }) => {
    const { trainer } = await trainerMitSchluessel(browser, 'v3-tr')
    const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'v3')
    await aktualisieren(eins)
    await verknuepfen(trainer, k)
    eins.netz = true
    await gesundheit(eins)
    await eins.page.getByTestId('health-share').getByRole('button', { name: 'Freigeben' }).first().click()
    await expect.poll(() => sql(`select 1 from public.health_shares where owner_id = '${k.id}'`).length, { timeout: 20_000 }).toBe(1)
    eins.netz = false
    await abweisen(zwei, modus)
    zwei.netz = true
    await laborWiderrufen(zwei)
    const schicht = await versuchen(zwei, phrase)
    const alt = { schicht, erlaubt: await laborErlaubt(zwei), befunde: await befunde(zwei) }
    await aktualisieren(zwei)
    await abgleichen(zwei)
    await schichtAbgleichen(zwei, phrase)
    const neuer = { erlaubt: await laborErlaubt(zwei), befunde: await befunde(zwei), server: (await serverLabor(k, phrase)).lebend }
    festhalten(`v3-${modus}`, { alt, neuer })
    if (modus === 'tabellen') {
      expect(alt.erlaubt, 'der Widerruf bleibt auf dem Gerät').toBe(false)
      expect(neuer).toEqual({ erlaubt: false, befunde: [], server: [] })
    }
  })

for (const modus of ['tabellen', 'alles'] as const)
  test(`V4 Teamtrainer mit ungesendeter Messung, abgewiesen ${modus === 'tabellen' ? 'werden nur die Tabellen' : 'wird auch my_pool_owner'}: bleibt sie auf dem Gerät?`, async ({ browser }) => {
    const inhaber = await konto('v4t', 'coach')
    ausfuehren(`insert into public.entitlements (user_id, product, status, source, started_at) values ('${inhaber.id}', 'coach_team', 'active', 'pruefung', now())`)
    expect((await rpc(inhaber.token, 'create_team', { p_name: 'Pruefteam' })).status).toBeLessThan(300)
    const code = (await rpc(inhaber.token, 'create_team_invite')).body as string
    const trainer = await konto('v4c', 'coach')
    expect((await rpc(trainer.token, 'accept_team_invite', { p_token: code })).status).toBeLessThan(300)
    const c = await neu(browser, 'Trainer')
    await anmelden(c, trainer)
    // Der Wechsel in den Teambestand leert das Gerät; die alte App zeigt danach die Ersteinrichtung.
    await abgleichen(c, { warten: false })
    expect(await c.page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.sync.v1')!) as { pool: string }).pool), 'im Teambestand').toBe(inhaber.id)
    await bestandSetzen(c, { profile: { onboardingCompletedAt: new Date().toISOString() } })
    await messen(c, 3333)
    expect(await werte(c), 'Ausgangslage').toEqual([3333])
    const abgewiesen = await abweisen(c, modus)
    await abgleichen(c, { warten: false })
    const danach = (await bestand(c)).athletes.flatMap((a) => a.results.map((r) => r.score))
    festhalten(`v4-${modus}`, { abgewiesen, danach })
    if (modus === 'tabellen') expect(danach).toEqual([3333])
  })
