import { expect, test } from '@playwright/test'
import { grantConsent } from '../src/domain/health'
import { deriveKey, newSalt } from '../src/lib/health/crypto'
import type { StoredLabEntry } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { filledStore, USER } from './syncServer'

/**
 * L1c: Während ein Gerät abgleicht, löscht ein anderes alle Daten des Kontos, und das Anmeldekonto bleibt stehen
 * (halbe Löschung). Die Löschung steht der Reihe nach vor jeder Anfrage des Laufs. Das Gerät leert sich nie. Wieder
 * hinauf geht erst etwas, wenn jemand am Gerät zugestimmt hat (Betreiberentscheid 25.12.2026, `askFirst.ts`).
 */
async function paar(ohneB: boolean) {
  const server = new KernServer()
  server.ohneB = ohneB
  const a = await Geraet.neu(server, filledStore())
  await a.sync()
  const b = await Geraet.neu(server)
  for (const g of [b, a, b]) expect((await g.sync()).ok).toBe(true)
  return { server, a, b }
}
/** Wie `delete_account_data` in einer Transaktion: die Zeilen gehen ohne Grabstein, und der Zähler vermerkt sie als geräumt. */
const leere = (server: KernServer) => {
  server.purgedThrough = Math.max(server.revision, server.purgedThrough)
  server.documents = []
  server.series = []
  server.health = []
  if (!server.ohneB) server.deletedAt = '2030-01-01T00:00:00Z'
}
const FRAGE = `kydon.sync.askFirst.v1:${USER}`
const frage = (g: Geraet) => g.speicher.getItem(FRAGE)
/** «Ja, wieder hochladen». */
const zugestimmt = (g: Geraet) => g.speicher.removeItem(FRAGE)
const bild = (g: Geraet) => g.data.athletes.map((x) => ({ ...x, deletions: [], tage: null }))

for (const ohneB of [false, true])
  test(`halb gelöscht, während ein Gerät liest (${ohneB ? 'ohne' : 'mit'} Migration B): es behält alles, fragt und bringt es auf Antwort zurück`, async () => {
    const leer: string[] = []
    let ende = false
    let traf = 0
    for (let bei = 0; !ende; bei++) {
      expect(bei, 'der Lauf endet irgendwann').toBeLessThan(60)
      const { server, a, b } = await paar(ohneB)
      const vorher = bild(b)
      a.edit('athlete-1', (x) => ({ notes: `${x.notes} neu` }))
      let n = 0
      let geloescht = false
      b.vor = () => {
        if (n++ !== bei) return
        leere(server)
        geloescht = true
      }
      await b.sync()
      b.vor = null
      ende = !geloescht
      if (ende) break
      traf += 1
      if (JSON.stringify(bild(b)) !== JSON.stringify(vorher)) leer.push(`vor Anfrage ${bei}: gleich`)
      for (let i = 0; i < 3; i++) await b.sync()
      // Traf es erst nach dem letzten Lesen, lud der Lauf selbst noch hinauf, was er schon vorhatte; danach geht nichts mehr von selbst.
      const oben = server.documents.length
      if (frage(b) !== 'server') leer.push(`vor Anfrage ${bei}: keine Frage`)
      for (let i = 0; i < 2; i++) await b.sync()
      if (server.documents.length !== oben) leer.push(`vor Anfrage ${bei}: ohne Antwort hochgeladen`)
      zugestimmt(b)
      for (let i = 0; i < 3; i++) await b.sync()
      if (JSON.stringify(bild(b)) !== JSON.stringify(vorher)) leer.push(`vor Anfrage ${bei}: danach`)
      if (server.documents.filter((d) => !d.deleted_at).length !== 1 || b.conflicts.length > 0) leer.push(`vor Anfrage ${bei}: im Konto ${server.documents.length}, Fragen ${b.conflicts.length}`)
    }
    expect(traf).toBeGreaterThan(5)
    expect(leer).toEqual([])
  })

test('schon vor dem Lauf geleert, ohne jeden Vermerk: das Gerät behält alles und lädt erst auf Antwort hoch', async () => {
  const { server, b } = await paar(true)
  const vorher = bild(b)
  leere(server)
  for (let i = 0; i < 3; i++) await b.sync()
  expect(bild(b)).toEqual(vorher)
  expect([server.documents.length, server.series.length, frage(b)]).toEqual([0, 0, 'server'])
  zugestimmt(b)
  for (let i = 0; i < 2; i++) await b.sync()
  expect(bild(b)).toEqual(vorher)
  expect(server.documents).toHaveLength(1)
})

