import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { TEST_CATALOG, getTest } from '../src/data/testCatalog'
import { localDay } from '../src/domain/diary'
import { checkEntry } from '../src/domain/flyingSplits'
import * as limits from '../src/domain/derivedLimits'
import * as assessment from '../src/domain/assessment'
import * as validation from '../src/domain/validation'
import { deriveMetrics, primaryValue } from '../src/lib/metrics/derive'
import { parseCsv, parseDay, previewImport } from '../src/lib/csvImport'
import { openGuest } from './helpers'

/** Drei Lücken: Import ohne Grenzen, Versuche nach einer Korrektur, doppelte Schlüssel in Sprachdateien. Fiktive Werte. */

const read = (csv: string, slug: string) => previewImport(parseCsv(csv)!, [{ kind: 'date' }, { kind: 'test', slug }])

test.describe('Tabellenimport: dieselben Grenzen wie das Formular', () => {
  test('99 s und −3 s über 20 m kommen nicht in den Bestand und werden benannt', () => {
    const preview = read('Datum;Sprint\n05.01.2026;3,1\n06.01.2026;99\n07.01.2026;-3', 'sprint_20m')
    expect(preview.rows.map((r) => r.value)).toEqual([3.1])
    expect(preview.outside.map((r) => [r.day, r.value])).toEqual([['2026-01-06', 99], ['2026-01-07', -3]])
    expect(preview.skipped).toEqual([])
  })

  test('das Langformat des eigenen Exports hat dieselben Grenzen', () => {
    const preview = previewImport(parseCsv('performed_on,test_slug,primary_value\n2026-01-05,sprint_20m,3.1\n2026-01-06,sprint_20m,99')!, [
      { kind: 'date' }, { kind: 'testColumn' }, { kind: 'value' },
    ])
    expect([preview.rows.length, preview.outside.length]).toEqual([1, 1])
  })

  test('TAAA: ein alter Punktwert bleibt Punkte und wird nie als Tritte gelesen', () => {
    const long = (metric: string, value: number) =>
      previewImport(parseCsv(`performed_on,test_slug,primary_metric,primary_value\n2026-01-05,taaa_test,${metric},${value}`)!, [
        { kind: 'date' }, { kind: 'testColumn' }, { kind: 'ignore' }, { kind: 'value' },
      ])
    expect(long('taaaScore', 450).rows.map((r) => [r.metric, r.value])).toEqual([['taaaScore', 450]])
    expect(long('taaaScore', 40).rows[0].metric).toBe('taaaScore')
    expect(long('taaa_kicks_mean', 40).rows[0].metric).toBeUndefined()
    expect(long('taaa_kicks_mean', 450).rows).toEqual([])
    // Ohne Angabe der Kennzahl (breite Tabelle, Langformat ohne Spalte) wird nichts geraten.
    for (const preview of [read('Datum;TAAA\n05.01.2026;40', 'taaa_test'), long('', 40), long('unbekannt', 40)]) expect([preview.rows.length, preview.unclear.map((r) => r.value)]).toEqual([0, [40]])
  })

  test('ein Tag in der Zukunft oder einer, den es nicht gibt', () => {
    expect(read('Datum;Sprint\n05.01.2999;3,1', 'sprint_20m')).toMatchObject({ rows: [], outside: [{ day: '2999-01-05' }] })
    for (const day of ['2026-13-45', '30.02.2026', '2026-02-30']) expect(parseDay(day), day).toBeNull()
    expect(parseDay('29.02.2024')).toBe('2024-02-29')
    expect(read(`Datum;Sprint\n${localDay()};3,1`, 'sprint_20m').rows, 'heute zählt').toHaveLength(1)
  })

  test('jeder Test: am Rand seiner Eingabefelder nimmt der Import an, was das Formular speichert', () => {
    let checked = 0
    const refused: string[] = []
    for (const t of TEST_CATALOG) {
      const fields = t.fields.filter((f) => f.type !== 'choice')
      for (let n = 0; n < 400; n++) {
        const values: Record<string, number> = {}
        fields.forEach((f, i) => {
          const high = n === 0 ? false : n === 1 ? true : ((n * 2654435761) >>> (i % 24)) % 2 === 0
          const v = high ? f.max : f.min
          if (v != null) values[f.key] = v
        })
        const entry = checkEntry(t, values, { equipment: 'x' })
        if (validation.hasErrors(entry.issues)) continue
        const score = primaryValue(t, entry.values, deriveMetrics(t, entry.values, { bodyWeightKg: [20, 80, 400][n % 3], ageYears: 30, sex: 'male' }))
        if (score == null) continue
        checked++
        if (!limits.resultValueAllowed(t, score)) refused.push(`${t.slug}: ${score} aus ${JSON.stringify(values)}`)
      }
    }
    expect(refused).toEqual([])
    expect(checked).toBeGreaterThan(5000)
  })

  test('grösste Werte im Inneren der Eingabespannen', () => {
    for (const [slug, values] of [
      ['bosco_jump_60s', { jumpCount: 50, totalFlightTimeS: 50 }],
      ['run_3min_all_out', { distanceM: 2000, distanceAt150sM: 1667 }],
      ['critical_speed_run', { run1DistanceM: 3100, run1Seconds: 120, run2DistanceM: 6000, run2Seconds: 240 }],
    ] as const) {
      const t = getTest(slug)!
      const entry = checkEntry(t, values, { equipment: 'x' })
      expect(validation.hasErrors(entry.issues), slug).toBe(false)
      const score = primaryValue(t, entry.values, deriveMetrics(t, entry.values, { bodyWeightKg: 80, ageYears: 30, sex: 'male' }))
      expect(score, slug).not.toBeNull()
      expect(limits.resultValueAllowed(t, score!), `${slug}: ${score}`).toBe(true)
    }
    // km/h in der Spalte statt m/s.
    expect(limits.resultValueAllowed(getTest('run_3min_all_out')!, 14)).toBe(false)
  })

  test('berechnete Kennzahlen: Unsinn wird abgelehnt', () => {
    for (const [slug, value] of [['back_squat_1rm', -100], ['back_squat_1rm', 5000], ['agility_505', 99], ['agility_505', 0], ['agility_505', 8], ['repeated_sprint_ability', 0], ['weighted_pull_up_1rm', 99999], ['single_leg_hop', -5]] as const)
      expect(limits.resultValueAllowed(getTest(slug)!, value), `${slug} ${value}`).toBe(false)
    expect(limits.resultValueAllowed(getTest('hr_drift_test')!, -2)).toBe(true)
    for (const t of TEST_CATALOG) for (const value of [-1e9, 1e9, Number.NaN]) expect(limits.resultValueAllowed(t, value), `${t.slug} ${value}`).toBe(false)
    // Genau die Tests ohne eigenes Eingabefeld für den Leistungswert.
    expect(Object.keys(limits.DERIVED_LIMITS).sort()).toEqual(TEST_CATALOG.filter((t) => !t.fields.some((f) => f.key === t.primaryMetric)).map((t) => t.slug).sort())
  })

  test('im Bildschirm: benannt, nicht gespeichert', async ({ page }) => {
    await openGuest(page)
    await page.goto('/profil/import', { waitUntil: 'domcontentloaded' })
    await page.setInputFiles('input[type="file"]', { name: 'w.csv', mimeType: 'text/csv', buffer: Buffer.from('Datum;Griffkraft\n05.01.2026;48\n06.01.2026;-3\n') })
    await expect(page.getByTestId('csv-outside')).toContainText('2026-01-06')
    await expect(page.getByTestId('csv-outside')).toContainText('-3')
    await page.getByRole('button', { name: 'Werte übernehmen' }).click()
    await expect(page.getByText('1 Werte übernommen.')).toBeVisible()
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results.map((r: { score: number }) => r.score))).toEqual([48])
  })
})

