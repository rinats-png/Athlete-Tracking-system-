import { expect, test } from '@playwright/test'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { TRAINER, USER, workout } from './syncServer'

/**
 * Lange weg, und das Konto ist inzwischen geleert und neu begonnen (Prüfung vom 25.12.2026, B1), oder das Gerät kommt von
 * der ausgelieferten App und hatte die Person nur zum Teil gelesen (B2). Zwei Zusagen gelten in jeder Lage:
 *   Kein Gerät verliert etwas ohne Frage oder wiederherstellbare Sicherung, gleich, wie lange es fort war.
 *   Gelöschtes kommt nie von selbst ins Konto zurück.
 * Nachgestellter Server, erfundene Daten.
 */
// Ohne Netz wartet jede Anfrage auf ihre Wiederholungen.
test.beforeEach(() => { test.setTimeout(180_000) })
const FRAGE = `kydon.sync.askFirst.v1:${USER}`
const frage = (g: Geraet) => g.speicher.getItem(FRAGE)
const zugestimmt = (g: Geraet) => g.speicher.removeItem(FRAGE)
/** «Serverstand löschen»: Die Zeilen gehen ohne Grabstein, der Zähler vermerkt sie als geräumt, ein Zeitpunkt steht nirgends. */
const leere = (server: KernServer) => {
  server.purgedThrough = Math.max(server.revision, server.purgedThrough)
  server.documents = []
  server.series = []
  server.health = []
}
/** Nach 90 Tagen räumt der Dienst den Grabstein. */
const raeume = (server: KernServer, weg: (r: Record<string, unknown>) => boolean) => {
  const alt = [...server.documents, ...server.series].filter((r) => r.deleted_at && weg(r))
  server.purgedThrough = Math.max(server.purgedThrough, ...alt.map((r) => Number(r.revision)))
  server.documents = server.documents.filter((r) => !alt.includes(r))
  server.series = server.series.filter((r) => !alt.includes(r))
}
const ada = () => person('athlete-1', 'Ada', { workouts: [workout('w-1', 'Lauf')] })
const bea = () => person('p2', 'Bea', { workouts: [workout('w-2', 'Rad')] })
/** Was auf dem Gerät noch da ist: im Bestand oder in einer Sicherung. */
const da = (g: Geraet): string => {
  const kopien = (JSON.parse(g.speicher.getItem('kydon.unsent.v1') ?? '[]') as { at: string }[]).map((c) => g.ablage.get(`unsent:${c.at}`) as StoredData | undefined)
  return JSON.stringify([g.data.athletes, kopien])
}
const oben = (s: KernServer) => JSON.stringify([...s.documents, ...s.series].filter((r) => !r.deleted_at))
async function zwei(server: KernServer, ...leute: StoredAthlete[]) {
  const a = await Geraet.neu(server, storeOf(...leute))
  await a.sync()
  const b = await Geraet.neu(server)
  for (const g of [b, a, b]) expect((await g.sync()).ok).toBe(true)
  return { a, b }
}
async function neuBegonnen(server: KernServer, neu: StoredAthlete) {
  leere(server)
  const c = await Geraet.neu(server, storeOf(neu))
  expect((await c.sync()).ok).toBe(true)
}

for (const unter of ['p9', 'athlete-1'])
  for (const tage of [0, 1, 79, 80, 81, 85, 89, 91, 400])
    test(`${tage} Tage weg, geleert, neu begonnen unter ${unter}: nichts geht still, nichts kommt von selbst zurück`, async () => {
      const server = new KernServer()
      const { b } = await zwei(server, ada(), bea())
      await neuBegonnen(server, person(unter, 'Cem'))
      b.lagAus(tage)
      for (let i = 0; i < 3; i++) await b.sync()
      for (const x of ['Ada', 'Lauf', 'Bea', 'Rad']) expect(da(b), x).toContain(x)
      for (const x of ['Ada', 'Lauf', 'Bea', 'Rad']) expect(oben(server), x).not.toContain(x)
      expect(oben(server)).toContain('Cem')
      // Es wird wirklich gefragt, nicht nur gesichert.
      expect(frage(b) === 'server' || b.conflicts.some((c) => c.area === 'person')).toBe(true)
    })

