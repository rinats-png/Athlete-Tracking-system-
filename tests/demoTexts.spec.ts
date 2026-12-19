import { expect, test } from '@playwright/test'
import { buildDemoData, repairDemoTexts } from '../src/data/demoSeed'

/**
 * R7: Demodaten in echter Schreibweise. Neu erzeugte Demobestände enthalten
 * keine Ersatzschreibweise (ae/oe/ue für Umlaute), und ein früher befüllter
 * Bestand wird beim Öffnen nachgebessert — nur Demo-Einträge.
 */
const ERSATZ = /\b(Unterkoerper|Oberkoerper|spaeten|Naechten|zurueck)\b/

test('neuer Demobestand ohne Ersatzschreibweise', () => {
  expect(JSON.stringify(buildDemoData())).not.toMatch(ERSATZ)
})

test('alter Demobestand wird nachgebessert, eigene Einträge bleiben', () => {
  // Kopie: die Demo-Listen sind Modulkonstanten, ein Eingriff hier ginge in andere Fälle über.
  const data = structuredClone(buildDemoData())
  const a = data.athletes[0]
  a.workouts![0] = { ...a.workouts![0], title: 'Unterkoerper' }
  a.workouts![1] = { ...a.workouts![1], id: 'eigen-1', title: 'Unterkoerper' }
  a.decisions![0] = { ...a.decisions![0], expected: 'Schlaf zurueck in den Bereich der letzten vier Wochen.' }
  const fixed = repairDemoTexts(data).athletes[0]
  expect(fixed.workouts![0].title).toBe('Unterkörper')
  expect(fixed.workouts![1].title).toBe('Unterkoerper')
  expect(fixed.decisions![0].expected).toBe('Schlaf zurück in den Bereich der letzten vier Wochen.')
})

test('ohne alten Wortlaut bleibt der Bestand unverändert', () => {
  const data = buildDemoData()
  expect(repairDemoTexts(data)).toBe(data)
})
