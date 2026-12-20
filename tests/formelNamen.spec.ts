import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { FORMULA_REGISTRY } from '../src/domain/formulaRegistry'

/**
 * R7: Profil («Vorläufige Festlegungen») und Bericht zeigen jede Formel mit
 * `t(\`metrics.${metricKey}\`)`. Fehlt der Name, steht der rohe Schlüssel in
 * der Oberfläche (gefunden bei 200 % Text auf /profil). Jede Formel braucht
 * ihren Namen in allen 8 Sprachen.
 */
const SPRACHEN = ['de', 'en', 'fr', 'es', 'nl', 'da', 'sv', 'nb'] as const

test('jede Formel hat ihren Namen in allen Sprachen', () => {
  for (const l of SPRACHEN) {
    const namen: Record<string, string> = {}
    for (const f of [`${l}.json`, `${l}.extra.json`]) {
      const d = JSON.parse(readFileSync(new URL(`../src/i18n/${f}`, import.meta.url), 'utf8'))
      Object.assign(namen, d.metrics ?? {})
    }
    const fehlend = FORMULA_REGISTRY.map((f) => f.metricKey).filter((k) => !namen[k])
    expect(fehlend, `${l}: metrics.* fehlt`).toEqual([])
  }
})
