/**
 * Welche der sechs Auswertungsarten jeder Test trägt – gerechnet, nicht gepflegt.
 *
 *   npm run status:auswertungen              zählen und ausgeben
 *   npm run status:auswertungen -- --stand   dazu docs/forschung/AUSWERTUNGSARTEN.md neu schreiben
 *   npm run status:auswertungen -- --pruefen bricht ab, wenn die Übersicht nicht zum Code passt
 *
 *   ja       die App kann die Auswertung heute für mindestens eine passende Person zeigen.
 *            Bei Fremdvergleichen wird das mit einer passenden Messung nachgerechnet.
 *   bedingt  es gibt eine Quelle oder einen Nutzen, aber eine benannte Bedingung ist offen
 *   nein     keine passende Quelle: fachlich zulässig, sobald es eine gibt
 *   unzulässig  fachlich nicht sinnvoll, auch mit Quelle; in Zählungen «nein, nicht sinnvoll»
 *
 * Orientierung bei abweichendem Ablauf (entschieden 23.12.2026): «ja» nur, wenn die App
 * jede Bedingung abfragt, die die Quelle nennt; sonst «bedingt», und der Vergleich gehört
 * zurückgehalten. Zeigt die App ihn noch, steht der Test als Widerspruch in der Übersicht.
 *
 * Fachliche Zuordnungen, die der Code nicht hergibt, stehen mit Begründung in
 * docs/forschung/auswertungsarten.json; der Quellenstand in teststatus.json.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ladeModule, passendeMessung } from './passendeMessung.mjs'

const FORSCHUNG = path.resolve(import.meta.dirname, '../docs/forschung')
const UEBERSICHT = path.join(FORSCHUNG, 'AUSWERTUNGSARTEN.md')
const json = (name) => JSON.parse(readFileSync(path.join(FORSCHUNG, name), 'utf8'))
const fachlich = json('auswertungsarten.json')
const feldname = JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../src/i18n/de.json'), 'utf8')).fields
const register = new Map(json('teststatus.json').map((z) => [z.test, z]))

const [{ TEST_CATALOG }, { WITHHELD_REFERENCES }, { selectReferences }, { REFERENCE_VERSION, ruleIdOf }, { entriesForTest, kindOfEntry }, { CONDITION_FIELDS }, { REFERENZBASIS }, { BINDUNG }, { shownOf }, { protocolDeviationKey }] =
  await ladeModule(['data/testCatalog', 'data/references', 'domain/referenceSelection', 'data/referenceModel', 'domain/evaluation', 'domain/protocolMatch', 'data/referenceBase/index', 'data/referencesBase', 'domain/groupSize', 'domain/protocolDeviation'])

const fehler = []
const slugs = new Set(TEST_CATALOG.map((t) => t.slug))
for (const [liste, eintraege] of Object.entries(fachlich)) {
  if (typeof eintraege === 'string' || liste === 'orientierung_bedarf') continue
  for (const slug of Object.keys(eintraege)) if (!slugs.has(slug)) fehler.push(`auswertungsarten.json, ${liste}: ${slug} ist kein Test im Katalog`)
}
for (const slug of slugs) if (!register.has(slug)) fehler.push(`${slug}: fehlt in teststatus.json`)

const basis = new Map(REFERENZBASIS.eintraege.map((e) => [e.id, e]))
/** Nennt die Quelle eine Verteilung oder Klassen, nicht nur einen Mittelwert? */
const verteilung = (e) => !!(e?.statistik?.werte ?? e?.statistik?.stufen ?? e?.werte ?? e?.stufen)
const HUERDE = {
  protocol: 'Protokoll weicht ab', license: 'Nutzungsrechte offen', data_doubt: 'Zweifel an den Ausgangsdaten',
  age: 'Altersgrenze der Quelle ungeklärt', sample: 'Personenzahl zu klein oder nicht belegt',
}
const doi = (text) => text?.match(/10\.\d{4,}\/[^\s,;)]+|openpowerlifting\.org/)?.[0].replace(/\.$/, '') ?? null
const quellen = (eintraege) => [...new Set(eintraege.map((e) => doi(e.source.study) ?? e.source.study))].join(', ')
const personen = (eintraege) => {
  const n = eintraege.map((e) => shownOf(e).persons)
  const [von, bis] = [Math.min(...n), Math.max(...n)]
  return von === bis ? `${von} Personen` : `${von} bis ${bis} Personen je Gruppe`
}

/**
 * Bedingungen der Quelle, die die App weder abfragt noch in der Anleitung festlegt.
 * `durch` nennt das Feld in `requires`; das wird am Code nachgeprüft, nicht geglaubt.
 * «hinweis»: Eine andere Versuchszahl sperrt nicht, sie wird am Vergleich gekennzeichnet (Betreiberentscheid 25).
 */
