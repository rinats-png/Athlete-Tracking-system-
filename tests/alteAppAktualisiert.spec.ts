import { expect, test, type Browser, type Page } from '@playwright/test'
import { changeHealth, consentFor, grantConsent, hasConsent, openConsents, withdrawConsent, withoutHeld } from '../src/domain/health'
import { deriveKey, makeVerifier, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredData, StoredLabEntry, StoredPeakWeek } from '../src/lib/store/localStore'
import { AltGeraet, AUSGELIEFERT, vorhanden } from './altKern'
import { TRAINER, USER, device, type Row } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { antworte, aufServer, inhalt, liegtAufGeraet } from './zusageHilfen'

/**
 * Ein Gerät mit der ausgelieferten Fassung (Schema 42) bekommt diese hier: was
 * dort gelöscht oder widerrufen wurde und den Server nie erreichte, kommt nicht
 * still zurück. Bestand und Merkstand schreibt der Quelltext jener Fassung
 * selbst (`altKern.ts`). Nur synthetische Daten, nachgestellter Server.
 */
test.skip(!vorhanden(AUSGELIEFERT), 'die ältere Fassung fehlt in dieser Kopie der Versionsgeschichte')

const H = 3_600_000
type Health = StoredAthlete['health']
const now = (skew = 0) => new Date(Date.now() + skew).toISOString()
const pause = () => new Promise((r) => setTimeout(r, 5))
const lab = (id: string, at = now()): StoredLabEntry => ({ id, day: id === 'tags darauf' ? '2026-12-02' : '2026-12-01', marker: id === 'weg2' ? 'tsh' : 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: inhalt(id), createdAt: at, updatedAt: at })
const week = (id: string): StoredPeakWeek => ({ id, name: 'Kantonale', eventDate: '2026-12-12', note: inhalt(id), createdAt: now(), updatedAt: now(), days: [] }) as StoredPeakWeek

const PHRASE = 'K7M2-9XQR-ABCD-EFGH-JKMN-NPQR'
const SALT = newSalt()
let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey(PHRASE, SALT))! })
test.beforeEach(() => { test.setTimeout(170_000) })

// --- Die alte App ---
const altOk = async (g: AltGeraet) => expect(await g.sync(key)).toMatchObject({ ok: true, reason: null })
const altGrant = (g: AltGeraet, skew = 0) => g.change((h) => g.k.grantConsent(h, 'lab', now(skew)), now(skew))
const altAdd = (g: AltGeraet, id: string, skew = 0) => g.change((h) => ({ ...h, labs: [...h.labs, lab(id, now(skew))] }), now(skew))
const altDrop = (g: AltGeraet, id: string, skew = 0) => g.change((h) => ({ ...h, labs: h.labs.filter((l) => l.id !== id) }), now(skew))
const altWithdraw = (g: AltGeraet, skew = 0) => g.change((h) => g.k.withdrawConsent(h, 'lab', now(skew)), now(skew))
const altLabs = (g: AltGeraet) => g.health.labs.map((l) => l.id).sort()

// --- Diese hier ---
const ok = async (g: Geraet) => expect((await g.syncHealth(key)).ok).toBe(true)
const health = (g: Geraet, id = 'athlete-1') => g.athlete(id)!.health
const labs = (g: Geraet, id = 'athlete-1') => health(g, id).labs.map((l) => l.id).sort()
const shown = (g: Geraet) => withoutHeld(health(g)).labs.map((l) => l.id).sort()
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
async function geloescht(skew = 0, auch: string[] = []) {
  const server = new KernServer()
  const alt = await AltGeraet.neu(server)
  altGrant(alt, skew)
  for (const id of ['weg', ...auch]) altAdd(alt, id, skew)
  altAdd(alt, 'bleibt', skew)
  await altOk(alt)
  await pause()
  for (const id of ['weg', ...auch]) altDrop(alt, id, skew)
  await altOk(alt)
  expect(altLabs(alt)).toEqual(['bleibt'])
  expect(await aufServer(server, key, 'weg'), 'Ausgangslage: der Server hat es noch').toBe(true)
  return { server, alt }
}
/** Zurückgehalten: nicht hier, nicht gelöscht, und danach gefragt. */
async function gehalten(server: KernServer, g: Geraet, ids: string[], da: string[]) {
  expect(labs(g)).toEqual(da)
  for (const id of ids) {
    expect(liegtAufGeraet(g, id), `${id} liegt nicht auf dem Gerät`).toBe(false)
    expect(await aufServer(server, key, id), `${id} ist nicht gelöscht`).toBe(true)
  }
  expect(fehlt(g)).toEqual(ids.map((id) => `lab:${id}`))
}

for (const [uhr, skew] of [['geht richtig', 0], ['geht eine Stunde vor', H], ['geht eine Stunde nach', -H]] as const) {
  test(`A1 in der alten App gelöscht, dann aktualisiert, die Uhr ${uhr}: es kommt nicht zurück, und es wird gefragt`, async () => {
    const { server, alt } = await geloescht(skew)
    const g = await alt.aktualisiert()
    expect(g.data.version).toBeGreaterThan(42)
    await ok(g)
    await gehalten(server, g, ['weg'], ['bleibt'])
    expect(state(g)).toBe('granted')
    expect(openConsents(health(g)), 'nach der Einwilligung fragt niemand').toEqual([])
    // Nur einmal, und es bleibt dabei, bis die Antwort da ist.
    await ok(g)
    await ok(await g.neuGeladen())
    await gehalten(server, g, ['weg'], ['bleibt'])
  })
}

