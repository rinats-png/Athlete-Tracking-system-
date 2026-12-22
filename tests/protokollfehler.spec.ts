import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { LIBRARY_PROCEDURES } from '../src/data/testProcedureLibrary'

/**
 * Bestätigte Fehler in Anleitungen, die Messwerte verschieben. Reine Fachlogik
 * (KYDON_NO_SERVER=1 reicht). Geprüft wird jede Sprache: eine fehlende
 * Übersetzung liesse die alte Anleitung unbemerkt stehen.
 */
const SPRACHEN = ['da', 'es', 'fr', 'nb', 'nl', 'sv']
const inhalt = (sprache: string) => JSON.parse(readFileSync(`src/i18n/content/${sprache}.json`, 'utf8'))
const anleitung = (slug: string) => TEST_CATALOG.find((t) => t.slug === slug)!.instructions
const schritte = (slug: string) => LIBRARY_PROCEDURES[slug].steps!
const uebersetzt = (en: string) => {
  for (const s of SPRACHEN) expect(inhalt(s)[en], `${s}: ${en.slice(0, 50)}`).toBeTruthy()
}

test('Sprint-Drag-Carry: Nachstellschritt ohne Kreuzen, Start in Bauchlage, Umkehr mit Fuss und Hand', () => {
  const text = anleitung('sprint_drag_carry')
  expect(text.de).toContain('ohne die Füsse zu kreuzen')
  expect(text.de).not.toMatch(/überkreuz/i)
  uebersetzt(text.en)
  // Regel je Teilstrecke nach army.mil/aft: beim Schlitten und beim Tragen gilt eine andere.
  const [start, schlitten, seitlich, tragen, ende] = schritte('sprint_drag_carry')
  expect(start.de).toMatch(/Bauchlage.*Fuss und Hand/)
  expect(schlitten.de).toContain('der ganze Schlitten')
  expect(seitlich.de).toMatch(/ohne die Füsse zu kreuzen.*Fuss und Hand.*dieselbe Richtung/)
  expect(tragen.de).toContain('mit einem Fuss')
  expect(tragen.de).not.toContain('Hand')
  expect(ende.de).toContain('Fuss und Hand')
  for (const s of [start, schlitten, seitlich, tragen, ende]) uebersetzt(s.en)
})

test('100 m Rücken, Brust, Schmetterling: drei Wenden auf der Kurzbahn, eine auf der Langbahn', () => {
  for (const slug of ['swim_100m_backstroke', 'swim_100m_breaststroke', 'swim_100m_butterfly']) {
    const t = TEST_CATALOG.find((x) => x.slug === slug)!
    const de = JSON.stringify([t.summary.de, t.instructions.de])
    expect(de, slug).not.toContain('doppelt so viele Wenden')
    expect(de, slug).toMatch(/drei Wenden|3 Wenden/)
    uebersetzt(t.instructions.en)
  }
})

test('Fliegende 20 m: Durchschnittstempo als Näherung, Anlauf festhalten', () => {
  const t = TEST_CATALOG.find((x) => x.slug === 'flying_sprint_20m')!
  expect(t.summary.de).toMatch(/Durchschnittstempo.*Näherung/)
  expect(t.instructions.de).toContain('Anlauflänge festhalten')
  uebersetzt(t.summary.en)
  uebersetzt(t.instructions.en)
})

test('3RM-Kreuzheben nach AFT nennt die Versuchsgrenze, der Beep-Test die gewertete Stufe', () => {
  const letzter = schritte('deadlift_3rm_aft').at(-1)!
  expect(letzter.de).toContain('Höchstens zwei Wertungsversuche')
  const { scoring } = LIBRARY_PROCEDURES.beep_test_20m
  expect(scoring!.de).toContain('zuletzt ganz gelaufene Stufe')
  uebersetzt(letzter.en)
  uebersetzt(scoring!.en)
})
