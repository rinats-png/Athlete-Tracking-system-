import { expect, test, type Page } from '@playwright/test'
import { changeHealth, grantConsent, withdrawConsent } from '../src/domain/health'
import { deriveKey, makeVerifier, newSalt, opaqueId, type HealthKeys } from '../src/lib/health/crypto'
import { openPayload, openSealedKey } from '../src/lib/health/envelope'
import type { StoredAthlete, StoredData, StoredLabEntry, StoredPeakWeek } from '../src/lib/store/localStore'
import { TRAINER, USER, device, type Row } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { antworte, aufServer, inhalt, liegtAufGeraet } from './zusageHilfen'

/**
 * Ein Eintrag wird auf einem Gerät gelöscht, und nach 90 Tagen räumt der Server
 * auch den Löschvermerk. Ein Gerät, das so lange weg war, führt ihn noch und
 * weiss, dass er einmal im Konto stand: es legt ihn nicht still wieder an,
 * sondern fragt. Nur synthetische Daten, nachgestellter Server.
 */
const now = () => new Date().toISOString()
const pause = () => new Promise((r) => setTimeout(r, 5))
type Health = StoredAthlete['health']
const lab = (id: string, value = 48): StoredLabEntry => ({ id, day: '2026-03-02', marker: 'ferritin', value, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: inhalt(id), createdAt: now(), updatedAt: now() })
const week = (id: string): StoredPeakWeek => ({ id, name: 'Kantonale', eventDate: '2026-12-12', note: inhalt(id), createdAt: now(), updatedAt: now(), days: [] }) as StoredPeakWeek

const PHRASE = 'K7M2-9XQR-ABCD-EFGH-JKMN-NPQR'
const SALT = newSalt()
let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey(PHRASE, SALT))! })
test.beforeEach(() => { test.setTimeout(100_000) })

const ok = async (g: Geraet) => expect((await g.syncHealth(key)).ok).toBe(true)
const labs = (g: Geraet) => g.athlete('athlete-1')!.health.labs.map((l) => l.id).sort()
const change = (g: Geraet, fn: (h: Health) => Health) => g.edit('athlete-1', (a) => ({ health: changeHealth(a.health, fn, now()) }))
const drop = (g: Geraet, id: string) => change(g, (h) => ({ ...h, labs: h.labs.filter((l) => l.id !== id) }))
const add = (g: Geraet, ...ids: string[]) => change(g, (h) => ({ ...h, labs: [...h.labs, ...ids.map((id) => lab(id))] }))
const fragt = (g: Geraet) => g.k.gefragt('athlete-1').map((m) => [m.entryId, m.lost, m.sure])
const neu = async (server: KernServer) => {
  const g = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
  g.k.openTabFor(USER)
  g.k.claimStore(USER)
  return g
}
/** 91 Tage später: die gelöschten Zeilen sind auch als Vermerk weg, wie nach `purge_expired`. */
const raeumen = (server: KernServer) => { server.health = server.health.filter((r) => r.deleted_at == null) }

/** `a` hat «weg» gelöscht, der Server hat es vergessen, `b` war so lange nicht da. `c` auch nicht. */
async function vergessen(vorher: (b: Geraet) => void = () => {}) {
  const server = new KernServer()
  const a = await neu(server)
  change(a, (h) => grantConsent(h, 'lab', now()))
  add(a, 'weg', 'bleibt')
  await ok(a)
  const [b, c] = [await neu(server), await neu(server)]
  for (const g of [b, c]) { await ok(g); expect(labs(g)).toEqual(['bleibt', 'weg']) }
  await pause()
  drop(a, 'weg')
  await ok(a)
  expect(await aufServer(server, key, 'weg')).toBe(false)
  raeumen(server)
  expect(server.health.length, 'Ausgangslage: Einwilligungen und ein Befund, kein Vermerk').toBe(2)
  vorher(b)
  await ok(b)
  return { server, a, b, c }
}