test('A1 «Endgültig löschen»: überall weg, auch auf dem anderen Gerät, und keine Frage mehr', async () => {
  const { server, alt } = await geloescht()
  const b = await neu(server)
  await ok(b)
  expect(labs(b)).toEqual(['bleibt', 'weg'])
  const g = await alt.aktualisiert()
  await ok(g)
  g.k.beantworteFehlende('athlete-1', false)
  expect(fehlt(g), 'schon vor dem Abgleich beantwortet').toEqual([])
  await ok(g)
  expect(await aufServer(server, key, 'weg')).toBe(false)
  await ok(b)
  await ok(g)
  expect([labs(g), labs(b), fehlt(g), fehlt(b)]).toEqual([['bleibt'], ['bleibt'], [], []])
})

test('A1 «Wiederherstellen»: es kommt zurück, und keine Frage mehr', async () => {
  const { server, alt } = await geloescht()
  const g = await alt.aktualisiert()
  await ok(g)
  await gehalten(server, g, ['weg'], ['bleibt'])
  g.k.beantworteFehlende('athlete-1', true)
  expect(fehlt(g)).toEqual([])
  // Ohne Netz bleibt die Antwort stehen.
  g.plan = () => 'offline'
  expect((await g.syncHealth(key)).ok).toBe(false)
  g.plan = null
  await ok(g)
  expect(labs(g)).toEqual(['bleibt', 'weg'])
  await ok(g)
  expect(fehlt(g)).toEqual([])
  // Wieder da heisst: hier löschen wirkt wie jedes Löschen.
  change(g, (h) => ({ ...h, labs: h.labs.filter((l) => l.id !== 'weg') }))
  await ok(g)
  expect([labs(g), fehlt(g)]).toEqual([['bleibt'], []])
})

for (const antwort of ['nichts gesagt', '«Wiederherstellen» schon gesagt, noch nicht abgeglichen'] as const) {
  test(`A1 auf einem anderen Gerät widerrufen, während die Frage steht, ${antwort}: es kommt nicht zurück, und niemand fragt`, async () => {
    const { server, alt } = await geloescht()
    const b = await neu(server)
    await ok(b)
    const g = await alt.aktualisiert()
    await ok(g)
    await gehalten(server, g, ['weg'], ['bleibt'])
    if (antwort !== 'nichts gesagt') g.k.beantworteFehlende('athlete-1', true)
    change(b, (h) => withdrawConsent(h, 'lab', now()))
    for (const d of [b, g, b, g]) await ok(d)
    for (const id of ['weg', 'bleibt']) expect(await aufServer(server, key, id), id).toBe(false)
    for (const d of [g, b]) expect([labs(d), fehlt(d), state(d)]).toEqual([[], [], 'withdrawn'])
  })
}

test('A1 bricht der erste Lauf ab, wo auch immer: danach wird immer noch gefragt', async () => {
  const { alt, server } = await geloescht()
  const g = await alt.aktualisiert()
  const vorher = [...Array(g.speicher.length).keys()].map((i) => g.speicher.key(i)!).map((k) => [k, g.speicher.getItem(k)!] as const)
  let n = 0
  for (; ; n++) {
    g.speicher.clear()
    for (const [k, v] of vorher) g.speicher.setItem(k, v)
    g.n = 0
    g.plan = (i) => (i === n ? 'lost' : undefined)
    await g.syncHealth(key)
    expect(labs(g), `Abbruch bei Anfrage ${n}`).toEqual(['bleibt'])
    if (g.n <= n) break
    g.plan = null
    await ok(g)
    await gehalten(server, g, ['weg'], ['bleibt'])
  }
  expect(n).toBeGreaterThan(3)
})

test('A1 nach dem Aktualisieren hier selbst gelöscht, vor dem ersten Abgleich: das gilt ohne Frage', async () => {
  // Die Uhr geht nach: gemessen an ihr läge die Löschung vor der Zeile.
  const { server, alt } = await geloescht()
  const g = await alt.aktualisiert()
  change(g, (h) => ({ ...h, labs: [] }), -H)
  await ok(g)
  expect(await aufServer(server, key, 'bleibt')).toBe(false)
  expect(fehlt(g)).toEqual(['lab:weg'])
})

test('A1 was inzwischen ein anderes Gerät erfasst hat, kommt ohne Frage', async () => {
  const { server, alt } = await geloescht()
  const b = await neu(server)
  await ok(b)
  await pause()
  change(b, (h) => ({ ...h, labs: [...h.labs, lab('neu')] }))
  await ok(b)
  const g = await alt.aktualisiert()
  await ok(g)
  await gehalten(server, g, ['weg'], ['bleibt', 'neu'])
})

for (const [was, skew] of [['', 0], [', seine Uhr geht vor', H]] as const) {
  test(`A1 ein zweites altes Gerät lädt danach alles noch einmal hoch${was}: im Zweifel wird gefragt`, async () => {
    const { server, alt } = await geloescht()
    // Ein altes Gerät ohne Merkstand schickt seinen ganzen Bestand; danach ist jede Zeile jünger als der Merkstand hier.
    const zwei = await AltGeraet.neu(server)
    zwei.changeAthlete(() => structuredClone(alt.athlete))
    zwei.change((h) => ({ ...h, labs: [...h.labs, { ...lab('weg', now(skew)) }].map((l) => (l.id === 'weg' ? { ...l, createdAt: h.labs[0].createdAt } : l)) }))
    await pause()
    await altOk(zwei)
    const g = await alt.aktualisiert()
    await ok(g)
    await gehalten(server, g, ['weg'], ['bleibt'])
  })
}

// --- C2: «Endgültig löschen» trifft nur, was der Server als alt belegt -------------

for (const [uhr, skew] of [['geht richtig', 0], ['geht drei Stunden vor', 3 * H], ['geht drei Stunden nach', -3 * H]] as const) {
  test(`C2 ein drittes Gerät erfasst nach dem letzten Abgleich des alten einen Befund, seine Uhr ${uhr}: «Endgültig löschen» trifft ihn nicht`, async () => {
    const { server, alt } = await geloescht()
    const c = await neu(server)
    await ok(c)
    await pause()
    change(c, (h) => ({ ...h, labs: [...h.labs, lab('neu', now(skew))] }), skew)
    await ok(c)
    const g = await alt.aktualisiert()
    await ok(g)
    g.k.beantworteFehlende('athlete-1', false)
    await ok(g)
    await ok(c)
    await ok(g)
    expect([await aufServer(server, key, 'neu'), await aufServer(server, key, 'weg')]).toEqual([true, false])
    expect([labs(g), labs(c), fehlt(g)]).toEqual([['bleibt', 'neu'], ['bleibt', 'neu'], []])
  })
}