const verlangt = (e, pfad) => pfad.split('.').reduce((o, k) => o?.[k], e.requires ?? {}) != null
const widersprueche = []
function nichtAbgefragt(slug, eintraege) {
  const liste = fachlich.quelle_bedingungen[slug]
  if (!liste) return []
  for (const { bedingung, durch } of liste) {
    if (durch === 'hinweis') {
      if (!eintraege.every((e) => protocolDeviationKey(e))) fehler.push(`${slug}: «${bedingung}» soll am Vergleich gekennzeichnet sein, der Hinweis fehlt`)
    } else if (durch && durch !== 'anleitung' && !eintraege.every((e) => verlangt(e, durch))) fehler.push(`${slug}: «${bedingung}» soll über ${durch} abgefragt sein, ein Eintrag verlangt es nicht`)
  }
  return liste.filter((b) => !b.durch).map((b) => b.bedingung)
}

const ja = (grund, quelle = null) => ({ urteil: 'ja', grund, quelle })
const bedingt = (grund, quelle = null) => ({ urteil: 'bedingt', grund, quelle })
const nein = (grund, quelle = null) => ({ urteil: 'nein', grund, quelle })
const unzulaessig = (grund) => ({ urteil: 'unzulässig', grund, quelle: null })

function zeile(test) {
  const { slug } = test
  const z = register.get(slug)
  const eintraege = entriesForTest(slug)
  const erreichbar = eintraege.filter((e) => passendeMessung(selectReferences, e, slug).all.some((c) => c.comparison.entry === e || (c.ruleId.startsWith('opl-') && ruleIdOf(e).startsWith('opl-'))))
  const je = (art) => erreichbar.filter((e) => kindOfEntry(e) === art)
  const [norm, empirisch, orientierung, modelliert] = [je('norm'), je('empirical'), je('orientation'), je('modelled')]

  // Zurückgezogene Quellen (`review`) zählen nicht: von ihnen ist nichts mehr zu erwarten.
  const gesperrt = WITHHELD_REFERENCES.filter((w) => w.testSlug === slug && w.reason !== 'review')
  const mitVerteilung = gesperrt.filter((w) => verteilung(basis.get(w.basisId)))
  // Mehrfach gezählte Wettkampfeinträge sind ein Feld, keine Norm.
  const normGesperrt = mitVerteilung.filter((w) => !(BINDUNG[basis.get(w.basisId).gruppe.id] === 'mehrfach'))
  const normOrientierung = orientierung.filter((e) => !e.fieldRanking && shownOf(e).percentiles.length)
  const basisDoi = (ws) => [...new Set(ws.map((w) => basis.get(w.basisId)?.quelle.doi).filter(Boolean))].join(', ') || null

  const a = norm.length ? ja(personen(norm), quellen(norm))
    : normOrientierung.length ? bedingt('Verteilung vorhanden, als Orientierung gebunden; für eine Norm müssten Protokoll und Gruppe zur Quelle passen', quellen(normOrientierung))
    : normGesperrt.length ? bedingt(`Verteilung vorhanden, gesperrt: ${[...new Set(normGesperrt.map((w) => HUERDE[w.reason]))].join('; ')}`, basisDoi(normGesperrt))
    : fachlich.norm_moeglich[slug] ? bedingt(fachlich.norm_moeglich[slug], fachlich.norm_moeglich[slug].includes('ohne DOI') ? null : z?.quelle)
    : nein('Keine geprüfte Norm im Bestand')

  const b = empirisch.length ? ja(`${empirisch[0].fieldRanking ? 'Einordnung im Wettkampffeld' : 'Viertel und belegter Bereich in der gemessenen Gruppe'}, so fein wie die Gruppengrösse zulässt, ${personen(empirisch)}`, quellen(empirisch))
    : fachlich.empirisch_moeglich[slug] ? bedingt(fachlich.empirisch_moeglich[slug], z?.quelle)
    : nein('Kein geeigneter Datensatz im Bestand')

  // Wettkampfdaten allein sind keine Orientierung: sie gehören zum empirischen Vergleich.
  const nurWettkampf = empirisch.length > 0 || !!fachlich.empirisch_moeglich[slug]
  const offen = ['variante_moeglich', 'nicht_ausreichend_geprueft', 'nutzung_ungeklaert'].includes(z?.status) && z.quelle && !nurWettkampf
  // Offene Fragen zum Ablauf gehen vor, auch solange die App den Eintrag noch zeigt.
  const fehlt = nichtAbgefragt(slug, eintraege)
  if (fehlt.length && orientierung.length) widersprueche.push(slug)
  const c = fachlich.orientierung_ablauf[slug] ? bedingt(fachlich.orientierung_ablauf[slug], quellen(orientierung) || z?.quelle)
    : fehlt.length ? bedingt(`Die App fragt nicht ab: ${fehlt.join('; ')}. Bis dahin kein Vergleich`, quellen(eintraege) || z?.quelle)
    : orientierung.length ? ja(`${orientierung.some((e) => shownOf(e).percentiles.length) ? 'Platz zwischen den Marken der Quelle, ohne Stufe' : 'Abstand zum Mittelpunkt der Gruppe'}, ${personen(orientierung)}${fachlich.orientierung_vorbehalt[slug] ? `. ${fachlich.orientierung_vorbehalt[slug]}` : ''}`, quellen(orientierung))
    : modelliert.length ? nein('Nur modellierte Werte, siehe modellierte Referenz')
    : fachlich.orientierung_nein[slug] ? nein(fachlich.orientierung_nein[slug], doi(fachlich.orientierung_nein[slug]) ? null : z?.quelle)
    : offen ? bedingt(z.grund, z.quelle)
    : nein(z?.status === 'keine_quelle' ? z.grund : nurWettkampf ? 'Nur Wettkampfdaten, siehe empirischer Vergleich' : `Quelle misst etwas anderes: ${z?.grund}`, z?.status === 'keine_quelle' ? null : z?.quelle)

  const m = modelliert.length ? ja(`Platz zwischen den Marken eines Modells, ohne Stufe und nie als Norm, ${personen(modelliert)}`, quellen(modelliert)) : nein('Keine modellierte Quelle in der App')

  const bedingungen = [
    fachlich.eigenvergleich_bedingt[slug],
    ['high', 'critical'].includes(test.deviceBound) && 'Nur mit demselben Gerät',
    CONDITION_FIELDS[slug] && `Nur bei gleicher Vorgabe (${CONDITION_FIELDS[slug].map((k) => feldname[k] ?? k).join(', ')})`,
  ].filter(Boolean)
  const eigen = fachlich.eigenvergleich_nein[slug] ? unzulaessig(fachlich.eigenvergleich_nein[slug])
    : bedingungen.length ? bedingt(bedingungen.join('. '))
    : ja('Gleiche Anleitung genügt')
  const offenFuerAlle = fachlich.fremdvergleich_nein[slug]
  if (offenFuerAlle && [a, b, c, m].some((x) => x.urteil !== 'nein')) fehler.push(`${slug}: fremdvergleich_nein, aber der Bestand hat eine Quelle`)
  const fremd = (x) => (offenFuerAlle ? unzulaessig(offenFuerAlle) : x)
  return { slug, name: test.name.de, a: fremd(a), b: fremd(b), c: fremd(c), m: fremd(m), d: eigen, e: eigen }
}

