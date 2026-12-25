import { expect, test } from '@playwright/test'
import { changeHealth, consentFor, grantConsent, withdrawConsent } from '../src/domain/health'
import { deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredData, StoredLabEntry } from '../src/lib/store/localStore'
import { TRAINER, USER, workout } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { aufServer, inhalt } from './zusageHilfen'

/**
 * Geräte, auf denen zuletzt die Sofortkorrektur lief (Bestandsfassung 42), und
 * die Schutzwirkungen, die sie brachte: Was dort neben dem Bestand vermerkt war,
 * gilt in dieser Fassung weiter (`store/legacySofort.ts`). Welcher frühere Fall
 * hier oder anderswo aufging, steht in `docs/sprint/SOFORTKORREKTUR.md`.
 * Nachgestellter Server, erfundene Daten.
 */
const ALT = '2026-12-01T09:00:00.000Z'
let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))! })

const lab = (id: string, at = '2026-12-05T08:00:00.000Z') => ({ id, day: '2026-12-05', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainedBefore: false, note: inhalt(id), createdAt: at, updatedAt: at }) as unknown as StoredLabEntry

/** Der Bestand, wie ihn die Fassung 42 schrieb: ohne alles, was später dazukam. */
function wie42(store: StoredData): string {
  const { deletions: _d, ...rest } = store as StoredData & Record<string, unknown>
  return JSON.stringify({
    ...rest,
    version: 42,
    athletes: store.athletes.map((a) => {
      const { deletions: _x, tage: _t, uid: _u, origins: _o, ...alt } = a as StoredAthlete & Record<string, unknown>
      return { ...alt, health: { ...a.health, consents: a.health.consents.map(({ category, version, grantedAt, withdrawnAt }) => ({ category, version, grantedAt, withdrawnAt })) } }
    }),
  })
}
/** Ein Gerät der Sofortkorrektur nach dem Aktualisieren: erst die Übernahme, dann alles Übrige, wie in `App.tsx`. */
async function aktualisiert(server: KernServer, store: StoredData, schluessel: Record<string, unknown>, user = USER, angemeldet = true): Promise<Geraet> {
  const g = await Geraet.neu(server, null, user)
  g.speicher.setItem('kydon.data.v1', wie42(store))
  for (const [k, v] of Object.entries(schluessel)) g.speicher.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
  if (!angemeldet) g.speicher.removeItem('kydon.auth')
  g.k.takeOverSofort()
  g.k.noteUnowned(angemeldet)
  return g
}
const alteSchluessel = ['kydon.store.owner', 'kydon.store.imported', 'kydon.team.store', 'kydon.sync.known', 'kydon.health.drop', 'kydon.health.purged', 'kydon.health.who']
const uebrig = (g: Geraet) => alteSchluessel.filter((k) => g.speicher.getItem(k) != null)

/** Ein Konto, dessen Stand schon auf dem Server liegt. */
async function konto(...leute: StoredAthlete[]) {
  const server = new KernServer()
  const g = await Geraet.neu(server, storeOf(...leute))
  g.k.claimStore(USER)
  expect((await g.sync()).ok).toBe(true)
  return { server, g }
}
const ada = (extra: Partial<StoredAthlete> = {}) => person('athlete-1', 'Ada', { workouts: [workout('w-1', 'Lauf'), workout('w-2', 'Kraft')], ...extra })
const abgeglichen = { pool: USER, lastSyncedAt: '2026-12-20T10:00:00.000Z', seen: {}, base: {}, conflicts: [], deleted: {} }