test('C2 ein Gerät schickt alles noch einmal hoch und erfasst dabei Neues: «Endgültig löschen» trifft nur Angekreuztes', async () => {
  const { server, alt } = await geloescht()
  const zwei = await AltGeraet.neu(server)
  zwei.changeAthlete(() => structuredClone(alt.athlete))
  zwei.change((h) => ({ ...h, labs: [...h.labs, lab('neu')] }))
  await pause()
  await altOk(zwei)
  const g = await alt.aktualisiert()
  await ok(g)
  // Beide Zeilen sind jünger als der letzte Abgleich hier; welche davon neu ist, kann niemand sagen.
  await gehalten(server, g, ['neu', 'weg'], ['bleibt'])
  g.k.beantworteFehlende('athlete-1', false, ['lab:weg'])
  await ok(g)
  expect([await aufServer(server, key, 'neu'), await aufServer(server, key, 'weg')]).toEqual([true, false])
  expect([labs(g), fehlt(g)]).toEqual([['bleibt', 'neu'], []])
})

test('C2 von Hand angekreuzt wird auch das Unsichere gelöscht, und das Kreuz weg heisst wiederherstellen', async () => {
  const { server, alt } = await geloescht()
  const c = await neu(server)
  await ok(c)
  await pause()
  change(c, (h) => ({ ...h, labs: [...h.labs, lab('neu', now(-3 * H))] }), -3 * H)
  await ok(c)
  const g = await alt.aktualisiert()
  await ok(g)
  g.k.beantworteFehlende('athlete-1', false, ['lab:neu', 'lab:weg'])
  await ok(g)
  expect([await aufServer(server, key, 'neu'), await aufServer(server, key, 'weg')]).toEqual([false, true])
  expect([labs(g), fehlt(g)]).toEqual([['bleibt', 'weg'], []])
})

test('C2 ändert ein anderes Gerät den fehlenden Eintrag, während die Frage steht, ist er nicht mehr angekreuzt', async () => {
  const { server, alt } = await geloescht()
  const c = await neu(server)
  await ok(c)
  const g = await alt.aktualisiert()
  await ok(g)
  await pause()
  change(c, (h) => ({ ...h, labs: h.labs.map((l) => (l.id === 'weg' ? { ...l, value: 61, updatedAt: now() } : l)) }))
  await ok(c)
  await ok(g)
  await gehalten(server, g, ['weg'], ['bleibt'])
  g.k.beantworteFehlende('athlete-1', false)
  await ok(g)
  expect(await aufServer(server, key, 'weg')).toBe(true)
  expect(health(g).labs.find((l) => l.id === 'weg')?.value).toBe(61)
})

// --- C8: «Endgültig löschen» trifft nur die Fassung, die der Mensch vor sich hatte --

/** Beide fehlen, und die Frage steht; danach ändert ein anderes Gerät «weg». */
async function geaendert(schonGelesen: boolean) {
  const { server, alt } = await geloescht()
  const c = await neu(server)
  await ok(c)
  const g = await alt.aktualisiert()
  await ok(g)
  const stand = g.k.gefragt('athlete-1')
  expect(stand.map((m) => [m.entryId, m.sure])).toEqual([['lab:weg', true]])
  await pause()
  change(c, (h) => ({ ...h, labs: h.labs.map((l) => (l.id === 'weg' ? { ...l, value: 61, updatedAt: now() } : l)) }))
  await ok(c)
  if (schonGelesen) await ok(g)
  return { server, c, g, stand }
}
const wert = (g: Geraet, id: string) => health(g).labs.find((l) => l.id === id)?.value

for (const schonGelesen of [false, true]) {
  test(`C8 geändert zwischen Anzeigen und Tippen, ${schonGelesen ? 'der Abgleich hat es eben gelesen, der Bildschirm noch nicht' : 'dieses Gerät weiss davon noch nichts'}: die neue Fassung bleibt und wird noch einmal erfragt`, async () => {
    const { server, c, g, stand } = await geaendert(schonGelesen)
    g.k.beantworteFehlende('athlete-1', false, [], stand)
    for (let i = 0; i < 2; i++) { await ok(g); await ok(c) }
    await gehalten(server, g, ['weg'], ['bleibt'])
    expect(g.k.gefragt('athlete-1').map((m) => m.sure), 'ohne Kreuz').toEqual([false])
    expect(wert(c, 'weg')).toBe(61)
    // Die zweite Antwort gilt der neuen Fassung.
    if (schonGelesen) g.k.beantworteFehlende('athlete-1', false)
    else g.k.beantworteFehlende('athlete-1', false, ['lab:weg'])
    for (let i = 0; i < 2; i++) { await ok(g); await ok(c) }
    expect(await aufServer(server, key, 'weg')).toBe(schonGelesen)
    expect([wert(g, 'weg'), wert(c, 'weg'), fehlt(g)]).toEqual(schonGelesen ? [61, 61, []] : [undefined, undefined, []])
    if (!schonGelesen) return
    // Wiederhergestellt ist er ein Eintrag wie jeder andere: eine spätere Änderung kommt an, die alte Löschmarke zählt nicht mehr.
    await pause()
    change(c, (h) => ({ ...h, labs: h.labs.map((l) => (l.id === 'weg' ? { ...l, value: 62, updatedAt: now() } : l)) }))
    for (let i = 0; i < 2; i++) { await ok(c); await ok(g) }
    expect([wert(g, 'weg'), wert(c, 'weg'), fehlt(g)]).toEqual([62, 62, []])
  })
}