const ARTEN = { a: 'Norm', b: 'Empirisch', c: 'Orientierung', m: 'Modelliert', d: 'Entwicklung', e: 'Ziel' }
const zeilen = TEST_CATALOG.map(zeile)
const zahl = (art, urteil) => zeilen.filter((z) => z[art].urteil === urteil).length
// Ohne belastbaren Eigenvergleich und ohne heutigen Fremdvergleich sagt das Ergebnis dem Nutzer nichts.
const ohne = zeilen.filter((z) => z.d.urteil === 'unzulässig' && z.e.urteil === 'unzulässig' && ['a', 'b', 'c', 'm'].every((k) => z[k].urteil !== 'ja'))
const nurEigen = zeilen.filter((z) => z.d.urteil !== 'unzulässig' && ['a', 'b', 'c', 'm'].every((k) => z[k].urteil !== 'ja'))

// Jede bedingte Orientierung sagt, was fehlt; die Liste muss genau dazu passen.
const bedarf = Object.values(fachlich.orientierung_bedarf).flat()
const bedingtC = zeilen.filter((z) => z.c.urteil === 'bedingt').map((z) => z.slug)
if ([...bedarf].sort().join() !== [...bedingtC].sort().join()) {
  fehler.push(`orientierung_bedarf passt nicht: ohne Bedarf ${bedingtC.filter((s) => !bedarf.includes(s)).join(', ') || '–'}; überzählig ${bedarf.filter((s) => !bedingtC.includes(s)).join(', ') || '–'}`)
}

