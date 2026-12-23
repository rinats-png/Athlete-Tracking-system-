import { expect, test } from '@playwright/test'
import { withdrawConsent } from '../src/domain/healthConsent'
import { deriveKey, newSalt } from '../src/lib/health/crypto'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer, Speicher, person, storeOf } from './syncKern'
import { AT, TRAINER, USER, filledStore, workout } from './syncServer'

/**
 * Prüffälle zu den Datenregeln (docs/sync/DATENREGELN.md): reine Abläufe gegen
 * den nachgebauten Server. Sie belegen die Entscheidungen der App, nicht die der
 * Datenbank.
 *
 * `test.fail`: die Regel ist heute verletzt. Der Fall wird rot, sobald sie gilt;
 * dann fällt die Markierung weg.
 */

const ID = 'athlete-1'
const start = () => storeOf(person(ID, 'Prüfperson', { results: filledStore().athletes[0].results, workouts: [workout('w1', 'Alt')], notes: 'Alt' }))

/** Zwei Geräte eines Kontos, beide auf demselben Stand. */
async function paar(store = start()): Promise<[KernServer, Geraet, Geraet]> {
  const server = new KernServer()
  const a = await Geraet.neu(server, store)
  const b = await Geraet.neu(server)
  for (const g of [a, b, a]) expect((await g.sync()).ok).toBe(true)
  expect(b.athlete(ID)?.workouts.map((w) => w.id)).toEqual(['w1'])
  return [server, a, b]
}
const abbild = (s: Speicher) => Array.from({ length: s.length }, (_, i) => s.key(i)!).map((k) => [k, s.getItem(k)!] as const)
/** Der Gerätespeicher steht wieder auf einem früheren Stand, wie nach einer Gerätesicherung. */
async function zurueck(g: Geraet, stand: ReturnType<typeof abbild>): Promise<Geraet> {
  g.speicher.clear()
  for (const [k, v] of stand) g.speicher.setItem(k, v)
  return g.neuGeladen()
}
const titel = (g: Geraet, title: string) => g.edit(ID, (a) => ({ workouts: a.workouts.map((w) => ({ ...w, title })) }))
const serverTitel = (s: KernServer) => (s.live('workout')[0]?.payload as { title: string }).title
const serverNotiz = (s: KernServer) => (s.documents[0].document as unknown as StoredAthlete).notes

test.describe('Kein stiller Verlust: der Gerätespeicher steht auf einem älteren Stand', () => {
  for (const [was, aendern, dort] of [
    ['Zeitreihe', (g: Geraet) => titel(g, 'Neu'), serverTitel],
    ['Dokument', (g: Geraet) => g.edit(ID, () => ({ notes: 'Neu' })), serverNotiz],
  ] as const) {
    test(`${was}: der eigene neuere Stand im Konto bleibt`, async () => {
      test.fail()
      const [server, a] = await paar()
      const stand = abbild(a.speicher)
      aendern(a)
      expect((await a.sync()).ok).toBe(true)
      expect(dort(server)).toBe('Neu')
      const wieder = await zurueck(a, stand)
      await wieder.sync()
      expect(dort(server) === 'Neu' || wieder.conflicts.length > 0).toBe(true)
    })

    test(`${was}, Gegenprobe: war es ein anderes Gerät, bleibt er`, async () => {
      const [server, a, b] = await paar()
      const stand = abbild(a.speicher)
      aendern(b)
      expect((await b.sync()).ok).toBe(true)
      await (await zurueck(a, stand)).sync()
      expect(dort(server)).toBe('Neu')
    })
  }
})

test('Löschen gegen «Rückgängig» anderswo: die Löschung geht nicht still verloren', async () => {
  test.fail()
  const [server, a, b] = await paar()
  const r1 = a.athlete(ID)!.results
  a.edit(ID, () => ({ results: [] }))
  a.edit(ID, () => ({ results: r1 }))
  b.edit(ID, () => ({ results: [] }))
  for (const g of [b, a, b]) expect((await g.sync()).ok).toBe(true)
  const da = (server.documents[0].document as unknown as StoredAthlete).results.length > 0
  expect(!da || a.conflicts.length + b.conflicts.length > 0).toBe(true)
})

