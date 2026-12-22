import { expect, test } from '@playwright/test'
import { buildDemoData } from '../src/data/demoSeed'
import { ownIdFrom, renameAthletes } from '../src/domain/ownProfile'
import { CURRENT_SCHEMA_VERSION, emptyData, parseStoredData } from '../src/lib/store/schema'

/**
 * Fassung 52: das eigene Profil darf `own-…` heissen. Die Form ändert sich
 * nicht — geprüft wird, dass von jedem älteren Stand nichts verloren geht,
 * nichts still umbenannt wird und eine ältere App den Bestand als neuer erkennt.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const deep = (v: unknown): any => JSON.parse(JSON.stringify(v))
const OWN = ownIdFrom('0b6f3a52-6a0e-4a53-9a77-0c8b5d2f1e64')
const inhalt = (d: { athletes: { id: string }[] }) => d.athletes.map((a) => ({ ...deep(a), deletions: undefined, isSelf: undefined }))

test.describe('Schema 52', () => {
  test('51 → 52: alles bleibt Feld für Feld, niemand wird umbenannt', () => {
    const vorher = deep(buildDemoData())
    vorher.version = 51
    vorher.athletes[0].deletions = [{ area: 'results', id: 'weg', at: '2026-12-01T08:00:00.000Z', n: 2, gone: true }]
    vorher.deletions = [{ area: 'person', id: 'alt', at: '2026-12-01T08:00:00.000Z', n: 1, gone: true }]
    const { data, report } = parseStoredData(vorher)
    expect(CURRENT_SCHEMA_VERSION).toBeGreaterThanOrEqual(52)
    expect(report.rejected).toEqual([])
    expect(deep({ ...data, version: 51 })).toEqual(vorher)
  })

  for (const version of [40, 45, 48, 49, 50])
    test(`von ${version}: Messungen, Tagebuch und Trainings bleiben vollständig`, () => {
      const vorher = deep(buildDemoData())
      vorher.version = version
      delete vorher.deletions
      for (const a of vorher.athletes) delete a.deletions
      const { data, report } = parseStoredData(vorher)
      expect(report.rejected).toEqual([])
      const zahl = (d: { athletes: { id: string; results: unknown[]; diary: unknown[]; workouts: unknown[]; biometrics: unknown[] }[] }) =>
        d.athletes.map((a) => [a.id, a.results.length, a.diary.length, a.workouts.length, a.biometrics.length])
      expect(zahl(data!)).toEqual(zahl(vorher))
    })

  test('ein Bestand mit eigenem Profil übersteht Speichern und Laden', () => {
    const vorher = renameAthletes(emptyData(), new Map([['athlete-1', OWN]]))
    const { data, report } = parseStoredData(deep(vorher))
    expect(report.rejected).toEqual([])
    expect(data!.activeAthleteId).toBe(OWN)
    expect(inhalt(data!)).toEqual(inhalt(vorher))
  })

  test('eine neuere Fassung bleibt unangetastet: so sieht eine ältere App den Bestand 52', () => {
    const { data, report } = parseStoredData({ ...deep(emptyData()), version: CURRENT_SCHEMA_VERSION + 1 })
    expect(data).toBeNull()
    expect(report.fromNewerVersion).toBe(true)
  })
})
