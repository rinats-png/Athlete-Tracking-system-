import { mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { REFERENCES } from '../src/data/references'
import { ageAt } from '../src/domain/age'
import { atMeasurementAge } from '../src/domain/measurementAge'
import { isMinor } from '../src/domain/minor'
import { exclusionOf, subjectOf } from '../src/domain/referenceSelection'
import type { StoredResult } from '../src/lib/store/localStore'
import { openGuest, readDict } from './helpers'

/**
 * Unabhängige Abnahme A02: Alter am Messtag (Auftrag D.3, Sprintauftrag §10).
 * Die Altersrechnung hier ist eine EIGENE (Zeichenkettenvergleich), nicht die
 * der App. Fiktive Daten.
 */

const SHOTS = '/tmp/claude-0/s/479909395648/scratchpad/bilder/A02'
const ZONES = ['Pacific/Auckland', 'Europe/Berlin', 'Pacific/Honolulu']

/** Vollendete Jahre; wer «02-29» hat, zählt ausserhalb eines Schaltjahrs ab «03-01». */
const eigenesAlter = (born: string, on: string): number | null => {
  const jahre = Number(on.slice(0, 4)) - Number(born.slice(0, 4)) - (on.slice(5) < born.slice(5) ? 1 : 0)
  return jahre < 0 || jahre > 120 ? null : jahre
}

const day = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10)

/** So speichert die App: 12 Uhr Ortszeit des gewählten Tags. */
function mittag(zone: string, tag: string): string {
  const before = process.env.TZ
  process.env.TZ = zone
  const iso = new Date(`${tag}T12:00:00`).toISOString()
  if (before == null) delete process.env.TZ
  else process.env.TZ = before
  return iso
}

function inZone<T>(zone: string, run: () => T): T {
  const before = process.env.TZ
  process.env.TZ = zone
  try {
    return run()
  } finally {
    if (before == null) delete process.env.TZ
    else process.env.TZ = before
  }
}

