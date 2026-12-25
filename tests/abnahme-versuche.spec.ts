import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'
import { TEST_CATALOG } from '../src/data/testCatalog'
import de from '../src/i18n/de.json' with { type: 'json' }
import extra from '../src/i18n/de.extra.json' with { type: 'json' }

/**
 * Unabhängige Abnahme, Nachprüfung der Versuchstabelle.
 *
 * Für jeden der 14 Tests, bei denen die Tabelle früher ein Pflichtfeld
 * überschrieb: alle Zahlenfelder mit lauter verschiedenen Werten von Hand
 * füllen, wobei der erste nie der beste ist, speichern, Bestand vergleichen.
 */
const AFFECTED = [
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
  'single_leg_hop',
  'strength_10rm',
  'strength_3rm',
  'strength_5rm',
]
const labels = de.fields as Record<string, string>

for (const slug of AFFECTED) {
  test(`${slug}: jedes Feld kommt unverändert im Bestand an`, async ({ page }) => {
    const def = TEST_CATALOG.find((t) => t.slug === slug)!
    const numeric = def.fields.filter((f) => f.type !== 'rpe' && f.type !== 'choice')
    const want: Record<string, number> = {}
    numeric.forEach((f, i) => {
      const min = f.min ?? 0
      const max = f.max ?? 100
      // Mitten im erlaubten Bereich, je Feld ein anderer Wert; das zweite ist das höchste.
      const share = [0.3, 0.45, 0.25, 0.35, 0.4, 0.28][i % 6]
      const step = f.type === 'integer' ? 1 : (f.step ?? 0.1)
      want[f.key] = Number((Math.round((min + (max - min) * share) / step) * step).toFixed(2))
    })
    await openGuest(page)
    await page.goto(`/tests/${slug}`, { waitUntil: 'domcontentloaded' })
    const form = page.locator('#ergebnis-erfassen')
    await expect(form.getByRole('button', { name: 'Ergebnis speichern' })).toBeVisible()
    // Der Einbeinsprung hat seit K-025-1 eine Versuchstabelle; die Einzelfelder gelten ohne Versuche weiter.
    await expect(form.getByRole('button', { name: extra.attempts.add, exact: true })).toHaveCount(slug === 'single_leg_hop' ? 1 : 0)
    for (const f of numeric) {
      await form.getByRole('spinbutton', { name: labels[f.key], exact: true }).fill(String(want[f.key]))
    }
    // Diese Tests verlangen die Angabe des Geräts, sonst bleibt «Speichern» gesperrt.
    if (def.deviceBound === 'critical') {
      const device = page.getByPlaceholder(de.context.equipmentPlaceholder)
      if (!(await device.isVisible())) await page.getByRole('button', { name: new RegExp(de.context.title, 'i') }).click()
      await device.fill('Prüfgerät A')
    }
    await form.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results)
    expect(saved).toHaveLength(1)
    expect(saved[0].values).toMatchObject(want)
    expect(saved[0].attempts).toEqual([])
    // Beidseitige Tests werten nach Katalog die schwächere Seite.
    const weaker = Math.min(...Object.values(want))
    if (slug === 'repeated_sprint_ability') {
      const mean = Object.values(want).reduce((a, b) => a + b, 0) / 6
      expect(saved[0].metrics.meanSprintTimeS).toBeCloseTo(mean, 2)
    }
    if (slug === 'fatigue_circuit_4x30s') expect(saved[0].metrics.reps).toBe(Object.values(want).reduce((a, b) => a + b, 0))
    if (slug === 'single_leg_hop') expect(saved[0].metrics.hopDistanceCm).toBeCloseTo(weaker, 1)
    if (/adduct/.test(slug)) expect(saved[0].metrics.peakForceN).toBeCloseTo(weaker, 1)
  })
}
