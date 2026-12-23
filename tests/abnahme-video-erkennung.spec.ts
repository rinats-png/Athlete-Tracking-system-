import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'
import { pruefvideo } from './auslieferungHelfer'

/**
 * Unabhängige Abnahme (VA-2): Das Posenmodell lädt, aber die Erkennung scheitert beim ersten Bild
 * (zum Beispiel, weil WebGL versagt). Das Video selbst ist lesbar. Scheitert schon das Laden des
 * Modells, bietet die App die Markierung von Hand an; hier muss dasselbe möglich sein.
 */
for (const [name, ab] of [['beim ersten Bild', 0], ['nach zehn Bildern', 10]] as const)
  test(`Sprungvideo, Erkennung scheitert ${name}: Handmarkierung statt «Video nicht lesbar»`, async ({ page }) => {
    test.skip(process.env.VITE_TRAINING_PLAN !== 'preview', 'Bereich nur im Vorschaubau sichtbar (VITE_TRAINING_PLAN=preview)')
    test.setTimeout(120_000)
    await page.addInitScript((ab) => {
      let n = 0
      ;(window as unknown as { rufe: () => number }).rufe = () => n
      ;(globalThis as unknown as { __KYDON_POSE_REPLAY__: () => null }).__KYDON_POSE_REPLAY__ = () => {
        if (n++ >= ab) throw new Error('Erkennung im Prüffall gescheitert')
        return null
      }
    }, ab)
    await openDemo(page)
    await page.goto('/plan/sprung', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('jump-choose-input').setInputFiles({ name: 'sprung.webm', mimeType: 'video/webm', buffer: pruefvideo('webm') })
    await page.getByTestId('jump-analyze').click({ timeout: 30_000 })
    const ende = page.getByTestId('jump-done').or(page.getByTestId('jump-error'))
    await expect(ende).toBeVisible({ timeout: 90_000 })
    // Voraussetzung: Die Erkennung wurde wirklich gerufen und ist gescheitert.
    expect(await page.evaluate(() => (window as unknown as { rufe: () => number }).rufe())).toBe(ab + 1)
    console.log(`[${test.info().project.name}] ${name}: ${await ende.getAttribute('data-testid')} «${(await ende.innerText()).replace(/\s+/g, ' ').slice(0, 160)}»`)
    await expect(page.getByTestId('jump-done')).toBeVisible()
    // Der Hinweis nennt den Ausfall, und von Hand geht es weiter.
    await expect(page.getByTestId('jump-model-failed')).toContainText('Erkennung ist ausgefallen')
    await page.getByTestId('jump-manual').click()
    await expect(page.getByTestId('jump-manual')).toHaveCount(0)
  })

test('Laufvideo, Erkennung scheitert nach zehn Bildern: Der Hinweis nennt die Erkennung, nicht das Video', async ({ page }) => {
  test.setTimeout(120_000)
  await page.addInitScript(() => {
    let n = 0
    ;(globalThis as unknown as { __KYDON_POSE_REPLAY__: () => null }).__KYDON_POSE_REPLAY__ = () => {
      if (n++ >= 10) throw new Error('Erkennung im Prüffall gescheitert')
      return null
    }
  })
  await openDemo(page)
  await page.goto('/training/laufanalyse', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('gait-file').setInputFiles({ name: 'lauf.webm', mimeType: 'video/webm', buffer: pruefvideo('webm') })
  await expect(page.getByTestId('gait-error')).toContainText('Die Erkennung ist ausgefallen', { timeout: 90_000 })
  // Tipps zur Aufnahme wären hier irreführend.
  await expect(page.getByTestId('gait-error')).not.toContainText('ganzer Körper im Bild')
})
