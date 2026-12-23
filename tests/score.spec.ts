import { expect, test } from '@playwright/test'
import { axisCoverage, unratedAxesBlocking } from '../src/domain/performanceScore'
import type { RadarAxis } from '../src/types/domain'
import { openDemo, openGuest } from './helpers'

/**
 * Kein Gesamtwert und keine Ausgewogenheit (Betreiberentscheide 02 und 03,
 * Doktrin §9): Achsen stehen einzeln, und kein Satz verspricht eine Zahl,
 * die durch Messen nicht zu erreichen ist.
 */

function axis(axisId: string, score: number | null, hasData = true): RadarAxis {
  return { axisId, dimension: null, score, testCount: score == null ? 0 : 2, latestPerformedAt: null, hasData }
}

const VERBOTEN = /fehlen noch \d+ Achsen|Ausgewogenheit|Gesamtleistung|Mittel der Perzentile/

test.describe('Achsen statt Gesamtwert', () => {
  test('gemessen ohne Einstufung zählt weder als eingestuft noch als leer', () => {
    const axes = [axis('a', 60), axis('b', null), axis('c', null, false)]
    expect(axisCoverage(axes)).toEqual({ rated: 1, measuredUnrated: 1 })
    expect(unratedAxesBlocking(axes, 2)).toBe(1)
    expect(unratedAxesBlocking(axes, 3)).toBe(0)
  })

  test('kein Bildschirm zeigt Gesamtwert, Ausgewogenheit oder dafür fehlende Achsen', async ({ page }) => {
    await openDemo(page)
    for (const path of ['/uebersicht', '/analyse', '/performance', '/analyse/jahr']) {
      await page.goto(path, { waitUntil: 'networkidle' })
      await expect(page.locator('main h1').first(), path).toBeVisible()
      expect(await page.getByRole('main').innerText(), path).not.toMatch(VERBOTEN)
    }
  })

  test('auch ohne Messungen steht nirgends, wie viele Achsen für eine Zahl fehlen', async ({ page }) => {
    await openGuest(page)
    for (const path of ['/', '/uebersicht', '/analyse']) {
      await page.goto(path, { waitUntil: 'networkidle' })
      expect(await page.getByRole('main').innerText(), path).not.toMatch(VERBOTEN)
    }
  })
})
