import { test } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { openDemo } from '../tests/helpers'

/**
 * R11.8 (docs/r11/ux-ui.md): Erfassen im Training — wie viele Tipps braucht ein
 * Satz, wie gross sind die Bedienelemente im Satz-Log, passt alles bei
 * schmalen Breiten, hochkant und quer, hell und dunkel. Keine Prüfung —
 * Messwerte als JSON plus Bildschirmaufnahmen.
 *
 * Aufruf: npx playwright test -c playwright.mockups.config.ts mockups/r11-erfassen.spec.ts --project=phone
 */
const OUT = 'design/redesign/r11/ux/erfassen'
const LAGEN = [
  { name: '320-hoch', w: 320, h: 640 },
  { name: '360-hoch', w: 360, h: 780 },
  { name: '390-hoch', w: 390, h: 844 },
  { name: '667-quer', w: 667, h: 375 },
  { name: '844-quer', w: 844, h: 390 },
]

test('R11.8 Erfassen im Training', async ({ page }) => {
  test.setTimeout(600_000)
  mkdirSync(OUT, { recursive: true })
  const messung: Record<string, unknown>[] = []
  for (const theme of ['light', 'dark'] as const) {
    await openDemo(page)
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme })
    await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
    for (const lage of LAGEN) {
      await page.setViewportSize({ width: lage.w, height: lage.h })
      await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
      await page.getByTestId('free-search').fill('Kniebeuge')
      await page.getByTestId('free-add-EX_STR_BAR_001_KNIEBEUGE').click()
      await page.getByTestId('free-build-start').click()
      await page.getByTestId('setlog-stage-close').click()
      await page.getByTestId('setlog-done-set').waitFor()
      await page.waitForTimeout(300)
      const r = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth
        const vh = window.innerHeight
        const ziele = [...document.querySelectorAll('[data-testid^="setlog-"]')]
          .filter((e) => e.matches('button, input, [role=button]'))
          .map((e) => {
            const b = e.getBoundingClientRect()
            return { id: e.getAttribute('data-testid'), w: Math.round(b.width), h: Math.round(b.height), sichtbar: b.bottom <= vh && b.top >= 0 }
          })
        const fertig = document.querySelector('[data-testid="setlog-done-set"]')!.getBoundingClientRect()
        return {
          ueberlauf: document.documentElement.scrollWidth - vw,
          ziele,
          unter44: ziele.filter((z) => z.w < 44 || z.h < 44).map((z) => z.id),
          fertigImBild: fertig.bottom <= vh && fertig.top >= 0,
          fertigGroesse: { w: Math.round(fertig.width), h: Math.round(fertig.height) },
        }
      })
      await page.screenshot({ path: `${OUT}/${theme}-${lage.name}.jpeg`, type: 'jpeg', quality: 70 })
      // Tipps für einen Satz mit vorbelegten Werten: «Satz erledigt» genügt?
      const vorher = await page.getByTestId('setlog-focus-set').textContent()
      await page.getByTestId('setlog-done-set').click()
      await page.waitForTimeout(300)
      const nachher = await page.getByTestId('setlog-focus-set').textContent().catch(() => null)
      messung.push({ theme, lage: lage.name, ...r, einTippGespeichert: vorher !== nachher, satzVorher: vorher, satzNachher: nachher })
    }
  }
  writeFileSync(`${OUT}/messung.json`, JSON.stringify(messung, null, 2))
})