test.describe('Gesundheitsschicht: gleichzeitige Änderungen', () => {
  const schluessel = async () => (await deriveKey('ABCD-EFGH-JKLM-NPQR-STUV-WXYZ', newSalt()))!
  const mitSymptom = () => {
    const s = start()
    s.athletes[0].health = { ...s.athletes[0].health, updatedAt: AT, consents: [{ category: 'symptoms', grantedAt: AT, withdrawnAt: null, version: 'x' }], symptoms: [{ id: 's1', day: '2026-12-01', items: [], note: 'Alt', createdAt: AT, updatedAt: AT }] } as StoredAthlete['health']
    return s
  }
  const notiz = (g: Geraet, note: string, updatedAt: string) => g.edit(ID, (a) => ({ health: { ...a.health, symptoms: a.health.symptoms.map((x) => ({ ...x, note, updatedAt })) } }))
  const hier = (g: Geraet) => g.athlete(ID)!.health.symptoms.map((x) => x.note)
  async function paarG() {
    const [server, a, b] = await paar(mitSymptom())
    const key = await schluessel()
    for (const g of [a, b, a]) expect((await g.syncHealth(key)).ok).toBe(true)
    expect(hier(b)).toEqual(['Alt'])
    return { server, a, b, key }
  }

  test('beide ändern denselben Eintrag: keine Fassung verschwindet still', async () => {
    test.fail()
    const { a, b, key } = await paarG()
    // Die Uhr von B geht einen Tag vor; A ändert in Wahrheit zuletzt.
    notiz(b, 'von B', '2026-12-11T10:00:00.000Z')
    notiz(a, 'von A', '2026-12-10T12:00:00.000Z')
    for (const g of [b, a, b]) expect((await g.syncHealth(key)).ok).toBe(true)
    expect([...hier(a), ...hier(b)]).toContain('von A')
  })

  test('hier gelöscht, dort geändert: die Änderung verschwindet nicht still', async () => {
    test.fail()
    const { a, b, key } = await paarG()
    notiz(b, 'von B', '2026-12-10T10:00:00.000Z')
    a.edit(ID, (x) => ({ health: { ...x.health, symptoms: [] } }))
    for (const g of [b, a, b]) expect((await g.syncHealth(key)).ok).toBe(true)
    expect(hier(b)).toEqual(['von B'])
  })

  test('widerrufen, während ein anderes Gerät ohne Netz weiterschreibt: nichts kommt zurück', async () => {
    const { server, a, b, key } = await paarG()
    a.edit(ID, (x) => ({ health: withdrawConsent(x.health, 'symptoms', '2026-12-10T10:00:00.000Z') }))
    notiz(b, 'nach dem Widerruf', '2026-12-11T10:00:00.000Z')
    for (const g of [a, b, a, b]) expect((await g.syncHealth(key)).ok).toBe(true)
    expect([...hier(a), ...hier(b)]).toEqual([])
    expect(server.health.filter((r) => !r.deleted_at)).toHaveLength(1)
  })
})

const trainings = (g: Geraet) => g.athlete(ID)?.workouts.map((w) => w.title).sort() ?? []
const amServer = (s: KernServer) => s.live('workout').map((r) => (r.payload as { title: string }).title).sort()

test('Person gelöscht, während ein anderes Gerät einträgt: der Eintrag geht nicht still verloren', async () => {
  test.fail()
  const store = start()
  store.athletes.push(person('p2', 'Zweite Person', { isSelf: false }))
  const [server, a, b] = await paar(store)
  a.removeAthlete('p2')
  b.edit('p2', () => ({ workouts: [workout('neu', 'Gerade eben')] }))
  // Genau zwischen dem letzten Nachsehen und dem Grabstein.
  let einmal = true
  a.vor = async (method, url) => {
    if (!einmal || method !== 'PATCH' || !url.includes('athlete_documents')) return
    einmal = false
    expect((await b.sync()).ok).toBe(true)
  }
  await a.sync()
  expect(einmal, 'der Augenblick wurde getroffen').toBe(false)
  for (const g of [b, a, b]) await g.sync()
  const da = server.live('workout').some((r) => r.entry_id === 'neu') || b.athlete('p2')?.workouts.length === 1
  expect(da || b.k.readUnsent().length > 0 || a.conflicts.length + b.conflicts.length > 0).toBe(true)
})

