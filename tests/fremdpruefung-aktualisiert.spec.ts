import { expect, test, type Browser, type Page } from '@playwright/test'
import { changeHealth, consentFor, grantConsent } from '../src/domain/health'
import { deriveKey, makeVerifier, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredData, StoredLabEntry } from '../src/lib/store/localStore'
import { AltGeraet, AUSGELIEFERT, vorhanden } from './altKern'
import { TRAINER, USER, device, type Row } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { aufServer, inhalt } from './zusageHilfen'

/**
 * Fremdprüfung (docs/sprint/FREMDPRUEFUNG-P0.md): eigene Gegenbeispiele zu «Nach dem Aktualisieren
 * kommt früher Gelöschtes nicht still zurück» (A1). Aufbau wie in tests/alteAppAktualisiert.spec.ts.
 * Nur synthetische Daten, nachgestellter Server.
 */
test.skip(!vorhanden(AUSGELIEFERT), 'die ältere Fassung fehlt in dieser Kopie der Versionsgeschichte')

const H = 3_600_000
type Health = StoredAthlete['health']
const now = (skew = 0) => new Date(Date.now() + skew).toISOString()
const pause = () => new Promise((r) => setTimeout(r, 5))
const lab = (id: string, at = now()): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: inhalt(id), createdAt: at, updatedAt: at })

const PHRASE = 'K7M2-9XQR-ABCD-EFGH-JKMN-NPQR'
const SALT = newSalt()
let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey(PHRASE, SALT))! })
test.beforeEach(() => { test.setTimeout(100_000) })

// --- Die alte App ---
const altOk = async (g: AltGeraet) => expect(await g.sync(key)).toMatchObject({ ok: true, reason: null })
const altGrant = (g: AltGeraet, skew = 0) => g.change((h) => g.k.grantConsent(h, 'lab', now(skew)), now(skew))
const altAdd = (g: AltGeraet, id: string, skew = 0) => g.change((h) => ({ ...h, labs: [...h.labs, lab(id, now(skew))] }), now(skew))
const altDrop = (g: AltGeraet, id: string, skew = 0) => g.change((h) => ({ ...h, labs: h.labs.filter((l) => l.id !== id) }), now(skew))
const altLabs = (g: AltGeraet) => g.health.labs.map((l) => l.id).sort()

// --- Diese hier ---
const ok = async (g: Geraet) => expect((await g.syncHealth(key)).ok).toBe(true)
const health = (g: Geraet, id = 'athlete-1') => g.athlete(id)!.health
const labs = (g: Geraet, id = 'athlete-1') => health(g, id).labs.map((l) => l.id).sort()
const state = (g: Geraet) => consentFor(health(g), 'lab').state
const change = (g: Geraet, fn: (h: Health) => Health, skew = 0) => g.edit('athlete-1', (a) => ({ health: changeHealth(a.health, fn, now(skew)) }))
const fehlt = (g: Geraet, id = 'athlete-1') => g.k.fehlende(id)
const neu = async (server: KernServer) => {
  const g = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
  g.k.openTabFor(USER)
  g.k.claimStore(USER)
  return g
}