test('3 Tage weg, geleert, eine Kennung trägt jemand anderes: Nach «wieder hochladen» stehen alle für sich', async () => {
  const server = new KernServer()
  const { b } = await zwei(server, ada(), bea())
  await neuBegonnen(server, person('athlete-1', 'Cem', { workouts: [workout('w-c', 'Rudern')] }))
  b.lagAus(3)
  for (let i = 0; i < 2; i++) await b.sync()
  expect(frage(b)).toBe('server')
  zugestimmt(b)
  for (let i = 0; i < 3; i++) await b.sync()
  const je = Object.fromEntries(b.data.athletes.map((x) => [x.name, x.workouts.map((w) => w.title)]))
  expect(je).toEqual({ Cem: ['Rudern'], Ada: ['Lauf'], Bea: ['Rad'] })
  expect(server.documents.filter((d) => !d.deleted_at)).toHaveLength(3)
  expect(b.conflicts).toEqual([])
})

test('85 Tage weg, die einzige Person, ihre Kennung trägt inzwischen jemand anderes: Sie bleibt wiederherstellbar', async () => {
  const server = new KernServer()
  const { b } = await zwei(server, ada())
  await neuBegonnen(server, person('athlete-1', 'Cem'))
  b.lagAus(85)
  for (let i = 0; i < 3; i++) await b.sync()
  for (const x of ['Ada', 'Lauf']) expect(da(b), x).toContain(x)
  for (const x of ['Ada', 'Lauf']) expect(oben(server), x).not.toContain(x)
})

for (const wahl of ['mine', 'theirs'] as const)
  test(`85 Tage weg, neu begonnen, je Person gefragt: «${wahl}» gilt`, async () => {
    const server = new KernServer()
    const { b } = await zwei(server, ada(), bea())
    await neuBegonnen(server, person('p9', 'Cem'))
    b.lagAus(85)
    b.edit('p2', (x) => ({ workouts: [...x.workouts, workout('w-3', 'Ungesendet')] }))
    for (let i = 0; i < 2; i++) await b.sync()
    expect(b.conflicts.map((c) => [c.area, c.id]).sort()).toEqual([['person', 'athlete-1'], ['person', 'p2']])
    expect(da(b)).toContain('Ungesendet')
    while (b.conflicts.length > 0) {
      await b.decide(b.conflicts[0], wahl)
      for (let i = 0; i < 2; i++) await b.sync()
    }
    for (const x of ['Ada', 'Lauf', 'Bea', 'Rad', 'Ungesendet']) expect(oben(server).includes(x), x).toBe(wahl === 'mine')
    expect(b.data.athletes.map((x) => x.name).filter(Boolean).sort()).toEqual(wahl === 'mine' ? ['Ada', 'Bea', 'Cem'] : ['Cem'])
  })

test('85 Tage weg, geleert, erst ohne Netz: nichts ändert sich; mit Netz wird gefragt', async () => {
  const server = new KernServer()
  const { b } = await zwei(server, ada(), bea())
  await neuBegonnen(server, person('p9', 'Cem'))
  b.lagAus(85)
  for (const aus of [0, 1, 2, 3, 4, 5, 6]) {
    b.n = 0
    b.plan = (n) => (n >= aus ? 'offline' : undefined)
    await b.sync()
    for (const x of ['Ada', 'Lauf', 'Bea', 'Rad']) expect(da(b), `${x}, ab Anfrage ${aus}`).toContain(x)
  }
  b.plan = null
  for (let i = 0; i < 2; i++) await b.sync()
  expect(b.conflicts.map((c) => c.id).sort()).toEqual(['athlete-1', 'p2'])
  for (const x of ['Ada', 'Bea']) expect(oben(server), x).not.toContain(x)
})

