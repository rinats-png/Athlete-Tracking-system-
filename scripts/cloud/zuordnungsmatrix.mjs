/**
 * Zuordnungsmatrix: Formelregister, identifizierte Rechenwege, externe Schlüssel.
 *
 *   node scripts/cloud/zuordnungsmatrix.mjs             schreibt docs/sprint/ZUORDNUNGSMATRIX.md und .csv
 *   node scripts/cloud/zuordnungsmatrix.mjs --pruefen   bricht ab, wenn die Dateien nicht mehr zum Code passen
 *
 * Register, Rechenwege und Katalogschlüssel liest das Skript aus den Dateien.
 * Der Stand «abweichend» wird aus den Prüffällen dieses Zweigs neu bestimmt (`standVon`).
 * Von Hand gesetzt ist nur WEGE (welcher Rechenweg zu welchem Registereintrag
 * gehört) und, sobald der externe Abgleich gemacht ist, EXTERN. Beides wird
 * gegen den gelesenen Bestand geprüft: fehlende oder unbekannte Einträge brechen ab.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const WEGE = {
  one_rm_kg: ['B-01', 'B-06', 'C-50'],
  vo2max_ml_kg_min: ['A-72', 'B-19', 'B-20'],
  peak_power_w: ['B-10a', 'B-11'],
  sjft_index: ['B-37'],
  ftp_watt: ['B-26a'],
  grip_score: ['B-45'],
  fight_endurance_score: ['B-46'],
  run_economy_score: ['B-47'],
  bike_threshold_score: ['B-26b'],
  css_pace_s_100m: ['B-24a', 'B-25'],
  swim_technique_score: ['B-24b'],
  fatigue_index_percent: ['B-38a', 'B-38b', 'B-39', 'B-40a', 'B-40b', 'B-40c', 'B-41'],
  load_spike: ['C-03'],
  durability_retention_pct: ['C-18', 'C-19'],
  fuel_carbs_g_per_kg: ['C-40'],
  fuel_sport_carbs_g_per_kg: ['C-39'],
  run_vdot: ['C-24', 'C-25'],
  run_race_riegel: ['C-23', 'C-25'],
  run_form_banister: ['C-28'],
  run_load: ['C-27'],
  run_threshold_hr: ['C-26'],
  run_pace_same_hr: ['C-31'],
  run_intensity_rules: ['C-32'],
  fuel_load_level: ['C-40'],
  intra_carbs_g_per_h: ['C-41', 'C-42'],
  sweat_rate_l_per_h: ['C-41', 'C-44'],
  hrv_rmssd_ms: ['C-14'],
  sinclair_points: ['B-04', 'B-05'],
  avg_power_w: ['B-21b'],
  typical_error_percent: ['A-04', 'A-05', 'A-11'],
  load_monotony: ['C-04', 'C-28'],
  acute_chronic_ratio: ['C-05', 'C-28'],
  run_volume_jump: ['C-30'],
  run_taper_projection: ['A-34', 'C-29'],
  lactate_threshold_4mmol: ['B-33'],
  readiness_band: ['C-09', 'C-10'],
  e1rm_block_compare: ['C-52'],
  race_station_change: ['C-35'],
  hrv_artifact_rule: ['C-15'],
  critical_speed_m_s: ['B-28a', 'B-29', 'B-35', 'B-36'],
  d_prime_m: ['B-28b', 'B-29', 'B-35', 'B-36'],
  cs_see_m: ['B-28c'],
  mas_kmh: ['B-30a'],
  vo2max_ift_ml_kg_min: ['A-72', 'B-30b'],
  ruffier_index: ['B-31a'],
  dickson_index: ['B-31b'],
  stair_power_w: ['B-15'],
  rsi_m_s: ['B-13b', 'B-17b'],
  bosco_power_w_per_kg: ['B-14'],
  pmax_w_per_kg_fv: ['B-16'],
  speed_reserve_ratio: ['B-18b'],
  eccentric_utilization_ratio: ['B-18a'],
  cs_intensity_domains: ['B-34b'],
  swft_index: ['B-37'],
}

/**
 * Was sich seit der Mathematikprüfung am Weg selbst geändert hat oder dort
 * ungenau benannt ist. Das Protokoll vom 22.12. bleibt stehen, die Matrix nennt den heutigen Code.
 */
const HEUTE = {
  'B-34a': { stand: 'entfallen: Rechenweg nicht mehr im Code' },
  'B-35': { name: 'Sportmodul: Zeitfenster 2 bis 15 min für CS und D′' },
  'B-36': { name: 'Sportmodul: Regression über alle passenden Läufe (CS, D′)' },
}