/** Ein altes Gerät mit zwei Befunden auf dem Server, von denen es den einen danach löscht und abgleicht. */
async function geloescht(skew = 0) {
  const server = new KernServer()
  const alt = await AltGeraet.neu(server)
  altGrant(alt, skew)
  altAdd(alt, 'weg', skew)
  altAdd(alt, 'bleibt', skew)
  await altOk(alt)
  await pause()
  altDrop(alt, 'weg', skew)
  await altOk(alt)
  expect(altLabs(alt)).toEqual(['bleibt'])
  expect(await aufServer(server, key, 'weg'), 'Ausgangslage: der Server hat es noch').toBe(true)
  return { server, alt }
}
for (const zuerst of ['Wiederherstellen', 'Löschen'] as const) {
  test(`C1 zwei aktualisierte Geräte antworten verschieden, zuerst «${zuerst}»: danach zeigen alle dasselbe, und niemand wird noch gefragt`, async () => {
    const { server, alt } = await geloescht()
    const alt2 = await AltGeraet.neu(server)
    await altOk(alt2)
    await pause()
    altDrop(alt2, 'weg')
    await altOk(alt2)
    const g = await alt.aktualisiert()
    const h = await alt2.aktualisiert()
    await ok(g)
    await ok(h)
    expect([fehlt(g), fehlt(h)]).toEqual([['lab:weg'], ['lab:weg']])
    const [x, y] = zuerst === 'Wiederherstellen' ? [g, h] : [h, g]
    x.k.beantworteFehlende('athlete-1', zuerst === 'Wiederherstellen')
    await ok(x)
    await pause()
    y.k.beantworteFehlende('athlete-1', zuerst !== 'Wiederherstellen')
    for (let i = 0; i < 4; i++) { await ok(y); await ok(x) }
    const da = await aufServer(server, key, 'weg')
    console.log(`C1 zuerst ${zuerst}: x ${labs(x)}, y ${labs(y)}, Server ${da}, Fragen ${fehlt(x)}|${fehlt(y)}`)
    expect(labs(x)).toEqual(labs(y))
    expect(labs(x).includes('weg')).toBe(da)
    expect([fehlt(x), fehlt(y)]).toEqual([[], []])
  })
}

for (const skew of [-3 * H, 3 * H]) {
  test(`C2 ein drittes Gerät mit falscher Uhr (${skew / H} h) erfasst inzwischen etwas: «Endgültig löschen» trifft es nicht, solange es niemand ankreuzt`, async () => {
    const { server, alt } = await geloescht()
    const b = await neu(server)
    await ok(b)
    await pause()
    change(b, (h) => ({ ...h, labs: [...h.labs, lab('neu', now(skew))] }), skew)
    await ok(b)
    const c = await neu(server); await ok(c)
    console.log(`C2 ${skew / H} h: B ${labs(b)}, Server ${await aufServer(server, key, 'neu')}, frisches Gerät ${labs(c)} fragt ${fehlt(c)}, Zusage ${state(c)}`)
    const g = await alt.aktualisiert()
    await ok(g)
    const gefragt = fehlt(g)
    g.k.beantworteFehlende('athlete-1', false)
    for (let i = 0; i < 3; i++) { await ok(g); await ok(b) }
    console.log(`C2 ${skew / H} h: gefragt nach ${gefragt}; nach «Endgültig löschen» hat B ${labs(b)}, Server ${await aufServer(server, key, 'neu')}`)
    expect([labs(g), labs(b)]).toEqual([['bleibt', 'neu'], ['bleibt', 'neu']])
    // Gefragt werden darf auch nach dem neuen: der Server kann es von einem gelöschten nicht unterscheiden. Gelöscht wird es ohne Kreuz nicht.
    expect(gefragt).toContain('lab:weg')
    expect(await aufServer(server, key, 'weg')).toBe(false)
  })
}

test('C3 nach der Antwort «Endgültig löschen» bricht der Lauf an jeder Anfrage ab: die Antwort geht nie verloren', async () => {
  const { server, alt } = await geloescht()
  const g = await alt.aktualisiert()
  await ok(g)
  g.k.beantworteFehlende('athlete-1', false)
  for (let n = 0; n < 6; n++) {
    g.n = 0
    g.plan = (i) => (i === n ? 'lost' : undefined)
    await g.syncHealth(key)
    expect([labs(g), fehlt(g)], `Abbruch bei ${n}`).toEqual([['bleibt'], []])
  }
  g.plan = null
  await ok(await g.neuGeladen())
  expect(await aufServer(server, key, 'weg')).toBe(false)
})

