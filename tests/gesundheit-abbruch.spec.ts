import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent } from '../src/domain/health'
import { decryptJson, deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredLabEntry } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf, type Fehler } from './syncKern'

/**
 * Ein Gesundheitsabgleich reisst ab, nachdem er schon geschickt oder geholt hat, und danach ändert die eine Seite,
 * was die andere löscht. Der Abbruch steht der Reihe nach an jeder Anfrage: der geänderte Wert bleibt oder ist gesichert.
 */
const ID = 'athlete-1'
const AT = '2026-12-01T08:00:00.000Z'
const befund = (id: string, value: number, at = AT) => ({ id, day: '2026-12-01', marker: 'ferritin', value, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: AT, updatedAt: at }) as StoredLabEntry

let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey('ABCD-EFGH-JKLM-NPQR-STUV-WXYZ', newSalt()))! })

let uhr = 0
const jetzt = () => new Date((uhr = Math.max(uhr + 1, Date.now()))).toISOString()
const wert = (g: Geraet) => g.athlete(ID)?.health.labs.find((l) => l.id === 'l1')?.value ?? null
const aendere = (g: Geraet, fn: (labs: StoredLabEntry[], at: string) => StoredLabEntry[]) => {
  const at = jetzt()
  g.edit(ID, (a) => ({ health: changeHealth(a.health, (h) => ({ ...h, labs: fn(h.labs, at) }), at) }))
}
const setze = (g: Geraet, value: number) => aendere(g, (labs, at) => labs.map((l) => (l.id === 'l1' ? { ...l, value, updatedAt: at } : l)))
const loesche = (g: Geraet) => aendere(g, (labs) => labs.filter((l) => l.id !== 'l1'))
const mit = (...labs: StoredLabEntry[]): StoredAthlete => {
  const ada = person(ID, 'Ada')
  return { ...ada, health: { ...grantConsent(ada.health, 'lab', AT), labs } }
}
async function ueberall(server: KernServer, ...geraete: Geraet[]): Promise<unknown[]> {
  const out: unknown[] = geraete.map(wert)
  for (const g of geraete) for (const c of g.k.readUnsent()) out.push(...((await g.k.unsentData(c.at))?.athletes.flatMap((a) => a.health.labs.map((l) => l.value)) ?? []))
  for (const row of server.health) if (!row.deleted_at) out.push(((await decryptJson(key, String(row.payload))) as { d: { value?: number } | null }).d?.value)
  return out
}
const ruhe = async (...geraete: Geraet[]) => {
  for (let i = 0; i < 2; i++) for (const g of geraete) expect((await g.syncHealth(key)).ok).toBe(true)
  expect(new Set(geraete.map(wert)).size).toBe(1)
}
/** Ein Lauf, an dessen `bei`-ter Anfrage die Verbindung reisst. `null`: so weit kam er nicht; `false`: er ging trotzdem zu Ende. */
async function reisst(g: Geraet, bei: number, art: Fehler): Promise<boolean | null> {
  let brach = false
  g.n = 0
  g.plan = (k) => (k === bei ? ((brach = true), art) : undefined)
  const { ok } = await g.syncHealth(key)
  g.plan = null
  return brach ? !ok : null
}

for (const art of ['lost', 'offline'] as const) {
  test(`zum ersten Mal geschickt, Antwort weg, geändert und wieder abgebrochen (${art}), dort gelöscht: die Änderung bleibt`, async () => {
    test.setTimeout(120_000)
    const weg: string[] = []
    let traf = 0
    for (let erst = 0, weiter = true; weiter; erst++) for (let dann = 0; ; dann++) {
      const server = new KernServer()
      const a = await Geraet.neu(server, storeOf(mit(befund('l1', 48))))
      const b = await Geraet.neu(server, storeOf(person(ID, 'Ada')))
      const riss = await reisst(a, erst, 'lost')
      if (riss == null) weiter = false
      if (!riss) break
      await b.syncHealth(key)
      if (wert(b) !== 48) break
      setze(a, 77)
      const zweiter = await reisst(a, dann, art)
      if (zweiter == null) break
      if (!zweiter) continue
      loesche(b)
      await ruhe(b, a)
      traf += 1
      if (!(await ueberall(server, a, b)).includes(77)) weg.push(`${erst}/${dann}`)
    }
    expect(traf).toBeGreaterThan(1)
    expect(weg).toEqual([])
  })

  test(`geholt und abgebrochen (${art}), dort geändert, hier ungesehen gelöscht: die Änderung bleibt`, async () => {
    test.setTimeout(120_000)
    const weg: number[] = []
    let traf = 0
    for (let bei = 0; bei < 20; bei++) {
      const server = new KernServer()
      const b = await Geraet.neu(server, storeOf(mit(befund('l1', 48))))
      // Ein eigener Eintrag, damit der Lauf nach dem Holen noch schreibt und dabei abreissen kann.
      const a = await Geraet.neu(server, storeOf(mit(befund('eigen', 5))))
      await b.syncHealth(key)
      const riss = await reisst(a, bei, art)
      if (riss == null) break
      if (!riss || wert(a) !== 48) continue
      setze(b, 77)
      await b.syncHealth(key)
      loesche(a)
      await ruhe(a, b)
      traf += 1
      if (!(await ueberall(server, a, b)).includes(77)) weg.push(bei)
    }
    expect(traf).toBeGreaterThan(0)
    expect(weg).toEqual([])
  })
}

test('geschickt, Antwort weg, hier unverändert, dort gelöscht: die Löschung gilt', async () => {
  let traf = 0
  for (let bei = 0; bei < 20; bei++) {
    const server = new KernServer()
    const a = await Geraet.neu(server, storeOf(mit(befund('l1', 48))))
    const b = await Geraet.neu(server, storeOf(person(ID, 'Ada')))
    const riss = await reisst(a, bei, 'lost')
    if (riss == null) break
    if (!riss) continue
    await b.syncHealth(key)
    if (wert(b) !== 48) continue
    loesche(b)
    await ruhe(b, a)
    expect(await ueberall(server, a, b)).toEqual([null, null])
    traf += 1
  }
  expect(traf).toBeGreaterThan(0)
})