test.describe('Übernahme von einem Gerät der Sofortkorrektur', () => {
  for (const [name, stand, frage] of [
    ['mit seinem Abgleichstand', { ...abgeglichen, lastSyncedAt: '2099-01-01T00:00:00.000Z', seriesSyncedAt: '2099-01-01T00:00:00.000Z', seriesPushedAt: '2099-01-01T00:00:00.000Z' }, false],
    // Nach dem Abmelden weiss niemand mehr, ob dort inzwischen eine neuere Fassung steht: Das entscheidet ein Mensch.
    ['nach dem Abmelden', null, true],
  ] as const) {
    test(`ein gelöschter Trainingseintrag kommt nicht still zurück: ${name}`, async () => {
      const { server } = await konto(ada())
      const hier = ada({ workouts: [workout('w-1', 'Lauf')] })
      const b = await aktualisiert(server, storeOf(hier), { 'kydon.store.owner': { id: USER, proven: true }, ...(stand ? { 'kydon.sync.v1': stand } : {}), 'kydon.deletions.v1': [{ o: USER, a: 'athlete-1', c: hier.createdAt, k: 'workout:w-2' }] })
      expect(b.k.occupant()).toBe(USER)
      for (let i = 0; i < 2; i++) await b.sync()
      expect(b.athlete('athlete-1')!.workouts.map((w) => w.id)).toEqual(['w-1'])
      expect(b.conflicts.map((c) => `${c.area}/${c.id}`)).toEqual(frage ? ['workouts/w-2'] : [])
      expect(server.series.filter((r) => r.entry_id === 'w-2' && !r.deleted_at).length).toBe(frage ? 1 : 0)
      expect([uebrig(b), b.speicher.getItem('kydon.deletions.v1')]).toEqual([[], null])
    })
  }

  test('eine gelöschte Person kommt nicht zurück', async () => {
    const { server } = await konto(ada(), person('b2', 'Bea'))
    const b = await aktualisiert(server, storeOf(ada()), { 'kydon.store.owner': { id: USER, proven: true }, 'kydon.sync.v1': abgeglichen, 'kydon.deletions.v1': [{ o: USER, a: 'b2', c: person('b2', 'Bea').createdAt, k: 'person' }] })
    for (let i = 0; i < 2; i++) await b.sync()
    expect(b.data.athletes.map((a) => a.id)).toEqual(['athlete-1'])
  })

  test('unter der Kennung einer gelöschten Person steht inzwischen jemand anderes: gelöscht wird niemand', async () => {
    const { server } = await konto(ada())
    const neu = person('athlete-1', 'Bea', { createdAt: '2026-12-22T08:00:00.000Z' })
    const b = await aktualisiert(server, storeOf(neu), { 'kydon.store.owner': { id: USER, proven: true }, 'kydon.deletions.v1': [{ o: USER, a: 'athlete-1', c: ada().createdAt, k: 'person' }] })
    for (let i = 0; i < 2; i++) await b.sync()
    expect(b.data.athletes.map((a) => a.name).sort()).toEqual(['Ada', 'Bea'])
    expect(server.documents.filter((d) => d.deleted_at)).toEqual([])
  })

  test('ein Vermerk eines anderen Kontos trifft den Bestand hier nicht und wartet auf jenes', async () => {
    const { server } = await konto(ada())
    const b = await aktualisiert(server, storeOf(ada()), { 'kydon.store.owner': { id: USER, proven: true }, 'kydon.deletions.v1': [{ o: TRAINER, a: 'athlete-1', c: ada().createdAt, k: 'workout:w-1' }, { o: TRAINER, a: 't9', c: ALT, k: 'person' }] })
    expect((await b.sync()).ok).toBe(true)
    expect(b.athlete('athlete-1')!.workouts.map((w) => w.id).sort()).toEqual(['w-1', 'w-2'])
    const left = b.k.readLeft(TRAINER)
    expect([Object.keys(left.deleted), left.marks['athlete-1'].map((m) => `${m.area}/${m.id}`)]).toEqual([['t9'], ['workouts/w-1']])
  })

  test('kommt jenes Konto auf dieses Gerät, kommt sein Gelöschtes nicht still zurück', async () => {
    const server = new KernServer()
    server.pools[TRAINER] = TRAINER
    const t = await Geraet.neu(server, storeOf(person('athlete-1', 'Tom', { workouts: [workout('t-1', 'Lauf'), workout('t-2', 'Kraft')] })), TRAINER)
    t.k.claimStore(TRAINER)
    expect((await t.sync()).ok).toBe(true)
    const b = await aktualisiert(server, storeOf(ada()), { 'kydon.store.owner': { id: USER, proven: true }, 'kydon.deletions.v1': [{ o: TRAINER, a: 'athlete-1', c: ALT, k: 'workout:t-2' }] })
    const c = await b.anmelden(TRAINER)
    for (let i = 0; i < 2; i++) await c.sync()
    expect(c.data.athletes.flatMap((a) => a.workouts.map((w) => w.id))).toEqual(['t-1'])
    // Ohne gemeinsamen Stand fragt der Abgleich, statt zu löschen.
    expect(c.conflicts.map((x) => `${x.area}/${x.id}`)).toEqual(['workouts/t-2'])
  })

  test('wer schon im Konto stand und dort fehlt, wird erfragt und nicht neu hochgeladen', async () => {
    const { server } = await konto(ada())
    const bea = person('b2', 'Bea', { workouts: [workout('w-b', 'Lauf')] })
    const b = await aktualisiert(server, storeOf(ada(), bea), { 'kydon.store.owner': { id: USER, proven: true }, 'kydon.sync.known': { o: USER, a: { 'athlete-1': ada().createdAt, b2: bea.createdAt } } })
    await b.sync()
    expect(server.documents.map((d) => d.athlete_id)).toEqual(['athlete-1'])
    expect(b.conflicts.filter((c) => c.area === 'person').map((c) => c.id)).toEqual(['b2'])
    expect(b.athlete('b2')).toBeTruthy()
  })

  test('Fassung 48: Wer dort als verschwunden gemeldet und noch unbeantwortet war, wird weiter gefragt und nicht neu angelegt', async () => {
    const { server } = await konto(ada())
    const bea = person('b2', 'Bea')
    const b = await aktualisiert(server, storeOf(ada(), bea), { 'kydon.store.owner': { id: USER, proven: true }, 'kydon.sync.v1': { ...abgeglichen, gone: ['b2'], kept: [] } })
    await b.sync()
    expect(server.documents.map((d) => d.athlete_id)).toEqual(['athlete-1'])
    expect(b.conflicts.filter((c) => c.area === 'person').map((c) => c.id)).toEqual(['b2'])
    expect(b.athlete('b2')).toBeTruthy()
  })

  test('ein belegt fremder Bestand bleibt der des anderen: nichts wird gezeigt und nichts gesendet', async () => {
    const server = new KernServer()
    const b = await aktualisiert(server, storeOf(ada()), { 'kydon.store.owner': { id: TRAINER, proven: true } })
    expect([b.k.occupant(), b.k.placeDue()]).toEqual([TRAINER, true])
    expect((await b.sync()).reason).toBe('other_account')
    expect(server.documents).toEqual([])
  })

  for (const [name, lage] of [
    ['unbelegt', { 'kydon.store.owner': { id: USER, proven: false } }],
    ['aus einer Datei eingelesen', { 'kydon.store.owner': { id: USER, proven: true }, 'kydon.store.imported': '1' }],
  ] as const) {
    test(`${name}: Erst die Frage, wem der Bestand gehört`, async () => {
      const server = new KernServer()
      const b = await aktualisiert(server, storeOf(ada()), lage)
      expect(b.k.isUnowned(b.k.occupant())).toBe(true)
      expect(await b.k.arrive()).toBe(b.k.occupant())
      await b.sync()
      expect(server.documents).toEqual([])
      expect(await b.k.answer(b.k.occupant()!, true)).toBe(true)
      expect(b.k.occupant()).toBe(USER)
    })
  }

  test('der Bestand eines Teams geht nicht ins eigene Konto', async () => {
    const server = new KernServer()
    const b = await aktualisiert(server, storeOf(person('x1', 'Teamathletin', { workouts: [workout('w-x', 'Lauf')] })), { 'kydon.store.owner': { id: USER, proven: true }, 'kydon.team.store': TRAINER })
    expect(b.k.readSyncState().pool).toBe(TRAINER)
    for (let i = 0; i < 2; i++) await b.sync()
    expect(server.documents.map((d) => d.athlete_id)).not.toContain('x1')
  })

  test('noch nicht zuzuordnen: Der Vermerk wartet, bis feststeht, wem der Bestand gehört', async () => {
    const server = new KernServer()
    const marke = { o: null, a: 'weg', c: ALT, k: 'lab:l-1' }
    const b = await aktualisiert(server, storeOf(ada()), { 'kydon.store.owner': { id: USER, proven: false }, 'kydon.deletions.v1': [marke] })
    expect(JSON.parse(b.speicher.getItem('kydon.deletions.v1')!)).toEqual([marke])
    expect(await b.k.answer(b.k.occupant()!, true)).toBe(true)
    b.k.takeOverSofort()
    expect(b.speicher.getItem('kydon.deletions.v1')).toBeNull()
    expect(b.k.readLeft(USER).marks.weg.map((m) => m.id)).toEqual(['l-1'])
  })

  test('kein Platz: Die alten Vermerke bleiben, der nächste Start holt es nach, und zweimal schadet nicht', async () => {
    const server = new KernServer()
    const hier = ada({ workouts: [workout('w-1', 'Lauf')] })
    const g = await Geraet.neu(server, null)
    g.speicher.setItem('kydon.data.v1', wie42(storeOf(hier)))
    g.speicher.setItem('kydon.store.owner', JSON.stringify({ id: USER, proven: true }))
    g.speicher.setItem('kydon.deletions.v1', JSON.stringify([{ o: USER, a: 'athlete-1', c: hier.createdAt, k: 'workout:w-2' }]))
    g.speicher.gesperrt = 'kydon.data.v1'
    g.k.takeOverSofort()
    expect([g.speicher.getItem('kydon.deletions.v1') != null, g.speicher.getItem('kydon.store.owner') != null]).toEqual([true, true])
    g.speicher.gesperrt = null
    g.k.takeOverSofort()
    const einmal = g.speicher.getItem('kydon.data.v1')
    g.k.takeOverSofort()
    expect(g.speicher.getItem('kydon.data.v1')).toBe(einmal)
    expect(g.athlete('athlete-1')!.deletions.map((m) => `${m.area}/${m.id}/${m.gone}`)).toEqual(['workouts/w-2/true'])
  })

  test('die Ablage des Unlesbaren geht nicht verloren und steht in der heutigen Form', async () => {
    const server = new KernServer()
    const b = await aktualisiert(server, storeOf(ada()), { 'kydon.quarantine.v1': [{ athleteId: 'athlete-1', path: 'athletes.0.health.labs.2', reason: 'zu lang', raw: { id: 'l-9', value: 1e9 }, at: ALT }] })
    expect(JSON.parse(b.speicher.getItem('kydon.quarantine.v1')!)).toEqual([{ kind: 'health.labs', id: 'athlete-1/l-9', reason: 'zu lang', raw: { id: 'l-9', value: 1e9 }, savedAt: ALT, schemaVersion: 42 }])
  })

  test('Fassung 48: Zurückgelegtes behält Art und Kennung und bleibt lesbar', async () => {
    const server = new KernServer()
    const raw = { id: 'l-9', value: 1e9 }
    const b = await aktualisiert(server, storeOf(ada()), { 'kydon.quarantine.v1': [{ athleteId: 'athlete-1', path: 'athletes.0.health.labs.2', kind: 'health.labs', id: 'athlete-1/l-9', reason: 'zu lang', raw, at: ALT }] })
    const [e, ...rest] = JSON.parse(b.speicher.getItem('kydon.quarantine.v1')!)
    expect(rest).toEqual([])
    expect(e).toMatchObject({ kind: 'health.labs', id: 'athlete-1/l-9', reason: 'zu lang', raw, savedAt: ALT })
  })
})

