import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent, withdrawConsent } from '../src/domain/health'
import { decryptJson, deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredData, StoredLabEntry, StoredPeakWeek } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { TRAINER, USER } from './syncServer'

/**
 * Zwei Geräte ändern denselben Gesundheitseintrag: eine Fassung bleibt sichtbar,
 * die andere liegt als Sicherung auf dem Gerät, das beide gesehen hat. Keine
 * Geräteuhr entscheidet, und Widerrufenes liegt auch in keiner Sicherung.
 *
 * Mehrere Geräte ohne Browser (`syncKern.ts`), nachgestellter Server, nur
 * synthetische Daten.
 */
const ID = 'athlete-1'
const AT = '2026-12-01T08:00:00.000Z'
type Health = StoredAthlete['health']
const lab = (id: string, value = 48, updatedAt = AT): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: AT, updatedAt })
const store = (): StoredData => {
  const a = person(ID, 'Ada')
  return storeOf({ ...a, health: { ...grantConsent(a.health, 'lab', AT), labs: [lab('l1'), lab('l2')] } })
}

let key: HealthKeys
test.beforeAll(async () => {
  key = (await deriveKey('ABCD-EFGH-JKLM-NPQR-STUV-WXYZ', newSalt()))!
})
test.beforeEach(() => { test.setTimeout(180_000) })

const ok = async (...devices: Geraet[]) => { for (const g of devices) expect(await g.syncHealth(key)).toMatchObject({ ok: true, reason: null }) }
const change = (g: Geraet, fn: (h: Health) => Health) => g.edit(ID, (a) => ({ health: changeHealth(a.health, fn, new Date().toISOString()) }))
/** Den Wert setzen; `at` ist, was die Uhr des Geräts dabei zeigt. */
const setze = (g: Geraet, value: number, at: string, id = 'l1') => change(g, (h) => ({ ...h, labs: h.labs.map((l) => (l.id === id ? { ...l, value, updatedAt: at } : l)) }))
const drop = (g: Geraet, id = 'l1') => change(g, (h) => ({ ...h, labs: h.labs.filter((l) => l.id !== id) }))
const wert = (g: Geraet, id = 'l1') => g.athlete(ID)?.health.labs.find((l) => l.id === id)?.value ?? null
/** Alle Werte in den Sicherungen, die dieses Konto auf diesem Gerät sieht. */
const gesichert = async (g: Geraet, id = 'l1') => (await Promise.all(g.k.readUnsent().map((c) => g.k.unsentData(c.at)))).flatMap((d) => d?.athletes.flatMap((a) => a.health.labs.filter((l) => l.id === id).map((l) => l.value)) ?? []).sort()
/** Dasselbe ohne Rücksicht darauf, wer angemeldet ist: alles, was im Speicher der Sicherungen liegt. */
const inDerAblage = (g: Geraet) => JSON.stringify([...g.ablage.values()])
const amServer = async (server: KernServer, entryId = 'lab:l1') => {
  for (const row of server.health) {
    const { e, d } = (await decryptJson(key, String(row.payload))) as { e: string; d: { value?: number } | null }
    if (e === entryId) return row.deleted_at ? null : (d?.value ?? null)
  }
  return undefined
}
async function pair() {
  const server = new KernServer()
  const a = await Geraet.neu(server, store())
  await ok(a)
  const b = await Geraet.neu(server, storeOf(person(ID, 'Ada')))
  await ok(b, a, b)
  return { server, a, b }
}
/** A nach B gelesen: was auf einem der beiden steht oder gesichert ist. */
const erhalten = async (...devices: Geraet[]) => new Set((await Promise.all(devices.map(async (g) => [wert(g), ...(await gesichert(g))]))).flat())
const FRUEH = '2026-12-10T10:00:00.000Z'
const SPAET = '2026-12-11T10:00:00.000Z'

for (const [uhr, vonA, vonB] of [['die Uhr von A geht vor', SPAET, FRUEH], ['die Uhr von B geht vor', FRUEH, SPAET], ['beide Uhren zeigen dasselbe', FRUEH, FRUEH]]) {
  test(`beide ändern denselben Eintrag, ${uhr}: eine Fassung ist überall sichtbar, die andere gesichert`, async () => {
    const { server, a, b } = await pair()
    setze(a, 11, vonA)
    setze(b, 22, vonB)
    await ok(b)
    const report = await a.syncHealth(key)
    expect(report, 'der Bericht nennt die ungeklärte Fassung').toMatchObject({ ok: true, kept: 1 })
    await ok(b, a, b)
    expect(await erhalten(a, b)).toEqual(new Set([11, 22]))
    expect(wert(a)).toBe(wert(b))
    expect(await amServer(server)).toBe(wert(a))
    expect(a.k.readUnsent().length + b.k.readUnsent().length, 'genau eine Sicherung').toBe(1)
    expect(wert(a, 'l2')).toBe(48)
  })
}

