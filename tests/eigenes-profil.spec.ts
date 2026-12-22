import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { isOwnProfile, teamRoster } from '../src/domain/athleteName'
import { isOwnId, movedLocally, ownIdFrom, renameAthletes, separationStep, spaceOf } from '../src/domain/ownProfile'
import { separatePersons } from '../src/domain/restore'
import { exportAthlete, importAthlete } from '../src/lib/store/handover'
import { emptyData } from '../src/lib/store/localStore'
import { emptyAthlete } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'

/** Eigenes Profil getrennt vom Teambestand: Fachlogik und Migration (statisch). */

const OWN = 'own-11111111-2222-4333-8444-555555555555'
const GEBOREN = '2026-01-02T03:04:05.000Z'
const person = (id: string, zusatz: Partial<StoredAthlete> = {}): StoredAthlete => ({ ...emptyAthlete(id), createdAt: GEBOREN, ...zusatz }) as StoredAthlete
const mitMessung = (id: string, zusatz: Partial<StoredAthlete> = {}) => person(id, { results: [{ id: 'r', performedAt: GEBOREN } as never], ...zusatz })
const bestand = (athletes: StoredAthlete[]): StoredData => ({ ...emptyData(), athletes, activeAthleteId: athletes[0].id }) as StoredData

test.describe('Kennung', () => {
  test('nur own-<uuid> gilt', () => {
    expect(isOwnId(OWN)).toBe(true)
    expect(ownIdFrom('11111111-2222-4333-8444-555555555555'.toUpperCase())).toBe(OWN)
    for (const id of ['own-1', 'athlete-1', `${OWN}x`, `x${OWN}`, OWN.slice(4), 'own-']) expect(isOwnId(id), id).toBe(false)
    expect(() => ownIdFrom('kaputt')).toThrow()
    expect([spaceOf(OWN), spaceOf('athlete-1')]).toEqual(['own', 'pool'])
  })
  test('ein abgetrenntes Profil bleibt das eigene, auch mit Namen', () => {
    expect(isOwnProfile(person(OWN, { name: 'Ich', isSelf: false }))).toBe(true)
    expect(teamRoster([person(OWN, { name: 'Ich' }), person('b', { name: 'Betreut' })]).map((a) => a.id)).toEqual(['b'])
  })
})

test('Umbenennen nimmt alle Verweise mit und lässt andere stehen', () => {
  const tag = { id: 't', athleteIds: ['athlete-1', 'b'], absentIds: ['athlete-1'], skipped: [{ athleteId: 'athlete-1' }, { athleteId: 'b' }] }
  const davor = { ...bestand([person('athlete-1'), person('b')]), testDays: [tag] } as unknown as StoredData
  const danach = renameAthletes(davor, new Map([['athlete-1', OWN]]))
  expect(danach.activeAthleteId).toBe(OWN)
  expect(danach.athletes.map((a) => a.id)).toEqual([OWN, 'b'])
  expect(danach.testDays[0]).toMatchObject({ athleteIds: [OWN, 'b'], absentIds: [OWN], skipped: [{ athleteId: OWN }, { athleteId: 'b' }] })
  expect(davor.athletes[0].id).toBe('athlete-1')
})

