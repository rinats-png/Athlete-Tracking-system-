import { expect, test } from '@playwright/test'
import { personAbsent } from '../src/domain/activeWorkout'
import { birthsOf, joinBirths, samePerson } from '../src/domain/birth'
import { changeHealth, grantConsent, withdrawConsent } from '../src/domain/health'
import { separatePersons } from '../src/domain/restore'
import { mergeDocuments } from '../src/domain/syncMerge'
import { deriveKey, newSalt } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredLabEntry } from '../src/lib/store/localStore'
import { CURRENT_SCHEMA_VERSION, emptyData, parseStoredData } from '../src/lib/store/schema'
import { TRAINER, USER, workout } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { aufServer } from './zusageHilfen'

/** Eine Person behält alle Anlagezeitpunkte ihrer Geräte (TW-f bis TW-h, `src/domain/birth.ts`). Erfundene Daten. */
const FRUEH = '2026-10-05T09:00:00.000Z', MITTE = '2026-11-01T09:00:00.000Z', SPAET = '2026-12-01T10:00:00.000Z'
const now = () => new Date().toISOString()
const pause = () => new Promise((r) => setTimeout(r, 5))

test('Zusammenführen behält jeden Zeitpunkt, in jeder Reihenfolge gleich', () => {
  const [a, b, c] = [SPAET, FRUEH, MITTE].map((createdAt) => person('athlete-1', 'Ada', { createdAt }))
  const eins = mergeDocuments(mergeDocuments(a, b, undefined).server, c, undefined)
  const zwei = mergeDocuments(c, mergeDocuments(b, a, undefined).local, undefined)
  for (const x of [eins.local, eins.server, zwei.local, zwei.server]) expect([x.createdAt, x.origins]).toEqual([FRUEH, [MITTE, SPAET]])
  expect(joinBirths(a, [SPAET])).toEqual({ createdAt: SPAET })
  expect([samePerson(eins.local, birthsOf(a)), samePerson(a, birthsOf(eins.local)), samePerson(a, birthsOf(b))]).toEqual([true, true, false])
})

test('Ein Bestand aus Version 53 bleibt, wie er war; ein unlesbarer Zeitpunkt kostet nur sich selbst', () => {
  const alt = { ...emptyData(), athletes: [person('athlete-1', 'Ada', { createdAt: SPAET, workouts: [workout('w', 'Lauf')] })], version: 53 }
  const neu = parseStoredData(structuredClone(alt))
  expect(neu.report.migratedFrom).toBe(53)
  expect(neu.report.rejected).toEqual([])
  expect(neu.data).toEqual({ ...alt, version: CURRENT_SCHEMA_VERSION })
  const kaputt = parseStoredData({ ...alt, version: CURRENT_SCHEMA_VERSION, athletes: [{ ...alt.athletes[0], origins: [MITTE, 'nie'] }] })
  expect(kaputt.data!.athletes[0]).toEqual({ ...alt.athletes[0], origins: [MITTE] })
})

test('Eine Sicherung von vor dem Zusammenführen gehört derselben Person, eine fremde nicht', () => {
  const hier = storeOf(person('athlete-1', 'Ada', { createdAt: FRUEH, origins: [SPAET], workouts: [workout('w', 'Lauf')] }))
  const kennung = (createdAt: string) => separatePersons(hier, storeOf(person('athlete-1', 'Ada', { createdAt })), () => 'neu').athletes[0].id
  expect([kennung(SPAET), kennung(FRUEH), kennung(MITTE)]).toEqual(['athlete-1', 'athlete-1', 'neu'])
})

for (const handyKannteKonto of [true, false])
  test(`Mitgenommen vom Handy, das Konto ${handyKannteKonto ? 'kannte schon den Rechner' : 'erfährt erst danach vom Rechner'}: Der Widerruf auf dem Rechner räumt den Befund`, async () => {
    const key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))!
    const lab: StoredLabEntry = { id: 'adas', day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: now(), updatedAt: now() } as StoredLabEntry
    const tut = (g: Geraet, id: string, fn: (h: StoredAthlete['health']) => StoredAthlete['health']) => {
      const vorher = g.athlete(id)!.health
      g.edit(id, (x) => ({ health: changeHealth(x.health, fn, now()) }))
      g.k.nebenwege.noteHealthChange(id, vorher, g.athlete(id)!.health)
    }
    const neu = async (a: StoredAthlete, user = USER) => {
      const g = await Geraet.neu(server, storeOf(a), user)
      g.k.openTabFor(user); g.k.claimStore(user)
      return g
    }
    const lauf = async (g: Geraet) => { for (let i = 0; i < 3; i++) await g.sync(); await g.syncHealth(key); await pause() }
    const server = new KernServer()
    await lauf(await neu(person('athlete-1', 'Trainerin', { createdAt: MITTE }), TRAINER))
    const rechner = await neu(person('athlete-1', 'Ada', { createdAt: FRUEH, workouts: [workout('w-r', 'Rad')] }))
    if (handyKannteKonto) await lauf(rechner)
    // Das Handy gleicht zum ersten Mal ab, als es schon im Team ist: Ins eigene Konto schickt es nichts.
    const handy = await neu(person('athlete-1', 'Ada', { createdAt: SPAET, workouts: [workout('w-h', 'Lauf')] }))
    tut(handy, 'athlete-1', (h) => ({ ...grantConsent(h, 'lab', now()), labs: [lab] }))
    handy.speicher.setItem('kydon.team.carry', 'carry'); server.pools[USER] = TRAINER
    await lauf(handy)
    for (const g of [rechner, handy, rechner]) await lauf(g)
    const ada = rechner.data.athletes.filter((a) => a.name === 'Ada')
    expect(ada.map((a) => [birthsOf(a), a.health.labs.map((l) => l.id)])).toEqual([[[FRUEH, SPAET], ['adas']]])
    tut(rechner, ada[0].id, (h) => withdrawConsent(h, 'lab', now()))
    for (const g of [rechner, handy, rechner]) await lauf(g)
    expect(await aufServer(server, key, 'adas')).toBe(false)
    expect(handy.data.athletes.filter((a) => a.name === 'Ada').map((a) => a.health.labs)).toEqual([[]])
  })

test('Nach dem Zusammenführen zweier Geräte findet eine laufende Einheit ihre Person weiter', () => {
  const ada = mergeDocuments(person('athlete-1', 'Ada', { createdAt: SPAET }), person('athlete-1', 'Ada', { createdAt: FRUEH }), undefined).local
  expect([SPAET, FRUEH, MITTE].map((at) => personAbsent({ athleteId: 'athlete-1', athleteCreatedAt: at }, [ada]))).toEqual([false, false, true])
})