test.describe('Gesundheit', () => {
  /** Eine Zusage, auf allen Geräten dieselbe: Jede neue trüge eine eigene Kennung. */
  let zugesagt: StoredAthlete['health'] | undefined
  const mitLabor = (...ids: string[]) => {
    const a = ada()
    zugesagt ??= grantConsent(a.health, 'lab', ALT)
    return { ...a, health: changeHealth({ ...a.health }, (h) => ({ ...h, consents: zugesagt!.consents, labs: ids.map((id) => lab(id)) }), ALT) }
  }
  const ok = async (g: Geraet) => { for (let i = 0; i < 2; i++) expect(await g.syncHealth(key)).toMatchObject({ ok: true }) }
  async function mitZweitschrift() {
    const { server, g } = await konto(mitLabor('l-1', 'l-2'))
    await ok(g)
    expect(await aufServer(server, key, 'l-2')).toBe(true)
    return { server, g }
  }

  test('ein dort gelöschter Eintrag kommt nicht zurück und geht auch aus der Zweitschrift', async () => {
    const { server } = await mitZweitschrift()
    const b = await aktualisiert(server, storeOf(mitLabor('l-1')), { 'kydon.store.owner': { id: USER, proven: true }, 'kydon.deletions.v1': [{ o: USER, a: 'athlete-1', c: ada().createdAt, k: 'lab:l-2' }] })
    await b.sync()
    await ok(b)
    expect(b.athlete('athlete-1')!.health.labs.map((l) => l.id)).toEqual(['l-1'])
    expect(await aufServer(server, key, 'l-2')).toBe(false)
  })

  test('ein Widerruf, dessen Bestand schon geleert ist, gilt weiter, wenn die Person vom Konto zurückkommt', async () => {
    const { server } = await mitZweitschrift()
    const w = { category: 'lab', version: mitLabor().health.consents[0].version, grantedAt: ALT, withdrawnAt: '2026-12-21T08:00:00.000Z' }
    const leer = person('athlete-1', '', { createdAt: '2026-12-22T08:00:00.000Z' })
    const b = await aktualisiert(server, storeOf(leer), { 'kydon.store.owner': { id: USER, proven: true }, 'kydon.deletions.v1': [{ o: USER, a: 'athlete-1', c: ada().createdAt, k: 'withdrawal:lab', w }] })
    for (let i = 0; i < 2; i++) await b.sync()
    await ok(b)
    expect(b.athlete('athlete-1')!.health.labs).toEqual([])
    expect([await aufServer(server, key, 'l-1'), await aufServer(server, key, 'l-2')]).toEqual([false, false])
  })

  test('ein Widerruf aus der ausgelieferten App übersteht «Alle Daten löschen»', async () => {
    const { server } = await mitZweitschrift()
    const a = mitLabor('l-1', 'l-2')
    const b = await aktualisiert(server, storeOf({ ...a, health: withdrawConsent(a.health, 'lab', '2026-12-21T08:00:00.000Z') }), { 'kydon.sync.v1': abgeglichen })
    b.k.claimStore(USER)
    b.k.rememberWithdrawals(b.data.athletes, USER)
    b.speicher.setItem('kydon.data.v1', JSON.stringify(b.k.emptyData()))
    b.speicher.removeItem('kydon.sync.v1')
    for (let i = 0; i < 2; i++) await b.sync()
    await ok(b)
    expect(b.data.athletes.flatMap((x) => x.health.labs)).toEqual([])
    expect(await aufServer(server, key, 'l-1')).toBe(false)
  })

  test('«Zweitschrift löschen» stand noch aus: Es wird nachgeholt, ehe wieder etwas hinaufgeht', async () => {
    const { server } = await mitZweitschrift()
    const b = await aktualisiert(server, storeOf(mitLabor('l-1', 'l-2')), { 'kydon.store.owner': { id: USER, proven: true }, 'kydon.health.drop': USER })
    expect(b.k.dropPending(USER)).toBe(true)
    b.plan = () => 'offline'
    expect((await b.syncHealth(key)).ok).toBe(false)
    expect([b.k.dropPending(USER), await aufServer(server, key, 'l-1')]).toEqual([true, true])
    b.plan = null
    expect((await b.syncHealth(key)).reason).toBe('locked')
    expect([b.k.dropPending(USER), server.health.length, b.athlete('athlete-1')!.health.labs.length]).toEqual([false, 0, 2])
  })

  test('zwei Menschen gleicher Kennung ohne Dokumente im Konto: angehalten, nichts vermischt, kein Widerruf trifft den anderen', async () => {
    const server = new KernServer()
    const a = await Geraet.neu(server, storeOf(mitLabor('l-1')))
    a.k.claimStore(USER)
    await ok(a)
    const vorher = structuredClone(server.health)
    const bea = person('athlete-1', 'Bea', { createdAt: '2026-12-20T08:00:00.000Z' })
    const b = await Geraet.neu(server, storeOf({ ...bea, health: withdrawConsent(grantConsent(bea.health, 'lab', ALT), 'lab', '2026-12-21T08:00:00.000Z') }))
    b.k.claimStore(USER)
    for (let i = 0; i < 2; i++) expect((await b.syncHealth(key)).reason).toBe('person_other')
    expect(server.health).toEqual(vorher)
    expect(b.athlete('athlete-1')!.health.labs).toEqual([])
    // Danach gibt der Abgleich der Dokumente Bea eine eigene Kennung, und nichts wartet mehr.
    expect((await a.sync()).ok).toBe(true)
    for (let i = 0; i < 2; i++) await b.sync()
    await ok(b)
    expect(b.data.athletes.map((x) => [x.name, x.health.labs.length]).sort()).toEqual([['Ada', 1], ['Bea', 0]])
    expect(await aufServer(server, key, 'l-1')).toBe(true)
  })

  test('derselbe Name auf beiden Geräten: dieselbe Person, es wird abgeglichen', async () => {
    const server = new KernServer()
    const a = await Geraet.neu(server, storeOf(mitLabor('l-1')))
    a.k.claimStore(USER)
    await ok(a)
    const b = await Geraet.neu(server, storeOf(person('athlete-1', ' ada ', { createdAt: '2026-12-20T08:00:00.000Z' })))
    b.k.claimStore(USER)
    await ok(b)
    expect(b.athlete('athlete-1')!.health.labs.map((l) => l.id)).toEqual(['l-1'])
  })

  for (const antwort of ['ja', 'nein'] as const) {
    test(`eine Einwilligung mit unlesbarem Widerruf ist offen, auch wenn der Server die alte Zusage kennt; Antwort «${antwort}»`, async () => {
      const { server } = await mitZweitschrift()
      const vorher = server.health.length
      const g = await Geraet.neu(server, null)
      const roh = JSON.parse(wie42(storeOf(mitLabor('l-1', 'l-3'))))
      roh.athletes[0].health.consents[0].withdrawnAt = 7
      g.speicher.setItem('kydon.data.v1', JSON.stringify(roh))
      g.k.claimStore(USER)
      await g.syncHealth(key)
      const health = () => g.athlete('athlete-1')!.health
      expect(consentFor(health(), 'lab').state).toBe('open')
      // Nichts Hiesiges ging hinaus, und nichts ist gelöscht.
      expect([await aufServer(server, key, 'l-3'), await aufServer(server, key, 'l-1'), server.health.length >= vorher]).toEqual([false, true, true])
      expect(health().labs.map((l) => l.id)).toContain('l-3')
      const at = '2026-12-24T08:00:00.000Z'
      g.edit('athlete-1', (a) => ({ health: antwort === 'ja' ? grantConsent(a.health, 'lab', at) : withdrawConsent(a.health, 'lab', at) }))
      await ok(g)
      expect(consentFor(health(), 'lab').state).toBe(antwort === 'ja' ? 'granted' : 'withdrawn')
      if (antwort === 'nein') expect([health().labs.length, await aufServer(server, key, 'l-1'), await aufServer(server, key, 'l-3')]).toEqual([0, false, false])
    })
  }
})

