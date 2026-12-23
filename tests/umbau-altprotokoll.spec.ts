import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'
import { baselineComparisons, compareAssessments } from '../src/domain/analytics'
import { changeReport, comparableResults } from '../src/domain/change'
import { personalBests } from '../src/domain/historyQuery'
import { comparableByProtocol, isOutdatedProtocol, revisedVersionOf } from '../src/domain/protocolRevision'
import { selectForResult } from '../src/domain/referenceSelection'
import type { StoredResult } from '../src/lib/store/localStore'
import { protocolInfoSchema } from '../src/lib/store/schema'
import { mitSjftKlassen } from './referenceFixture'

/**
 * Messungen nach der früheren Anleitung (SJFT 12 m, SWFT 30 s Pause,
 * Anzuggriff gestreckt): erhalten, gekennzeichnet, nie mit neuen gemischt.
 */

const make = (id: string, testSlug: string, day: string, score: number, version: string | null, assessmentId: string | null = null): StoredResult =>
  ({
    id,
    testSlug,
    performedAt: `${day}T12:00:00.000Z`,
    values: { durationSeconds: score },
    metrics: {},
    score,
    protocol: protocolInfoSchema.parse({ version }),
    context: { equipment: '' },
    sex: 'male',
    ageYears: 25,
    assessmentId,
  }) as unknown as StoredResult

const old1 = make('a', 'gi_grip_hang', '2026-01-10', 90, null, 'x')
const old2 = make('b', 'gi_grip_hang', '2026-03-10', 95, null)
const new1 = make('c', 'gi_grip_hang', '2027-01-10', 40, '1.1', 'y')
const new2 = make('d', 'gi_grip_hang', '2027-03-10', 44, '1.1')
const all = [new2, new1, old2, old1]
const JUDO = { sex: 'male' as const, birthDate: '2001-01-01', disciplineIds: ['judo'] }

test('nur die drei berichtigten Tests kennen eine alte Anleitung', () => {
  for (const slug of ['gi_grip_hang', 'special_judo_fitness_test', 'special_wrestling_fitness_test']) expect(revisedVersionOf(slug)).toBe('1.1')
  expect(isOutdatedProtocol(old1)).toBe(true)
  expect(isOutdatedProtocol(new1)).toBe(false)
  expect(isOutdatedProtocol(make('e', 'back_squat_1rm', '2026-01-01', 100, null))).toBe(false)
})

test('Verlauf, Vergleich und Bestleistung mischen alt und neu nicht', () => {
  expect(comparableResults(all, 'gi_grip_hang').map((r) => r.id)).toEqual(['c', 'd'])
  // Die erste neue Messung hat keinen Vorgänger — nicht «55 % schlechter».
  expect(changeReport(all, new1).verdict).toBe('first')
  expect(changeReport(all, new2).previous?.id).toBe('c')
  // Alt mit alt bleibt möglich.
  expect(changeReport(all, old2).previous?.id).toBe('a')
  expect(personalBests(all)[0].result.id).toBe('d')
  expect(baselineComparisons(all)[0].baseline.id).toBe('c')
  const [row] = compareAssessments({ results: all } as never, 'x', 'y')
  expect(row.otherProtocol).toBe(true)
  expect(row.changePercent).toBeNull()
  // Nichts wird entfernt, und ohne neue Messung bleibt die alte Reihe.
  expect(all).toHaveLength(4)
  expect(comparableByProtocol([old1, old2])).toHaveLength(2)
})

test('keine Referenz für Messungen nach der früheren Anleitung', () => {
  expect(selectForResult(old1, JUDO)).toMatchObject({ primary: null, percentile: null, gap: 'old_protocol' })
  expect(selectForResult(new1, JUDO).gap).not.toBe('old_protocol')
  // Der Bestand vergleicht den SJFT nicht mehr (zu wenige belegte Personen); mit den archivierten Klassen zählt die Fassung der Anleitung.
  const sjft = (version: string | null) => ({ ...make('s', 'special_judo_fitness_test', '2027-01-10', 12, version), metrics: { sjft_index: 12 } })
  expect(selectForResult(sjft('1.1'), JUDO).all).toEqual([])
  const zurueck = mitSjftKlassen()
  try {
    expect(selectForResult(sjft('1.1'), JUDO).all.length).toBeGreaterThan(0)
    expect(selectForResult(sjft(null), JUDO)).toMatchObject({ primary: null, gap: 'old_protocol' })
  } finally {
    zurueck()
  }
})

test('Oberfläche: Hinweis am alten Ergebnis, neue Eingabe trägt die Version', async ({ page }) => {
  await openGuest(page)
  await page.goto('/tests/gi_grip_hang')
  // Haltezeit in Minuten und Sekunden.
  await page.getByRole('spinbutton', { name: 'Zeit' }).fill('0')
  await page.getByRole('spinbutton', { name: 'sek' }).fill('41')
  await page.getByRole('checkbox', { name: /Leistungsgrenze/ }).check()
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await page.waitForURL(/\/ergebnis\//)
  await expect(page.getByTestId('protocol-outdated')).toHaveCount(0)
  const id = page.url().split('/').pop()!
  const changed = await page.evaluate((resultId) => {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)!
      const raw = localStorage.getItem(key)!
      if (!raw.includes(resultId) || !raw.includes('"version":"1.1"')) continue
      localStorage.setItem(key, raw.replace('"version":"1.1"', '"version":null'))
      return true
    }
    return false
  }, id)
  expect(changed).toBe(true)
  await page.reload()
  await expect(page.getByTestId('protocol-outdated')).toBeVisible()
})