test('C4 während die Frage steht, löscht ein anderes Gerät den Eintrag: die Frage erledigt sich, nichts kommt wieder', async () => {
  const { server, alt } = await geloescht()
  const b = await neu(server)
  await ok(b)
  const g = await alt.aktualisiert()
  await ok(g)
  await pause()
  change(b, (h) => ({ ...h, labs: h.labs.filter((l) => l.id !== 'weg') }))
  await ok(b)
  await ok(g)
  expect([labs(g), fehlt(g)]).toEqual([['bleibt'], []])
  g.k.beantworteFehlende('athlete-1', true)
  await ok(g)
  await ok(b)
  expect([labs(g), labs(b), await aufServer(server, key, 'weg')]).toEqual([['bleibt'], ['bleibt'], false])
})

test('C5 alle Uhren richtig: ein drittes Gerät erfasst ohne Netz etwas, bevor das alte zuletzt abgleicht, und lädt es danach hoch: «Endgültig löschen» nimmt es nicht mit', async () => {
  const { server, alt } = await geloescht()
  const b = await neu(server)
  await ok(b)
  await pause()
  change(b, (h) => ({ ...h, labs: [...h.labs, lab('neu')] }))
  await pause()
  await altOk(alt)
  await pause()
  await ok(b)
  const g = await alt.aktualisiert()
  await ok(g)
  const gefragt = fehlt(g)
  g.k.beantworteFehlende('athlete-1', false)
  for (let i = 0; i < 3; i++) { await ok(g); await ok(b) }
  console.log(`C5 gefragt nach ${gefragt}; danach B ${labs(b)}, Server ${await aufServer(server, key, 'neu')}`)
  expect(labs(b)).toEqual(['bleibt', 'neu'])
  expect(gefragt).toEqual(['lab:weg'])
})

// --- C8: «Endgültig löschen» gilt der gesehenen Fassung -----------------------------

const wert = (g: Geraet, id: string) => health(g).labs.find((l) => l.id === id)?.value ?? null
const setze = (g: Geraet, id: string, value: number) => change(g, (h) => ({ ...h, labs: h.labs.map((l) => (l.id === id ? { ...l, value, updatedAt: now() } : l)) }))
/** Auch der gewöhnliche Abgleich: er trägt Löschmarken weiter. */
const alles = async (...geraete: Geraet[]) => {
  for (let i = 0; i < 3; i++) for (const g of geraete) { await g.sync(); await ok(g) }
}

test('C9 hier gelöscht, inzwischen anderswo geändert: die Löschmarke wandert über keinen Weg weiter und löscht die neue Fassung nirgends', async () => {
  const { server, alt } = await geloescht()
  const c = await neu(server)
  await alles(c)
  const g = await alt.aktualisiert()
  await ok(g)
  const stand = g.k.gefragt('athlete-1')
  await pause()
  setze(c, 'weg', 61)
  await ok(c)
  g.k.beantworteFehlende('athlete-1', false, [], stand)
  const d = await neu(server)
  await alles(g, c, d)
  console.log(`C9 c ${wert(c, 'weg')}, d ${wert(d, 'weg')}, Server ${await aufServer(server, key, 'weg')}, g ${labs(g)} fragt ${fehlt(g)}`)
  expect([wert(c, 'weg'), wert(d, 'weg'), await aufServer(server, key, 'weg'), fehlt(g)]).toEqual([61, 61, true, ['lab:weg']])
})

