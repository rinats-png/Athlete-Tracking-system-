import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'
import { pruefvideo } from './auslieferungHelfer'

/**
 * Unabhängige Abnahme: Das erste Bild eines Videos kann eintreffen, bevor `play()` bestätigt ist.
 * Die Auswertung hält dann an, und der Browser lehnt das schwebende `play()` mit AbortError ab
 * (HTML-Standard, «reject pending play promises»). Das ist kein Lesefehler und kein Videoende.
 * Nachgestellt, indem die Bestätigung 50 ms später kommt; der letzte Fall misst nur, ob es im
 * echten Browser vorkommt.
 */
type Zaehler = { bilder: number; abgelehnt: string[] }

/** `ab`: ab dem wievielten `play()` die Bestätigung 50 ms später kommt; ohne Angabe wird nur gezählt. */
async function auswertung(page: Page, ab: number, letztes = 1e9) {
  await page.addInitScript(([ab, letztes]) => {
    const z: { bilder: number; abgelehnt: string[] } = ((window as unknown as { zaehler: unknown }).zaehler = { bilder: 0, abgelehnt: [] })
    const { play, pause, requestVideoFrameCallback: melde } = HTMLVideoElement.prototype
    const schwebend = new WeakMap<HTMLMediaElement, ((e: DOMException) => void)[]>()
    let n = 0
    HTMLVideoElement.prototype.requestVideoFrameCallback = function (cb) {
      return melde.call(this, (a, b) => { if (z.bilder < letztes) { z.bilder++; cb(a, b) } })
    }
    HTMLMediaElement.prototype.play = function () {
      const nr = ++n
      const echt = play.call(this)
      echt.catch((e: DOMException) => z.abgelehnt.push(`play ${nr} nach ${z.bilder} Bildern: ${e.name}`))
      if (nr < ab) return echt
      return new Promise<void>((ok, nein) => {
        schwebend.set(this, [...(schwebend.get(this) ?? []), nein])
        echt.then(() => setTimeout(ok, 50), nein)
      })
    }
    HTMLMediaElement.prototype.pause = function () {
      for (const nein of schwebend.get(this) ?? []) nein(new DOMException('The play() request was interrupted by a call to pause().', 'AbortError'))
      schwebend.delete(this)
      pause.call(this)
    }
  }, [ab, letztes])
  await openDemo(page)
  await page.route(/\/models\/pose_landmarker_.*\.task$/, (r) => r.abort())
  await page.goto('/plan/sprung', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('jump-choose-input').setInputFiles({ name: 'sprung.webm', mimeType: 'video/webm', buffer: pruefvideo('webm') })
  await page.getByTestId('jump-analyze').click({ timeout: 30_000 })
  const ende = page.getByTestId('jump-done').or(page.getByTestId('jump-error'))
  await expect(ende).toBeVisible({ timeout: 90_000 })
  const z = await page.evaluate(() => (window as unknown as { zaehler: Zaehler }).zaehler)
  const ergebnis = await ende.getAttribute('data-testid')
  console.log(`[${test.info().project.name}] ab ${ab}: ${ergebnis}, ${z.bilder} Bilder, abgelehnt ${JSON.stringify(z.abgelehnt.slice(0, 5))} (${z.abgelehnt.length})`)
  if (ergebnis === 'jump-done') console.log(`  Anzeige: ${(await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 700)}`)
  return { ergebnis, bilder: z.bilder }
}

// Das Prüfvideo hat 90 Bilder in 3 s; ein paar übersprungene sind erlaubt.
for (const [name, ab] of [
  ['erstes play() spät bestätigt', 1],
  ['erst ein späteres play() spät bestätigt', 10],
  ['unverändert, nur gezählt', 1e9],
] as const)
  test(`Sprungvideo, ${name}: die Auswertung liest das ganze Video`, async ({ page }) => {
    test.skip(process.env.VITE_TRAINING_PLAN !== 'preview', 'Bereich nur im Vorschaubau sichtbar (VITE_TRAINING_PLAN=preview)')
    test.setTimeout(180_000)
    const { ergebnis, bilder } = await auswertung(page, ab)
    expect(ergebnis).toBe('jump-done')
    expect(bilder).toBeGreaterThan(75)
    await expect(page.getByTestId('jump-early')).toHaveCount(0)
  })

test('Sprungvideo, nach 20 Bildern kommt keines mehr: Das Ergebnis sagt, dass das Video nicht ganz gelesen ist', async ({ page }) => {
  test.skip(process.env.VITE_TRAINING_PLAN !== 'preview', 'Bereich nur im Vorschaubau sichtbar (VITE_TRAINING_PLAN=preview)')
  test.setTimeout(180_000)
  const { ergebnis, bilder } = await auswertung(page, 1e9, 20)
  expect(ergebnis).toBe('jump-done')
  expect(bilder).toBe(20)
  await expect(page.getByTestId('jump-early')).toBeVisible()
})