test('85 Tage weg, geleert, dazwischen meldet sich ein anderes Konto an: dort landet nichts, und danach wird gefragt', async () => {
  const server = new KernServer()
  server.pools = { [USER]: USER, [TRAINER]: TRAINER }
  const { b } = await zwei(server, ada(), bea())
  await neuBegonnen(server, person('p9', 'Cem'))
  b.lagAus(85)
  const fremd = await b.anmelden(TRAINER)
  for (let i = 0; i < 2; i++) await fremd.sync()
  expect(oben(server)).not.toContain('Ada')
  const zurueck = await fremd.anmelden(USER)
  for (let i = 0; i < 2; i++) await zurueck.sync()
  for (const x of ['Ada', 'Lauf', 'Bea', 'Rad']) expect(da(zurueck), x).toContain(x)
  for (const x of ['Ada', 'Lauf', 'Bea', 'Rad']) expect(oben(server), x).not.toContain(x)
})

test('91 Tage weg, eine von zweien dort gelöscht und geräumt: Sie geht, und eine vollständige Sicherung bleibt', async () => {
  const server = new KernServer()
  const { a, b } = await zwei(server, ada(), bea())
  a.removeAthlete('p2')
  await a.sync()
  raeume(server, () => true)
  b.lagAus(91)
  for (let i = 0; i < 3; i++) await b.sync()
  expect(b.data.athletes.map((x) => x.name)).toEqual(['Ada'])
  expect(da(b)).toContain('Bea')
  expect(da(b)).toContain('Rad')
  expect(JSON.parse(b.speicher.getItem('kydon.unsent.v1')!)).toHaveLength(1)
  expect(oben(server)).not.toContain('Bea')
})

test('Gegenprobe: dort gelöscht, der Grabstein steht noch: Sie geht ohne Frage und ohne Sicherung', async () => {
  const server = new KernServer()
  const { a, b } = await zwei(server, ada(), bea())
  a.removeAthlete('p2')
  await a.sync()
  b.lagAus(60)
  for (let i = 0; i < 2; i++) await b.sync()
  expect(da(b)).not.toContain('Bea')
  expect(b.conflicts).toEqual([])
})

test('91 Tage weg, ein Eintrag dort gelöscht und geräumt: Er geht, und eine Sicherung bleibt', async () => {
  const server = new KernServer()
  const { a, b } = await zwei(server, person('athlete-1', 'Ada', { workouts: [workout('w-1', 'Lauf'), workout('w-9', 'Schwimmen')] }))
  a.edit('athlete-1', (x) => ({ workouts: x.workouts.filter((w) => w.id !== 'w-9') }))
  await a.sync()
  raeume(server, () => true)
  b.lagAus(91)
  for (let i = 0; i < 3; i++) await b.sync()
  expect(b.athlete('athlete-1')!.workouts.map((w) => w.id)).toEqual(['w-1'])
  expect(da(b)).toContain('Schwimmen')
  expect(JSON.parse(b.speicher.getItem('kydon.unsent.v1')!)).toHaveLength(1)
  expect(oben(server)).not.toContain('Schwimmen')
})

test('Gegenprobe: die Frage nach einem dort gelöschten Eintrag bleibt offen, und sein Grabstein wird geräumt: keine Frage nach dem ganzen Konto', async () => {
  const server = new KernServer()
  const { a, b } = await zwei(server, person('athlete-1', 'Ada', { workouts: [workout('w-1', 'Lauf'), workout('w-9', 'Schwimmen')] }))
  a.edit('athlete-1', (x) => ({ workouts: x.workouts.filter((w) => w.id !== 'w-9') }))
  await a.sync()
  b.edit('athlete-1', (x) => ({ workouts: x.workouts.map((w) => (w.id === 'w-9' ? { ...workout('w-9', 'Schwimmen lang'), updatedAt: new Date().toISOString() } : w)) }))
  await b.sync()
  expect(b.conflicts.map((c) => c.id)).toEqual(['w-9'])
  raeume(server, () => true)
  server.purgedThrough = server.revision
  a.edit('athlete-1', () => ({ notes: 'danach' }))
  await a.sync()
  server.purgedThrough = server.revision
  for (let i = 0; i < 2; i++) await b.sync()
  expect([frage(b), b.conflicts.map((c) => c.id)]).toEqual([null, ['w-9']])
  expect(da(b)).toContain('Schwimmen lang')
})