test('Alte App überschreibt das Dokument ohne Vergleich: die Änderung geht nicht still verloren', async () => {
  test.fail()
  const [server, a, b] = await paar()
  const alt = structuredClone(server.documents[0].document)
  b.edit(ID, () => ({ notes: 'Neu von B' }))
  expect((await b.sync()).ok).toBe(true)
  // So schrieb die App vor den Revisionen: ihr ganzes Dokument, ohne Bedingung.
  server.stamp(Object.assign(server.documents[0], { document: alt, device_id: 'alt' }))
  for (const g of [a, b]) await g.sync()
  expect(b.athlete(ID)!.notes === 'Neu von B' || b.conflicts.length > 0).toBe(true)
})

test('Beide ändern dieselbe Einheit: es wird gefragt, keine Fassung fehlt', async () => {
  const [server, a, b] = await paar()
  titel(a, 'von A')
  titel(b, 'von B')
  expect((await a.sync()).ok).toBe(true)
  await b.sync()
  expect(b.conflicts).toHaveLength(1)
  expect([...trainings(b), ...amServer(server)].sort()).toEqual(['von A', 'von B'])
})

/**
 * Drei Geräte legen denselben Tag an, zwei davon gleichzeitig. Heute bekommt jeder
 * Tag eine zufällige Kennung: ein Tag wird zu zwei Zeilen, und das Zusammenlegen
 * verliert einen Wert. Die Gegenprobe gibt dem Tag überall dieselbe Kennung.
 */
for (const [fall, kennung] of [
  ['zufällige Kennung je Gerät', (g: string) => `tag-${g}`],
  ['Gegenprobe: eine Kennung aus dem Datum', () => 'tag-2026-12-05'],
] as const) {
  test(`Derselbe Tag auf drei Geräten, ${fall}: kein Wert verschwindet still`, async () => {
    if (!fall.startsWith('Gegenprobe')) test.fail()
    const [server, a, b] = await paar()
    server.consentOf(USER, true)
    const c = await Geraet.neu(server)
    await c.sync()
    const leer = { sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: AT }
    for (const [g, name, weightKg] of [[a, '1', 71], [b, '2', 72], [c, '3', 73]] as const) g.edit(ID, () => ({ diary: [{ id: kennung(name), day: '2026-12-05', weightKg, ...leer }] }))
    // A und B gleichen ab, nachdem C gelesen und bevor C geschrieben hat.
    let einmal = true
    c.vor = async (_method, url) => {
      if (!einmal || !url.includes('push_series')) return
      einmal = false
      await a.sync()
      await b.sync()
    }
    await c.sync()
    expect(einmal, 'der Augenblick wurde getroffen').toBe(false)
    for (let i = 0; i < 3; i++) for (const g of [b, a, c]) await g.sync()
    // Niemand hat geantwortet: jeder der drei Werte steht noch irgendwo da oder in einer Frage.
    const zuSehen = new Set([a, b, c].flatMap((g) => [...g.athlete(ID)!.diary.map((e) => e.weightKg), ...g.conflicts.map((x) => x.theirs?.weightKg)]))
    expect([71, 72, 73].filter((w) => !zuSehen.has(w))).toEqual([])
    for (const g of [a, b, c]) expect(g.athlete(ID)!.diary, 'ein Eintrag je Tag').toHaveLength(1)
  })
}

test('Fünf Geräte tragen gleichzeitig ein: alles kommt überall an, nichts doppelt', async () => {
  const [server, a, b] = await paar()
  const alle = [a, b, ...(await Promise.all([1, 2, 3].map(() => Geraet.neu(server))))]
  for (const g of alle) await g.sync()
  alle.forEach((g, i) => g.edit(ID, (x) => ({ workouts: [...x.workouts, { ...workout(`g${i}`, `Gerät ${i}`), createdAt: `2026-12-02T10:0${i}:00.000Z` }] })))
  for (let runde = 0; runde < 3; runde++) await Promise.all(alle.map((g) => g.sync()))
  const soll = ['Alt', ...alle.map((_, i) => `Gerät ${i}`)].sort()
  expect(amServer(server)).toEqual(soll)
  for (const g of alle) expect(trainings(g)).toEqual(soll)
})