test('Gegenprobe: 90 Tage weg, die Person ist dort gelöscht und geräumt: sie geht auch hier', async () => {
  const { server, a, b } = await paar(false)
  a.act((d) => ({ ...d, athletes: [...d.athletes, { ...structuredClone(d.athletes[0]), id: 'p2', name: 'Bea' }] }))
  for (const g of [a, b]) await g.sync()
  expect(b.athlete('p2')).toBeTruthy()
  a.removeAthlete('p2')
  await a.sync()
  server.purgedThrough = server.revision
  server.documents = server.documents.filter((d) => d.athlete_id !== 'p2')
  server.series = server.series.filter((r) => r.athlete_id !== 'p2')
  b.lagAus(91)
  await b.sync()
  await b.sync()
  expect(b.athlete('p2')).toBeFalsy()
  expect(server.documents.map((d) => d.athlete_id)).toEqual(['athlete-1'])
})

for (const zuerst of ['Dokumente', 'Gesundheit'] as const)
  test(`auch die Gesundheitsschicht geleert, zuerst gleicht sich ab: ${zuerst}. Der Befund bleibt und kommt zurück`, async () => {
    const at = '2026-12-01T08:00:00.000Z'
    const lab: StoredLabEntry = { id: 'l1', day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: at, updatedAt: at }
    const key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))!
    const ada = person('athlete-1', 'Ada')
    const server = new KernServer()
    server.ohneB = true
    const a = await Geraet.neu(server, storeOf({ ...ada, health: { ...grantConsent(ada.health, 'lab', at), labs: [lab], updatedAt: at } }))
    await a.sync()
    await a.syncHealth(key)
    const b = await Geraet.neu(server)
    await b.sync()
    await b.syncHealth(key)
    await b.sync()
    const zeilen = server.health.length
    expect(b.athlete('athlete-1')!.health.labs).toHaveLength(1)
    leere(server)
    if (zuerst === 'Gesundheit') await b.syncHealth(key)
    await b.sync()
    // Auch der Gesundheitsabgleich lädt nichts mehr hoch, solange die Frage offen ist.
    const vorAntwort = server.health.length
    await b.syncHealth(key)
    expect([frage(b), server.health.length]).toEqual(['server', vorAntwort])
    zugestimmt(b)
    for (let i = 0; i < 3; i++) {
      await b.sync()
      await b.syncHealth(key)
    }
    expect(b.athlete('athlete-1')!.health.labs).toHaveLength(1)
    expect(server.health.filter((r) => !r.deleted_at)).toHaveLength(zeilen)
  })

for (const wahl of ['mine', 'theirs'] as const)
  test(`über 80 Tage weg, das eigene Konto ist ganz leer (L1d): je Person wird gefragt, «${wahl}» gilt für jede`, async () => {
    const server = new KernServer()
    server.ohneB = true
    const a = await Geraet.neu(server, storeOf(person('p1', 'Ada'), person('p2', 'Bea'), person('p3', 'Cleo')))
    await a.sync()
    const b = await Geraet.neu(server)
    for (const g of [b, a, b]) await g.sync()
    leere(server)
    b.lagAus(100)
    for (let i = 0; i < 3; i++) await b.sync()
    expect(b.data.athletes.map((x) => x.id).sort()).toEqual(['p1', 'p2', 'p3'])
    expect(b.conflicts.map((c) => [c.area, c.id]).sort()).toEqual([['person', 'p1'], ['person', 'p2'], ['person', 'p3']])
    // Nach der ersten Antwort ist das Konto nicht mehr leer. Die übrigen Fragen bleiben, bis jemand antwortet.
    for (let n = 2; n >= 0; n--) {
      await b.decide(b.conflicts[0], wahl)
      await b.sync()
      await b.sync()
      expect(b.conflicts).toHaveLength(n)
    }
    const da = wahl === 'mine' ? ['p1', 'p2', 'p3'] : []
    expect(b.data.athletes.map((x) => x.id).filter((id) => /^p\d$/.test(id)).sort()).toEqual(da)
    expect(server.documents.filter((d) => !d.deleted_at).map((d) => d.athlete_id).filter((id) => /^p\d$/.test(String(id))).sort()).toEqual(da)
  })