test('C10 nach der zweiten Frage wiederhergestellt und dann gewöhnlich gelöscht: er ist überall weg und wird nicht mehr erfragt', async () => {
  const { server, alt } = await geloescht()
  const c = await neu(server)
  await ok(c)
  const g = await alt.aktualisiert()
  await ok(g)
  const stand = g.k.gefragt('athlete-1')
  await pause()
  setze(c, 'weg', 61)
  await ok(c)
  g.k.beantworteFehlende('athlete-1', false, [], stand)
  await ok(g)
  g.k.beantworteFehlende('athlete-1', true)
  await ok(g)
  expect(wert(g, 'weg')).toBe(61)
  await pause()
  change(g, (h) => ({ ...h, labs: h.labs.filter((l) => l.id !== 'weg') }))
  await alles(g, c)
  expect([labs(g), labs(c), await aufServer(server, key, 'weg'), fehlt(g)]).toEqual([['bleibt'], ['bleibt'], false, []])
})

for (const zuerst of ['löschen', 'wiederherstellen'] as const) {
  test(`C11 zwei Geräte beantworten dieselbe Frage, dazwischen ändert ein drittes den Eintrag; zuerst kommt «${zuerst}» an: die neue Fassung bleibt`, async () => {
    const { server, alt } = await geloescht()
    const alt2 = await AltGeraet.neu(server)
    await altOk(alt2)
    await pause()
    altDrop(alt2, 'weg')
    await altOk(alt2)
    const c = await neu(server)
    await ok(c)
    const x = await alt.aktualisiert()
    const y = await alt2.aktualisiert()
    await ok(x)
    await ok(y)
    const [sx, sy] = [x.k.gefragt('athlete-1'), y.k.gefragt('athlete-1')]
    await pause()
    setze(c, 'weg', 61)
    await ok(c)
    x.k.beantworteFehlende('athlete-1', false, [], sx)
    y.k.beantworteFehlende('athlete-1', true, [], sy)
    await (zuerst === 'löschen' ? alles(x, y, c) : alles(y, x, c))
    console.log(`C11 zuerst ${zuerst}: x ${labs(x)} fragt ${fehlt(x)}, y ${wert(y, 'weg')}, c ${wert(c, 'weg')}, Server ${await aufServer(server, key, 'weg')}`)
    expect([wert(y, 'weg'), wert(c, 'weg'), await aufServer(server, key, 'weg')]).toEqual([61, 61, true])
    // Hat das andere Gerät ihn ausdrücklich wiederhergestellt, muss dieses nicht noch einmal fragen; still verschwinden darf er nicht.
    expect(wert(x, 'weg') === 61 || fehlt(x).includes('lab:weg')).toBe(true)
  })
}

test('C12 geändert, während «Endgültig löschen» an jeder Anfrage abbricht: die neue Fassung geht nie verloren', async () => {
  for (const was of ['lost', 'offline', 500] as const) for (let n = 0; n < 7; n++) {
    const { server, alt } = await geloescht()
    const c = await neu(server)
    await ok(c)
    const g = await alt.aktualisiert()
    await ok(g)
    const stand = g.k.gefragt('athlete-1')
    await pause()
    setze(c, 'weg', 61)
    await ok(c)
    g.k.beantworteFehlende('athlete-1', false, [], stand)
    g.n = 0
    g.plan = (i) => (i === n ? was : undefined)
    await g.syncHealth(key)
    g.plan = null
    const danach = await g.neuGeladen()
    await alles(danach, c)
    expect([wert(c, 'weg'), await aufServer(server, key, 'weg'), fehlt(danach)], `${was}, Anfrage ${n + 1}`).toEqual([61, true, ['lab:weg']])
  }
})

// --- A3 am Bildschirm: die Person wechselt, während die Frage offen ist ----------

