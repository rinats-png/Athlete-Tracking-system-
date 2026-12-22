/**
 * Übernimmt die gegengeprüften Wettkampfgruppen aus
 * `docs/forschung/referenzdb/werte/openpowerlifting.json` in die Referenzbasis.
 *
 *   node scripts/buildOpenpowerlifting.mjs            schreiben
 *   node scripts/buildOpenpowerlifting.mjs --pruefen  nur vergleichen, nichts schreiben
 *
 * Welche Gruppen warum in die App kommen, steht in `docs/forschung/EINBAU.md`.
 * Wie viele Stützstellen eine Gruppe trägt, folgt aus ihrer Personenzahl
 * (`src/domain/groupSize.ts`); `hausvorschlag` muss dasselbe sagen.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { groupTier } from '../src/domain/groupSize.ts'

const wurzel = new URL('../', import.meta.url)
const ziel = new URL('src/data/referenceBase/openpowerlifting.generated.ts', wurzel)
const daten = JSON.parse(readFileSync(new URL('docs/forschung/referenzdb/werte/openpowerlifting.json', wurzel), 'utf-8'))
const sicher = (bedingung, text) => {
  if (!bedingung) throw new Error(text)
}

const ANZEIGE = {
  p5p95: ['p5p95', ['p5', 'p10', 'p25', 'p50', 'p75', 'p90', 'p95']],
  p10p90: ['p10p90', ['p10', 'p25', 'p50', 'p75', 'p90']],
  quartiles: ['quartile', ['p25', 'p50', 'p75']],
  median: ['median', ['p50']],
  orientation: ['orientierung', ['p50']],
}

const freigegeben = daten.gruppen.filter((g) => g.zurueck_grund === null)
sicher(freigegeben.length === 801, `${freigegeben.length} freigegebene Gruppen, erwartet 801`)
for (const g of freigegeben) {
  sicher(g.passung === 'wettkampffeld' && g.merkmale.ausruestung === 'raw' && g.n_art === 'personen' && g.besser === 'hoch', JSON.stringify(g.merkmale))
}
// Dieselben Personen stehen als Last und als Last je Körpergewicht da. In der Gewichtsklasse
// zählt die Last, über alle Klassen hinweg nur die Last je Körpergewicht: je Messung ein Vergleich.
const gezeigt = freigegeben.filter((g) => (g.merkmale.gewichtsklasse ? 'last' : 'last_je_koerpergewicht') === g.kennzahl)

const gruppen = {}
const ohneAlter = {}
for (const g of gezeigt) {
  const { wettkampfart, doping, gewichtsklasse } = g.merkmale
  const [vorschlag, stellen] = ANZEIGE[groupTier(g.n)] ?? []
  sicher(vorschlag === g.hausvorschlag, `${g.test} n=${g.n}: ${g.hausvorschlag}`)
  sicher(g.alter_bis === g.alter_von + 9, `${g.test}: Alter ${g.alter_von}–${g.alter_bis}`)
  // Unter 50 Personen lässt die Auswertung p50 leer und nennt den Median nur zur Orientierung.
  const werte = stellen.map((p) => g[p] ?? (vorschlag === 'orientierung' ? g.orientierung.median : null))
  sicher(werte.every(Number.isFinite), `${g.test}: Stützstelle fehlt`)
  // Unter 120 Personen steht der Median allein; sein Intervall gehört dazu (Auflage aus PRUEFUNG.md §7).
  if (g.n < 120) {
    const ki = vorschlag === 'orientierung' ? g.orientierung.ki95 : g.ki95.p50
    sicher(ki?.length === 2 && ki[0] <= werte[0] && ki[1] >= werte[0], `${g.test}: Intervall des Medians fehlt`)
    werte.push(...ki)
  }
  const schluessel = [g.test, g.geschlecht, wettkampfart, doping, gewichtsklasse ?? ''].join('|')
  ;(gruppen[schluessel] ??= []).push([g.alter_von, g.n, ...werte])

  const satz = g.bedingungen.map((b) => b.match(/^Bei (\d+) von 100 Starts .* (Im Mittel hoben sie weniger|Eine klare Richtung war hier nicht zu sehen)\.$/)).find(Boolean)
  sicher(satz, `${schluessel}: Satz zum fehlenden Alter nicht erkannt`)
  const feld = [g.test, g.geschlecht, wettkampfart, doping].join('|')
  const angabe = [Number(satz[1]), satz[2].startsWith('Im Mittel')]
  sicher(!ohneAlter[feld] || String(ohneAlter[feld]) === String(angabe), `${feld}: zwei Angaben zum fehlenden Alter`)
  ohneAlter[feld] = angabe
}

const zeilen = (objekt) => Object.entries(objekt).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join('\n')
const inhalt = `// Erzeugt von scripts/buildOpenpowerlifting.mjs aus docs/forschung/referenzdb/werte/openpowerlifting.json.
// Nicht von Hand ändern.

/** Datenstand der ausgewerteten Datei. */
export const OPL_STAND = '${daten.zuschreibung.match(/Datenstand (\d{4}-\d{2}-\d{2})/)[1]}'

/**
 * Test | Geschlecht | Wettkampfart | Dopingwertung | Gewichtsklasse → je Altersjahrzehnt
 * [Alter von, Personen, Stützstellen]. Sieben Stützstellen: P5, P10, P25, P50, P75, P90, P95; fünf: P10 bis P90;
 * drei: P25, P50, P75. Unter 120 Personen: der Median und sein 95-%-Intervall von, bis.
 * Mit Gewichtsklasse in kg, ohne in kg je kg Körpergewicht.
 */
export const OPL_GRUPPEN: Record<string, number[][]> = {
${zeilen(gruppen)}
}

/** Test | Geschlecht | Wettkampfart | Dopingwertung → Starts ohne Altersangabe je 100; \`true\`: diese hoben im Mittel weniger. */
export const OPL_OHNE_ALTER: Record<string, [number, boolean]> = {
${zeilen(ohneAlter)}
}
`
if (process.argv.includes('--pruefen')) {
  sicher(readFileSync(ziel, 'utf-8') === inhalt, 'openpowerlifting.generated.ts entspricht nicht der Auswertung (Skript ohne --pruefen ausführen)')
} else writeFileSync(ziel, inhalt)
console.log(`${gezeigt.length} von ${freigegeben.length} freigegebenen Gruppen übernommen, ${Object.keys(gruppen).length} Reihen`)
