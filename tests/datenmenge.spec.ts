import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { runInsights, type InsightContext } from '../src/domain/insightEngine'
import type { StoredResult } from '../src/lib/store/localStore'

/** Vorschläge 153, 177, 190: Hinweise ohne «Belastbarkeit», Kennzahlen nennen nur die Datenmenge. */

const DATENMENGE = {
  de: ['Datenmenge: hoch', 'Datenmenge: mittel', 'Datenmenge: gering'],
  en: ['Amount of data: high', 'Amount of data: medium', 'Amount of data: low'],
  es: ['Cantidad de datos: alta', 'Cantidad de datos: media', 'Cantidad de datos: baja'],
  fr: ['Quantité de données : élevée', 'Quantité de données : moyenne', 'Quantité de données : faible'],
  nl: ['Hoeveelheid gegevens: groot', 'Hoeveelheid gegevens: gemiddeld', 'Hoeveelheid gegevens: klein'],
  sv: ['Datamängd: stor', 'Datamängd: medel', 'Datamängd: liten'],
  da: ['Datamængde: stor', 'Datamængde: middel', 'Datamængde: lille'],
  nb: ['Datamengde: stor', 'Datamengde: middels', 'Datamengde: liten'],
}

test('die Stufen einer Kennzahl heissen in allen Sprachen nach der Datenmenge', () => {
  for (const [sprache, [hoch, mittel, gering]] of Object.entries(DATENMENGE)) {
    const datei = new URL(`../src/i18n/${sprache}.extra.json`, import.meta.url)
    const { metric } = JSON.parse(readFileSync(datei, 'utf-8')) as { metric: { confidence: Record<string, string> } }
    expect.soft(metric.confidence, sprache).toEqual({ HIGH: hoch, MEDIUM: mittel, LOW: gering })
  }
})

test('ein Hinweis trägt keine Stufe zur Datenlage, und die Karte zeigt keine', () => {
  const at = (day: string, score: number) =>
    ({ id: day, testSlug: 'standing_broad_jump', performedAt: `${day}T10:00:00.000Z`, values: {}, metrics: {}, score, bodyWeightKg: 80, ageYears: 30, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null }) as unknown as StoredResult
  const ctx: InsightContext = {
    today: '2026-09-26', axes: [], results: [at('2026-08-01', 200), at('2026-09-23', 210)], assessments: [], profile: { sex: 'male', birthDate: '1995-01-01' },
    diary: [], workouts: [], decisions: [], observations: [], meals: [], nutrition: { pal: 1.55, weightRateBand: null }, can: () => true,
  }
  const { active } = runInsights(ctx, [])
  expect(active.length).toBeGreaterThan(0)
  for (const insight of active) expect.soft(Object.keys(insight), insight.ruleId).not.toContain('confidenceLabel')
  const karte = readFileSync(new URL('../src/features/insights/InsightCard.tsx', import.meta.url), 'utf-8')
  expect(karte).not.toContain('metric.confidence')
})