const altWithdraw = (g: AltGeraet, skew = 0) => g.change((h) => g.k.withdrawConsent(h, 'lab', now(skew)), now(skew))
/** Das alte Gerät widerruft; sein Abgleich bekommt die Einwilligung vom anderen Gerät zurück und meldet den Widerruf nie. */
async function widerrufenAlt(skew = 0) {
  const server = new KernServer()
  const a = await neu(server)
  const keys = (await a.k.nebenwege.generateEnvelopeKeys())!
  const request = server.request.bind(server)
  server.request = (user, input, init) => (String(typeof input === 'string' ? input : input.url).includes('envelope_public_of') ? Promise.resolve(new Response(JSON.stringify(keys.publicKeyB64), { headers: { 'content-type': 'application/json' } })) : request(user, input, init))
  change(a, (h) => grantConsent(h, 'lab', now()))
  change(a, (h) => ({ ...h, labs: [lab('eins'), lab('zwei')] }))
  await ok(a)
  const alt = await AltGeraet.neu(server)
  await altOk(alt)
  expect(altLabs(alt)).toEqual(['eins', 'zwei'])
  await pause()
  altWithdraw(alt, skew)
  await pause()
  expect((await a.k.nebenwege.shareCategory('athlete-1', 'lab', health(a), TRAINER)).ok).toBe(true)
  await ok(a)
  await altOk(alt)
  expect(altLabs(alt)).toEqual([])
  expect(alt.k.hasConsent(alt.health, 'lab'), 'Ausgangslage: der Widerruf ist verloren').toBe(true)
  expect(await aufServer(server, key, 'eins')).toBe(true)
  return { server, a, alt }
}

