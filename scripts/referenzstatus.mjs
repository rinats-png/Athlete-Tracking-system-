/**
 * Status des wissenschaftlichen Fremdvergleichs je Test – gezählt, nie geschätzt.
 *
 *   npm run status:referenzen              zählen und Tabelle ausgeben
 *   npm run status:referenzen -- --stand   dazu docs/forschung/TESTSTATUS.md neu schreiben
 *   npm run status:referenzen -- --pruefen bricht ab, wenn Register oder Übersicht nicht zum Code passen
 *
 * «Tatsächlich nutzbar» steht in keiner Datei. Für jeden Vergleichswert wird
 * eine Messung gebaut, auf die er passen muss, und durch die Referenzauswahl
 * der App geschickt. Nutzbar ist ein Test, wenn die App dabei einen Vergleich
 * zeigt; ob mit Stufe oder nur als Orientierung oder Gruppenmittel, wird
 * getrennt gezählt. Alles andere kommt aus docs/forschung/teststatus.json.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { createServer } from 'vite'

const WURZEL = path.resolve(import.meta.dirname, '..')
const REGISTER = path.join(WURZEL, 'docs/forschung/teststatus.json')
const UEBERSICHT = path.join(WURZEL, 'docs/forschung/TESTSTATUS.md')

/** Reihenfolge und Wortlaut nach Ziffer 6 der Nachsteuerung. */
const STATUS = {
  nutzbar: 'wissenschaftlicher Fremdvergleich tatsächlich nutzbar',
  variante_moeglich: 'zusätzliche Testvariante möglich',
  nicht_ausreichend_geprueft: 'Quelle gefunden, aber nicht ausreichend geprüft',
  protokoll_abweichend: 'Quelle vorhanden, Protokoll abweichend',
  nutzung_ungeklaert: 'Nutzungsstatus ungeklärt',
  keine_quelle: 'keine Quelle gefunden',
}

const server = await createServer({
  root: WURZEL,
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  resolve: { alias: { '@': path.join(WURZEL, 'src') } },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
})
const [{ TEST_CATALOG }, { REFERENCES }, { selectReferences }, { REFERENCE_VERSION }] = await Promise.all(
  ['data/testCatalog', 'data/references', 'domain/referenceSelection', 'data/referenceModel'].map((m) => server.ssrLoadModule(`/src/${m}.ts`)),
)

/** Eine Messung, für die der Eintrag gemacht ist: Mitte der Altersspanne, alle Bedingungen erfüllt. */
function passendeMessung(e, slug) {
  const r = e.requires ?? {}
  const sport = e.disciplineIds?.[0] ?? null
  const wert = e.mean ?? e.values?.[Math.floor(e.values.length / 2)] ?? e.bands?.find((b) => b.upTo > 0)?.upTo
  return selectReferences(slug, { ...r.values, [e.metricKey]: wert }, {
    sex: e.sex === 'all' ? 'female' : e.sex,
    ageYears: Math.floor((e.ageMin + Math.min(e.ageMax, 100)) / 2),
    disciplineIds: sport ? [sport] : [],
    mainSport: { disciplineId: sport, performanceLevel: r.performanceLevels?.[0] ?? null, position: r.position ?? '', weightClass: r.weightClass ?? '' },
    method: r.methods?.[0] ?? null,
    protocolVersion: r.protocolVersions?.[0] ?? null,
    bodyWeightKg: r.bodyWeightKg ? (r.bodyWeightKg.upTo ?? r.bodyWeightKg.above + 1) : null,
  })
}

const nutzung = new Map()
for (const e of REFERENCES) {
  for (const { slug } of TEST_CATALOG) {
    if (e.testSlug !== '*' && e.testSlug !== slug) continue
    const wahl = passendeMessung(e, slug)
    const n = nutzung.get(slug) ?? { stufe: [], angabe: [], tot: [], rang: false }
    // Gezählt wird der Eintrag selbst, nicht irgendein Vergleich, der auch passt.
    const treffer = wahl.all.find((c) => c.comparison.entry === e)
    if (!treffer) n.tot.push(e)
    else if (!e.orientationOnly && (treffer.comparison.percentile != null || treffer.comparison.band != null)) n.stufe.push(e)
    else n.angabe.push(e)
    if (treffer && (treffer.comparison.orientationPercentile != null || treffer.comparison.percentileRange != null)) n.rang = true
    nutzung.set(slug, n)
  }
}
await server.close()

const register = JSON.parse(readFileSync(REGISTER, 'utf8'))
const fehler = []
const jeTest = new Map(register.map((z) => [z.test, z]))
if (jeTest.size !== register.length) fehler.push('Ein Test steht doppelt im Register')
for (const { slug } of TEST_CATALOG) if (!jeTest.has(slug)) fehler.push(`${slug}: fehlt im Register`)
for (const z of register) {
  if (!TEST_CATALOG.some((t) => t.slug === z.test)) fehler.push(`${z.test}: kein Test im Katalog`)
  if (z.status === 'nutzbar') fehler.push(`${z.test}: «nutzbar» wird gerechnet und nie eingetragen`)
  else if (!(z.status in STATUS)) fehler.push(`${z.test}: unbekannter Status ${z.status}`)
  if (!z.grund) fehler.push(`${z.test}: Grund fehlt`)
  if (!z.quelle && ['protokoll_abweichend', 'variante_moeglich', 'nicht_ausreichend_geprueft'].includes(z.status)) fehler.push(`${z.test}: Status verlangt eine Quelle`)
}
for (const [slug, n] of nutzung) for (const e of n.tot) fehler.push(`${slug}: Vergleichswert ${e.id ?? e.metricKey} ist in der App unerreichbar`)