test('es wird nicht wieder angelegt, sondern erfragt, ohne Kreuz; alles andere gleicht weiter ab', async () => {
  const { server, a, b } = await vergessen((g) => add(g, 'neu'))
  expect(await aufServer(server, key, 'weg')).toBe(false)
  expect(fragt(b)).toEqual([['lab:weg', true, false]])
  // Hier liegt es noch, und beim nächsten Lauf und nach dem Neuladen steht es genauso.
  await ok(b)
  const wieder = await b.neuGeladen()
  await ok(wieder)
  expect([labs(wieder), fragt(wieder)]).toEqual([['bleibt', 'neu', 'weg'], [['lab:weg', true, false]]])
  await ok(a)
  expect([labs(a), fragt(a)]).toEqual([['bleibt', 'neu'], []])
})

test('auch, wenn es hier inzwischen geändert wurde', async () => {
  const { server, b } = await vergessen((g) => change(g, (h) => ({ ...h, labs: h.labs.map((l) => (l.id === 'weg' ? { ...l, value: 61, updatedAt: now() } : l)) })))
  expect(await aufServer(server, key, 'weg')).toBe(false)
  expect(fragt(b)).toEqual([['lab:weg', true, false]])
  b.k.beantworteFehlende('athlete-1', true)
  await ok(b)
  expect(await aufServer(server, key, 'weg')).toBe(true)
})

test('«Behalten»: es kommt wieder ins Konto und auf alle Geräte, und niemand fragt mehr', async () => {
  const { server, a, b, c } = await vergessen()
  b.k.beantworteFehlende('athlete-1', true)
  expect(fragt(b), 'schon vor dem Abgleich beantwortet').toEqual([])
  for (const g of [b, a, c, b]) await ok(g)
  expect(await aufServer(server, key, 'weg')).toBe(true)
  for (const g of [a, b, c]) expect([labs(g), fragt(g)]).toEqual([['bleibt', 'weg'], []])
})

for (const weg of ['«Endgültig löschen»', 'über den Papierkorb gelöscht, während die Frage steht'] as const) {
  test(`${weg}: es ist hier weg, und das nächste lange abwesende Gerät löscht es ohne Frage`, async () => {
    const { server, a, b, c } = await vergessen()
    if (weg.startsWith('über')) drop(b, 'weg')
    else b.k.beantworteFehlende('athlete-1', false, ['lab:weg'])
    expect([labs(b), fragt(b)], 'schon vor dem Abgleich').toEqual([['bleibt'], []])
    expect(liegtAufGeraet(b, 'weg')).toBe(false)
    await ok(b)
    const id = await opaqueId(key, 'lab:weg')
    expect(server.health.filter((r) => r.entry_id === id).map((r) => r.deleted_at != null), 'der Vermerk steht wieder da, ohne Inhalt').toEqual([true])
    expect(await aufServer(server, key, 'weg')).toBe(false)
    for (const g of [c, a, b]) await ok(g)
    for (const g of [a, b, c]) expect([labs(g), fragt(g)]).toEqual([['bleibt'], []])
  })
}

test('während die Frage steht, holt es ein anderes Gerät zurück: sie erledigt sich', async () => {
  const { server, b, c } = await vergessen()
  await ok(c)
  c.k.beantworteFehlende('athlete-1', true)
  await ok(c)
  await ok(b)
  expect([labs(b), fragt(b), await aufServer(server, key, 'weg')]).toEqual([['bleibt', 'weg'], [], true])
})

test('«Endgültig löschen» gesagt, inzwischen holte es ein anderes Gerät zurück und änderte es: gelöscht wird die neue Fassung nicht', async () => {
  const { server, b, c } = await vergessen()
  await ok(c)
  c.k.beantworteFehlende('athlete-1', true)
  await ok(c)
  change(c, (h) => ({ ...h, labs: h.labs.map((l) => (l.id === 'weg' ? { ...l, value: 61, updatedAt: now() } : l)) }))
  await ok(c)
  b.k.beantworteFehlende('athlete-1', false, ['lab:weg'])
  for (const g of [b, c]) await ok(g)
  expect(await aufServer(server, key, 'weg')).toBe(true)
  expect(labs(c)).toEqual(['bleibt', 'weg'])
  expect(b.k.gefragt('athlete-1').map((m) => [m.entryId, m.lost, m.sure])).toEqual([['lab:weg', false, false]])
})

