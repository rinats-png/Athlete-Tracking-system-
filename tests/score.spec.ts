import { readFileSync } from 'node:fs'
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

test.describe('Leertexte und Jahreskarte versprechen nichts', () => {
  test('der leere Befund behauptet keinen Vergleich, der nicht stattfand', () => {
    for (const sprache of ['de', 'en', 'es', 'fr', 'nl', 'da', 'nb', 'sv']) {
      const extra = JSON.parse(readFileSync(`src/i18n/${sprache}.extra.json`, 'utf8'))
      // Früher: «Keine Achse liegt deutlich über oder unter den anderen … drei Achsen mit Messwerten».
      // Den Satz führt heute die Stärkenliste (`staerken.leer`, `staerken.keine`).
      for (const text of [extra.staerken.leer, extra.staerken.keine] as string[]) {
        expect(text, sprache).not.toMatch(/Keine Achse|No axis|Ningún eje|Aucun axe|Geen as|Ingen aks|Ingen axel|Vergleich|compar|vergelijk|sammenlign|jämför/i)
        expect(text, sprache).toMatch(/belegen|Belegtes|shown|substantiated|demostr|établi|aan te tonen|onderbouwd|dokument|beläggas|belagt/i)
      }
    }
  })

  test('ohne eingestufte Achse zeichnet die Jahreskarte kein Netz und erklärt keines', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { karte: string[]; punkte: number }
      w.karte = []
      w.punkte = 0
      const p = CanvasRenderingContext2D.prototype
      const text = p.fillText
      p.fillText = function (s: string, ...rest) {
        w.karte.push(s)
        return text.call(this, s, ...rest)
      }
    })
    await openDemo(page)
    await page.goto('/analyse/jahr', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => page.evaluate(() => (window as unknown as { karte: string[] }).karte.join(' '))).toMatch(/\d+ von \d+ Achsen gemessen/)
    const karte = await page.evaluate(() => (window as unknown as { karte: string[] }).karte.join(' '))
    expect(karte).not.toMatch(/eingestufte Achsen haben eine Länge/)
    expect(karte).toMatch(/Keine medizinische Aussage/)
    // Unbekannte Schwankung ist weder «innerhalb» noch «keine Veränderung» (Regel 7).
    expect(karte).toMatch(/Schwankung noch unbekannt/)
    expect(karte).not.toMatch(/innerhalb der Schwankung|Keine Veränderung über/)
    // Die gemessenen Achsen stehen mit Namen da.
    expect(karte).toMatch(/Griffkraft/)
  })
})