/** Externe Schlüssel je Rechenweg. Leer, bis der Abgleich gemacht ist. */
const EXTERN = {}

const root = new URL('../../', import.meta.url)
const read = (p) => readFileSync(new URL(p, root), 'utf8')
const fail = (m) => {
  console.error(m)
  process.exit(1)
}

const registry = [...read('src/domain/formulaRegistry.ts').matchAll(/metricKey: '([^']+)',\s*source: '(\w+)'/g)].map(([, key, source]) => ({ key, source }))
const paths = read('docs/sprint/MATHEMATIK-PRUEFUNG.md')
  .split('\n')
  .filter((l) => /^\| [A-E]-[0-9]+[a-z]* \|/.test(l))
  .map((l) => {
    const c = l.slice(1, -1).split(/(?<!\\)\|/).map((x) => x.trim())
    return { nr: c[0], name: c[1], file: c[2], result: c.at(-1) }
  })
/**
 * Die Prüfung vom 22.12. ist ein Protokoll und bleibt stehen. Ob eine Abweichung
 * noch besteht, sagen die Prüffälle: Offenes steht als `test.fail` mit der
 * Mangelnummer da und wird rot, sobald es behoben ist. Fehlt dieser Vermerk und
 * gibt es einen Prüffall zum Weg, der das Richtige verlangt, ist sie behoben.
 */
const tests = readdirSync(new URL('tests/', root)).filter((f) => /^mathematik.*\.spec\.ts$/.test(f)).flatMap((f) => read(`tests/${f}`).split('\n'))
const standVon = ({ nr, result }) => {
  if (!result.startsWith('**abweichend**')) return result.replace(/\*\*/g, '').replace(/^geprüft/, 'geprüft (22.12.)')
  const id = result.match(/M-[A-E]\d+/)?.[0]
  if (!id) fail(`Abweichung ohne Mangelnummer: ${nr}`)
  if (tests.some((l) => /test\.fail\(/.test(l) && new RegExp(`${id}(?!\\d)`).test(l))) return `offen: abweichend (${id})`
  if (!tests.some((l) => /^\s*test\(/.test(l) && new RegExp(`\\b${nr}(?![0-9a-z])`).test(l))) fail(`Kein Prüffall und kein offener Vermerk: ${nr} ${id}`)
  return `behoben (${id}), Prüffall verlangt den richtigen Wert`
}
for (const p of paths) Object.assign(p, { stand: standVon(p) }, HEUTE[p.nr])
const zahl = (re) => paths.filter((p) => re.test(p.stand)).length

// Der Katalog selbst, nicht sein Quelltext: viele Tests entstehen aus Fabrikfunktionen.
const vite = await createServer({
  configFile: false,
  root: fileURLToPath(root),
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true },
  resolve: { alias: { '@': fileURLToPath(new URL('src', root)) } },
})
const { TEST_CATALOG } = await vite.ssrLoadModule('/src/data/testCatalog.ts')
await vite.close()
const metrics = new Map()
for (const test of TEST_CATALOG) for (const key of new Set([test.primaryMetric, ...test.derivedMetrics])) metrics.set(key, [...(metrics.get(key) ?? []), test.slug])

const nrs = new Set(paths.map((p) => p.nr))
if (nrs.size !== paths.length) fail('Doppelte Nummer in MATHEMATIK-PRUEFUNG.md')
const keys = new Set(registry.map((r) => r.key))
for (const r of registry) if (!WEGE[r.key]) fail(`Registereintrag ohne Zeile in WEGE: ${r.key}`)
for (const [k, list] of Object.entries(WEGE)) {
  if (!keys.has(k)) fail(`WEGE nennt einen unbekannten Registereintrag: ${k}`)
  for (const nr of list) if (!nrs.has(nr)) fail(`WEGE nennt einen unbekannten Rechenweg: ${nr}`)
}
for (const nr of Object.keys(EXTERN)) if (!nrs.has(nr)) fail(`EXTERN nennt einen unbekannten Rechenweg: ${nr}`)

const byPath = (nr) => registry.filter((r) => WEGE[r.key].includes(nr)).map((r) => r.key)
const linked = paths.filter((p) => byPath(p.nr).length > 0).length
const code = (xs) => xs.map((x) => `\`${x}\``).join(', ')
const ext = (nr) => (EXTERN[nr] ?? []).join(', ')
const catalogOnly = [...metrics].filter(([k]) => !keys.has(k)).sort(([a], [b]) => a.localeCompare(b))

const md = `# Zuordnungsmatrix

Erzeugt mit \`node scripts/cloud/zuordnungsmatrix.mjs\`. Nicht von Hand ändern.

## Drei Zählweisen, die nicht gleichgesetzt werden

| Zählweise | Anzahl | Was gezählt wird | Quelle |
|---|---|---|---|
| Formelregister | ${registry.length} | Kennzahlen, für die das Register Formel und Beleg führt | \`src/domain/formulaRegistry.ts\` |
| Rechenwege | ${paths.length} | Stellen im Code, an denen gerechnet, geschwellt oder gerundet wird | \`docs/sprint/MATHEMATIK-PRUEFUNG.md\` |
| Externe Kennzahlenschlüssel | 100 (laut Auftrag) | noch nicht gelesen; Spalte leer | externes Paket, nicht im Repository |

Der Auftrag nennt 52 Registereinträge; das ist der Stand von \`cloud/integration\`. Mit \`cloud/s-korrektur-register\` kommt \`swft_index\` dazu, mit diesem Zweig \`css_pace_s_100m\`.
Ein Registereintrag kann mehrere Rechenwege haben, ein Rechenweg mehrere Registereinträge oder keinen.
${linked} der ${paths.length} Rechenwege gehören zu mindestens einem Registereintrag, ${paths.length - linked} zu keinem (Regeln der App, Anzeige, Zeit- und Bildrechnung, Hilfsrechnungen).
Die Zuordnung Register zu Rechenweg ist von Hand gesetzt (\`WEGE\` im Skript) und in Stichproben gegengeprüft (155 von ${paths.length} Wegen); die dort gefundenen Fehler sind berichtigt, die übrigen Zeilen sind ungeprüft. Alles Übrige liest das Skript.
Stand auf diesem Zweig: ${zahl(/^geprüft/)} geprüft, ${zahl(/^behoben/)} behoben, ${zahl(/^entfallen/)} entfallen, ${zahl(/^offen: abweichend/)} weiter abweichend, ${zahl(/^offen(?!: abweichend)/)} nicht geprüft. «Geprüft» stammt aus der Mathematikprüfung vom 22.12.; ob eine Abweichung noch besteht, bestimmt das Skript aus den Prüffällen.
Die Dateistellen stammen aus der Mathematikprüfung und gelten für deren Prüfstand; heutige Zeilennummern können abweichen.

## A. Vom Register aus

| Kennzahl | Beleglage | Rechenwege | Tests im Katalog | Externer Schlüssel |
|---|---|---|---|---|
${registry.map((r) => `| \`${r.key}\` | ${r.source === 'published' ? 'publiziert' : 'vorläufig'} | ${WEGE[r.key].join(', ')} | ${code([...(metrics.get(r.key) ?? [])]) || '–'} | |`).join('\n')}