test('drei Geräte ändern denselben Eintrag: alle drei Fassungen bleiben', async () => {
  const { server, a, b } = await pair()
  const c = await Geraet.neu(server, storeOf(person(ID, 'Ada')))
  await ok(c)
  setze(a, 11, SPAET)
  setze(b, 22, FRUEH)
  setze(c, 33, AT.replace('08:', '09:'))
  await ok(b, a, c, b, a, c)
  expect(await erhalten(a, b, c)).toEqual(new Set([11, 22, 33]))
  expect(new Set([wert(a), wert(b), wert(c)]).size).toBe(1)
})

for (const uhr of ['geht nach', 'geht vor']) {
  test(`nur ein Gerät ändert, seine Uhr ${uhr}: die Änderung kommt an, nichts wird gesichert`, async () => {
    const { a, b } = await pair()
    setze(a, 11, uhr === 'geht nach' ? '2026-11-01T08:00:00.000Z' : '2027-06-01T08:00:00.000Z')
    await ok(a, b, a)
    expect([wert(a), wert(b)]).toEqual([11, 11])
    setze(b, 22, '2026-12-02T08:00:00.000Z')
    await ok(b, a, b)
    expect([wert(a), wert(b)]).toEqual([22, 22])
    expect([...a.k.readUnsent(), ...b.k.readUnsent()]).toEqual([])
  })
}

test('beide tragen dasselbe ein: kein Fall', async () => {
  const { a, b } = await pair()
  setze(a, 11, FRUEH)
  setze(b, 11, SPAET)
  await ok(b, a, b)
  expect([wert(a), wert(b)]).toEqual([11, 11])
  expect([...a.k.readUnsent(), ...b.k.readUnsent()]).toEqual([])
})

for (const zuerst of ['ändernde', 'löschende']) {
  test(`hier gelöscht, dort geändert, zuerst das ${zuerst} Gerät: die Änderung bleibt überall`, async () => {
    const { server, a, b } = await pair()
    drop(a)
    setze(b, 22, FRUEH)
    await ok(...(zuerst === 'ändernde' ? [b, a] : [a, b]), a, b)
    expect([wert(a), wert(b)]).toEqual([22, 22])
    expect(await amServer(server)).toBe(22)
    // Wer sie jetzt vor sich hat und löscht, löscht sie.
    drop(a)
    await ok(a, b, a)
    expect([wert(a), wert(b), await amServer(server)]).toEqual([null, null, null])
  })
}

test('gelöscht, während das andere Gerät genau vor dem Vergraben schreibt: die Änderung bleibt', async () => {
  const { server, a, b } = await pair()
  drop(a)
  setze(b, 22, FRUEH)
  let einmal = true
  a.vor = async (method, url) => {
    if (!einmal || method !== 'PATCH' || !url.includes('health_entries')) return
    einmal = false
    await ok(b)
  }
  await ok(a)
  expect(einmal, 'der Augenblick wurde getroffen').toBe(false)
  await ok(b, a)
  expect([wert(a), wert(b), await amServer(server)]).toEqual([22, 22, 22])
})

test('eigene Änderung angekommen, Antwort verloren, dann gelöscht oder weiter geändert: kein Fall', async () => {
  const { server, a, b } = await pair()
  for (const id of ['l1', 'l2']) setze(a, 11, FRUEH, id)
  a.plan = (_, method) => (method === 'PATCH' ? 'lost' : undefined)
  expect((await a.syncHealth(key)).ok).toBe(false)
  a.plan = null
  expect(await amServer(server), 'geschrieben, ohne dass A es weiss').toBe(11)
  drop(a, 'l1')
  await ok(a, b)
  expect([wert(a), wert(b)]).toEqual([null, null])
  setze(a, 12, SPAET, 'l2')
  a.plan = (_, method) => (method === 'PATCH' ? 'lost' : undefined)
  expect((await a.syncHealth(key)).ok).toBe(false)
  a.plan = null
  setze(a, 13, SPAET.replace('10:', '11:'), 'l2')
  await ok(a, b)
  expect([wert(a, 'l2'), wert(b, 'l2')]).toEqual([13, 13])
  expect([...a.k.readUnsent(), ...b.k.readUnsent()]).toEqual([])
})

test('die Sicherung lässt sich nicht schreiben: nichts wird überschrieben, und der Lauf meldet es', async () => {
  const { server, a, b } = await pair()
  setze(a, 11, SPAET)
  setze(b, 22, FRUEH)
  await ok(b)
  a.fenster.__voll = true
  expect(await a.syncHealth(key)).toMatchObject({ ok: false, reason: 'failed' })
  expect([wert(a), await amServer(server)]).toEqual([11, 22])
  a.fenster.__voll = false
  await ok(a, b)
  expect(await erhalten(a, b)).toEqual(new Set([11, 22]))
})

test('bricht der Lauf an irgendeiner Anfrage oder beim Speichern ab: beide Fassungen bleiben, gesichert wird einmal', async () => {
  for (const what of ['offline', 'lost'] as const)
    for (let n = 0; n < 14; n++) {
      const { a, b } = await pair()
      setze(a, 11, FRUEH)
      setze(b, 22, SPAET)
      await ok(b)
      a.n = 0
      a.plan = (i) => (i === n ? what : undefined)
      await a.syncHealth(key)
      a.plan = null
      const neu = await a.neuGeladen()
      await ok(neu, b, neu)
      expect(await erhalten(neu, b), `${what} bei ${n}`).toEqual(new Set([11, 22]))
      expect(neu.k.readUnsent().length + b.k.readUnsent().length, `${what} bei ${n}`).toBe(1)
    }
})

