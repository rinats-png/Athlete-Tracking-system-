import { expect, test } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { ARCHIVED_REFERENCES } from '../src/data/referencesArchive'
import { augmentContent, loadContentRoots, registerLateContent } from '../src/i18n/contentRegistry'
import { APP_LOCALES } from '../src/i18n/locales'
import { PLAN_OFF_REASON, PLAN_ON, openGuest } from './helpers'

/**
 * Steht jede Datei mit zweisprachigen Texten im Verzeichnis `contentRegistry.ts`?
 *
 * Fehlt eine, ergänzt beim Sprachwechsel niemand ihre Texte: In sechs Sprachen steht dann Englisch,
 * ohne Fehler und obwohl die Übersetzung in der Tabelle liegt. So geschehen am 23.12.2026, als Teile
 * von `pricing.ts` und `protocolV1.ts` in eigene Dateien wanderten (31 Texte).
 */

/** Dateien, die mit Absicht fehlen. Neue nur mit Grund. */
const AUSNAHMEN: Record<string, string> = {
  'src/data/referencesBase.ts': 'nur `PROTOKOLLHINWEIS` für Gruppen, die an keine Referenz gebunden sind',
  'src/data/referenceBase/texte.ts': 'gezeigt wird nur, was `referencesBase.ts` an eine Referenz bindet; das erreicht das Verzeichnis',
}

const wurzel = fileURLToPath(new URL('../', import.meta.url))
const dateien = (dir: string): string[] =>
  readdirSync(wurzel + dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? dateien(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []))

/** Das Verzeichnis und was erst mit seinem Bildschirm kommt (`registerLateContent`). */
const alleInhalte = async () => [...(await loadContentRoots()), ARCHIVED_REFERENCES]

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
  const erreicht = paare(await alleInhalte())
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
  const texte = [...new Set([...paare(await alleInhalte())].map((p) => p.en))]
  for (const lang of APP_LOCALES.filter((l) => l !== 'de' && l !== 'en')) {
    const tabelle = JSON.parse(readFileSync(`${wurzel}src/i18n/content/${lang}.json`, 'utf8')) as Record<string, string>
    expect.soft(texte.filter((en) => !tabelle[en]), lang).toEqual([])
  }
})

test('Übungsnamen und Archiv: übersetzt, je Sprache eindeutig', async () => {
  const { EXERCISES } = await import('../src/data/exercises')
  for (const lang of ['fr', 'es', 'nl', 'sv', 'da', 'nb']) {
    const tabelle = JSON.parse(readFileSync(`${wurzel}src/i18n/content/${lang}.json`, 'utf8')) as Record<string, string>
    expect([...paare(ARCHIVED_REFERENCES)].map((p) => p.en).filter((en) => !tabelle[en]), lang).toEqual([])
    const namen = EXERCISES.map((e) => tabelle[e.name.en])
    expect(EXERCISES.filter((_, i) => !namen[i]).map((e) => e.key), lang).toEqual([])
    expect(new Set(namen).size, `${lang}: zwei Übungen mit demselben Namen`).toBe(namen.length)
  }
})

test('spät geladene Inhalte: übersetzt, ob die Sprache vorher oder nachher kommt', async () => {
  // Eigene Sprache und eigener Text: Die Kataloge teilt sich dieser Prüflauf mit anderen Dateien.
  const text = 'only in this test case'
  const root = { note: { de: 'nur in diesem Prüffall', en: text } as Record<string, string> }
  await augmentContent('x1', { [text]: 'eins' })
  registerLateContent(root)
  await augmentContent('x2', { [text]: 'zwei' })
  expect(root.note).toMatchObject({ x1: 'eins', x2: 'zwei' })
})

test('das Archiv gehört nicht zu den Inhalten, die jeder Start lädt', () => {
  expect(readFileSync(`${wurzel}src/i18n/contentRegistry.ts`, 'utf8')).not.toContain('referencesArchive')
})

test('Bildschirm: Übungssuche in jeder Sprache', async ({ page }) => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  await openGuest(page)
  for (const [lang, suche, name] of [['fr', 'fentes', 'Fentes'], ['es', 'zancadas', 'Zancadas'], ['nl', 'ausfall', 'Lunges'], ['sv', 'utfallssteg', 'Utfallssteg'], ['da', 'lunges', 'Lunges'], ['nb', 'utfall', 'Utfall']]) {
    await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
    await page.goto('/plan/uebungen', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('exercise-library').getByRole('radio').nth(1).click()
    await page.getByTestId('exlib-search').fill(suche)
    await expect(page.getByTestId('exlib-item-lunge')).toContainText(name)
  }
})