test.describe('A02 Fachlogik', () => {
  test('eigene Rechnung gegen ageAt: Geburtstage, Vortag, Folgetag, 29. Februar, drei Zeitzonen', () => {
    const geburten = ['1990-01-01', '1990-12-31', '2008-02-29', '2000-02-29', '1992-02-28', '1992-03-01', '2008-06-15', '1906-05-05']
    let paare = 0
    const falsch: string[] = []
    for (const born of geburten) {
      const [, m, d] = born.split('-').map(Number)
      // Messtage ab 2000: ältere Zeitzonenregeln sind für Messungen ohne Belang.
      for (let year = Math.max(2000, Number(born.slice(0, 4)) - 1); year <= 2030; year += 1) {
        for (const offset of [-1, 0, 1]) {
          const on = day(year, m, d + offset)
          const soll = eigenesAlter(born, on)
          for (const zone of ZONES) {
            const stamp = mittag(zone, on)
            for (const reading of ZONES) {
              const ist = inZone(reading, () => ageAt(born, stamp))
              paare += 1
              if (ist !== soll) falsch.push(`${born} @ ${on} ${zone}→${reading}: ${ist} statt ${soll}`)
            }
          }
          if (ageAt(born, on) !== soll) falsch.push(`${born} @ ${on} als Tag`)
        }
      }
    }
    expect(paare).toBeGreaterThan(5000)
    expect(falsch.slice(0, 10)).toEqual([])
  })

  test('29. Februar und isMinor stimmen mit derselben Regel überein', () => {
    expect([ageAt('2008-02-29', '2026-02-28'), ageAt('2008-02-29', '2026-03-01')]).toEqual([17, 18])
    expect([isMinor('2008-02-29', '2026-02-28'), isMinor('2008-02-29', '2026-03-01')]).toEqual([true, false])
    expect(ageAt('2008-02-29', '2028-02-29')).toBe(20)
  })

  test('Zukunft, unvollständig, unsinnig: nie eine Zahl', () => {
    for (const born of [null, '', '2010', '2010-02', '2010-02-30', '2001-02-29', '2010-13-01', '01.02.2000', 'abc', '2030-01-01', '1800-01-01']) {
      expect(ageAt(born, '2026-05-01T10:00:00.000Z'), String(born)).toBeNull()
    }
    expect(ageAt('2000-01-01', 'kaputt')).toBeNull()
    expect(ageAt('2000-01-01', new Date('x'))).toBeNull()
  })

  test('Bereichsenden jeder Referenzgruppe: Geburtstag am Messtag entscheidet', () => {
    const mitGrenze = REFERENCES.filter((e) => e.ageMin > 0 && e.ageMax < 120)
    expect(mitGrenze.length).toBeGreaterThan(20)
    for (const entry of mitGrenze) {
      const context = (birthDate: string) => ({ sex: 'male' as const, birthDate, disciplineIds: entry.disciplineIds ?? [] })
      const result = { testSlug: entry.testSlug, performedAt: '2026-06-15T11:00:00.000Z', ageYears: 30, sex: entry.sex === 'all' ? 'male' : entry.sex, values: {}, metrics: {} } as unknown as StoredResult
      const passt = (born: string) => !(exclusionOf(entry, subjectOf(result, context(born))) === 'age_mismatch')
      const y = 2026
      // Wird genau heute ageMin → drin; einen Tag später geboren → noch nicht.
      expect(subjectOf(result, context(`${y - entry.ageMin}-06-15`)).ageYears).toBe(entry.ageMin)
      expect(subjectOf(result, context(`${y - entry.ageMin}-06-16`)).ageYears).toBe(entry.ageMin - 1)
      expect(passt(`${y - entry.ageMin}-06-15`), `${entry.testSlug} ${entry.ageMin}`).toBe(true)
      expect(passt(`${y - entry.ageMax - 1}-06-16`), `${entry.testSlug} ${entry.ageMax}`).toBe(true)
      // Ausserhalb: je ein Tag daneben. Andere Ausschlussgründe können vorgehen.
      const unten = exclusionOf(entry, subjectOf(result, context(`${y - entry.ageMin}-06-16`)))
      const oben = exclusionOf(entry, subjectOf(result, context(`${y - entry.ageMax - 1}-06-15`)))
      expect(unten, `${entry.testSlug} unter ${entry.ageMin}`).not.toBeNull()
      expect(oben, `${entry.testSlug} über ${entry.ageMax}`).not.toBeNull()
    }
  })

  test('Sicht am Messalter verändert den Bestand nicht und erfindet ohne Angabe nichts', () => {
    const stored = Object.freeze({ testSlug: 'beep_test_20m', performedAt: '2026-03-01T11:00:00.000Z', values: Object.freeze({ level: 8 }), metrics: Object.freeze({ level: 8 }), ageYears: null, sex: 'male' }) as unknown as StoredResult
    expect(atMeasurementAge(stored, null)).toBe(stored)
    expect(atMeasurementAge(stored, '2031-01-01')).toBe(stored)
    const view = atMeasurementAge(stored, '1990-01-01') as StoredResult
    expect(view.ageYears).toBe(36)
    expect(view.metrics.vo2max_ml_kg_min).toBeGreaterThan(0)
    expect(stored.ageYears).toBeNull()
  })

  test('im Quelltext steht kein Ersatzalter', () => {
    const files: string[] = []
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.isDirectory()) walk(join(dir, e.name))
        else if (/\.tsx?$/.test(e.name)) files.push(join(dir, e.name))
      }
    }
    walk('src')
    walk('supabase/functions')
    expect(files.length).toBeGreaterThan(200)
    const treffer = files.flatMap((f) =>
      readFileSync(f, 'utf-8')
        .split('\n')
        .map((line, i) => [line, `${f}:${i + 1}`])
        .filter(([line]) => /\b(age|ageYears|effectiveAge|alter)\b\s*(\?\?|\|\|)\s*\d/i.test(line) && !/^\s*(\*|\/\/)/.test(line))
        .map(([, where]) => where),
    )
    expect(treffer).toEqual([])
  })
})

/* --- Oberfläche -------------------------------------------------------- */

const reload = (page: Page) => page.reload({ waitUntil: 'domcontentloaded' })
const BORN = '1991-12-02'

/** Gleicher Wert am Vortag des 35. Geburtstags und am Geburtstag; gespeichertes Alter absichtlich falsch. */
async function seed(page: Page, birthDate: string | null, ageYears: number | null = 30) {
  await openGuest(page)
  await page.evaluate(
    ({ birthDate, ageYears }) => {
      const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      s.athletes[0].profile.sex = 'male'
      s.athletes[0].profile.birthDate = birthDate
      s.athletes[0].results = ['2026-12-01', '2026-12-02'].map((d, i) => ({
        id: `r${i}`, testSlug: 'grip_strength', performedAt: `${d}T11:00:00.000Z`, values: { gripKg: 45 }, metrics: { gripKg: 45 },
        score: 45, ageYears, sex: 'male', createdAt: `${d}T11:00:00.000Z`,
      }))
      localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    },
    { birthDate, ageYears },
  )
  await reload(page)
}

const rawResults = (page: Page) =>
  page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results.map((r: Record<string, unknown>) => [r.id, r.performedAt, r.values, r.metrics, r.score, r.ageYears])))

async function percentile(page: Page, id: string): Promise<string> {
  await page.goto(`/ergebnis/${id}`, { waitUntil: 'domcontentloaded' })
  const hit = page.getByRole('main').getByText(/^Perzentil \d+/).first()
  await expect(hit).toBeVisible()
  return (await hit.textContent())!.match(/\d+/)![0]
}