test.describe('Versuche nach einer Korrektur', () => {
  const slug = 'sprint_20m'
  const stored = (times: number[], selection: 'best' | 'mean' | null, value: number, invalid: number[] = []) => ({
    testSlug: slug, values: { durationSeconds: value }, attempts: times.map((durationSeconds) => ({ durationSeconds })),
    attemptSelection: selection, protocol: { invalidAttempts: invalid.map((index) => ({ index })) },
  })
  const edit = (p: ReturnType<typeof stored>, value: number) => {
    const r = assessment.attemptsAfterEdit(p, { durationSeconds: value })
    return [r.attempts.map((a) => a.durationSeconds), r.attemptSelection]
  }

  test('bleibt der Wert der beste, wird sein Versuch mit berichtigt', () => {
    expect(edit(stored([3.4, 2.1, 3.5], 'best', 2.1), 3.1)).toEqual([[3.4, 3.1, 3.5], 'best'])
  })
  test('ist er nicht mehr der beste, heisst er nicht mehr so; die Versuche bleiben stehen', () => {
    expect(edit(stored([3.4, 2.1, 3.5], 'best', 2.1), 3.45)).toEqual([[3.4, 2.1, 3.5], null])
    expect(edit(stored([3.4, 2.1, 3.5], 'best', 2.1), 3.4)).toEqual([[3.4, 2.1, 3.5], null])
  })
  test('zwei gleiche beste Versuche: welcher falsch war, ist offen', () => {
    expect(edit(stored([3.1, 3.1], 'best', 3.1), 3.0)).toEqual([[3.1, 3.1], null])
  })
  test('schlechtester Versuch wird ebenso berichtigt; ohne Versuchstabelle bleibt alles stehen', () => {
    const r = assessment.attemptsAfterEdit({ ...stored([3.4, 3.9], null, 3.9), attemptSelection: 'worst' }, { durationSeconds: 3.6 })
    expect(r).toEqual({ attempts: [{ durationSeconds: 3.4 }, { durationSeconds: 3.6 }], attemptSelection: 'worst' })
    const old = { testSlug: 'critical_power_test', values: { a: 1 }, attempts: [{ a: 1 }], attemptSelection: 'best' as const, protocol: { invalidAttempts: [] } }
    expect(assessment.attemptsAfterEdit(old, { a: 2 })).toEqual({ attempts: [{ a: 1 }], attemptSelection: null })
  })
  test('eine nachgetragene Seite erfindet keinen Versuch', () => {
    const old = { testSlug: 'agility_505', values: { turnLeftS: 2.5 } as Record<string, number>, attempts: [{ turnLeftS: 2.6 }, { turnLeftS: 2.5 }] as Record<string, number>[], attemptSelection: 'best' as const, protocol: { invalidAttempts: [] } }
    expect(assessment.attemptsAfterEdit(old, { turnLeftS: 2.5, turnRightS: 2.4 }).attempts).toEqual(old.attempts)
  })
  test('ungültige Versuche zählen nicht und werden nicht berichtigt', () => {
    expect(edit(stored([2.1, 2.1, 3.5], 'best', 2.1, [0]), 3.1)).toEqual([[2.1, 3.1, 3.5], 'best'])
  })
  test('unveränderter Wert, Mittelwert und Ergebnis ohne Versuche bleiben, wie sie sind', () => {
    expect(edit(stored([3.4, 3.1], 'best', 3.1), 3.1)).toEqual([[3.4, 3.1], 'best'])
    expect(edit(stored([3.4, 3.2], 'mean', 3.3), 3.0)).toEqual([[3.4, 3.2], 'mean'])
    expect(edit(stored([], null, 3.3), 3.0)).toEqual([[], null])
  })
  test('je Seite: berichtigt wird nur die geänderte', () => {
    const r = assessment.attemptsAfterEdit(
      { testSlug: 'single_leg_hop', values: { hopLeftCm: 300, hopRightCm: 160 }, attempts: [{ hopLeftCm: 300, hopRightCm: 150 }, { hopLeftCm: 140, hopRightCm: 160 }], attemptSelection: 'best', protocol: { invalidAttempts: [] } },
      { hopLeftCm: 170, hopRightCm: 160 },
    )
    expect(r).toEqual({ attempts: [{ hopLeftCm: 170, hopRightCm: 150 }, { hopLeftCm: 140, hopRightCm: 160 }], attemptSelection: 'best' })
  })

  test('im Bildschirm: Erfassen mit Versuchen, dann berichtigen', async ({ page }) => {
    await openGuest(page)
    await page.goto('/profil/import', { waitUntil: 'domcontentloaded' })
    await page.setInputFiles('input[type="file"]', { name: 'w.csv', mimeType: 'text/csv', buffer: Buffer.from('Datum;sprint_20m\n05.01.2026;2,5\n') })
    await page.getByRole('button', { name: 'Werte übernehmen' }).click()
    await expect(page.getByText('1 Werte übernommen.')).toBeVisible()
    const id = await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      const r = data.athletes[0].results[0]
      r.attempts = [{ durationSeconds: 3.4 }, { durationSeconds: 2.5 }]
      r.attemptSelection = 'best'
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
      return r.id as string
    })
    await page.goto(`/ergebnis/${id}`, { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Wert korrigieren' }).click()
    await page.getByLabel(/Zeit/).first().fill('3,1')
    await page.getByRole('button', { name: 'Korrektur speichern' }).click()
    await expect.poll(() => page.evaluate(() => {
      const r = JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results[0]
      return [r.score, r.attempts.map((a: { durationSeconds: number }) => a.durationSeconds), r.attemptSelection]
    })).toEqual([3.1, [3.4, 3.1], 'best'])
  })
})