/** Je Quelle und Sportart eine Angabe; zusammengezogen läse sich der Umfang breiter, als er ist. */
const gruppe = (es) => {
  const teile = Map.groupBy(es, (e) => `${e.source.study}|${e.disciplineIds?.join(', ') ?? ''}`)
  return [...teile].map(([key, g]) => {
    const wer = [...new Set(g.map((e) => ({ male: 'm', female: 'w', all: 'm/w' })[e.sex]))].sort().join('+')
    const max = Math.max(...g.map((e) => e.ageMax))
    const stellen = g.every((e) => e.ageAnchor != null) ? [...new Set(g.map((e) => e.ageMin))].sort((a, b) => a - b).join(', ') : null
    const sport = key.slice(key.lastIndexOf('|') + 1)
    return `${wer} ${stellen ? `genau ${stellen}` : `${Math.min(...g.map((e) => e.ageMin))}${max >= 100 ? '+' : `–${max}`}`} J.${sport ? ` (${sport})` : ''}`
  }).join('; ')
}
const zeilen = TEST_CATALOG.map(({ slug }) => {
  const n = nutzung.get(slug)
  const z = jeTest.get(slug)
  const nutzbar = !!(n?.stufe.length || n?.angabe.length)
  const es = n?.stufe.length ? n.stufe : (n?.angabe ?? [])
  return {
    test: slug,
    status: nutzbar ? 'nutzbar' : z?.status,
    quelle: nutzbar ? [...new Set(es.flatMap((e) => e.source.study.match(/10\.\d{4,}\/[^\s,;)]+|openpowerlifting\.org/)?.[0].replace(/\.$/, '') ?? []))].join(', ') || z?.quelle : z?.quelle,
    grund: nutzbar ? `${n.stufe.length ? 'Stufe' : n.rang ? 'Nur Orientierung' : 'Nur Gruppenmittel'} für ${gruppe(es)}` : z?.grund,
    mitStufe: !!n?.stufe.length,
    rang: !!n?.rang,
    angabe: n?.stufe.length && n.angabe.length ? gruppe(n.angabe) : '',
  }
})
const zahl = (s) => zeilen.filter((z) => z.status === s).length
const mitStufe = zeilen.filter((z) => z.mitStufe).length
const orientierung = zeilen.filter((z) => z.status === 'nutzbar' && !z.mitStufe && z.rang).length
const nurMittel = zahl('nutzbar') - mitStufe - orientierung

const kopf = Object.entries(STATUS).map(([s, text]) => `| ${text} | ${zahl(s)} |`)
const md = `# Status je Test: wissenschaftlicher Fremdvergleich

Erzeugt mit \`npm run status:referenzen -- --stand\`. Nicht von Hand ändern: «tatsächlich nutzbar» rechnet das Skript mit der Referenzauswahl der App nach, die übrigen Status stehen in \`teststatus.json\`. Referenzstand ${REFERENCE_VERSION}.

| Status | Tests |
|---|---|
${kopf.join('\n')}
| **Summe** | **${zeilen.length}** |

Nutzbar heisst: Es gibt mindestens eine Personengruppe, für die die App nach einer passend durchgeführten Messung einen Vergleich zeigt. Es heisst nicht, dass jede Person einen bekommt. Bei ${mitStufe} dieser Tests gibt es eine Stufe, bei ${orientierung} nur eine Orientierung (Rang in der Gruppe ohne Stufe), bei ${nurMittel} nur den Abstand zum Gruppenmittel.

| Test | Status | Quelle (DOI) | Grund oder Umfang | Zusätzlich nur Angabe |
|---|---|---|---|---|
${Object.keys(STATUS).flatMap((s) => zeilen.filter((z) => z.status === s)).map((z) => `| \`${z.test}\` | ${STATUS[z.status]} | ${z.quelle || '–'} | ${z.grund} | ${z.angabe || '–'} |`).join('\n')}
`

if (process.argv.includes('--stand') && !fehler.length) writeFileSync(UEBERSICHT, md)
if (process.argv.includes('--pruefen')) {
  let alt = ''
  try { alt = readFileSync(UEBERSICHT, 'utf8') } catch { /* fehlt */ }
  if (alt !== md) fehler.push('docs/forschung/TESTSTATUS.md ist veraltet: npm run status:referenzen -- --stand')
}
for (const [s, text] of Object.entries(STATUS)) console.log(`${String(zahl(s)).padStart(4)}  ${text}`)
console.log(`${String(zeilen.length).padStart(4)}  Tests; nutzbar: ${mitStufe} mit Stufe, ${orientierung} nur Orientierung, ${nurMittel} nur Gruppenmittel`)
console.log(`Nutzbar: ${zeilen.filter((z) => z.status === 'nutzbar').map((z) => z.test).join(', ')}`)
if (fehler.length) {
  console.error(`Teststatus: ${fehler.length} Befund(e)`)
  for (const f of fehler) console.error(`  ${f}`)
  process.exitCode = 1
}