for (const tage of [10, 85])
  test(`${tage} Tage weg, geleert, dieselbe Person ohne einen Eintrag wieder hochgeladen: Er geht nicht still`, async () => {
    const server = new KernServer()
    const { a, b } = await zwei(server, ada())
    b.edit('athlete-1', (x) => ({ workouts: [...x.workouts, workout('w-5', 'Nur von hier')] }))
    expect((await b.sync()).ok).toBe(true)
    // Das erste Gerät hat ihn nie gelesen, leert das Konto und lädt seinen Stand wieder hoch.
    leere(server)
    for (let i = 0; i < 2; i++) await a.sync()
    zugestimmt(a)
    for (let i = 0; i < 2; i++) await a.sync()
    expect(oben(server)).toContain('Ada')
    // Danach löscht es etwas, und der Dienst räumt: Das zweite Gerät liest alles neu.
    server.purgedThrough = server.revision
    b.lagAus(tage)
    for (let i = 0; i < 3; i++) await b.sync()
    expect(da(b)).toContain('Nur von hier')
    expect(oben(server)).not.toContain('Nur von hier')
  })

// --- Von der ausgelieferten App aktualisiert ----------------------------------------------------

/** Der Bestand der ausgelieferten App, die das neuere Dokument nicht lesen konnte: ihre Einheiten hatte sie. */
async function aktualisiert(server: KernServer, leute: StoredAthlete[], stand: Record<string, unknown>) {
  const g = await Geraet.neu(server)
  const { deletions: _d, ...rest } = storeOf(...leute) as StoredData & Record<string, unknown>
  g.speicher.setItem('kydon.data.v1', JSON.stringify({ ...rest, version: 48, athletes: leute.map((a) => {
    const { deletions: _x, tage: _t, uid: _u, origins: _o, ...alt } = a as StoredAthlete & Record<string, unknown>
    return alt
  }) }))
  const zeit = '2099-01-01T00:00:00.000Z'
  g.speicher.setItem('kydon.sync.v1', JSON.stringify({ lastSyncedAt: zeit, conflicts: [], pool: USER, deleted: {}, seen: {}, seriesSyncedAt: zeit, ...stand }))
  g.k.claimStore(USER)
  return g
}
const namenlos = (extra: Partial<StoredAthlete> = {}) => person('athlete-1', '', { workouts: [workout('w-1', 'Lauf')], ...extra })

for (const lage of ['leer', 'neu begonnen unter p9', 'neu begonnen unter athlete-1'])
  test(`B2: aktualisiert, das Konto ist inzwischen ${lage}: Es wird gefragt, und nichts geht von selbst hinauf`, async () => {
    const server = new KernServer()
    await zwei(server, ada())
    if (lage === 'leer') leere(server)
    else await neuBegonnen(server, person(lage.split(' ').at(-1)!, 'Cem'))
    const b = await aktualisiert(server, [namenlos()], {})
    for (let i = 0; i < 3; i++) await b.sync()
    expect(frage(b)).toBe('server')
    expect(oben(server)).not.toContain('Lauf')
    if (lage === 'leer') expect(server.documents).toEqual([])
    expect(da(b)).toContain('Lauf')
    // Die Antwort gilt, und es wird nicht noch einmal gefragt.
    zugestimmt(b)
    for (let i = 0; i < 3; i++) await b.sync()
    expect(frage(b)).toBeNull()
    if (lage !== 'neu begonnen unter athlete-1') expect(oben(server)).toContain('Lauf')
    expect(da(b)).toContain('Lauf')
  })

