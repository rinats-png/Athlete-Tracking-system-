import { test, expect } from '@playwright/test'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { PRUEF_DIST } from '../playwright.config'

/**
 * R13-W: Das interne Validierungs-Dashboard und die Werkzeuge unter tools/motion-validation
 * gehören nie in den App-Produktionsbau (R13.16). Ohne Server lauffähig:
 *   KYDON_NO_SERVER=1 npx playwright test tests/r13Werkzeuge.spec.ts --project=phone
 */

const MARKE = 'KYDON-R13-DASHBOARD-INTERN'

function dateien(ordner: string): string[] {
  const aus: string[] = []
  for (const e of readdirSync(ordner, { withFileTypes: true })) {
    const p = join(ordner, e.name)
    if (e.isDirectory()) aus.push(...dateien(p))
    else aus.push(p)
  }
  return aus
}

const TEXT = /\.(html|js|mjs|css|json|webmanifest|txt|map|ts|tsx)$/

test.describe('R13: internes Dashboard nicht im Produktionsbau', () => {
  test('App-Quellen verweisen nicht auf tools/motion-validation', () => {
    for (const ordner of ['src', 'public']) {
      if (!existsSync(ordner)) continue
      for (const f of dateien(ordner).filter((x) => TEXT.test(x) && statSync(x).size < 5_000_000)) {
        const inhalt = readFileSync(f, 'utf8')
        expect(inhalt.includes('tools/motion-validation'), `${f} verweist auf tools/motion-validation`).toBe(false)
        expect(inhalt.includes(MARKE), `${f} enthält Dashboard-Code`).toBe(false)
      }
    }
  })

  test('Dashboard trägt die Marke, damit die Prüfung greift', () => {
    for (const f of ['index.html', 'app.js', 'serve.mjs', 'vergleich.js'])
      expect(readFileSync(join('tools/motion-validation/dashboard', f), 'utf8')).toContain(MARKE)
  })

  test('Produktionsbau enthält weder Dashboard noch Werkzeuge noch Rohdatenpfade', () => {
    test.skip(!existsSync(PRUEF_DIST), `${PRUEF_DIST} fehlt – erst bauen (npm run build oder scripts/pruefbau.sh)`)
    const alle = dateien(PRUEF_DIST)
    expect(alle.filter((f) => /motion-validation|fiftyone|dashboard[\\/]beispiel/i.test(f))).toEqual([])
    for (const f of alle.filter((x) => TEXT.test(x))) {
      const inhalt = readFileSync(f, 'utf8')
      expect(inhalt.includes(MARKE), `${f} enthält Dashboard-Code`).toBe(false)
      expect(inhalt.includes('kydon-daten'), `${f} enthält einen Rohdatenpfad`).toBe(false)
      expect(inhalt.includes('/api/berichte'), `${f} enthält die Dashboard-Schnittstelle`).toBe(false)
    }
  })
})
