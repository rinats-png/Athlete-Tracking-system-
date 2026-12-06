import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'

/**
 * Die Farbrollen der App, gemessen an der gerenderten Oberfläche.
 *
 * WARUM DIESE DATEI EXISTIERT
 *
 * Eine Palette wird nach Aussehen gewählt und nach Lesbarkeit verantwortet.
 * Beim Umstellen auf die neue Palette fiel auf, dass zwei Rollen der alten
 * Fassung die Schwelle nie erreicht hatten: «warning» stand als Schriftfarbe
 * bei 1,6:1 auf hellem Grund — sichtbar nur für den, der weiss, wo er
 * hinsehen muss. Ohne eine Messung fällt so etwas erst dem Nutzer auf, und
 * der sagt es niemandem.
 *
 * Gemessen wird gegen WCAG 2.1 AA:
 *   4,5:1 für Fliesstext
 *   3,0:1 für grosse Schrift, Bedienelemente und Diagrammlinien
 *
 * Trennlinien und Gitter tragen keine Bedeutung und stehen deshalb nicht in
 * dieser Liste — eine Linie, die man kaum sieht, ist eine Gestaltungsfrage,
 * keine Zugänglichkeitsfrage.
 */

const BODY_TEXT = 4.5
const LARGE_OR_UI = 3.0

function contrast(a: [number, number, number], b: [number, number, number]): number {
  const lum = (rgb: [number, number, number]) => {
    const [r, g, bl] = rgb.map((v) => {
      const c = v / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Liest die Farbrollen so aus, wie der Browser sie tatsächlich auflöst. */
async function roles(page: import('@playwright/test').Page, scope = '') {
  return page.evaluate((scopeClass) => {
    const probe = document.createElement('span')
    probe.className = scopeClass
    document.body.appendChild(probe)
    const style = getComputedStyle(probe)
    const read = (name: string): [number, number, number] => {
      probe.style.color = style.getPropertyValue(name).trim()
      const parsed = getComputedStyle(probe).color.match(/\d+(\.\d+)?/g) ?? []
      return [Number(parsed[0]), Number(parsed[1]), Number(parsed[2])]
    }
    const names = [
      'plane', 'surface', 'surface-raised', 'surface-sunken',
      'ink', 'ink-secondary', 'ink-muted',
      'accent', 'accent-ink', 'accent-text',
      'series-1', 'series-2', 'series-3', 'reference',
      'good', 'warning', 'critical', 'delta-up', 'delta-down',
      'line-strong', 'focus', 'energy', 'energy-ink',
    ]
    const out: Record<string, [number, number, number]> = {}
    for (const name of names) out[name] = read(`--${name}`)
    probe.remove()
    return out
  }, scope)
}

const GROUNDS = ['plane', 'surface', 'surface-raised', 'surface-sunken'] as const

/** Schrift- und Grafikrollen mit ihrer Mindestschwelle. */
const ON_GROUND: [string, number][] = [
  ['ink', BODY_TEXT],
  ['ink-secondary', BODY_TEXT],
  ['ink-muted', BODY_TEXT],
  ['accent-text', BODY_TEXT],
  ['good', BODY_TEXT],
  ['warning', BODY_TEXT],
  ['critical', BODY_TEXT],
  ['delta-up', BODY_TEXT],
  ['delta-down', BODY_TEXT],
  ['series-1', LARGE_OR_UI],
  ['series-2', LARGE_OR_UI],
  ['series-3', LARGE_OR_UI],
  ['reference', LARGE_OR_UI],
  ['line-strong', LARGE_OR_UI],
  ['focus', LARGE_OR_UI],
]

for (const theme of ['light', 'dark'] as const) {
  test.describe(`Farbkontraste (${theme})`, () => {
    test.beforeEach(async ({ page }) => {
      await openGuest(page)
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
    })

    test('jede Schriftrolle ist auf jeder Fläche lesbar', async ({ page }) => {
      const role = await roles(page)
      const failures: string[] = []
      for (const ground of GROUNDS) {
        for (const [name, threshold] of ON_GROUND) {
          const ratio = contrast(role[name], role[ground])
          if (ratio < threshold) {
            failures.push(`${name} auf ${ground}: ${ratio.toFixed(2)}:1 (nötig ${threshold}:1)`)
          }
        }
      }
      expect(failures).toEqual([])
    })

    test('die Schrift auf der Akzentfläche ist lesbar', async ({ page }) => {
      const role = await roles(page)
      // Buttons tragen Fliesstextgrösse — hier gilt die strengere Schwelle.
      expect(contrast(role['accent-ink'], role.accent)).toBeGreaterThanOrEqual(BODY_TEXT)
    })

    test('die Datenreihen tragen unterscheidbare Farben und ausreichend Flächenkontrast', async ({ page }) => {
      const role = await roles(page)
      const series = ['series-1', 'series-2', 'series-3']
      expect(new Set(series.map((name) => role[name].join(','))).size).toBe(series.length)
      for (const name of series) expect(contrast(role[name], role.surface)).toBeGreaterThanOrEqual(LARGE_OR_UI)
    })

    test('die Schrift auf Bernstein ist in der Timeranzeige lesbar', async ({ page }) => {
      const role = await roles(page)
      expect(contrast(role['energy-ink'], role.energy)).toBeGreaterThanOrEqual(BODY_TEXT)
    })

    test('lokale Mess- und Trainingsflächen lösen vollständige Farbrollen auf', async ({ page }) => {
      const mineral = await roles(page, 'mineral-surface')
      const slate = await roles(page, 'scope-dark')
      expect(mineral.plane).toEqual(theme === 'light' ? [230, 229, 223] : [80, 83, 86])
      expect(slate.plane).toEqual([80, 83, 86])
      for (const role of [mineral, slate]) {
        expect(contrast(role.ink, role.surface)).toBeGreaterThanOrEqual(BODY_TEXT)
        expect(contrast(role['line-strong'], role['surface-sunken'])).toBeGreaterThanOrEqual(LARGE_OR_UI)
      }
    })
  })
}