test('B2, erst ohne Netz, dann mitten im Lauf abgerissen: gefragt wird trotzdem, hinauf geht nichts', async () => {
  const server = new KernServer()
  await zwei(server, ada())
  leere(server)
  const b = await aktualisiert(server, [namenlos()], {})
  for (const aus of [0, 1, 2, 3, 4]) {
    b.n = 0
    b.plan = (n) => (n >= aus ? 'offline' : undefined)
    await b.sync()
    expect(server.documents, `ab Anfrage ${aus}`).toEqual([])
  }
  b.plan = null
  for (let i = 0; i < 2; i++) await b.sync()
  expect([frage(b), server.documents.length, server.series.length]).toEqual(['server', 0, 0])
})

test('B2 mit der Person selbst im alten Vermerk: auch dann geht nichts von selbst hinauf', async () => {
  const server = new KernServer()
  await zwei(server, ada())
  const gesehen = String(server.documents[0].updated_at)
  await neuBegonnen(server, person('athlete-1', 'Cem'))
  const b = await aktualisiert(server, [ada()], { seen: { 'athlete-1': gesehen } })
  for (let i = 0; i < 3; i++) await b.sync()
  for (const x of ['Ada', 'Lauf']) expect(oben(server), x).not.toContain(x)
  for (const x of ['Ada', 'Lauf']) expect(da(b), x).toContain(x)
})

test('B2 mit einem Tagebucheintrag am Tag einer Einheit: auch er kommt nicht von selbst zurück', async () => {
  const server = new KernServer()
  await zwei(server, ada())
  const gesehen = String(server.documents[0].updated_at)
  leere(server)
  const c = await Geraet.neu(server, storeOf(ada()))
  await c.sync()
  const tag = { id: 'd-1', day: ada().workouts[0].day, weightKg: 77.7, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: '2026-01-01T08:00:00.000Z', updatedAt: '2026-01-01T08:00:00.000Z' }
  const b = await aktualisiert(server, [person('athlete-1', 'Ada', { workouts: ada().workouts, diary: [tag] as never })], { seen: { 'athlete-1': gesehen } })
  for (let i = 0; i < 2; i++) await b.sync()
  // Ihre Einheit steht im Konto, nur dieser Tag fehlt: Gefragt wird nach ihm, nicht nach dem ganzen Konto.
  expect([frage(b), b.conflicts.map((c) => `${c.area}/${c.day}`)]).toEqual([null, [`diary/${ada().workouts[0].day}`]])
  expect(oben(server)).not.toContain('77.7')
  expect(da(b)).toContain('77.7')
})

test('Gegenprobe: aktualisiert, das Konto lebt: Die Person kommt zusammen, ohne Frage nach einer Löschung', async () => {
  const server = new KernServer()
  await zwei(server, ada())
  const b = await aktualisiert(server, [namenlos()], {})
  for (let i = 0; i < 2; i++) await b.sync()
  expect(frage(b)).toBeNull()
  expect(b.athlete('athlete-1')!.workouts.map((w) => w.id)).toEqual(['w-1'])
})

test('Gegenprobe: nie abgeglichen, oder im Konto fehlte nie etwas: Neues geht ohne Frage hinauf', async () => {
  const leer = new KernServer()
  const b = await aktualisiert(leer, [namenlos()], {})
  for (let i = 0; i < 2; i++) await b.sync()
  expect([frage(b), oben(leer).includes('Lauf')]).toEqual([null, true])
  const geleert = new KernServer()
  await zwei(geleert, ada())
  leere(geleert)
  const neu = await Geraet.neu(geleert, storeOf(person('athlete-1', 'Dora', { workouts: [workout('w-7', 'Neu')] })))
  for (let i = 0; i < 2; i++) await neu.sync()
  expect([frage(neu), oben(geleert).includes('Dora')]).toEqual([null, true])
})