test('C8 geändert, während der Abgleich schon löscht: der Server vergleicht die Fassung', async () => {
  const { server, alt } = await geloescht()
  const g = await alt.aktualisiert()
  await ok(g)
  g.k.beantworteFehlende('athlete-1', false)
  let geschrieben = 0
  g.plan = (_, method, url) => {
    if (method === 'PATCH' && url.includes('health_entries') && geschrieben++ === 0) for (const r of server.health) if (url.includes(String(r.entry_id))) server.stamp(r)
    return undefined
  }
  await ok(g)
  g.plan = null
  expect(geschrieben).toBeGreaterThan(0)
  await gehalten(server, g, ['weg'], ['bleibt'])
  expect(g.k.gefragt('athlete-1').map((m) => m.sure)).toEqual([false])
})

/** Der Bestand verlässt das Gerät und kommt mit dem Konto zurück; `person`: was der Abgleich der Personen dann bringt. */
const WECHSEL: Record<string, (g: Geraet, person: () => StoredData, dazwischen?: () => void) => Promise<Geraet>> = {
  'ein anderes Konto arbeitet am Gerät': async (g, _person, dazwischen) => {
    const b = await g.anmelden(TRAINER)
    dazwischen?.()
    return b.anmelden(USER)
  },
  'das Konto arbeitet eine Zeit lang in einem Team': async (g, person, dazwischen) => {
    g.server.pools[USER] = TRAINER
    expect((await g.sync()).poolSwitched).toBe(true)
    dazwischen?.()
    g.server.pools[USER] = USER
    expect((await g.sync()).poolSwitched).toBe(true)
    g.act(person)
    return g
  },
}

for (const [weg, wechsel] of Object.entries(WECHSEL)) {
  test(`C8 beantwortet, dann ${weg}, und der Bestand kommt zurück: es gilt weiter nur die Fassung von damals`, async () => {
    const { server, c, g: erst, stand } = await geaendert(false)
    erst.k.beantworteFehlende('athlete-1', false, [], stand)
    const vorher = erst.data
    const g = await wechsel(erst, () => vorher)
    await ok(g)
    await ok(c)
    await gehalten(server, g, ['weg'], ['bleibt'])
    expect(wert(c, 'weg')).toBe(61)
  })
}

test('C2 hier in der neuen App gelöscht, danach von einem Gerät mit nachgehender Uhr geändert: im Zweifel bleibt er', async () => {
  const { server, alt } = await geloescht()
  const c = await neu(server)
  await ok(c)
  const g = await alt.aktualisiert()
  change(g, (h) => ({ ...h, labs: [] }))
  await pause()
  change(c, (h) => ({ ...h, labs: h.labs.map((l) => (l.id === 'bleibt' ? { ...l, value: 61, updatedAt: now(-3 * H) } : l)) }), -3 * H)
  await ok(c)
  await ok(g)
  await ok(g)
  expect(await aufServer(server, key, 'bleibt')).toBe(true)
  expect(labs(g)).toEqual(['bleibt'])
})

for (const [weg, wechsel] of Object.entries(WECHSEL)) {
  test(`C2 ${weg}, während die Frage steht: der Tag des Eintrags liegt nicht offen und kommt mit dem Konto zurück`, async () => {
    const { server, alt } = await geloescht()
    const erst = await alt.aktualisiert()
    await ok(erst)
    const abgelegt = () => [...Array(erst.speicher.length).keys()].map((i) => erst.speicher.key(i)!).filter((k) => k.startsWith('kydon.health.sync.v1')).map((k) => erst.speicher.getItem(k)!).join()
    expect(abgelegt()).toContain('2026-12-01')
    const g = await wechsel(erst, () => storeOf(person('athlete-1', 'Ada')), () => expect(abgelegt()).not.toContain('2026-12-01'))
    await ok(g)
    expect(abgelegt()).toContain('2026-12-01')
    // Belegt bleibt belegt: niemand hat die Zeile inzwischen angefasst.
    g.k.beantworteFehlende('athlete-1', false)
    await ok(g)
    expect(await aufServer(server, key, 'weg')).toBe(false)
  })
}

for (const anderer of [false, true]) {
  test(`A1 das neue Gerät willigt ein und trägt am gelöschten Eintrag nur die Kennung nach${anderer ? ', ein eigener Befund liegt daneben' : ''}: er kommt nicht still zurück`, async () => {
    const server = new KernServer()
    const c = await neu(server)
    change(c, (h) => grantConsent(h, 'lab', now()))
    if (anderer) change(c, (h) => ({ ...h, labs: [lab('eigen')] }))
    await ok(c)
    const alt = await AltGeraet.neu(server)
    await altOk(alt)
    // Die alte App schickt nur, was jünger ist als die jüngste Zeile, die sie sah; in derselben Millisekunde ginge es unter.
    await pause()
    altAdd(alt, 'weg')
    await altOk(alt)
    expect(await aufServer(server, key, 'weg'), 'Ausgangslage: der Server hat es').toBe(true)
    await pause()
    altDrop(alt, 'weg')
    await altOk(alt)
    await pause()
    const vorher = server.health.map((row) => String(row.updated_at)).sort().at(-1)!
    await ok(c)
    // Die Zeile ist jetzt jünger als der letzte Abgleich hier und kam von einem anderen Gerät; der Eintrag ist der von
    // damals. Vom neuen Befund eines Geräts mit nachgehender Uhr unterscheidet ihn nichts: darum die Frage ohne Kreuz.
    expect(server.health.filter((row) => String(row.updated_at) > vorher).length).toBe(1)
    const g = await alt.aktualisiert()
    await ok(g)
    expect(labs(g)).toEqual(anderer ? ['eigen'] : [])
    // Fehlt die Kategorie ganz, kommt zuerst die Frage nach der Einwilligung.
    expect([fehlt(g), state(g)]).toEqual(anderer ? [['lab:weg'], 'granted'] : [[], 'open'])
  })
}

