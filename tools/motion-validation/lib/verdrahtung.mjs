// Findet Werkzeuge, die auf den Datenbereich zugreifen können (Quelltext-Suche,
// liest keine Daten). Grundlage der Verdrahtungsprüfung lib/verdrahtung.test.mjs.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { WERKZEUG_DIR } from './testsperre.mjs'

const ENDUNGEN = /\.(mjs|js|ts|py|sh)$/
const AUSNAHMEN = /(node_modules|\/_|\.test\.|testsperre|verdrahtung|aufteilung|\/seite\/|\/dashboard\/app\.js|\/dist\/)/
// Hinweise auf den Datenbereich (Pfade, Variablen, Ordnernamen).
const DATEN_HINWEIS = /kydon-daten|KYDON_DATEN|DATEN_DIR|\bDATEN\b|datensatzDir|_manifeste|MANIFESTE|ERGEBNISSE|_ergebnisse|raw\/|extracted\//
// Lesewege: Dateisystem, Prozesse für Medien, Bibliotheken für Tabellen und Arrays.
const LESE_WEG = /readFileSync|readdirSync|createReadStream|readFile\(|readdir\(|execFile\(|spawn\(|ffprobe|ffmpeg|\bopen\(|json\.load|pd\.read|np\.load|VideoCapture|read_csv|read_parquet|pickle|loadmat/
const SPERRE_IMPORT = /testsperre(\.mjs|\.py)?['"]|from\s+testsperre|import\s+testsperre|require\(.*testsperre/

export function alleQuellen(basis = WERKZEUG_DIR) {
  const aus = []
  const geh = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue
      const p = join(d, e.name)
      if (e.isDirectory()) geh(p)
      else if (e.isFile() && ENDUNGEN.test(e.name)) aus.push(p)
    }
  }
  geh(basis)
  return aus
}

/** Liefert je Datei: ob sie auf Daten zugreifen kann und ob sie die Sperre nutzt. */
export function analysiere(basis = WERKZEUG_DIR) {
  const ergebnis = []
  for (const p of alleQuellen(basis)) {
    const rel = relative(basis, p).split('\\').join('/')
    if (AUSNAHMEN.test('/' + rel)) continue
    const text = readFileSync(p, 'utf8')
    const datenZugriff = DATEN_HINWEIS.test(text) && LESE_WEG.test(text)
    ergebnis.push({ rel, datenZugriff, gesperrt: SPERRE_IMPORT.test(text), groesse: statSync(p).size })
  }
  return ergebnis.sort((a, b) => a.rel.localeCompare(b.rel))
}
