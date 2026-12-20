#!/usr/bin/env node
/**
 * Pflege der Übersetzungen der Trainingsbibliothek.
 *
 *   node scripts/libraryI18n.mjs                 Stand je Sprache und Bereich
 *   node scripts/libraryI18n.mjs missing <lang> [bereich]
 *                                                fehlende Texte als «Schlüssel<TAB>Deutsch»
 *   node scripts/libraryI18n.mjs check           Zahlen und Kennungen gegen Deutsch
 *   node scripts/libraryI18n.mjs prune           verwaiste Schlüssel entfernen
 *
 * Bereiche: exercises (Namen, Abschnitte, Varianten), texts_<KAT> (Ausführung,
 * Muskeln, Transfer je Kategorie), index (Planköpfe, Methodenregeln, Tests),
 * plans (Einheiten der Wochen). Tabellen: src/data/library/i18n/<lang>/<bereich>.json,
 * Schlüssel = textKey(deutscher Text). Welche Felder sichtbar sind, steht
 * allein in src/domain/libraryI18n.ts. Prüffall: tests/libraryI18n.spec.ts.
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { idsOf, mapExercise, mapExerciseText, mapPlanWeeks, mapProgramIndex, numbersOf, textKey, visibleTexts } from '../src/domain/libraryI18n.ts'

const root = new URL('..', import.meta.url).pathname
const lib = join(root, 'src/data/library')
const LANGS = ['en', 'fr', 'es', 'nl', 'da', 'sv', 'nb']
const read = (p) => JSON.parse(readFileSync(p, 'utf8'))

/** Bereich → sichtbare deutsche Texte. */
export function areas() {
  const out = {}
  out.exercises = visibleTexts(read(join(lib, 'exerciseRegistry.json')), (list, f) => list.map((e) => mapExercise(e, f)))
  for (const file of readdirSync(join(lib, 'exerciseTexts')).sort()) {
    const texts = read(join(lib, 'exerciseTexts', file))
    out[`texts_${file.replace('.json', '')}`] = visibleTexts(Object.values(texts), (xs, f) => xs.map((x) => mapExerciseText(x, f)))
  }
  out.index = visibleTexts(read(join(lib, 'programIndex.json')), mapProgramIndex)
  const weeks = readdirSync(join(lib, 'plans')).sort().flatMap((f) => read(join(lib, 'plans', f)))
  out.plans = visibleTexts(weeks, mapPlanWeeks)
  return out
}

const tablePath = (lang, area) => join(lib, 'i18n', lang, `${area}.json`)
const table = (lang, area) => (existsSync(tablePath(lang, area)) ? read(tablePath(lang, area)) : {})

const [cmd, lang, only] = process.argv.slice(2)
const all = areas()

if (!cmd) {
  for (const l of LANGS) {
    const parts = Object.entries(all).map(([a, texts]) => {
      const t = table(l, a)
      const miss = texts.filter((s) => !t[textKey(s)]).length
      return miss ? `${a} −${miss}` : null
    }).filter(Boolean)
    console.log(`${l}: ${parts.length ? parts.join(', ') : 'vollständig'}`)
  }
  const n = Object.values(all).reduce((a, t) => a + t.length, 0)
  console.log(`${n} Texte in ${Object.keys(all).length} Bereichen`)
} else if (cmd === 'missing') {
  for (const [a, texts] of Object.entries(all)) {
    if (only && a !== only) continue
    const t = table(lang, a)
    for (const s of texts) if (!t[textKey(s)]) console.log(`${a}\t${textKey(s)}\t${s}`)
  }
} else if (cmd === 'check') {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  let bad = 0
  for (const l of LANGS) {
    for (const [a, texts] of Object.entries(all)) {
      const t = table(l, a)
      for (const s of texts) {
        const tr = t[textKey(s)]
        if (!tr) continue
        if (!same(numbersOf(s), numbersOf(tr)) || !same(idsOf(s), idsOf(tr))) {
          bad++
          console.log(`${l}\t${a}\t${textKey(s)}\t${s}\n\t→ ${tr}`)
        }
      }
    }
  }
  if (bad) process.exit(1)
} else if (cmd === 'prune') {
  for (const l of LANGS) {
    for (const [a, texts] of Object.entries(all)) {
      if (!existsSync(tablePath(l, a))) continue
      const keep = new Set(texts.map(textKey))
      const t = table(l, a)
      const next = Object.fromEntries(Object.entries(t).filter(([k]) => keep.has(k)))
      mkdirSync(join(lib, 'i18n', l), { recursive: true })
      // Format der Tabellen im Repo: ein Eintrag je Zeile, ohne Einrückung (sonst ändert jedes «prune» alle Zeilen).
      writeFileSync(tablePath(l, a), JSON.stringify(next, null, 1).replace(/^ /gm, '') + '\n')
    }
  }
} else {
  console.error('unbekannter Befehl')
  process.exit(1)
}
