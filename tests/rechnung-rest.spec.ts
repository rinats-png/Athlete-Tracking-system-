import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { intraSessionBand } from '../src/domain/fueling'
import { soundsHard, soundsLikeQuality } from '../src/domain/runMetrics'
import { criticalSpeed } from '../src/domain/sportModule'
import type { StoredResult } from '../src/lib/store/localStore'

test('über 150 Minuten: bis 90 g je Stunde, keine Untergrenze 60', () => {
  expect(intraSessionBand(180)).toEqual({ kind: 'range', lo: 30, hi: 90 })
  for (const lang of ['de', 'en', 'da', 'es', 'fr', 'nb', 'nl', 'sv']) {
    expect(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8').match(/"g60_90": ".*"/)![0], lang).not.toContain('60–90')
  }
})

test('harte Läufe werden in allen acht Sprachen am Namen erkannt', () => {
  for (const name of ['Intervall 1000', 'Intervals', 'Series en umbral', 'Séance au seuil', 'Fractionné court', 'Drempelloop', 'Tærskelløb', 'Terskeløkt', 'Tröskelpass', 'Intervalos', 'Tempoløp']) {
    expect([soundsHard(name), soundsLikeQuality(name)], name).toEqual([true, true])
  }
  for (const name of ['Morgenlauf', 'Easy run', 'Footing tranquille', 'Rodaje suave', 'Rustig rondje', 'Rolig tur', 'Lugn runda']) expect(soundsHard(name), name).toBe(false)
})

test('kritische Geschwindigkeit nur aus Läufen zwischen 2 und 15 Minuten', () => {
  const run = (testSlug: string, seconds: number) => ({ testSlug, values: { durationSeconds: seconds }, performedAt: '2026-10-01T10:00:00.000Z' }) as unknown as StoredResult
  expect(criticalSpeed([run('run_1_5_mile', 540), run('run_5k', 1200)])).toBeNull()
  expect(criticalSpeed([run('run_1_5_mile', 540), run('run_2_mile', 780)])).not.toBeNull()
})