test('A1 was fehlt, steht in keiner Freigabe von diesem Gerät; und löschen kürzt eine von früher', async () => {
  const { server, alt } = await geloescht()
  const g = await alt.aktualisiert()
  const keys = (await g.k.nebenwege.generateEnvelopeKeys())!
  const request = server.request.bind(server)
  server.request = (user, input, init) => (String(typeof input === 'string' ? input : input.url).includes('envelope_public_of') ? Promise.resolve(new Response(JSON.stringify(keys.publicKeyB64), { headers: { 'content-type': 'application/json' } })) : request(user, input, init))
  await ok(g)
  expect(JSON.stringify(g.k.sharePayload(health(g), 'lab', 'athlete-1')), 'was hinausgeht').not.toContain(inhalt('weg'))
  expect((await g.k.nebenwege.shareCategory('athlete-1', 'lab', health(g), TRAINER)).ok).toBe(true)
  g.k.beantworteFehlende('athlete-1', false)
  const offen = [...Array(g.speicher.length).keys()].map((i) => g.speicher.key(i)!).filter((k) => k.startsWith('kydon.health.retract.v1'))
  expect(offen.map((k) => JSON.parse(g.speicher.getItem(k)!)).flat()).toEqual([expect.objectContaining({ athleteId: 'athlete-1', category: 'lab', ids: ['weg'] })])
})

test('A1 eine gelöschte Peak Week: auch danach wird gefragt', async () => {
  const server = new KernServer()
  const alt = await AltGeraet.neu(server)
  alt.changeAthlete((a) => ({ ...a, peakWeeks: [week('p1'), week('p2')] }))
  await altOk(alt)
  await pause()
  alt.changeAthlete((a) => ({ ...a, peakWeeks: a.peakWeeks.filter((w) => w.id !== 'p1') }))
  await altOk(alt)
  const g = await alt.aktualisiert()
  await ok(g)
  expect(g.athlete('athlete-1')!.peakWeeks.map((w) => w.id)).toEqual(['p2'])
  expect(fehlt(g)).toEqual(['peak:p1'])
})

test('ein frisches Gerät holt alles, ohne zu fragen', async () => {
  const { server } = await geloescht()
  const b = await neu(server)
  await ok(b)
  expect([labs(b), fehlt(b)]).toEqual([['bleibt', 'weg'], []])
})

test('eine Person, die erst mit dem Aktualisieren auf dieses Gerät kommt: ihr fehlt nichts', async () => {
  const { server, alt } = await geloescht()
  const b = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada'), person('bea', 'Bea')))
  b.k.openTabFor(USER)
  b.k.claimStore(USER)
  b.edit('bea', (a) => ({ health: changeHealth(grantConsent(a.health, 'lab', now()), (h) => ({ ...h, labs: [lab('b1')] }), now()) }))
  await ok(b)
  await pause()
  // Das alte Gerät holt danach noch einmal: seine Zeit liegt nun nach Beas Zeilen, gesehen hat es sie nie.
  altAdd(alt, 'später')
  await altOk(alt)
  const g = await alt.aktualisiert()
  g.act((d) => ({ ...d, athletes: [...d.athletes, person('bea', 'Bea')] }))
  await ok(g)
  expect([labs(g, 'bea'), fehlt(g, 'bea')]).toEqual([['b1'], []])
  expect(fehlt(g)).toEqual(['lab:weg'])
})

for (const [weg, wechsel] of Object.entries(WECHSEL)) {
  test(`vor dem ersten Abgleich: ${weg}, dann kommt der Bestand zurück: gefragt wird nur nach dem Gelöschten`, async () => {
    const { server, alt } = await geloescht()
    const ada = () => storeOf(person('athlete-1', 'Ada'))
    const g = await wechsel(await alt.aktualisiert(), ada)
    await ok(g)
    await gehalten(server, g, ['weg'], ['bleibt'])
    expect(state(g)).toBe('granted')
    // Ebenso danach: die offene Frage übersteht einen weiteren Wechsel.
    const wieder = await wechsel(g, ada)
    await ok(wieder)
    await gehalten(server, wieder, ['weg'], ['bleibt'])
  })
}

test('im Team läuft auch der Gesundheitsabgleich: das Gelöschte kommt weder dort noch nach der Rückkehr still wieder', async () => {
  const { server, alt } = await geloescht()
  const g = await alt.aktualisiert()
  server.pools[USER] = TRAINER
  expect((await g.sync()).poolSwitched).toBe(true)
  // Der leere Anfang heisst auf jedem Gerät «athlete-1», wie die erste Person im eigenen Bestand.
  await g.syncHealth(key)
  expect(labs(g)).not.toContain('weg')
  expect(liegtAufGeraet(g, 'weg')).toBe(false)
  server.pools[USER] = USER
  expect((await g.sync()).poolSwitched).toBe(true)
  g.act(() => storeOf(person('athlete-1', 'Ada')))
  await ok(g)
  await gehalten(server, g, ['weg'], ['bleibt'])
})

test('«Alle Daten löschen» vor dem ersten Abgleich: danach wird trotzdem gefragt; ein neuer Gesundheitsschlüssel verwirft das Gemerkte', async () => {
  const { server, alt } = await geloescht()
  const g = await alt.aktualisiert()
  const gemerkt = () => g.speicher.getItem(`kydon.health.sync.v1:${USER}`)
  g.k.leaveDeletions(USER, g.data.athletes)
  expect(gemerkt()).toContain('lab:bleibt')
  expect(gemerkt()).not.toContain(inhalt('bleibt'))
  // Geleert hinterlässt keine Löschmarken: das Konto ist nicht leer.
  g.speicher.setItem('kydon.data.v1', JSON.stringify(storeOf(person('athlete-1', 'Ada'))))
  await ok(g)
  expect(gemerkt()).toBeNull()
  await gehalten(server, g, ['weg'], ['bleibt'])
  g.k.leaveDeletions(USER, g.data.athletes)
  expect(gemerkt()).toContain('lab:weg')
  g.k.writeHealthRun(null)
  expect(gemerkt()).toBeNull()
})