/** Eine Änderung, ein neuer Eintrag und eine Löschung auf einmal. */
function dreierlei(g: Geraet) {
  g.edit(ID, (a) => ({ notes: 'Neu', results: [], workouts: [{ ...a.workouts[0], title: 'Neu' }, { ...workout('w9', 'Dazu'), createdAt: '2026-12-03T10:00:00.000Z' }] }))
}
function erledigt(server: KernServer, geraete: Geraet[], wo: string) {
  for (const g of geraete) {
    expect(trainings(g), wo).toEqual(['Dazu', 'Neu'])
    expect(g.athlete(ID)!.notes, wo).toBe('Neu')
    expect(g.athlete(ID)!.results, wo).toEqual([])
    expect(g.conflicts, wo).toEqual([])
  }
  expect(amServer(server), wo).toEqual(['Dazu', 'Neu'])
}

test('Seite schliesst nach jedem einzelnen Speicherschritt: nichts fehlt, nichts kommt wieder', async () => {
  let n = 1
  for (; ; n++) {
    const [server, a, b] = await paar()
    dreierlei(a)
    const zu = new Promise<'zu'>((r) => (a.seite.beiZu = () => r('zu')))
    a.seite.schritte = n
    const ende = await Promise.race([zu, a.sync().then(() => 'fertig' as const)])
    const wieder = await a.neuGeladen()
    for (const g of [wieder, b, wieder]) expect((await g.sync()).ok, `Schritt ${n}`).toBe(true)
    erledigt(server, [wieder, b], `Schritt ${n}`)
    if (ende === 'fertig') break
  }
  expect(n).toBeGreaterThan(5)
})

for (const fehler of ['lost', 'offline', 500, 'stopAfter'] as const) {
  test(`Jede Anfrage einmal «${fehler}»: kein «abgeglichen» ohne Übertragung, keine Doppel`, async () => {
    let getroffen = 0
    for (let n = 0; ; n++) {
      const [server, a, b] = await paar()
      dreierlei(a)
      const vorher = a.k.readSyncState().lastSyncedAt
      const beginn = a.n
      let traf = false
      let gehalten!: () => void
      const haengt = new Promise<null>((r) => (gehalten = () => r(null)))
      a.plan = (i) => {
        if (i - beginn !== n) return undefined
        traf = true
        if (fehler === 'stopAfter') setTimeout(gehalten, 20)
        return fehler
      }
      const ergebnis = await Promise.race([a.sync(), haengt])
      a.plan = null
      if (!traf) break
      getroffen++
      const oben = amServer(server).join() === 'Dazu,Neu' && serverNotiz(server) === 'Neu'
      if (ergebnis?.ok || a.k.readSyncState().lastSyncedAt !== vorher) expect(oben, `Anfrage ${n}`).toBe(true)
      const wieder = await a.neuGeladen()
      for (const g of [wieder, b, wieder]) expect((await g.sync()).ok, `Anfrage ${n}`).toBe(true)
      erledigt(server, [wieder, b], `Anfrage ${n}`)
      expect(server.series.filter((r) => r.kind === 'workout'), `Anfrage ${n}`).toHaveLength(2)
    }
    expect(getroffen).toBeGreaterThan(3)
  })
}

test('Zweites Konto am selben Gerät: nichts vom ersten geht in dessen Bestand', async () => {
  const [server, a] = await paar()
  titel(a, 'Noch nicht gesendet')
  const zweites = await Geraet.neu(server, null, TRAINER, a)
  await zweites.sync()
  const fremd = [...server.documents, ...server.series].filter((r) => r.owner_id === TRAINER)
  expect(JSON.stringify(fremd)).not.toMatch(/Prüfperson|Noch nicht gesendet/)
  expect((await (await Geraet.neu(server, null, USER, zweites)).sync()).ok).toBe(true)
  expect(amServer(server)).toEqual(['Noch nicht gesendet'])
})