test('checkLocale meldet einen doppelten Schlüssel; in allen acht Sprachen steht keiner', () => {
  const run = (cwd: string, lang: string) => {
    try { return { code: 0, out: execFileSync('node', ['scripts/checkLocale.mjs', lang], { cwd, encoding: 'utf-8' }) } }
    catch (e) { return { code: 1, out: String((e as { stdout: string }).stdout) } }
  }
  for (const lang of ['de', 'en', 'fr', 'es', 'nl', 'da', 'nb', 'sv']) expect(run(process.cwd(), lang), lang).toMatchObject({ code: 0, out: expect.not.stringContaining('doppelt') })
  const dir = mkdtempSync(join(tmpdir(), 'kydon-locale-'))
  cpSync('src/i18n', join(dir, 'src/i18n'), { recursive: true })
  cpSync('scripts/checkLocale.mjs', join(dir, 'scripts/checkLocale.mjs'))
  // Der Bereich liegt seit der Zusammenführung im nachgeladenen Teil; er muss getroffen werden, sonst prüfte der Fall nichts.
  const file = join(dir, 'src/i18n/fr.extra.json')
  expect(readFileSync(file, 'utf-8')).toContain('"csvImport": {')
  writeFileSync(file, readFileSync(file, 'utf-8').replace('"csvImport": {', '"csvImport": {\n    "title": "x",'))
  const result = run(dir, 'fr')
  expect(result.code).toBe(1)
  expect(result.out).toContain('Schlüssel doppelt im selben Objekt: title')
})
