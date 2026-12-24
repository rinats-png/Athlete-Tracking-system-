import { expect, test, type Page } from '@playwright/test'
import { copyRow } from '../src/domain/setFormats'
import { missingCount, reopenUncounted, withValue } from '../src/domain/setLog'
import { openGuest } from './helpers'

/**
 * Ein Satz nur mit Last, ohne Wiederholungen, zählte als erfasst und fehlte
 * danach ohne Hinweis im Trainingslog. Er bleibt jetzt offen und sagt, was
 * fehlt; die App ergänzt nichts.
 */
const logged = (page: Page) => page.evaluate(() => {
  const raw = Object.values(localStorage).map((v) => { try { return JSON.parse(v) } catch { return null } }).find((v) => Array.isArray(v?.athletes))
  const a = raw?.athletes.find((x: { id: string }) => x.id === raw.activeAthleteId)
  return a.workouts.flatMap((w: { exercises: { sets: { weightKg: number | null; reps: number | null }[] }[] }) => w.exercises.flatMap((e) => e.sets.map((s) => [s.weightKg, s.reps])))
})

async function start(page: Page) {
  await openGuest(page)
  await page.goto('/plan/frei/neu')
  await page.getByTestId('free-search').fill('kniebeuge')
  await page.getByTestId('free-add-EX_STR_BAR_001_KNIEBEUGE').click()
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('setlog-stage-close').click()
  for (const n of [0, 1]) await page.getByTestId(`setlog-0-${n}-reps`).fill('')
  await page.getByTestId('setlog-0-0-weightKg').fill('80')
}
const tick = (page: Page, n = 0) => page.getByTestId(`setlog-tick-0-${n}`)
async function save(page: Page) {
  await page.getByTestId('free-minutes').fill('10')
  await page.getByTestId('free-rpe-6').click()
  await page.getByTestId('free-save').click()
  await expect(page).toHaveURL(/fertig/)
}