test('die Einwilligung hier widerrufen, während die Frage steht: es geht mit, und niemand fragt', async () => {
  const { server, b } = await vergessen()
  change(b, (h) => withdrawConsent(h, 'lab', now()))
  await ok(b)
  expect([labs(b), fragt(b)]).toEqual([[], []])
  for (const id of ['weg', 'bleibt']) expect(await aufServer(server, key, id)).toBe(false)
})

for (const antwort of ['nichts gesagt', '«Behalten» schon gesagt, noch nicht abgeglichen'] as const) {
  test(`die Einwilligung auf einem anderen Gerät widerrufen, während die Frage steht, ${antwort}: der Eintrag geht nicht hinaus, und niemand fragt`, async () => {
    const { server, a, b, c } = await vergessen()
    if (antwort !== 'nichts gesagt') b.k.beantworteFehlende('athlete-1', true)
    change(a, (h) => withdrawConsent(h, 'lab', now()))
    for (const g of [a, b, c, b, a]) {
      await ok(g)
      expect(await aufServer(server, key, 'weg')).toBe(false)
      expect(await aufServer(server, key, 'bleibt')).toBe(false)
    }
    for (const g of [a, b, c]) expect([labs(g), fragt(g)]).toEqual([[], []])
  })
}

test('eine Peak Week, für die es keine Einwilligung braucht, genauso', async () => {
  const server = new KernServer()
  const [a, b] = [await neu(server), await neu(server)]
  a.edit('athlete-1', () => ({ peakWeeks: [week('p1')] }))
  await ok(a)
  await ok(b)
  a.edit('athlete-1', () => ({ peakWeeks: [] }))
  await ok(a)
  raeumen(server)
  await ok(b)
  expect(fragt(b)).toEqual([['peak:p1', true, false]])
  expect(await aufServer(server, key, 'p1')).toBe(false)
  b.k.beantworteFehlende('athlete-1', false, ['peak:p1'])
  await ok(b)
  expect([b.athlete('athlete-1')!.peakWeeks, fragt(b)]).toEqual([[], []])
})

test('solange die Frage steht, geht es in keine Freigabe', async () => {
  const { server, b } = await vergessen()
  const coach = (await b.k.nebenwege.generateEnvelopeKeys())!
  const request = server.request.bind(server)
  server.request = async (user, input, init) =>
    (typeof input === 'string' ? input : input.url).includes('envelope_public_of') ? new Response(JSON.stringify(coach.publicKeyB64), { headers: { 'content-type': 'application/json' } }) : request(user, input, init)
  const liest = async () => {
    expect(await b.k.nebenwege.shareCategory('athlete-1', 'lab', b.athlete('athlete-1')!.health, TRAINER)).toEqual({ ok: true })
    const [row] = server.shares
    const copy = (await openPayload((await openSealedKey(coach.privateKey, String(row.envelope)))!, String(row.payload))) as { entries: StoredLabEntry[] }
    return copy.entries.map((e) => e.id).sort()
  }
  expect(await liest()).toEqual(['bleibt'])
  b.k.beantworteFehlende('athlete-1', true)
  await ok(b)
  expect(await liest()).toEqual(['bleibt', 'weg'])
})

test('ging beim Lesen der Köpfe nur eine Zeile verloren, fragt niemand', async () => {
  const server = new KernServer()
  const g = await neu(server)
  change(g, (h) => grantConsent(h, 'lab', now()))
  add(g, 'eins', 'zwei')
  await ok(g)
  // Räumt der Server zwischen zwei Seiten, rutscht eine Zeile durch.
  const id = await opaqueId(key, 'lab:eins')
  const request = server.request.bind(server)
  let verschluckt = 0
  server.request = async (user, input, init) => {
    const answer = await request(user, input, init)
    const url = typeof input === 'string' ? input : input.url
    if (!url.includes('select=athlete_id%2Centry_id') || verschluckt) return answer
    verschluckt += 1
    return new Response(JSON.stringify(((await answer.json()) as Row[]).filter((r) => r.entry_id !== id)), { status: 200, headers: { 'content-type': 'application/json' } })
  }
  await ok(g)
  expect(verschluckt, 'Ausgangslage: eine Zeile fehlte in der Antwort').toBe(1)
  expect(fragt(g)).toEqual([])
  await ok(g)
  expect([labs(g), fragt(g)]).toEqual([['eins', 'zwei'], []])
})