// --- A3: Widerruf in der alten App, während das neue Gerät freigab --------------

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
async function widerrufen(skew = 0) {
  const { server, a, alt } = await widerrufenAlt(skew)
  const g = await alt.aktualisiert()
  await ok(g)
  return { server, a, g }
}

for (const [uhr, skew] of [['geht richtig', 0], ['geht eine Stunde nach', -H], ['geht eine Stunde vor', H]] as const) {
  test(`A3 in der alten App widerrufen, während ein neues Gerät freigab, die Uhr ${uhr}: hier gilt nichts, bis jemand antwortet`, async () => {
    const { server, a, g } = await widerrufen(skew)
    expect(hasConsent(health(g), 'lab')).toBe(false)
    expect(openConsents(health(g))).toEqual([{ category: 'lab', count: 0 }])
    expect([labs(g), shown(g)]).toEqual([[], []])
    expect(fehlt(g), 'erst die Einwilligung, nicht zwei Fragen zugleich').toEqual([])
    // Der Zweifel gilt auf diesem Gerät: das andere weiss nichts davon, und nichts ist gelöscht.
    await ok(a)
    await ok(g)
    expect([state(a), shown(a)]).toEqual(['granted', ['eins', 'zwei']])
    expect(state(g)).toBe('open')
    expect(await aufServer(server, key, 'eins')).toBe(true)
  })
}

test('A3 «Nein»: der Widerruf gilt überall, und die Freigabe endet', async () => {
  const { server, a, g } = await widerrufen()
  expect(server.shares).toHaveLength(1)
  await antworte(g, 'athlete-1', 'lab', false)
  await ok(g)
  await ok(a)
  await a.k.nebenwege.retractShares(() => a.data)
  expect([state(g), state(a), labs(a), labs(g), fehlt(g)]).toEqual(['withdrawn', 'withdrawn', [], [], []])
  expect(server.shares).toEqual([])
  for (const id of ['eins', 'zwei']) expect(await aufServer(server, key, id)).toBe(false)
})

test('A3 «Ja»: die Einwilligung gilt, und nach den fehlenden Einträgen wird einmal gefragt', async () => {
  const { a, g } = await widerrufen()
  await antworte(g, 'athlete-1', 'lab', true)
  await ok(g)
  expect([state(g), labs(g)]).toEqual(['granted', []])
  expect(fehlt(g)).toEqual(['lab:eins', 'lab:zwei'])
  g.k.beantworteFehlende('athlete-1', true)
  await ok(g)
  await ok(a)
  await ok(g)
  expect([state(g), state(a), shown(g), shown(a), fehlt(g)]).toEqual(['granted', 'granted', ['eins', 'zwei'], ['eins', 'zwei'], []])
})

test('A3 auf dem anderen Gerät widerrufen, während hier die Frage steht: sie erledigt sich', async () => {
  const { server, a, g } = await widerrufen()
  change(a, (h) => withdrawConsent(h, 'lab', now()))
  await ok(a)
  await ok(g)
  expect([state(g), labs(g), fehlt(g), openConsents(health(g))]).toEqual(['withdrawn', [], [], []])
  expect(await aufServer(server, key, 'eins')).toBe(false)
})

// --- Der Bildschirm -------------------------------------------------------------