test('Haken ohne Wiederholungen: Satz bleibt offen mit Hinweis, danach steht er im Trainingslog', async ({ page }) => {
  await start(page)
  await expect(page.getByTestId('setlog-missing-0-0')).toHaveCount(0)
  await tick(page).click()
  await expect(tick(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('setlog-missing-0-0')).toHaveText('Eine Angabe fehlt (Wdh.). Der Satz ist noch offen und zählt erst damit.')
  // Nichts ergänzt.
  await expect(page.getByTestId('setlog-0-0-reps')).toHaveValue('')
  await page.getByTestId('setlog-0-0-reps').fill('5')
  await expect(page.getByTestId('setlog-missing-0-0')).toHaveCount(0)
  await tick(page).click()
  await expect(tick(page)).toHaveAttribute('aria-pressed', 'true')
  await save(page)
  expect(await logged(page)).toEqual([[80, 5]])
})

test('«Satz fertig» ohne Wiederholungen: keine Pause, Hinweis in der Karte', async ({ page }) => {
  await start(page)
  await page.getByTestId('setlog-done-set').click()
  await expect(page.getByTestId('setlog-focus-missing')).toBeVisible()
  await expect(tick(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('setlog-count')).toContainText('0')
})

test('Wiederholungen in einem erledigten Satz gelöscht und neu getippt: offen, dann wieder erledigt', async ({ page }) => {
  await start(page)
  await page.getByTestId('setlog-0-0-reps').fill('5')
  await tick(page).click()
  await page.getByTestId('setlog-0-0-reps').fill('')
  await expect(tick(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('setlog-missing-0-0')).toBeVisible()
  await page.getByTestId('setlog-0-0-reps').fill('6')
  await expect(tick(page)).toHaveAttribute('aria-pressed', 'true')
  await save(page)
  expect(await logged(page)).toEqual([[80, 6]])
})

test('Gelöscht, dann in der Fokuskarte zweistellig getippt: nur dieser Satz ändert sich', async ({ page }) => {
  await start(page)
  await page.getByTestId('setlog-0-0-reps').fill('5')
  await tick(page).click()
  await page.getByTestId('setlog-0-0-reps').fill('')
  await page.getByTestId('setlog-focus-reps').click()
  await page.keyboard.type('12')
  await expect(page.getByTestId('setlog-0-0-reps')).toHaveValue('12')
  await expect(page.getByTestId('setlog-0-1-reps')).not.toHaveValue(/2/)
  // Der Haken steht wieder, die Fokuskarte bleibt trotzdem bei diesem Satz.
  await expect(tick(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('setlog-focus-reps')).toHaveValue('12')
  await page.getByTestId('setlog-done-set').click()
  await page.getByTestId('setlog-rest-skip').click()
  await expect(tick(page)).toHaveAttribute('aria-pressed', 'true')
})

test('Der Hinweis gehört zum Satz: gelöscht ist auch er weg', async ({ page }) => {
  await start(page)
  await tick(page).click()
  await page.getByTestId('setlog-menu-0-0').click()
  await page.getByTestId('setlog-delete-0-0').click()
  await expect(page.getByTestId('setlog-missing-0-0')).toHaveCount(0)
})

test('Regel: eine der Angaben genügt; 0 ist keine Wiederholung; der Haken kehrt nur nach dem Löschen zurück', () => {
  expect(missingCount(['weightKg', 'reps', 'rir'], { weightKg: 80 })).toEqual(['reps'])
  expect(missingCount(['weightKg', 'reps', 'rir'], { weightKg: 80, reps: 0 })).toEqual(['reps'])
  expect(missingCount(['reps', 'durationS', 'rpe'], { durationS: 30 })).toEqual([])
  expect(missingCount(['reps', 'durationS', 'rpe'], {})).toEqual(['reps', 'durationS'])
  const f = ['weightKg', 'reps'] as const
  const row = { done: true, values: { weightKg: 80, reps: 5 } }
  const gone = withValue(row, f, 'reps', null)
  expect(gone).toMatchObject({ done: false, lapsed: true })
  // Eine andere Zahl holt den Haken nicht zurück, die Wiederholungen schon.
  const other = withValue(gone, f, 'weightKg', 82.5)
  expect(other).toMatchObject({ done: false, lapsed: true })
  expect(withValue(other, f, 'reps', 6)).toMatchObject({ done: true, values: { weightKg: 82.5, reps: 6 } })
  // Überall gleich, auch in Fokus und Vollbild: dort hält der Player den Satz fest, damit nichts springt.
  expect(withValue(gone, f, 'reps', 1)).toEqual({ done: true, edited: true, values: { weightKg: 80, reps: 1 } })
  // Alter Zwischenstand: abgehakt ohne Zahl heisst offen; ein Satz vor einem Tausch bleibt, wie er ist.
  expect(reopenUncounted({ 0: [row, { done: true, values: { weightKg: 80 } }, { done: true, was: {}, values: {} }] } as never)[0].map((r) => r.done)).toEqual([true, false, true])
  // Ungültiges öffnet nur, bis es berichtigt ist; ein nie abgehakter Satz bleibt offen, die Kopie erbt nichts.
  const bad = withValue(row, f, 'reps', 999)
  expect(bad).toMatchObject({ done: false, lapsed: true })
  expect(withValue(bad, f, 'reps', 9)).toEqual({ done: true, edited: true, values: { weightKg: 80, reps: 9 } })
  expect(withValue({ done: false, values: {} }, f, 'reps', 5).done).toBe(false)
  expect(copyRow(gone)).not.toHaveProperty('lapsed')
})

test('Regel: jede Folge von Eingaben behält den Haken; er gilt genau dann, wenn der Satz zählt', () => {
  const f = ['weightKg', 'reps'] as const
  const kg = [80, 90, null, NaN, 1500, -1]
  const reps = [5, 12, null, NaN, 999, 0]
  for (const ticked of [true, false]) {
    for (let seed = 1; seed <= 400; seed++) {
      let x = seed * 7919
      const zufall = (n: number) => (x = (x * 48271) % 2147483647) % n
      let row: { done: boolean; lapsed?: boolean; text?: Record<string, string>; values: Record<string, number | null> } = { done: ticked, values: { weightKg: 80, reps: 5 } }
      for (let step = 0; step < 8; step++) {
        const [feld, v] = zufall(2) ? (['weightKg', kg[zufall(kg.length)]] as const) : (['reps', reps[zufall(reps.length)]] as const)
        row = withValue(row, f, feld, v, Number.isNaN(v) ? '90kg' : undefined)
        const w = row.values
        const zaehlt = (w.weightKg == null || (w.weightKg >= 0 && w.weightKg <= 1000)) && w.reps != null && w.reps >= 1 && w.reps <= 300
        expect([row.done, row.lapsed ?? false], `Folge ${seed}, Schritt ${step}: ${String(w.weightKg)} × ${String(w.reps)}`).toEqual([ticked && zaehlt, ticked && !zaehlt])
        // Unlesbares steht wörtlich da, sonst nichts.
        expect(Object.keys(row.text ?? {}).sort()).toEqual(Object.keys(w).filter((k) => Number.isNaN(w[k])).sort())
      }
    }
  }
})