async function csv(page: Page): Promise<Record<string, string>[]> {
  await page.goto('/bericht', { waitUntil: 'domcontentloaded' })
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /CSV/ }).first().click()
  const text = readFileSync(await (await download).path(), 'utf-8').replace(/^\uFEFF/, '')
  const [head, ...rows] = text.split('\r\n')
  const cols = head.split(',')
  return rows.map((row) => {
    const cells = row.match(/("([^"]|"")*"|[^,]*)(,|$)/g)!.map((c) => c.replace(/,$/, ''))
    return Object.fromEntries(cols.map((c, i) => [c, cells[i]]))
  })
}

test.describe('A02 Oberfläche', () => {
  test('Gruppengrenze 34/35: Ergebnis und CSV wechseln die Gruppe am Geburtstag, Rohbestand bleibt', async ({ page }) => {
    await seed(page, BORN)
    const before = await rawResults(page)
    const [vor, nach] = [await percentile(page, 'r0'), await percentile(page, 'r1')]
    expect(vor).not.toBe(nach)
    const rows = await csv(page)
    expect(rows.map((r) => r.age_years ?? r.age)).toEqual(['34', '35'])
    expect(await rawResults(page)).toBe(before)
  })

  test('Geburtsdatum nachtragen und korrigieren wirkt sofort in Ergebnis, Bericht und CSV', async ({ page }) => {
    await seed(page, null, null)
    await page.goto('/ergebnis/r0', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('main')).toContainText('Vergleichbare Messungen')
    await expect(page.getByRole('main').getByText(/^Perzentil \d+/)).toHaveCount(0)
    const before = await rawResults(page)
    expect((await csv(page)).map((r) => [r.age_years ?? r.age, r.percentile])).toEqual([['', ''], ['', '']])
    await expect(page.getByRole('main')).not.toContainText(/\d+ Jahre ·/)

    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByRole('main').locator('input[type=date]').first().fill(BORN)
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].profile.birthDate)).toBe(BORN)
    const p34 = await percentile(page, 'r0')
    await page.goto('/bericht', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('main')).toContainText('35 Jahre')

    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByRole('main').locator('input[type=date]').first().fill('1966-12-02')
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].profile.birthDate)).toBe('1966-12-02')
    expect(await percentile(page, 'r0')).not.toBe(p34)
    expect((await csv(page)).map((r) => r.age_years ?? r.age)).toEqual(['59', '60'])
    expect(await rawResults(page)).toBe(before)
  })

  test('Coachmodus: gleiche Gruppe am Ergebnis wie in der Athletenansicht', async ({ page }) => {
    await seed(page, BORN)
    const athlet = [await percentile(page, 'r0'), await percentile(page, 'r1')]
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      s.role = 'coach'
      localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    })
    await reload(page)
    expect([await percentile(page, 'r0'), await percentile(page, 'r1')]).toEqual(athlet)
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`320 px ${theme}, ohne Netz: Ergebnis mit und ohne Alter ohne Überlauf`, async ({ page, context }) => {
      await page.setViewportSize({ width: 320, height: 700 })
      await seed(page, BORN)
      await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
      await reload(page)
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
      await reload(page)
      await page.waitForFunction(() => !!navigator.serviceWorker.controller)
      for (const url of ['/ergebnis/r1', '/bericht']) await page.goto(url, { waitUntil: 'load' })
      await context.setOffline(true)
      await percentile(page, 'r1')
      mkdirSync(SHOTS, { recursive: true })
      const fits = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(await fits()).toBeLessThanOrEqual(0)
      await page.screenshot({ path: `${SHOTS}/ergebnis-320-${theme}.png`, fullPage: true })
      await page.evaluate(() => {
        const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
        s.athletes[0].profile.birthDate = null
        s.athletes[0].results.forEach((r: { ageYears: null }) => (r.ageYears = null))
        localStorage.setItem('kydon.data.v1', JSON.stringify(s))
      })
      await page.goto('/ergebnis/r1', { waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('main')).toContainText('Vergleichbare Messungen')
      expect(await fits()).toBeLessThanOrEqual(0)
      await page.screenshot({ path: `${SHOTS}/ohne-alter-320-${theme}.png`, fullPage: true })
    })
  }

  test('8 Sprachen: Bericht nennt das Alter, ohne Schlüsselnamen für report.age', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 })
    await seed(page, BORN)
    for (const lang of ['de', 'en', 'es', 'fr', 'nl', 'da', 'nb', 'sv']) {
      await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
      await page.goto('/bericht', { waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('main')).toContainText('35')
      await expect(page.getByRole('main')).not.toContainText('report.age')
    }
  })

  test('Bericht und Analyse: Abschnitt «seit Beginn» trägt eine Überschrift statt eines Schlüssels', async ({ page }) => {
    test.fail(true, 'Mangel A02-1: analysis.sinceBaseline fehlt in den Sprachdateien, die Überschrift zeigt den Schlüssel')
    for (const lang of ['de', 'en']) expect(readDict(lang).analysis.sinceBaseline, lang).toBeTruthy()
    await seed(page, BORN)
    await page.goto('/bericht', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('main')).not.toContainText('analysis.sinceBaseline', { timeout: 3000 })
  })
})
