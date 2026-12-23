import { expect, test } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { loadContentRoots } from '../src/i18n/contentRegistry'
import { APP_LOCALES } from '../src/i18n/locales'

/**
 * Steht jede Datei mit zweisprachigen Texten im Verzeichnis `contentRegistry.ts`?
 *
 * Fehlt eine, ergänzt beim Sprachwechsel niemand ihre Texte: In sechs Sprachen steht dann Englisch,
 * ohne Fehler und obwohl die Übersetzung in der Tabelle liegt. So geschehen am 23.12.2026, als Teile
 * von `pricing.ts` und `protocolV1.ts` in eigene Dateien wanderten (31 Texte).
 */

/** Dateien, die mit Absicht oder als bekannte Lücke fehlen. Neue nur mit Grund. */
const AUSNAHMEN: Record<string, string> = {
  'src/data/exercises.ts': 'bekannte Lücke: Übungsnamen nur deutsch und englisch',
  'src/data/referencesArchive.ts': 'bekannte Lücke: frühere Einordnungen nur deutsch und englisch',
  'src/data/referencesBase.ts': 'nur `PROTOKOLLHINWEIS` für Gruppen, die an keine Referenz gebunden sind',
  'src/data/referenceBase/texte.ts': 'gezeigt wird nur, was `referencesBase.ts` an eine Referenz bindet; das erreicht das Verzeichnis',
}

const wurzel = fileURLToPath(new URL('../', import.meta.url))
const dateien = (dir: string): string[] =>
  readdirSync(wurzel + dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? dateien(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []))

type Paar = { de: string; en: string }
/** Alle `{ de, en }`-Objekte unter `node`, wie `augmentContent` sie findet. */
function paare(node: unknown, found = new Set<Paar>(), seen = new WeakSet<object>()): Set<Paar> {
  if (!node || typeof node !== 'object' || seen.has(node)) return found
  seen.add(node)
  const o = node as Record<string, unknown>
  if (typeof o.de === 'string' && typeof o.en === 'string') return found.add(o as Paar)
  for (const v of node instanceof Map ? node.values() : Object.values(o)) paare(v, found, seen)
  return found
}

test('jeder zweisprachige Text einer Datendatei wird vom Verzeichnis erreicht', async () => {
  test.setTimeout(120_000)
  const erreicht = paare(await loadContentRoots())
  const fehlt: Record<string, string[]> = {}
  let geprueft = 0
  for (const datei of [...dateien('src/data'), ...dateien('src/domain')]) {
    // `import.meta.glob` gibt es nur im Bau; solche Dateien dürfen darum selbst keine Texte tragen.
    const text = readFileSync(wurzel + datei, 'utf8')
    if (/= import\.meta\.glob/.test(text)) {
      expect(text, datei).not.toMatch(/\bde:\s*['"`]/)
      continue
    }
    const eigene = paare({ ...((await import(wurzel + datei)) as object) })
    geprueft += eigene.size
    const offen = [...eigene].filter((p) => !erreicht.has(p)).map((p) => p.en)
    if (offen.length > 0) fehlt[datei] = offen
  }
  expect(geprueft).toBeGreaterThan(1_000)
  for (const [datei, texte] of Object.entries(fehlt)) if (!(datei in AUSNAHMEN)) expect.soft(texte, `${datei} fehlt in src/i18n/contentRegistry.ts`).toEqual([])
  expect(Object.keys(AUSNAHMEN).filter((d) => !(d in fehlt)), 'Ausnahme überholt: bitte streichen').toEqual([])
})

test('was das Verzeichnis erreicht, hat in jeder Sprache eine Übersetzung', async () => {
  const texte = [...new Set([...paare(await loadContentRoots())].map((p) => p.en))]
  for (const lang of APP_LOCALES.filter((l) => l !== 'de' && l !== 'en')) {
    const tabelle = JSON.parse(readFileSync(`${wurzel}src/i18n/content/${lang}.json`, 'utf8')) as Record<string, string>
    expect.soft(texte.filter((en) => !tabelle[en]), lang).toEqual([])
  }
})