test('weist der Server eine Person ab, gehen die übrigen trotzdem hinauf, und die Änderung bleibt hier', async () => {
  class Streng extends KernServer {
    streng = false
    async request(user: string, input: string | { url: string }, init: RequestInit = {}): Promise<Response> {
      const url = typeof input === 'string' ? input : input.url
      if (this.streng && init.method === 'PATCH' && url.includes('/athlete_documents') && url.includes('athlete-1')) return new Response(JSON.stringify({ code: '23514', message: 'abgewiesen' }), { status: 400, headers: { 'content-type': 'application/json' } })
      return super.request(user, input, init)
    }
  }
  const server = new Streng()
  const g = await Geraet.neu(server, storeOf(ada(), person('b2', 'Bea')))
  g.k.claimStore(USER)
  expect((await g.sync()).ok).toBe(true)
  server.streng = true
  for (const id of ['athlete-1', 'b2']) g.edit(id, (a) => ({ ...a, notes: 'neu' }))
  expect((await g.sync()).ok).toBe(false)
  const dort = (id: string) => (server.documents.find((d) => d.athlete_id === id)!.document as { notes: string }).notes
  expect([dort('athlete-1'), dort('b2'), g.athlete('athlete-1')!.notes]).toEqual(['', 'neu', 'neu'])
  server.streng = false
  expect((await g.sync()).ok).toBe(true)
  expect(dort('athlete-1')).toBe('neu')
})