test('Peak Week: auch ohne Einwilligung und Zusage bleiben beide Fassungen', async () => {
  const { a, b } = await pair()
  const week = (note: string, updatedAt: string): StoredPeakWeek => ({ id: 'w1', name: '', eventDate: '2027-03-01', days: [], note, createdAt: AT, updatedAt })
  const notiz = (g: Geraet, note: string, at: string) => g.edit(ID, () => ({ peakWeeks: [week(note, at)] }))
  const hier = (g: Geraet) => g.athlete(ID)!.peakWeeks.map((w) => w.note)
  notiz(a, 'Alt', AT)
  await ok(a, b)
  expect(hier(b)).toEqual(['Alt'])
  notiz(a, 'von A', FRUEH)
  notiz(b, 'von B', SPAET)
  await ok(b, a, b)
  expect([...hier(a), ...hier(b)]).toEqual(['von A', 'von A'])
  const copy = await a.k.unsentData(a.k.readUnsent()[0].at)
  expect(copy!.athletes.flatMap((x) => x.peakWeeks.map((w) => w.note))).toEqual(['von B'])
})

// --- Widerruf ------------------------------------------------------------------

for (const wo of ['auf diesem Gerät', 'auf dem anderen Gerät']) {
  test(`Widerruf ${wo}: auch die Sicherung ist geräumt`, async () => {
    const { server, a, b } = await pair()
    setze(a, 11, FRUEH)
    setze(b, 22, SPAET)
    await ok(b, a)
    expect(await gesichert(a)).toEqual([22])
    change(wo === 'auf diesem Gerät' ? a : b, (h) => withdrawConsent(h, 'lab', new Date().toISOString()))
    await ok(b, a, b, a)
    expect([wert(a), wert(b), await amServer(server)]).toEqual([null, null, null])
    expect(a.k.readUnsent(), 'keine leere Hülle').toEqual([])
    expect(inDerAblage(a) + inDerAblage(b)).not.toContain('ferritin')
  })
}

test('widerrufen, während das andere Gerät denselben Eintrag ändert: nichts wird gesichert, nichts kommt zurück', async () => {
  for (const zuerst of ['a', 'b']) {
    const { server, a, b } = await pair()
    setze(a, 11, FRUEH)
    change(a, (h) => withdrawConsent(h, 'lab', new Date().toISOString()))
    setze(b, 22, SPAET)
    await ok(...(zuerst === 'a' ? [a, b] : [b, a]), a, b)
    expect([wert(a), wert(b), await amServer(server)], zuerst).toEqual([null, null, null])
    expect(inDerAblage(a) + inDerAblage(b), zuerst).not.toContain('ferritin')
  }
})

test('Widerruf, während die Sicherung gerade geschrieben wird: sie bleibt nicht liegen', async () => {
  const { a, b } = await pair()
  setze(a, 11, FRUEH)
  setze(b, 22, SPAET)
  await ok(b)
  const set = a.ablage.set.bind(a.ablage)
  let einmal = true
  a.ablage.set = (k, v) => {
    set(k, v)
    if (einmal) {
      einmal = false
      change(a, (h) => withdrawConsent(h, 'lab', new Date().toISOString()))
    }
    return a.ablage
  }
  await a.syncHealth(key)
  expect(einmal).toBe(false)
  await ok(a, b, a)
  expect(inDerAblage(a)).not.toContain('ferritin')
  expect(a.k.readUnsent()).toEqual([])
  expect([wert(a), wert(b)]).toEqual([null, null])
})

// --- Konten --------------------------------------------------------------------

test('ein anderes Konto auf demselben Gerät sieht die Sicherung nicht', async () => {
  const { server, a, b } = await pair()
  setze(a, 11, FRUEH)
  setze(b, 22, SPAET)
  await ok(b, a)
  expect(a.k.readUnsent()).toHaveLength(1)
  expect(a.k.readUnsent()[0]).toMatchObject({ user: USER })
  const fremd = await Geraet.neu(server, null, TRAINER, a)
  expect(fremd.k.readUnsent()).toEqual([])
  const zurueck = await Geraet.neu(server, null, USER, a)
  expect(await gesichert(zurueck)).toEqual([22])
})

test('der Kontowechsel mitten im Lauf hinterlässt keine Sicherung', async () => {
  const { a, b } = await pair()
  setze(a, 11, FRUEH)
  setze(b, 22, SPAET)
  await ok(b)
  const set = a.ablage.set.bind(a.ablage)
  a.ablage.set = (k, v) => {
    set(k, v)
    a.speicher.removeItem('kydon.auth')
    return a.ablage
  }
  expect((await a.syncHealth(key)).ok).toBe(false)
  expect(inDerAblage(a)).not.toContain('ferritin')
  expect(JSON.parse(a.speicher.getItem('kydon.unsent.v1') ?? '[]')).toEqual([])
})