test.describe('Übergang', () => {
  test('wird immer gefragt, auch bei genau einem Vorschlag', () => {
    const athletes = [mitMessung('athlete-1'), mitMessung('b', { name: 'Betreut' })]
    expect(separationStep({ athletes, ownPool: true, needed: true })).toEqual({ kind: 'ask', suggested: ['athlete-1'], others: ['b'] })
  })
  test('auch wer nur Training oder Körperwerte hat, wird gefragt', () => {
    for (const nur of [{ workouts: [{ id: 'w' }] }, { biometrics: [{ measuredOn: '2026-01-01' }] }, { meals: [{ id: 'm' }] }]) {
      expect(separationStep({ athletes: [person('athlete-1', nur as never)], ownPool: true, needed: true }).kind, Object.keys(nur)[0]).toBe('ask')
    }
    expect(separationStep({ athletes: [person('athlete-1')], ownPool: true, needed: true })).toEqual({ kind: 'startEmpty' })
  })
  test('ein benanntes eigenes Profil steht unter den Vorschlägen', () => {
    expect(separationStep({ athletes: [mitMessung('athlete-1', { name: 'Ich' })], ownPool: true, needed: true })).toMatchObject({ suggested: ['athlete-1'] })
  })
  test('im fremden Teambestand wird nie etwas übernommen', () => {
    expect(separationStep({ athletes: [mitMessung('athlete-1')], ownPool: false, needed: true })).toEqual({ kind: 'startEmpty' })
  })
  test('nichts zu tun: nicht nötig, oder schon getrennt', () => {
    expect(separationStep({ athletes: [mitMessung('athlete-1')], ownPool: true, needed: false })).toEqual({ kind: 'none' })
    expect(separationStep({ athletes: [mitMessung('athlete-1'), person(OWN)], ownPool: true, needed: true })).toEqual({ kind: 'none' })
  })
  test('zweites Gerät: still nur bei derselben Person im eigenen Bestand', () => {
    const moved = [{ athleteId: 'athlete-1', createdAt: GEBOREN, movedTo: OWN }]
    expect([...movedLocally([person('athlete-1')], moved, true)]).toEqual([['athlete-1', OWN]])
    expect(movedLocally([person('athlete-1')], moved, false).size).toBe(0)
    expect(movedLocally([person('athlete-1', { createdAt: '2026-06-01T00:00:00.000Z' })], moved, true).size).toBe(0)
    expect(movedLocally([person('athlete-1'), person(OWN)], moved, true).size).toBe(0)
  })
})

test.describe('Dateien von anderen', () => {
  test('ein übergebenes eigenes Profil ist beim Trainer eine betreute Person', () => {
    for (const id of [OWN, 'athlete-1']) {
      const json = exportAthlete(bestand([mitMessung(id, { isSelf: true })]), id)
      const outcome = importAthlete(json!, bestand([person('trainer')]))
      expect(outcome.ok).toBe(true)
      const neu = outcome.data!.athletes.find((a) => a.id === outcome.athleteId)!
      expect(isOwnId(neu.id)).toBe(false)
      expect(isOwnProfile(neu), id).toBe(false)
    }
  })
  test('auch aus der Sicherung eines anderen Kontos', () => {
    const hier = bestand([mitMessung('athlete-1')])
    const dort = bestand([mitMessung(OWN, { isSelf: true }), mitMessung('b', { name: 'B' })])
    const out = separatePersons(hier, dort, () => 'neu')
    expect(out.athletes.map((a) => [a.id, a.isSelf])).toEqual([['neu', false], ['b', false]])
    expect(out.activeAthleteId).toBe('neu')
  })
})

test('Migration: persönliche Tabellen kennen den Teamzugriff nicht', () => {
  const text = readFileSync('supabase/migrations/20261222140000_personal_profile.sql', 'utf8').replace(/--.*$/gm, '')
  for (const t of ['personal_documents', 'personal_series', 'personal_sync_revisions', 'moved_profiles', 'sensitive_consent_scopes']) {
    expect(text).toMatch(new RegExp(`alter table public\\.${t}\\s+enable row level security`))
  }
  const regeln = [...text.matchAll(/create policy[\s\S]*?;/g)].map((m) => m[0])
  expect(regeln).toHaveLength(7)
  for (const r of regeln) expect(r).not.toContain('can_use_pool')
  // Drei Stellen: der Umzugsvermerk ohne die neue Kennung, und die beiden Wächter
  // am Teambestand, die Fremden nichts verraten dürfen.
  expect(text.match(/can_use_pool/g)).toHaveLength(3)
  expect(text).not.toMatch(/insert into public\.entitlements|grant[^;]*delete/i)
})