test.describe('«Serverstand löschen»', () => {
  test('leert das Konto, behält das Gerät und schaltet den Abgleich aus', async () => {
    const { server, g } = await konto(ada())
    expect(await g.k.dropServerCopy()).toBe('ok')
    expect([server.documents.length, server.series.length]).toEqual([0, 0])
    expect(g.athlete('athlete-1')!.workouts.length).toBe(2)
    await g.sync()
    expect(server.documents.length).toBe(0)
  })

  test('ein zweites Gerät hält das geleerte Konto nicht für gelöscht: Es behält alles und fragt', async () => {
    const { server, g } = await konto(ada())
    const b = await Geraet.neu(server, null)
    b.k.claimStore(USER)
    await b.sync()
    expect(await g.k.dropServerCopy()).toBe('ok')
    for (let i = 0; i < 2; i++) await b.sync()
    expect(b.athlete('athlete-1')!.workouts.map((w) => w.id).sort()).toEqual(['w-1', 'w-2'])
    // Und es lädt nichts davon hoch, ehe jemand geantwortet hat (`askFirst.ts`).
    expect([(await b.sync()).reason, server.documents.length, server.series.length]).toEqual(['ask_first', 0, 0])
  })

  test('im Team, vor fremdem Bestand und ohne Netz geschieht nichts', async () => {
    const { server, g } = await konto(ada())
    server.pools[USER] = TRAINER
    expect(await g.k.dropServerCopy()).toBe('team')
    server.pools[USER] = USER
    g.plan = () => 'offline'
    expect(await g.k.dropServerCopy()).toBe('failed')
    g.plan = null
    g.speicher.setItem('kydon.sync.user', TRAINER)
    expect(await g.k.dropServerCopy()).toBe('failed')
    expect([server.documents.length, server.series.length]).toEqual([1, 2])
  })
})

