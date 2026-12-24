import { expect, test, type Page } from '@playwright/test'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { DISCIPLINES } from '../src/data/sportProfiles'
import { referencesForTest } from '../src/domain/testModel'
import { attemptContextFor } from '../src/domain/assessment'
import { sideDifference } from '../src/domain/sideDifference'
import type { StoredResult } from '../src/lib/store/localStore'
import de from '../src/i18n/de.json' with { type: 'json' }
import extra from '../src/i18n/de.extra.json' with { type: 'json' }
import { openGuest } from './helpers'

/**
 * 505-Richtungswechsel je Bein: eigener Test ohne Norm. Eine Seite heisst nur
 * dann «langsamer», wenn der Unterschied grösser ist als die eigene
 * Schwankung des Seitenunterschieds (Regel 7).
 */

const DAY = 86_400_000
const START = Date.UTC(2026, 0, 5, 10)
/** Paare [links, rechts] in zeitlicher Folge, je ein Tag Abstand `step`. */
function runs(pairs: [number, number][], step = 7, over: (i: number) => object = () => ({})): StoredResult[] {
  return pairs.map(([l, r], i) => ({
    id: `r${i}`, testSlug: 'agility_505', performedAt: new Date(START + i * step * DAY).toISOString(),
    values: { turnLeftS: l, turnRightS: r }, metrics: { slowerSideTimeS: Math.max(l, r) }, score: Math.max(l, r),
    protocol: { version: null, method: 'light_gate', tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, attempts: [],
    ...over(i),
  }) as unknown as StoredResult)
}
const judge = (rs: StoredResult[]) => sideDifference(rs, rs[rs.length - 1])!
// Seitenunterschiede 0,02 / −0,02 / 0,02 / −0,02: schwankt um null.
const EVEN: [number, number][] = [[2.42, 2.4], [2.4, 2.42], [2.42, 2.4], [2.4, 2.42]]

test.describe('505 je Bein: Rechnung', () => {
  test('Hauptwert ist die langsamere Seite, ohne Norm und ohne Symmetrieprozent', () => {
    const t = TEST_CATALOG.find((x) => x.slug === 'agility_505')!
    const derive = (values: Record<string, number>) => {
      const out: Record<string, number> = {}
      t.derive?.(values, { bodyWeightKg: null, ageYears: null, sex: null }, (k, v) => { if (v != null) out[k] = v }, t)
      return out
    }
    expect(derive({ turnLeftS: 2.41, turnRightS: 2.55 })).toEqual({ slowerSideTimeS: 2.55 })
    expect(derive({ turnLeftS: 2.41 })).toEqual({})
    expect(referencesForTest(t)).toEqual([])
    expect(attemptContextFor('agility_505')).toMatchObject({ key: 'turnLeftS', other: 'turnRightS', direction: 'lower_is_better' })
  })

  test('vor der fünften Messung gibt es kein Urteil, auch bei grossem Unterschied', () => {
    expect(judge(runs([[2.9, 2.3]]))).toMatchObject({ verdict: 'open', limit: null, missing: 4 })
    expect(judge(runs([...EVEN.slice(0, 3), [2.9, 2.3]]))).toMatchObject({ verdict: 'open', missing: 1 })
  })

  test('innerhalb der Schwankung wird keine Seite genannt, darüber die langsamere', () => {
    // sd = √(3·0,04² / 6) = 0,0283; df = 18/8 = 2,25; t(0,975; 2,25) ≈ 3,87 → Grenze ≈ 0,11 s.
    const near = judge(runs([...EVEN, [2.48, 2.4]]))
    expect(near.verdict).toBe('within_noise')
    expect(near.limit!).toBeGreaterThan(0.1)
    expect(near.limit!).toBeLessThan(0.12)
    expect(judge(runs([...EVEN, [2.6, 2.4]])).verdict).toBe('left_slower')
    expect(judge(runs([...EVEN, [2.4, 2.6]])).verdict).toBe('right_slower')
  })

  test('ein gleichbleibender Unterschied von einem Ableseschritt ist nicht belegt', () => {
    const same = (d: number) => judge(runs(Array.from({ length: 5 }, () => [2.4 + d, 2.4] as [number, number])))
    expect(same(0.01)).toMatchObject({ verdict: 'within_noise', limit: 0.01 })
    expect(same(0.05).verdict).toBe('left_slower')
  })

  test('mehrere Messungen an einem Tag und andere Zeitnahme zählen nicht als Schwankung', () => {
    const oneDay = runs([...EVEN, [2.9, 2.3]], 0, (i) => ({ performedAt: new Date(START + i * 600_000).toISOString() }))
    expect(judge(oneDay)).toMatchObject({ verdict: 'open', missing: 4 })
    const other = runs([...EVEN, [2.9, 2.3]], 7, (i) => (i < 4 ? { protocol: { version: null, method: 'hand_stopwatch', tester: '', deviation: '', abortReason: '', invalidAttempts: [] } } : {}))
    expect(judge(other)).toMatchObject({ verdict: 'open', missing: 4 })
  })

  test('ein anderes Gerät und eine fehlende Angabe zählen nicht als eigene Schwankung, ganz ohne Angaben wird verglichen', () => {
    const on = (equipment: string) => ({ context: { surface: '', temperatureC: null, timeOfDay: null, equipment, trainingStatus: '' } })
    const device = (last: string) => judge(runs([...EVEN, [2.6, 2.4]], 7, (i) => on(i < 4 ? 'Lichtschranke A' : last)))
    expect(device('Lichtschranke B')).toMatchObject({ verdict: 'open', missing: 4 })
    expect(device('Lichtschranke A').verdict).toBe('left_slower')
    expect(device('')).toMatchObject({ verdict: 'open', missing: 4 })
    expect(judge(runs([...EVEN, [2.6, 2.4]], 7, () => on(''))).verdict).toBe('left_slower')
  })

  test('war früher die andere Seite langsamer, wird das gesagt', () => {
    const right: [number, number][] = [[2.4, 2.5], [2.4, 2.48], [2.4, 2.5], [2.4, 2.48]]
    expect(judge(runs([...right, [2.46, 2.4]]))).toMatchObject({ verdict: 'left_slower', reversed: true })
    expect(judge(runs([...right, [2.4, 2.5]]))).toMatchObject({ verdict: 'right_slower', reversed: false })
    expect(judge(runs([...right, [2.42, 2.4]]))).toMatchObject({ verdict: 'within_noise', reversed: false })
    // Mittel null (Kommarest) und ein Mittel unter dem Ableseschritt nennen keine andere Seite.
    const zero: [number, number][] = [[2.51, 2.49], [2.39, 2.41], [2.36, 2.34], [2.28, 2.3]]
    expect(judge(runs([...zero, [2.6, 2.4]]))).toMatchObject({ verdict: 'left_slower', reversed: false })
    expect(judge(runs([...zero.slice(0, 3), [2.28, 2.31], [2.6, 2.4]]))).toMatchObject({ verdict: 'left_slower', reversed: false })
  })

  test('eine alte offene Messung verspricht kein späteres Urteil; ein Ausreisser macht vorsichtiger', () => {
    const all = runs([...EVEN, [2.6, 2.4]])
    expect(sideDifference(all, all[0])).toMatchObject({ verdict: 'open', past: true })
    expect(judge(all).past).toBe(false)
    expect(judge(runs([...EVEN.slice(0, 3), [3, 2.4], [2.6, 2.4]])).verdict).toBe('within_noise')
  })

  test('Herkunft: ergänzt mit Grund, nicht aus der Mastertabelle', () => {
    const rows = DISCIPLINES.flatMap((d) => d.tests).filter((x) => x.slug === 'agility_505')
    expect(rows).toHaveLength(6)
    for (const x of rows) expect(x).toMatchObject({ role: 'optional', provenance: 'addition' })
  })

  test('andere Tests haben keinen solchen Seitenvergleich', () => {
    const [r] = runs([[2.4, 2.5]])
    expect(sideDifference([r], { ...r, testSlug: 'shuttle_5_10_5' })).toBeNull()
    expect(sideDifference([r], { ...r, values: { turnLeftS: 2.4 } })).toBeNull()
  })
})

const fields = de.fields as Record<string, string>
async function measure(page: Page, left: string, right: string) {
  await page.goto('/tests/agility_505', { waitUntil: 'domcontentloaded' })
  const form = page.locator('#ergebnis-erfassen')
  await form.getByRole('spinbutton', { name: fields.turnLeftS, exact: true }).fill(left)
  await form.getByRole('spinbutton', { name: fields.turnRightS, exact: true }).fill(right)
  await form.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await page.waitForURL('**/ergebnis/**')
}

test('505 je Bein: messen, Seiten lesen, erst ab der fünften Messung ein Urteil', async ({ page }) => {
  await openGuest(page)
  await measure(page, '2.60', '2.40')
  const block = page.getByTestId('side-difference')
  await expect(block).toHaveAttribute('data-verdict', 'open')
  await expect(block).toContainText('2,6\u00a0s')
  await expect(block).toContainText('0,2\u00a0s')
  await expect(block).toContainText('4 weiteren Messungen')
  await expect(block).toContainText(extra.sides.note)

  // Vier frühere Tage mit derselben Zeitnahme davorsetzen: jetzt trägt der Unterschied ein Urteil.
  await page.evaluate((pairs) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const results = store.athletes[0].results
    const now = results[0]
    pairs.forEach(([l, r], i) => results.push({
      ...now, id: crypto.randomUUID(), performedAt: new Date(Date.parse(now.performedAt) - (28 - i * 7) * 86_400_000).toISOString(),
      values: { ...now.values, turnLeftS: l, turnRightS: r }, metrics: { ...now.metrics, slowerSideTimeS: Math.max(l, r) }, score: Math.max(l, r),
    }))
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, EVEN)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(block).toHaveAttribute('data-verdict', 'left_slower')
  await expect(block).toContainText('In dieser Messung warst du links')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.screenshot({ path: test.info().outputPath('seiten.png'), fullPage: false })
})