test('neue Phrase auf einem anderen Gerät: nach den Einträgen fragt niemand, sie gehen mit dem neuen Schlüssel hinaus', async () => {
  const server = new KernServer()
  const g = await neu(server)
  change(g, (h) => grantConsent(h, 'lab', now()))
  add(g, 'eins')
  await ok(g)
  server.health = []
  const neuer = (await deriveKey('ABCD-EFGH-JKMN-NPQR-K7M2-9XQR', newSalt()))!
  expect((await g.syncHealth(neuer)).ok).toBe(true)
  expect(fragt(g)).toEqual([])
  // Zuerst nur, ob die Einwilligung noch gilt: das andere Gerät kann einen Widerruf gekannt haben.
  await antworte(g, 'athlete-1', 'lab', true)
  expect((await g.syncHealth(neuer)).ok).toBe(true)
  expect([fragt(g), await aufServer(server, neuer, 'eins')]).toEqual([[], true])
})

test.describe('auf dem Bildschirm', () => {
  test.skip(process.env.KYDON_NO_SERVER === '1', 'braucht den Bau')
  const da = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.data.v1')!) as StoredData).athletes[0].health.labs.map((l) => l.id).sort())

  for (const antwort of ['Behalten', 'Endgültig löschen'] as const) {
    test(`die Frage nennt Name und Wert gleich, nichts ist angekreuzt, und «${antwort}» gilt`, async ({ browser }) => {
      const { server, b } = await vergessen()
      const s = b.data
      s.athletes[0].profile.birthDate = '1998-04-02'
      s.athletes[0].profile.onboardingCompletedAt = '2026-12-01T08:00:00.000Z'
      const extra = Object.fromEntries([...Array(b.speicher.length).keys()].map((i) => b.speicher.key(i)!).filter((k) => k.startsWith('kydon.health.') || k.startsWith('kydon.sync.')).map((k) => [k, b.speicher.getItem(k)!]))
      const { page } = await device(browser, server, s, extra)
      const account: Row = { id: USER, health_salt: SALT, health_verifier: await makeVerifier(key) }
      await page.route(/\/rest\/v1\/accounts/, (route) => route.fulfill({ json: (route.request().headers().accept ?? '').includes('pgrst.object') ? account : [account] }))
      await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
      await page.getByLabel('Phrase', { exact: true }).fill(PHRASE)
      await page.getByRole('button', { name: 'Entsperren' }).click()
      const frage = page.getByTestId('health-lost')
      await expect(frage).toContainText('1 Eintrag liegt auf diesem Gerät, im Konto aber nicht mehr.')
      await expect(page.getByTestId('health-missing')).toHaveCount(0)
      await expect(frage.getByRole('listitem')).toHaveText([/^Laborwerte · 02\. März 2026 · hochgeladen am .*07:40 · Ferritin · 48,00 µg\/l · Labor$/])
      const kreuz = frage.getByRole('checkbox')
      await expect(kreuz).not.toBeChecked()
      await expect(frage.getByRole('button', { name: 'Endgültig löschen' })).toBeDisabled()
      const behalten = antwort === 'Behalten'
      if (!behalten) await kreuz.check()
      await frage.getByRole('button', { name: antwort }).click()
      await expect(frage).toHaveCount(0)
      await expect.poll(() => da(page)).toEqual(behalten ? ['bleibt', 'weg'] : ['bleibt'])
      await expect.poll(() => aufServer(server, key, 'weg'), { timeout: 20_000 }).toBe(behalten)
      const id = await opaqueId(key, 'lab:weg')
      await expect.poll(() => server.health.filter((r) => r.entry_id === id).map((r) => r.deleted_at == null), { timeout: 20_000 }).toEqual([behalten])
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('health-key').getByRole('button', { name: 'Jetzt abgleichen' })).toBeVisible({ timeout: 20_000 })
      await expect(frage).toHaveCount(0)
    })
  }
})
