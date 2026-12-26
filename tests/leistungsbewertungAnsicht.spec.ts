import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { APP_LOCALES } from '../src/i18n/locales'
import type { StoredResult } from '../src/lib/store/localStore'
import { emptyData } from '../src/lib/store/schema'
import { resetState, openComparisons } from './helpers'

/**
 * Gestufte Leistungsbewertung am Bildschirm
 * (docs/entscheidungen/LEISTUNGSBEWERTUNG.md): was je Stufe dasteht, der
 * Umschalter der Vergleiche, Tastatur und Vorleser, 320 px in acht Sprachen.
 * Fiktive Daten.
 */

const DAY = 86_400_000
const START = Date.UTC(2026, 5, 1, 10)

const series = (slug: string, values: number[], over: (i: number) => Partial<StoredResult> = () => ({})): StoredResult[] =>
  values.map(
    (score, i) =>
      ({
        id: `m${i}`, testSlug: slug, performedAt: new Date(START + i * 30 * DAY).toISOString(), values: {}, metrics: {}, score,
        bodyWeightKg: 75, ageYears: null, sex: null, assessmentId: null, attempts: [], attemptSelection: null,
        protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
        context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
        photo: null, createdAt: '2026-06-01T10:00:00.000Z', ...over(i),
      }) as unknown as StoredResult,
  )

async function open(page: Page, results: StoredResult[], profile: Record<string, unknown> = {}, id = results[results.length - 1].id) {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1998-01-01' }, profile)
  data.athletes[0].results = results
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
  }, data)
  await page.goto(`/ergebnis/${id}`, { waitUntil: 'domcontentloaded' })
  await openComparisons(page)
  const block = page.getByTestId('development')
  await expect(block).toBeVisible()
  return block
}
const JUMP = 'countermovement_jump'

test('erste Messung: Ausgangswert und Vorschlag zur Wiederholung, kein Vergleich mit sich selbst', async ({ page }) => {
  const block = await open(page, series(JUMP, [40]))
  await expect(block).toHaveAttribute('data-stage', 'first')
  await expect(block.getByTestId('development-baseline')).toContainText('40')
  // Auf dem Ergebnis steht das Wiederholen in einer eigenen Karte, genau einmal.
  const retest = page.getByTestId('outlook-retest')
  await expect(page.getByTestId('development-retest')).toHaveCount(1)
  await expect(retest.getByTestId('development-retest')).toContainText('Miss später noch einmal')
  await expect(retest.getByRole('link', { name: 'Wiederholung planen' })).toHaveAttribute('href', `/verlauf/erinnerungen?test=${JUMP}`)
  await expect(block.getByTestId('self-comparison')).toHaveCount(0)
  await expect(block.getByTestId('development-best')).toHaveCount(0)
})

test('zweite Messung: Unterschied in Einheit und Prozent, Bestleistung, aber kein Urteil und keine Richtung', async ({ page }) => {
  const block = await open(page, series(JUMP, [40, 42]))
  await expect(block).toHaveAttribute('data-stage', 'second')
  await expect(block.getByTestId('development-change')).toHaveText('+5,0 %')
  await expect(block.getByTestId('self-comparison')).toContainText('+2')
  await expect(block.getByTestId('change-certainty')).toHaveText('Noch offen')
  await expect(block.getByTestId('development-best')).toHaveText('diese Messung')
  await expect(block.getByTestId('development-tendency')).toHaveCount(0)
  await expect(block.getByTestId('development-note-few')).toBeVisible()
  await expect(block.getByTestId('proven-offer')).toHaveCount(0)
})

test('dritte Messung: Kurve, vorläufige Richtung und der Hinweis auf wenige Messungen', async ({ page }) => {
  const block = await open(page, series(JUMP, [40, 42, 45]))
  await expect(block).toHaveAttribute('data-stage', 'early')
  await expect(page.getByTestId('development-chart')).toBeVisible()
  await expect(block.getByTestId('development-tendency')).toHaveText('vorläufig eher besser')
  await expect(block.getByTestId('development-note-few')).toContainText('Erst 3 vergleichbare Messungen')
  await expect(block.getByTestId('change-certainty')).toHaveText('Noch offen')
})

