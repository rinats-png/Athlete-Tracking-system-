import { expect, test } from '@playwright/test'
import { TEST_CATALOG, getTest } from '../src/data/testCatalog'
import { procedureFor } from '../src/data/testProcedure'
import da from '../src/i18n/content/da.json' with { type: 'json' }

/**
 * Anleitungen, die einander widersprechen (`docs/sprint/PROTOKOLL-WIDERSPRUECHE.md`).
 *
 * Geprüft wird, was beim Messen auf dem Bildschirm steht: die zusammengeführte
 * Vorschrift aus `procedureFor` neben den Feldern des Katalogs. Reine Daten,
 * ohne Browser.
 */

/** Alles, was die Vorschrift zu einem Test auf Deutsch sagt. */
function text(slug: string): string {
  const out: string[] = []
  const walk = (node: unknown): void => {
    if (!node || typeof node !== 'object') return
    const o = node as Record<string, unknown>
    if (typeof o.de === 'string') out.push(o.de)
    else Object.values(o).forEach(walk)
  }
  walk(procedureFor(getTest(slug)!).procedure)
  return out.join('\n')
}

const WORDS: Record<string, number> = { ein: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6 }

test('genannte Versuchszahl übersteigt nicht die des Katalogs', () => {
  const wrong: string[] = []
  for (const t of TEST_CATALOG) {
    const planned = t.protocol.attempts
    if (planned == null) continue
    const attempts = procedureFor(t).procedure.attempts?.de ?? ''
    // «höchstens sechs … Versuche», «Zwei bis drei Versuche»
    const match = attempts.match(/(ein|zwei|drei|vier|fünf|sechs)(?: bis (ein|zwei|drei|vier|fünf|sechs))?(?: gültige| schwere)? (?:Versuche|Einzelversuche)/i)
    if (!match) continue
    const highest = WORDS[(match[2] ?? match[1]).toLowerCase()]
    // Bei einer Spanne («drei bis fünf») muss die Obergrenze zum Katalog passen.
    if (highest !== planned) wrong.push(`${t.slug}: Katalog ${planned}, Text ${highest}`)
  }
  expect(wrong).toEqual([])
})

test('«ein Versuch auf Zeit» steht nur dort, wo eine kürzere Zeit besser ist', () => {
  const wrong = TEST_CATALOG.filter(
    (t) => text(t.slug).includes('Ein Versuch auf Zeit') && !(t.primaryMetric === 'durationSeconds' && t.direction === 'lower_is_better'),
  )
  expect(wrong.map((t) => t.slug)).toEqual([])
})

test('Anleitungen mit eigenen Serien und Pausen widerspricht kein allgemeiner Satz', () => {
  for (const slug of ['fatigue_circuit_4x30s', 'repeated_sprint_bike', 'opener_simulation', 'dips_max_reps', 'inverted_row_max_reps']) {
    expect(text(slug), slug).not.toContain('Gewertet wird der beste')
  }
  for (const slug of ['vt1_talk_test', 'lactate_step_test']) expect(text(slug), slug).not.toContain('bis zur Ausbelastung')
  for (const slug of ['ruffier_dickson_test', 'hr_drift_test', 'submax_efficiency_bike', 'hr_recovery_60s']) {
    expect(text(slug), slug).not.toContain('bis die Zielintensität')
  }
})

test('Vertikalsprung mit Reichhöhe beschreibt weder CMJ noch Sprungplatte als Pflicht', () => {
  expect(text('vertical_jump_reach')).not.toMatch(/CMJ|Kraftplatte|Perzentil/)
  expect(text('vertical_jump_reach')).toContain('Standreichhöhe')
  expect(getTest('vertical_jump_reach')!.equipmentIds).toEqual([['tape_measure', 'jump_mat']])
})

test('Handberührung beim 5-10-5 wird nicht durch «umlaufen» aufgeweicht', () => {
  expect(text('shuttle_5_10_5')).toContain('mit der Hand berührt')
  expect(text('shuttle_5_10_5')).not.toContain('umlaufen')
})

test('keine Verweise auf Normen, Punkte oder Töne, die die App nicht hat', () => {
  const wrong = TEST_CATALOG.filter((t) => /Perzentile verwenden|Punktzahl|App-Audio|in Quelle/.test(text(t.slug)))
  expect(wrong.map((t) => t.slug)).toEqual([])
})

test('jeder Satz einer Vorschrift hat eine Übersetzung, auch die allgemeinen', () => {
  const table = da as Record<string, string>
  const missing = new Set<string>()
  for (const t of TEST_CATALOG) {
    const walk = (node: unknown): void => {
      if (!node || typeof node !== 'object') return
      const o = node as Record<string, unknown>
      if (typeof o.en !== 'string') return void Object.values(o).forEach(walk)
      // Zusammengesetzte Sätze (Protokoll v1.0) sind in zwei Teilen übersetzt.
      if (!table[o.en] && !isJoined(o.en, table)) missing.add(`${t.slug}: ${o.en}`)
    }
    walk(procedureFor(t).procedure)
  }
  expect([...missing]).toEqual([])
})

/** Lässt sich der Text an einer Satzgrenze in zwei übersetzte Teile trennen? */
function isJoined(en: string, table: Record<string, string>): boolean {
  for (let i = en.indexOf('. '); i !== -1; i = en.indexOf('. ', i + 1)) {
    if (table[en.slice(0, i + 1)] && table[en.slice(i + 2)]) return true
  }
  return false
}