const feld = (text) => (text ?? '–').replace(/\|/g, '/').replace(/\s*\n\s*/g, ' ')
const md = `# Auswertungsarten je Test

Erzeugt mit \`npm run status:auswertungen -- --stand\`. Nicht von Hand ändern. Referenzstand ${REFERENCE_VERSION}. Bedeutung und Regeln: \`docs/BEWERTUNGSARCHITEKTUR.md\`.

- **ja**: Die App kann die Auswertung heute für mindestens eine passende Person zeigen. Es heisst nicht, dass jede Person sie bekommt.
- **bedingt**: Quelle oder Nutzen vorhanden, eine benannte Bedingung ist offen. Bei Entwicklung und Ziel heisst es: nur aussagekräftig, wenn die Bedingung bei jeder Messung gleich ist.
- **nein**: keine passende Quelle im Bestand. Kein Dauerzustand: Mit einer passenden Quelle wäre die Auswertung zulässig.
- **unzulässig**: fachlich nicht sinnvoll, auch mit Quelle, solange der Test bleibt, wie er ist.

| Anzeige | fachlich zulässig | in der App möglich |
|---|---|---|
| ja | ja | ja |
| bedingt (Norm, Empirisch, Orientierung) | erst mit der genannten Bedingung | noch nicht eingebaut |
| bedingt (Entwicklung, Ziel) | nur unter der genannten Bedingung | ja |
| nein | ja, sobald eine Quelle passt | nein |
| unzulässig | nein | nein |

Ein Test kann mehrere Arten tragen; die Spalten ergeben zusammen nicht 161.

| Auswertungsart | ja | bedingt | nein | unzulässig |
|---|---|---|---|---|
${Object.entries(ARTEN).map(([k, name]) => `| ${name} | ${zahl(k, 'ja')} | ${zahl(k, 'bedingt')} | ${zahl(k, 'nein')} | ${zahl(k, 'unzulässig')} |`).join('\n')}

Keine sinnvolle Auswertung: **${ohne.length}** von ${zeilen.length} Tests${ohne.length ? ` (${ohne.map((z) => `\`${z.slug}\``).join(', ')})` : ''}. Heute nur Entwicklung und Ziel, kein Fremdvergleich: ${nurEigen.length}.

## Was für die bedingten Orientierungen fehlt

| Nötig | Anzahl | Tests |
|---|---|---|
${Object.entries(fachlich.orientierung_bedarf).map(([was, tests]) => `| ${was} | ${tests.length} | ${tests.map((s) => `\`${s}\``).join(', ')} |`).join('\n')}

## Noch sichtbar, obwohl zurückzuhalten

${widersprueche.length ? `Die Quelle nennt eine Bedingung, die die App nicht abfragt. Die App zeigt den Vergleich trotzdem: ${widersprueche.map((s) => `\`${s}\``).join(', ')}.` : 'Keine.'}

## Übersicht

| Test | ${Object.values(ARTEN).join(' | ')} |
|---|---|---|---|---|---|---|
${zeilen.map((z) => `| ${feld(z.name)} (\`${z.slug}\`) | ${Object.keys(ARTEN).map((k) => z[k].urteil).join(' | ')} |`).join('\n')}

## Gründe und Quellen

Entwicklung und Ziel haben dieselbe Bedingung und stehen deshalb in einer Spalte.

| Test | Norm | Empirisch | Orientierung | Modelliert | Entwicklung und Ziel |
|---|---|---|---|---|---|
${zeilen.map((z) => `| \`${z.slug}\` | ${['a', 'b', 'c', 'm', 'd'].map((k) => feld(`${z[k].urteil}: ${z[k].grund}${z[k].quelle ? ` [${z[k].quelle}]` : ''}`)).join(' | ')} |`).join('\n')}
`

if (process.argv.includes('--stand') && !fehler.length) writeFileSync(UEBERSICHT, md)
if (process.argv.includes('--pruefen')) {
  let alt = ''
  try { alt = readFileSync(UEBERSICHT, 'utf8') } catch { /* fehlt */ }
  if (alt !== md) fehler.push('docs/forschung/AUSWERTUNGSARTEN.md ist veraltet: npm run status:auswertungen -- --stand')
}
for (const [k, name] of Object.entries(ARTEN)) console.log(`${name.padEnd(13)} ja ${zahl(k, 'ja')}, bedingt ${zahl(k, 'bedingt')}, nein ${zahl(k, 'nein')}, unzulässig ${zahl(k, 'unzulässig')}`)
console.log(`Keine sinnvolle Auswertung: ${ohne.length}; nur Entwicklung und Ziel: ${nurEigen.length}; Tests: ${zeilen.length}`)
if (widersprueche.length) console.log(`Noch sichtbar, obwohl zurückzuhalten: ${widersprueche.join(', ')}`)
if (fehler.length) {
  console.error(fehler.map((f) => `- ${f}`).join('\n'))
  process.exit(1)
}