## B. Vom Rechenweg aus

| Nr. | Rechenweg | Datei | Stand auf diesem Zweig | Registereintrag | Externer Schlüssel |
|---|---|---|---|---|---|
${paths.map((p) => `| ${p.nr} | ${p.name} | ${p.file} | ${p.stand} | ${code(byPath(p.nr)) || '–'} | ${ext(p.nr)} |`).join('\n')}

## C. Kennzahlen im Testkatalog ohne Registereintrag

Hilfsliste für den Abgleich, keine vierte Zählung der Formeln: ${catalogOnly.length} Haupt- und abgeleitete Kennzahlen des Katalogs, die das Register nicht führt.

| Schlüssel | Tests | Externer Schlüssel |
|---|---|---|
${catalogOnly.map(([k, t]) => `| \`${k}\` | ${code([...t])} | |`).join('\n')}
`
const q = (s) => `"${String(s).replace(/`/g, '').replace(/"/g, '""')}"`
const csv = [
  'rechenweg_nr;rechenweg;datei;stand;registereintraege;externe_schluessel',
  ...paths.map((p) => [p.nr, p.name, p.file, p.stand, byPath(p.nr).join(' '), ext(p.nr)].map(q).join(';')),
  '',
].join('\n')

for (const [name, text] of [['docs/sprint/ZUORDNUNGSMATRIX.md', md], ['docs/sprint/ZUORDNUNGSMATRIX.csv', csv]]) {
  if (process.argv.includes('--pruefen')) {
    if (read(name) !== text) fail(`${name} passt nicht mehr zum Code. Neu erzeugen: node scripts/cloud/zuordnungsmatrix.mjs`)
  } else writeFileSync(new URL(name, root), text)
}
console.log(`Register ${registry.length}, Rechenwege ${paths.length} (${linked} mit Registereintrag), Katalogschlüssel ohne Eintrag ${catalogOnly.length}`)