test.describe('R5: Bestand aus einer neueren Fassung, dann ein anderes Konto', () => {
  test('er bleibt der des ersten Kontos, nichts geht hinaus, und es bekommt ihn unverändert zurück', async () => {
    const { server, g } = await konto(ada())
    const vorher = structuredClone([server.documents, server.series])
    const neuer = JSON.stringify({ ...JSON.parse(g.speicher.getItem('kydon.data.v1')!), version: 9999, kuenftiges: { bleibt: true } })
    g.speicher.setItem('kydon.data.v1', neuer)
    server.pools[TRAINER] = TRAINER
    const b = await g.anmelden(TRAINER)
    expect(b.k.occupant()).not.toBe(USER)
    expect(b.data.athletes.map((a) => a.name)).not.toContain('Ada')
    await b.sync()
    expect([server.documents.filter((d) => d.owner_id === USER), server.series.filter((r) => r.owner_id === USER)]).toEqual(vorher)
    expect(server.documents.filter((d) => d.owner_id === TRAINER && JSON.stringify(d).includes('Ada'))).toEqual([])
    const a = await b.anmelden(USER)
    expect(a.speicher.getItem('kydon.data.v1')).toBe(neuer)
    expect(a.k.occupant()).toBe(USER)
  })

  test('die Übernahme der Sofortkorrektur rührt einen solchen Bestand nicht an', async () => {
    const server = new KernServer()
    const g = await Geraet.neu(server, storeOf(ada()))
    const neuer = JSON.stringify({ ...JSON.parse(g.speicher.getItem('kydon.data.v1')!), version: 9999 })
    g.speicher.setItem('kydon.data.v1', neuer)
    g.speicher.setItem('kydon.store.owner', JSON.stringify({ id: TRAINER, proven: true }))
    g.speicher.setItem('kydon.deletions.v1', JSON.stringify([{ o: TRAINER, a: 'athlete-1', c: ada().createdAt, k: 'workout:w-1' }]))
    g.k.takeOverSofort()
    expect(g.speicher.getItem('kydon.data.v1')).toBe(neuer)
    expect(g.k.occupant()).toBe(TRAINER)
  })
})