test('ab der fünften: zuerst gegen das Mittel der vier davor, der Umschalter führt zu jedem Vergleich', async ({ page }) => {
  const block = await open(page, series(JUMP, [40, 41, 40, 41, 52]))
  await expect(block).toHaveAttribute('data-stage', 'established')
  const shown = block.getByTestId('development-comparison')
  await expect(shown).toHaveAttribute('data-key', 'average')
  await expect(shown).toHaveAttribute('data-verdict', 'better')
  // 52 − 40,5: Mittel und Unterschied stehen so genau da, wie gemessen wurde.
  await expect(block.getByTestId('self-comparison')).toContainText(/40,5\scm .*\+11,5\scm/)
  await expect(block.getByTestId('proven-offer')).toBeVisible()

  for (const [name, key] of [['Letzte Messung', 'previous'], ['Ausgangswert', 'baseline'], ['Bestleistung', 'best'], ['Langfristig', 'longterm'], ['Durchschnitt', 'average']]) {
    await block.getByRole('radio', { name }).click()
    await expect(shown).toHaveAttribute('data-key', key)
    await expect(block.getByTestId('development-change')).toBeVisible()
  }
  // Neben dem Bestwert steht nur der Abstand.
  await block.getByRole('radio', { name: 'Bestleistung' }).click()
  await expect(shown).toHaveAttribute('data-verdict', 'none')
  // Was es nicht gibt, steht mit Grund da, statt als leerer Schalter.
  await expect(block.getByRole('radio', { name: 'Organisation' })).toHaveCount(0)
  await block.getByTestId('development-missing').locator('summary').click()
  await expect(block.getByTestId('development-missing-organisation')).toContainText('keine Anforderungen')
})

test('Kurve bei 320 px: Die Daten unter der Achse überlappen sich nicht, erstes und letztes stehen da', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await open(page, series(JUMP, [40, 41, 40, 41, 42, 41, 43, 44]))
  const dates = await page.getByTestId('development-chart').locator('svg text').evaluateAll((els) =>
    els.filter((e) => /^\p{L}+\.? \d\d$/u.test((e.textContent ?? '').trim())).map((e) => ({ text: e.textContent, left: e.getBoundingClientRect().left, right: e.getBoundingClientRect().right })))
  expect(dates.length).toBeGreaterThanOrEqual(2)
  // Entwurf 007: Monat und Jahr statt des vollen Datums.
  expect(dates[0].text).toBe('Juni 26')
  expect(dates.at(-1)!.text).toBe('Dez. 26')
  for (let i = 1; i < dates.length; i++) expect(dates[i].left, dates[i].text!).toBeGreaterThan(dates[i - 1].right)
})

