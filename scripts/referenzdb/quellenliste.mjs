// Sammelt die sichtbaren Quellenangaben der App als JSON-Liste, eine Zeile je Quelle an ihrer Aussage.
// Aufruf: node scripts/referenzdb/quellenliste.mjs [ziel.json]      (ohne Ziel: Standardausgabe)
// Gelesen wird der Arbeitsstand unter src/, nie das Netz. Verwendet von quellenabgleich.py.
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const SRC = join(WURZEL, 'src')
const json = (pfad) => JSON.parse(readFileSync(join(SRC, pfad), 'utf8'))

const MODULE = {
  trainingRules: ['TRAINING_SOURCES', 'TRAINING_RULES'],
  progressionRules: ['PROGRESSION_SOURCES', 'PROGRESSION_RULES', 'DOUBLE_PROGRESSION', 'YOUTH_TECHNIQUE_FIRST'],
  setFormats: ['SET_FORMATS', 'PAIR_METHODS'],
  clockFormats: ['CLOCK_FORMATS', 'NAMED_PRESETS', 'CLOCK_TIMER_METHODS'],
  builtInMethods: ['BUILT_IN_METHODS'],
  mobility: ['METHOD_NOTES'],
  measurementError: ['PUBLISHED_ERRORS'],
  references: ['REFERENCES', 'REFERENCE_GAPS'],
  jumpValidation: ['JUMP_SOURCES'],
  barPathValidation: ['BAR_PATH_SOURCES'],
  fuelRules: ['FUEL_SOURCES', 'FUEL_RULES'],
  testProcedureLibrary: ['LIBRARY_PROCEDURES'],
}

async function laden() {
  const ordner = mkdtempSync(join(tmpdir(), 'quellenliste-'))
  try {
    const zeilen = Object.entries(MODULE).map(([m, namen]) => `export { ${namen.join(', ')} } from '@/data/${m}'`)
    zeilen.push("export { FORMULA_REGISTRY } from '@/domain/formulaRegistry'", "export { BIOMECH_SOURCES } from '@/domain/biomech/sources'")
    const ziel = join(ordner, 'app.mjs')
    await build({
      stdin: { contents: zeilen.join('\n'), resolveDir: SRC, loader: 'ts' },
      bundle: true, platform: 'node', format: 'esm', alias: { '@': SRC }, define: { 'import.meta.env': '{}' }, outfile: ziel, logLevel: 'error',
    })
    return await import(pathToFileURL(ziel).href)
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}

const flach = (o, vor = '') =>
  Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flach(v, `${vor}${k}.`) : [[`${vor}${k}`, v]]))
// «Name 2016», «Name & Name (2016», «Name et al. 2016», «Name u. a. 2016»
const NAME_JAHR = /[A-ZÅØÄÖÜ][\w'’\-øåéíäöü]+(?:(?: et al\.?| u\. ?a\.|(?:,? (?:&|und) |, )[A-Z][\w\-øåéíäöü]+| (?:JA|AR|IS))*,? ?\(?)(?:,? ?)\(?(?:19|20)\d\d/g

export async function quellenliste() {
  const a = await laden()
  const texte = [json('i18n/de.json'), json('i18n/de.extra.json')]
  const text = (pfad) => texte.map((t) => pfad.split('.').reduce((o, k) => o?.[k], t)).find((x) => x != null)
  const aus = []
  const dazu = (ort, schluessel, quelle, link) => aus.push({ ort, schluessel, quelle, link: link || null })

  for (const datei of readdirSync(join(SRC, 'data/library/exerciseTexts')).filter((f) => f.endsWith('.json')).sort())
    for (const [id, u] of Object.entries(json(`data/library/exerciseTexts/${datei}`))) for (const s of u.sources ?? []) dazu('Übungstext', id, s.label, s.url)
  for (const r of a.TRAINING_RULES) for (const id of r.evidence.sourceIds) dazu('Planregel', r.id, a.TRAINING_SOURCES[id].citation, a.TRAINING_SOURCES[id].url)
  const uhr = Object.entries(a.CLOCK_TIMER_METHODS).map(([id, m]) => ({ ...m, id }))
  for (const m of [...a.SET_FORMATS, ...a.PAIR_METHODS, ...a.CLOCK_FORMATS, ...a.NAMED_PRESETS, ...a.BUILT_IN_METHODS, ...a.METHOD_NOTES, ...uhr])
    for (const s of m.sources) dazu('Methode', m.id, s.label, s.url)
  for (const e of a.PUBLISHED_ERRORS) dazu('Messfehler', e.id, e.source.title, e.source.doi)
  const gesehen = new Set()
  for (const r of a.REFERENCES) {
    const k = `${r.testSlug}|${r.source.study}`
    if (!gesehen.has(k)) dazu('Vergleichswert', r.testSlug, r.source.study, null)
    gesehen.add(k)
  }
  for (const l of a.REFERENCE_GAPS) if (l.source) dazu('Lückenhinweis', l.testSlugs?.join(', ') ?? l.subject, l.source.study, l.source.doi)
  for (const f of a.FORMULA_REGISTRY)
    if (f.reference) for (const q of (text(`formulaText.${f.metricKey}.reference`) ?? f.reference).split('; ')) dazu('Formel', f.metricKey, q, null)
  for (const r of json('data/library/programIndex.json').methodRules) for (const q of r.evidence_refs ?? []) dazu('Programmregel', r.rule_id, q.cite, q.doi)
  for (const r of a.FUEL_RULES) for (const id of r.evidence.sourceIds) dazu('Ernährungsregel', r.id, a.FUEL_SOURCES[id].citation, a.FUEL_SOURCES[id].url)
  for (const [k, v] of texte.flatMap((t) => flach(t))) {
    if (typeof v !== 'string' || /^(formulaText|legal)/.test(k)) continue
    for (const q of new Set(v.match(NAME_JAHR) ?? [])) if (!q.startsWith('Einzelübung')) dazu('Fliesstext', k, q, null)
  }
  // Quellenlisten, die nicht an einer einzelnen Regel hängen
  for (const [ort, liste] of [['Sprungmessung', a.JUMP_SOURCES], ['Hantelweg', a.BAR_PATH_SOURCES], ['Progression', a.PROGRESSION_SOURCES], ['Ernährungsquelle', a.FUEL_SOURCES]])
    for (const [id, s] of Object.entries(liste)) if (ort !== 'Ernährungsquelle' || !aus.some((x) => x.quelle === s.citation)) dazu(ort, id, s.citation, s.url)
  for (const [id, s] of Object.entries(a.BIOMECH_SOURCES)) dazu('Bewegungsanalyse', id, s.citation, s.doi)
  for (const q of new Set(Object.values(a.LIBRARY_PROCEDURES).map((p) => p.origin).filter(Boolean))) dazu('Testablauf', 'origin', q, null)
  return aus
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const roh = JSON.stringify(await quellenliste(), null, 1) + '\n'
  if (process.argv[2]) writeFileSync(process.argv[2], roh)
  else process.stdout.write(roh)
}