test.describe('auf dem Bildschirm', () => {
  test.skip(process.env.KYDON_NO_SERVER === '1', 'braucht den Bau')

  /** Die neue App auf dem Gerätespeicher der alten; die Phrase wird eingetippt und einmal abgeglichen. */
  async function geoeffnet(browser: Browser, server: KernServer, alt: AltGeraet) {
    const { store, extra } = alt.ablage
    const s = store as StoredData
    s.athletes[0].profile.birthDate = '1998-04-02'
    s.athletes[0].profile.onboardingCompletedAt = '2026-12-01T08:00:00.000Z'
    const { page } = await device(browser, server, s, extra)
    const account: Row = { id: USER, health_salt: SALT, health_verifier: await makeVerifier(key) }
    await page.route(/\/rest\/v1\/accounts/, (route) => route.fulfill({ json: (route.request().headers().accept ?? '').includes('pgrst.object') ? account : [account] }))
    await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
    await page.getByLabel('Phrase', { exact: true }).fill(PHRASE)
    await page.getByRole('button', { name: 'Entsperren' }).click()
    await sync(page)
    return page
  }
  async function sync(page: Page) {
    await page.getByRole('button', { name: 'Jetzt abgleichen' }).click()
    await expect(page.getByTestId('health-key').getByRole('status')).toBeVisible({ timeout: 20_000 })
  }
  const da = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.data.v1')!) as StoredData).athletes[0].health.labs.map((l) => l.id).sort())

  for (const antwort of ['Wiederherstellen', 'Endgültig löschen'] as const) {
    test(`A1 die Rückfrage steht da, übersteht ein Neuladen, und «${antwort}» gilt sofort`, async ({ browser }) => {
      const { server, alt } = await geloescht()
      const page = await geoeffnet(browser, server, alt)
      const frage = page.getByTestId('health-missing')
      await expect(frage).toContainText('Auf diesem Gerät fehlt 1 Eintrag, der im Konto noch liegt.')
      await expect(frage).toContainText('Laborwerte: 1')
      expect(await da(page)).toEqual(['bleibt'])
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(frage).toBeVisible()
      await frage.getByRole('button', { name: antwort }).click()
      await expect(frage).toHaveCount(0)
      const holen = antwort === 'Wiederherstellen'
      await expect.poll(() => da(page), { timeout: 20_000 }).toEqual(holen ? ['bleibt', 'weg'] : ['bleibt'])
      await expect.poll(() => aufServer(server, key, 'weg'), { timeout: 20_000 }).toBe(holen)
      await expect(page.getByTestId('health-key').getByRole('status')).toBeVisible()
      await sync(page)
      await expect(frage).toHaveCount(0)
      expect(await da(page)).toEqual(holen ? ['bleibt', 'weg'] : ['bleibt'])
    })
  }

  for (const angekreuzt of [false, true]) {
    test(`C2 was neu sein kann, steht mit Datum da und ist nicht angekreuzt; «Endgültig löschen» ${angekreuzt ? 'trifft es erst mit einem Kreuz von Hand' : 'lässt es und holt es her'}`, async ({ browser }) => {
      const { server, alt } = await geloescht()
      const c = await neu(server)
      await ok(c)
      await pause()
      change(c, (h) => ({ ...h, labs: [...h.labs, { ...lab('neu', now(-3 * H)), day: '2026-12-20' }] }), -3 * H)
      await ok(c)
      const page = await geoeffnet(browser, server, alt)
      const frage = page.getByTestId('health-missing')
      await expect(frage).toContainText('Auf diesem Gerät fehlen 2 Einträge, die im Konto noch liegen.')
      await expect(frage).toContainText('1 Eintrag hat ein anderes Gerät erst nach dem letzten Abgleich hier hochgeladen. Er kann neu sein und ist darum nicht angekreuzt.')
      await expect(frage.getByRole('listitem')).toHaveText([/Laborwerte · 20\. Dez\. 2026 · hochgeladen am /, /Laborwerte · 01\. Dez\. 2026 · hochgeladen am /])
      const [neues, altes] = [frage.getByRole('checkbox').nth(0), frage.getByRole('checkbox').nth(1)]
      await expect(neues).not.toBeChecked()
      await expect(altes).toBeChecked()
      // Ohne ein Kreuz gibt es nichts zu löschen.
      await altes.uncheck()
      await expect(frage.getByRole('button', { name: 'Endgültig löschen' })).toBeDisabled()
      await altes.check()
      if (angekreuzt) await neues.check()
      await frage.getByRole('button', { name: 'Endgültig löschen' }).click()
      await expect(frage).toHaveCount(0)
      await expect.poll(() => aufServer(server, key, 'weg'), { timeout: 20_000 }).toBe(false)
      await expect.poll(() => da(page), { timeout: 20_000 }).toEqual(angekreuzt ? ['bleibt'] : ['bleibt', 'neu'])
      await expect.poll(() => aufServer(server, key, 'neu'), { timeout: 20_000 }).toBe(!angekreuzt)
    })
  }

  test('C8 beide Kreuze weg, dann ändert ein anderes Gerät einen Eintrag: kein Kreuz kommt wieder, ein gesetztes verschwindet', async ({ browser }) => {
    const { server, alt } = await geloescht(0, ['tags darauf'])
    const c = await neu(server)
    await ok(c)
    const page = await geoeffnet(browser, server, alt)
    const frage = page.getByTestId('health-missing')
    const kreuze = frage.getByRole('checkbox')
    const loeschen = frage.getByRole('button', { name: 'Endgültig löschen' })
    await frage.locator('summary').click()
    await expect(kreuze).toHaveCount(2)
    for (const i of [0, 1]) { await expect(kreuze.nth(i)).toBeChecked(); await kreuze.nth(i).uncheck() }
    await expect(loeschen).toBeDisabled()
    const aendern = async (value: number) => {
      await pause()
      change(c, (h) => ({ ...h, labs: h.labs.map((l) => (l.id === 'weg' ? { ...l, value, updatedAt: now() } : l)) }))
      await ok(c)
    }
    await aendern(61)
    await sync(page)
    await expect(frage).toContainText('Er kann neu sein und ist darum nicht angekreuzt.')
    for (const i of [0, 1]) await expect(kreuze.nth(i)).not.toBeChecked()
    await expect(loeschen).toBeDisabled()
    // Von Hand angekreuzt, und wieder ändert ihn jemand: das Kreuz galt der Fassung davor.
    await kreuze.nth(0).check()
    await aendern(62)
    await sync(page)
    await expect(kreuze.nth(0)).not.toBeChecked()
    await kreuze.nth(1).check()
    await loeschen.click()
    await expect(frage).toHaveCount(0)
    await expect.poll(() => da(page), { timeout: 20_000 }).toEqual(['bleibt', 'weg'])
    await expect.poll(() => aufServer(server, key, 'tags darauf'), { timeout: 20_000 }).toBe(false)
    expect(await aufServer(server, key, 'weg')).toBe(true)
  })

  const kreuzeVon = (page: Page) => page.getByTestId('health-missing').getByRole('checkbox')
  const zeilenVon = (page: Page) => page.getByTestId('health-missing').getByRole('listitem')
  const zeigen = (page: Page) => page.getByRole('button', { name: /^Inhalt zeigen: Laborwerte · 01\. Dez\. 2026/ })
  const GLEICH = '2 Einträge sehen hier gleich aus.'
  const OHNE = /^Laborwerte · 01\. Dez\. 2026 · hochgeladen am \d\d\. \S+ \d{4}Inhalt zeigen/
  /** Den Inhalt einzelner Zeilen, den nur «Inhalt zeigen» holt, nicht herausgeben. */
  const inhaltAnfrage = (url: URL) => url.pathname.endsWith('/health_entries') && url.searchParams.get('select') === 'entry_id,payload,updated_at'

  test('C8 zwei Laborwerte derselben Abnahme: ohne Kreuz und nur zusammen wählbar; «Inhalt zeigen» unterscheidet sie, und nichts davon bleibt auf dem Gerät', async ({ browser }) => {
    const { server, alt } = await geloescht(0, ['weg2'])
    const page = await geoeffnet(browser, server, alt)
    const geholt: string[] = []
    page.on('request', (r) => { if (inhaltAnfrage(new URL(r.url()))) geholt.push(r.url()) })
    const frage = page.getByTestId('health-missing')
    const loeschen = frage.getByRole('button', { name: 'Endgültig löschen' })
    await expect(frage).toContainText(GLEICH)
    await expect(loeschen).toBeDisabled()
    await frage.locator('summary').click()
    await expect(zeilenVon(page)).toHaveText([OHNE, OHNE])
    // Eines anzukreuzen kreuzt beide an, und umgekehrt.
    for (const an of [true, false]) {
      await kreuzeVon(page).nth(an ? 0 : 1).setChecked(an)
      for (const i of [0, 1]) await expect(kreuzeVon(page).nth(i)).toBeChecked({ checked: an })
    }
    expect(geholt, 'ohne Tippen wird nichts geholt').toEqual([])
    await zeigen(page).first().click()
    const [tsh, ferritin] = [zeilenVon(page).filter({ hasText: /07:40 · TSH · 48,00 µg\/l · Labor$/ }), zeilenVon(page).filter({ hasText: /07:40 · Ferritin · 48,00 µg\/l · Labor$/ })]
    await expect(tsh).toHaveCount(1)
    await expect(ferritin).toHaveCount(1)
    await expect(zeigen(page)).toHaveCount(0)
    await expect(frage).not.toContainText(GLEICH)
    for (const i of [0, 1]) await expect(kreuzeVon(page).nth(i), 'das Kreuz kommt nicht von selbst').not.toBeChecked()
    const abgelegt = await page.evaluate(() => Object.entries({ ...localStorage, ...sessionStorage }).filter(([k]) => k !== 'kydon.data.v1').map(([k, v]) => `${k}=${v}`).join('\n'))
    expect(abgelegt, 'Ausgangslage: gefragt wird aus dem Merkstand').toContain('lab:weg2')
    // Mit Anführungszeichen: sonst träfe die Uhrzeit auch einen Zeitstempel von eben.
    for (const wort of ['"tsh', '"ferritin', '"07:40']) expect(abgelegt).not.toContain(wort)
    await tsh.getByRole('checkbox').check()
    await loeschen.click()
    await expect.poll(() => da(page), { timeout: 20_000 }).toEqual(['bleibt', 'weg'])
    await expect.poll(() => aufServer(server, key, 'weg2'), { timeout: 20_000 }).toBe(false)
  })

  test('C8 der Inhalt ist nicht zu lesen: gelöscht wird nur zusammen', async ({ browser }) => {
    const { server, alt } = await geloescht(0, ['weg2'])
    const page = await geoeffnet(browser, server, alt)
    await page.route(inhaltAnfrage, (route) => route.abort())
    await page.getByTestId('health-missing').locator('summary').click()
    await zeigen(page).first().click()
    await expect(zeilenVon(page)).toContainText([0, 1].map(() => 'Der Inhalt lässt sich gerade nicht lesen.'), { timeout: 20_000 })
    await expect(zeigen(page), 'noch einmal versuchen geht').toHaveCount(2)
    for (const i of [0, 1]) await expect(kreuzeVon(page).nth(i)).not.toBeChecked()
    await kreuzeVon(page).nth(0).check()
    await expect(kreuzeVon(page).nth(1)).toBeChecked()
    await page.getByTestId('health-missing-drop').click()
    await expect(page.getByTestId('health-missing')).toHaveCount(0)
    for (const id of ['weg', 'weg2']) await expect.poll(() => aufServer(server, key, id), { timeout: 20_000 }).toBe(false)
    expect(await da(page)).toEqual(['bleibt'])
  })

  test('C8 zwei wirklich gleiche Einträge bleiben nur zusammen wählbar; ändert ein anderes Gerät einen, bekommt der andere kein Kreuz', async ({ browser }) => {
    const { server, alt } = await geloescht(0, ['gleich'])
    const c = await neu(server)
    await ok(c)
    const page = await geoeffnet(browser, server, alt)
    await page.getByTestId('health-missing').locator('summary').click()
    await zeigen(page).first().click()
    await expect(zeilenVon(page)).toHaveText([0, 1].map(() => /07:40 · Ferritin · 48,00 µg\/l · Labor$/))
    await expect(page.getByTestId('health-missing')).toContainText(GLEICH)
    for (const i of [0, 1]) await expect(kreuzeVon(page).nth(i)).not.toBeChecked()
    await pause()
    change(c, (h) => ({ ...h, labs: h.labs.map((l) => (l.id === 'weg' ? { ...l, value: 61, updatedAt: now() } : l)) }))
    await ok(c)
    await sync(page)
    await expect(page.getByTestId('health-missing')).not.toContainText(GLEICH)
    for (const i of [0, 1]) await expect(kreuzeVon(page).nth(i)).not.toBeChecked()
    await expect(page.getByTestId('health-missing-drop')).toBeDisabled()
    // Den geänderten neu ansehen: gezeigt wird die neue Fassung.
    await zeigen(page).click()
    await expect(zeilenVon(page).filter({ hasText: '61,00' })).toHaveCount(1)
  })

  test('A3 zuerst steht nur die Frage nach der Einwilligung da und nennt, was im Konto liegt; «Nein» löscht es', async ({ browser }) => {
    const { server, alt } = await widerrufenAlt()
    const page = await geoeffnet(browser, server, alt)
    const frage = page.getByTestId('consent-open-lab')
    await expect(frage).toContainText('Im Konto liegen dazu noch 2 Einträge, die hier fehlen. «Nein» löscht sie endgültig.')
    await expect(page.getByTestId('health-missing')).toHaveCount(0)
    await expect(page.getByTestId('lab-panel')).toHaveCount(0)
    await frage.getByRole('button', { name: 'Nein, löschen' }).click()
    await expect(frage).toHaveCount(0)
    await sync(page)
    await expect.poll(() => aufServer(server, key, 'eins'), { timeout: 20_000 }).toBe(false)
    await expect(page.getByTestId('health-missing')).toHaveCount(0)
  })
})