test.describe('Frisches Gerät, im Profil schon Eigenes eingetragen', () => {
  const profil = (ziel: string) => ({ ...person('x', '').profile, onboardingCompletedAt: ALT, goal: ziel })
  const zwei = async (imKonto: string, hier: string) => {
    const { server, g } = await konto(ada({ profile: profil(imKonto) }))
    const b = await Geraet.neu(server, storeOf(person('athlete-1', '', { profile: profil(hier) })))
    for (let i = 0; i < 2; i++) await b.sync()
    return { server, g, b, fragen: b.k.readSyncBase()?.conflicts.map((c) => [c.area, c.id]) ?? [] }
  }

  test('fehlt es im Konto, geht es mit; gefragt wird nicht', async () => {
    const { b, fragen } = await zwei('', 'Marathon')
    expect(b.data.athletes.map((a) => [a.name, a.profile.goal, a.workouts.length])).toEqual([['Ada', 'Marathon', 2]])
    expect(fragen).toEqual([])
  })

  test('steht dort etwas anderes, wird gefragt, und keines von beidem ist weg', async () => {
    const { server, b, fragen } = await zwei('Halbmarathon', 'Marathon')
    expect(b.data.athletes.map((a) => [a.name, a.workouts.length])).toEqual([['Ada', 2]])
    expect(fragen).toEqual([['profile', '']])
    expect(JSON.stringify([b.data, b.k.readSyncBase()])).toContain('"Marathon"')
    expect(JSON.stringify(server.documents)).toContain('Halbmarathon')
  })

  test('steht dort dasselbe, wird nicht gefragt', async () => {
    const { b, fragen } = await zwei('Marathon', 'Marathon')
    expect(b.data.athletes.map((a) => [a.name, a.profile.goal])).toEqual([['Ada', 'Marathon']])
    expect(fragen).toEqual([])
  })
})