test('Umschalter mit Tastatur: ein Tab-Halt, Pfeile wechseln, der Vorleser hört das Ergebnis', async ({ page }) => {
  const block = await open(page, series(JUMP, [40, 41, 40, 41, 52]))
  const group = block.getByRole('radiogroup', { name: 'Vergleichen mit' })
  await expect(group.locator('[role="radio"][tabindex="0"]')).toHaveCount(1)
  await group.getByRole('radio', { name: 'Durchschnitt' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(group.getByRole('radio', { name: 'Bestleistung' })).toBeFocused()
  await expect(group.getByRole('radio', { name: 'Bestleistung' })).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Home')
  await expect(group.getByRole('radio', { name: 'Letzte Messung' })).toBeFocused()
  await expect(block.getByTestId('development-comparison')).toHaveAttribute('data-key', 'previous')
  await expect(block.getByTestId('development-comparison')).toHaveAttribute('aria-live', 'polite')
})

test('weniger ist besser: schneller steht als Plus und als besser da', async ({ page }) => {
  const block = await open(page, series('sprint_10m', [2.0, 2.01, 2.0, 2.01, 1.8]))
  await expect(block.getByTestId('development-change')).toHaveText(/^\+10,/)
  await expect(block.getByTestId('development-comparison')).toHaveAttribute('data-verdict', 'better')
  await expect(block.getByTestId('self-comparison')).toContainText(/−0,2/)
})

test('anderes Verfahren: neuer Ausgangswert, die alten Messungen werden gezählt, nicht verrechnet', async ({ page }) => {
  const block = await open(page, series('sprint_10m', [2.0, 2.01, 2.0, 1.7], (i) => (i === 3 ? { protocol: { version: '1.0', method: 'light_gate', tester: '', deviation: '', abortReason: '', invalidAttempts: [] } as unknown as StoredResult['protocol'] } : {})))
  await expect(block).toHaveAttribute('data-stage', 'first')
  await expect(block.getByTestId('development-count')).toContainText('anders gemessen: 3')
  await expect(block.getByTestId('development-change')).toHaveCount(0)
})

test('ein Ausreisser unter den vier wird genannt, mit Mittel und Median', async ({ page }) => {
  const block = await open(page, series(JUMP, [40, 40.5, 80, 40, 42]))
  await expect(block.getByTestId('development-note-outlier')).toContainText('80')
  await expect(block.getByTestId('development-note-outlier')).toContainText('Median')
  await expect(block.getByTestId('development-comparison')).toHaveAttribute('data-verdict', 'within_noise')
})

test('von null aus steht nur die Differenz, keine Prozentangabe', async ({ page }) => {
  const block = await open(page, series('pull_up_max_reps', [0, 3]))
  await expect(block.getByTestId('development-change')).toHaveText(/^\+3/)
  expect(await block.innerText()).not.toMatch(/%/)
})

test('Literaturwert: ohne Angabe von Verfahren und Ausführung kein Urteil, auch in der Gruppe der Quelle', async ({ page }) => {
  const block = await open(page, series('ift_30_15', [18, 18, 19.5]), { birthDate: '2006-06-01', disciplineId: 'football' })
  await expect(block.getByTestId('development-comparison')).toHaveAttribute('data-verdict', 'unknown_error')
  await expect(block.getByTestId('development-literature')).toHaveCount(0)
})

test('320 px, acht Sprachen: kein Überlauf, kein Schlüssel, jede Stufe übersetzt', async ({ page }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 320, height: 720 })
  const all = series(JUMP, [40, 40.5, 80, 40, 52], (i) => ({ context: { surface: i === 4 ? 'Halle' : 'Bahn', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' } as unknown as StoredResult['context'] }))
  await open(page, all)
  for (const lang of APP_LOCALES) {
    await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
    const texts = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf-8')).development
    for (const id of ['m0', 'm1', 'm2', 'm4']) {
      await page.goto(`/ergebnis/${id}`, { waitUntil: 'domcontentloaded' })
  await openComparisons(page)
      const block = page.getByTestId('development')
      await expect(block.getByRole('heading', { name: texts.title }), `${lang} ${id}`).toBeVisible({ timeout: 15_000 })
      for (const radio of await block.getByRole('radio').all()) {
        await radio.click()
        await expect(radio, `${lang} ${id}`).toHaveAttribute('aria-checked', 'true')
        expect(await block.innerText(), `${lang} ${id}`).not.toMatch(/development\.|change\.|result\.|\{\{/)
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${lang} ${id}`).toBeLessThanOrEqual(0)
      }
    }
  }
})

test('nächste Messung nicht über der Grenze: Satz mit Verweis auf die Richtung, die daneben steht; acht Sprachen', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 320, height: 720 })
  // Bleibende Verbesserung; allein liegt die Messung nach der ersten Meldung aber nicht über der Grenze.
  const all = series('cooper_12min', [2500, 2520, 2480, 2500, 2510, 2490, 2505, 2495, 2600, 2540, 2600, 2610, 2590])
  const at = async (id: string) => {
    await page.goto(`/ergebnis/${id}`, { waitUntil: 'domcontentloaded' })
  await openComparisons(page)
    return page.getByTestId('development')
  }
  await open(page, all, {}, 'm8')
  for (const lang of APP_LOCALES) {
    await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
    const texts = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf-8')).development
    const more = texts.confirmation.seeDirection
    const first = await at('m8')
    await expect(first.getByTestId('development-confirmation')).toHaveText(`${texts.confirmation.not_confirmed} ${more}`)
    await expect(first.getByTestId('development-tendency')).toBeVisible()
    const next = await at('m9')
    await expect(next.getByTestId('development-note-confirmation')).toHaveText(`${texts.previousConfirmation.not_confirmed} ${more}`)
    await expect(next.getByTestId('development-tendency')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth), lang).toBeLessThanOrEqual(320)
  }
})

test('nächste Messung weit in der Gegenrichtung: «nicht in derselben Richtung», neben dem Urteil «schlechter»', async ({ page }) => {
  const block = await open(page, series('cooper_12min', [2500, 2520, 2480, 2500, 2600, 2300]))
  await expect(block.getByTestId('development-comparison')).toHaveAttribute('data-verdict', 'worse')
  await expect(block.getByTestId('development-note-confirmation')).toContainText('nicht in derselben Richtung')
  await page.goto('/ergebnis/m4', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('development-confirmation')).toContainText('nicht in derselben Richtung ausserhalb')
})
