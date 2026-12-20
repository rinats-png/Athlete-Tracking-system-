import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { PRUEF_DIST } from '../../playwright.config'

/**
 * R13.5: Die Benchmark-Laufzeit ist nur Entwicklung und steht nie im
 * Produktionsbau. Gesucht wird ihre Kennung und ihre Schnittstelle in jeder
 * Datei des geprüften Baus (`KYDON_DIST` bzw. `dist`).
 */
test('Der Produktionsbau enthält die Benchmark-Laufzeit nicht', () => {
  expect(existsSync(PRUEF_DIST), `Bau ${PRUEF_DIST} fehlt — scripts/pruefbau.sh <ordner> und KYDON_DIST setzen`).toBe(true)
  const treffer: string[] = []
  let dateien = 0
  const gehe = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = path.join(d, n)
      if (statSync(p).isDirectory()) gehe(p)
      else if (/\.(js|html|css|json|webmanifest|mjs)$/.test(n)) {
        dateien++
        const s = readFileSync(p, 'utf8')
        for (const k of ['KYDON_BENCHMARK_LAUFZEIT', '__kydonBenchmark', '__video/', 'motion-validation']) if (s.includes(k)) treffer.push(`${path.relative(PRUEF_DIST, p)}: ${k}`)
      }
    }
  }
  gehe(PRUEF_DIST)
  expect(dateien).toBeGreaterThan(5)
  expect(treffer).toEqual([])
})