test.describe('auf dem Bildschirm', () => {
  test.skip(process.env.KYDON_NO_SERVER === '1', 'braucht den Bau')
  async function geoeffnet(browser: Browser, server: KernServer, alt: AltGeraet, mehr: (s: StoredData) => void) {
    const { store, extra } = alt.ablage
    const s = store as StoredData
    s.athletes[0].profile.birthDate = '1998-04-02'
    s.athletes[0].profile.onboardingCompletedAt = '2026-12-01T08:00:00.000Z'
    mehr(s)
    const { page, context } = await device(browser, server, s, extra)
    const account: Row = { id: USER, health_salt: SALT, health_verifier: await makeVerifier(key) }
    await context.route(/\/rest\/v1\/accounts/, (route) => route.fulfill({ json: (route.request().headers().accept ?? '').includes('pgrst.object') ? account : [account] }))
    await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
    await page.getByLabel('Phrase', { exact: true }).fill(PHRASE)
    await page.getByRole('button', { name: 'Entsperren' }).click()
    await sync(page)
    return { page, context }
  }
  async function sync(page: Page) {
    await page.getByRole('button', { name: 'Jetzt abgleichen' }).click()
    await expect(page.getByTestId('health-key').getByRole('status')).toBeVisible({ timeout: 20_000 })
  }

  const mitBea = (s: StoredData) => {
    const bea = person('bea', 'Bea')
    bea.profile = { ...s.athletes[0].profile }
    bea.health = changeHealth(grantConsent(bea.health, 'lab', now()), (h) => ({ ...h, labs: [lab('b1')] }), now())
    s.role = 'coach'
    s.athletes = [{ ...s.athletes[0], name: 'Ada' }, bea]
  }
  const stand = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.data.v1')!) as StoredData).athletes.map((a) => [a.id, a.health.labs.map((l) => l.id)]))
  const waehle = async (page: Page, name: string) => {
    await page.locator('header button[aria-haspopup=listbox]').click()
    await page.getByRole('option', { name: new RegExp(name) }).click()
  }

  test('C6 A3: im selben Fenster zu Bea gewechselt und zurück: bei Bea steht keine Frage, «Nein» trifft nur Ada', async ({ browser }) => {
    const { server, alt } = await widerrufenAlt()
    const { page } = await geoeffnet(browser, server, alt, mitBea)
    const frage = page.getByTestId('consent-open-lab')
    await expect(frage).toBeVisible()
    await waehle(page, 'Bea')
    await expect(page.locator('header button[aria-haspopup=listbox]')).toContainText('Bea')
    await expect(frage).toHaveCount(0)
    await waehle(page, 'Ada')
    await frage.getByRole('button', { name: 'Nein, löschen' }).click()
    await expect(frage).toHaveCount(0)
    await sync(page)
    await expect.poll(() => aufServer(server, key, 'eins'), { timeout: 20_000 }).toBe(false)
    expect(await stand(page)).toEqual([['athlete-1', []], ['bea', ['b1']]])
  })

  test('C7 A3: ein zweites Fenster wechselt zu Bea, während im ersten die Frage zu Ada offen ist: «Nein» trifft nur Ada', async ({ browser }) => {
    const { server, alt } = await widerrufenAlt()
    const { page, context } = await geoeffnet(browser, server, alt, mitBea)
    const frage = page.getByTestId('consent-open-lab')
    await expect(frage).toBeVisible()
    // Über das erste Fenster geöffnet: ein leeres neues brächte im Prüfstand den Ausgangsbestand mit.
    const auf = context.waitForEvent('page')
    await page.evaluate(() => { window.open('/verlauf') })
    const zwei = await auf
    await zwei.waitForLoadState('domcontentloaded')
    await waehle(zwei, 'Bea')
    await zwei.waitForTimeout(1_500)
    await expect(page.locator('header button[aria-haspopup=listbox]')).toContainText('Ada')
    await frage.getByRole('button', { name: 'Nein, löschen' }).click()
    await expect(frage).toHaveCount(0)
    await sync(page)
    await expect.poll(() => aufServer(server, key, 'eins'), { timeout: 20_000 }).toBe(false)
    expect(await stand(page)).toEqual([['athlete-1', []], ['bea', ['b1']]])
  })

  test('C8 Kreuz weggenommen, dann ändert ein anderes Gerät den Eintrag: das Kreuz bleibt weg, «Endgültig löschen» trifft ihn nicht', async ({ browser }) => {
    const server = new KernServer()
    const alt = await AltGeraet.neu(server)
    altGrant(alt)
    for (const id of ['bleibt', 'weg', 'zwei']) altAdd(alt, id)
    await altOk(alt)
    altDrop(alt, 'weg')
    altDrop(alt, 'zwei')
    await altOk(alt)
    await pause()
    const c = await neu(server)
    await ok(c)
    const { page } = await geoeffnet(browser, server, alt, () => {})
    const frage = page.getByTestId('health-missing')
    await expect(frage).toContainText('Laborwerte: 2')
    await frage.locator('summary').click()
    const kreuze = frage.getByRole('checkbox')
    await expect(kreuze).toHaveCount(2)
    // Welche Zeile «weg» ist, zeigt erst der Server: beide abwählen, «zwei» kommt unten wieder dazu.
    await kreuze.nth(0).uncheck()
    await kreuze.nth(1).uncheck()
    await expect(page.getByTestId('health-missing-drop')).toBeDisabled()
    await pause()
    change(c, (h) => ({ ...h, labs: h.labs.map((l) => (l.id === 'weg' ? { ...l, value: 61, updatedAt: now() } : l)) }))
    await ok(c)
    expect(health(c).labs.find((l) => l.id === 'weg')?.value).toBe(61)
    await expect(async () => {
      await sync(page)
      await expect(frage, 'Ausgangslage: die geänderte Zeile gilt nicht mehr als sicher').toContainText('Er kann neu sein', { timeout: 2_000 })
    }).toPass({ timeout: 25_000 })
    const stehen = await kreuze.evaluateAll((all) => all.map((x) => (x as HTMLInputElement).checked))
    const knopf = page.getByTestId('health-missing-drop')
    const frei = await knopf.isEnabled()
    if (frei) await knopf.click()
    await page.waitForTimeout(3_000)
    console.log(`C8 Kreuze nach der Änderung ${JSON.stringify(stehen)}, «Endgültig löschen» bedienbar ${frei}, «weg» auf dem Server ${await aufServer(server, key, 'weg')}`)
    expect(stehen).toEqual([false, false])
    expect(await aufServer(server, key, 'weg')).toBe(true)
  })
})
