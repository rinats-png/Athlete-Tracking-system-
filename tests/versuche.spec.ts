import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'
import { isMetricShown } from '../src/domain/retiredMetrics'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { attemptContextFor } from '../src/domain/assessment'
import { kioskSupported } from '../src/domain/kiosk'
import de from '../src/i18n/de.json' with { type: 'json' }
import extra from '../src/i18n/de.extra.json' with { type: 'json' }

/**
 * Die Versuchstabelle schreibt den gewerteten Versuch in EIN Feld. Sie darf
 * deshalb nur dort stehen, wo ein Versuch genau einer Kennzahl entspricht —
 * sonst überschreibt sie etwa die Zeit des ersten von sechs Sprints.
 */

/** Tests mit Versuchs-Modus, deren Ergebnis nicht aus einem einzelnen Versuch stammt. */
const WITHOUT_TABLE = [
  'critical_power_test',
  'eccentric_adductor_strength',
  'fatigue_circuit_4x30s',
  'force_velocity_jump_profile',
  'fv_profile_ergometer',
  'isometric_adduction_single_leg',
  'multiple_jump_test',
  'opener_simulation',
  'repeated_sprint_ability',
  'repeated_sprint_bike',
  'strength_10rm',
  'strength_3rm',
  'strength_5rm',
  // Sechs Intervalle in einem Durchgang: eine Tabelle mit einem Feld je Versuch überschriebe sie.
  'taaa_test',
]

/** Pflichtfelder, die für alle Versuche gelten und einmal eingetragen werden. */
const SAME_FOR_ALL = ['reps', 'ballKg']

// Der Zusatzteil ist geladen, bevor ein nachgeladener Bildschirm rendert (`loadExtra`).
const fieldLabels = { ...de.fields, ...extra.fields } as Record<string, string>

test.describe('Versuchstabelle — Regel', () => {
  test('genau diese Tests im Versuchs-Modus haben keine Tabelle', () => {
    const without = TEST_CATALOG.filter((t) => t.protocol.mode === 'attempts' && attemptContextFor(t.slug) == null).map((t) => t.slug)
    expect(without.sort()).toEqual(WITHOUT_TABLE)
  })

  test('wo es eine Tabelle gibt, ist ihr Feld der einzige Messwert des Versuchs', () => {
    const wrong: string[] = []
    for (const t of TEST_CATALOG) {
      const context = attemptContextFor(t.slug)
      if (!context) continue
      const field = t.fields.find((f) => f.key === context.key)
      const others = t.fields.filter((f) => f.required && f.key !== context.key && f.key !== context.other && !SAME_FOR_ALL.includes(f.key))
      // Die Kennzahl selbst, oder die Last, aus der das 1RM gerechnet wird.
      // Je Seite ein Feld (K-025-1): die Kennzahl ist der schwächere Wert beider.
      const carries = (t.slug === 'single_leg_hop' && context.key === 'hopLeftCm' && context.other === 'hopRightCm') || (t.slug === 'agility_505' && context.key === 'turnLeftS' && context.other === 'turnRightS') || context.key === t.primaryMetric || ['loadKg', 'addedLoadKg'].includes(context.key)
      if (!field || !carries || others.length > 0) wrong.push(t.slug)
    }
    expect(wrong).toEqual([])
  })

  test('der Kiosk nimmt nur Tests an, die auch eine Tabelle haben dürfen', () => {
    for (const t of TEST_CATALOG) {
      if (kioskSupported(t.slug)) expect(attemptContextFor(t.slug)?.key, t.slug).toBe(t.primaryMetric)
    }
    for (const slug of WITHOUT_TABLE) expect(kioskSupported(slug), slug).toBe(false)
  })

  test('jede angezeigte Kennzahl des Katalogs hat eine Beschriftung', () => {
    // Sonst steht auf dem Ergebnis der rohe Schlüssel («metrics.durationSeconds»).
    const labels = { ...de.metrics, ...extra.metrics } as Record<string, string>
    const missing = TEST_CATALOG.flatMap((t) => t.derivedMetrics.filter((k) => isMetricShown(k) && !labels[k]).map((k) => `${t.slug}: ${k}`))
    expect(missing).toEqual([])
  })

  test('jedes Eingabefeld des Katalogs hat eine Beschriftung', () => {
    const missing = TEST_CATALOG.flatMap((t) => t.fields.filter((f) => !fieldLabels[f.key]).map((f) => `${t.slug}: ${f.key}`))
    expect(missing).toEqual([])
  })
})

/** Alle Felder einzeln ausfüllen, speichern und den gespeicherten Stand lesen. */
async function measure(page: Page, slug: string, values: Record<string, string>) {
  await openGuest(page)
  await page.goto(`/tests/${slug}`, { waitUntil: 'domcontentloaded' })
  const form = page.locator('#ergebnis-erfassen')
  await expect(form.getByRole('button', { name: 'Ergebnis speichern' })).toBeVisible()
  await expect(form.getByRole('button', { name: extra.attempts.add, exact: true })).toHaveCount(0)
  for (const [key, value] of Object.entries(values)) {
    await form.getByRole('spinbutton', { name: fieldLabels[key], exact: true }).fill(value)
  }
  await form.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await page.waitForURL('**/ergebnis/**')
  return page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results[0])
}

test.describe('Versuchstabelle — Oberfläche', () => {
  test('RSA: sechs Sprints einzeln, keiner wird überschrieben', async ({ page }) => {
    const values = { sprint1S: '4.6', sprint2S: '4.4', sprint3S: '4.7', sprint4S: '4.8', sprint5S: '4.9', sprint6S: '5' }
    const saved = await measure(page, 'repeated_sprint_ability', values)
    expect(saved.values).toMatchObject({ sprint1S: 4.6, sprint2S: 4.4, sprint3S: 4.7, sprint4S: 4.8, sprint5S: 4.9, sprint6S: 5 })
    expect(saved.attempts).toEqual([])
    expect(saved.attemptSelection).toBeNull()
  })

  test('5RM: drei Übungen einzeln, die Summe stimmt', async ({ page }) => {
    const saved = await measure(page, 'strength_5rm', { squat5RmKg: '100', bench5RmKg: '70', deadlift5RmKg: '130' })
    expect(saved.values).toMatchObject({ squat5RmKg: 100, bench5RmKg: 70, deadlift5RmKg: 130 })
    expect(saved.metrics.total5RmKg).toBe(300)
    expect(saved.attempts).toEqual([])
  })
})
