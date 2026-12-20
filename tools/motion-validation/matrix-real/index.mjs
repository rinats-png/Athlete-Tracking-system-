#!/usr/bin/env node
/**
 * motion:compare — reale Verwechslungsmatrix (R13-M, Datensatz A Multi-View).
 *
 *   npm run motion:compare -- stichprobe [--gruppe entwicklung]
 *   npm run motion:compare -- erkennen --gruppe entwicklung|kalibrierung [--batch 8]
 *   npm run motion:compare -- auswerten [--gruppe entwicklung,kalibrierung]
 *   npm run motion:compare -- einfrieren          Verfahren per Hash festschreiben (vor dem Test)
 *   npm run motion:compare -- erkennen --gruppe test --endtest     nur mit eingefrorenem Verfahren
 *   npm run motion:compare -- auswerten --gruppe test --endtest    GENAU EINMAL
 *   npm run motion:compare -- doku                aggregierte Kennzahlen → docs/r13/verwechslungsmatrix-real.json
 *
 * Erkennung: Benchmark-Laufzeit (`inference/laufzeit.mjs`, echter App-Code)
 * mit Dekodierung «abspielen» (wie `videoFrames.eachFrame`, ≈ 4,5-mal schneller
 * als bildgenaues Suchen bei diesen H.264-Dateien). Jede Posenerkennung läuft
 * unter `flock <KYDON_DATEN>/_rechenlauf.lock` (gemeinsame Regel R13.20), in
 * Teilläufen, damit andere Pakete dazwischen rechnen können. Je Video und
 * Modell EIN Zwischenspeicher:
 *   <KYDON_DATEN>/_ergebnisse/r13m/posen/<modell>-<delegate>-<auflösung>-<dekodierung>/multiview/<sha256>.json
 * (Rohpunkte mit z und Welt, Auswertung aller 24 Regeln). Neu zählen ohne neue
 * Erkennung: `npm run motion:benchmark -- --datensatz multiview --dekodierung
 * abspielen --ausgabe <posen-ordner> --nur …`.
 *
 * Rohwerte je Video nur unter <KYDON_DATEN>/_ergebnisse/r13m/; ins Repo nur
 * Aggregate (docs/r13/verwechslungsmatrix-real.json).
 */
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { argumente, DATEN, ERGEBNISSE, leseJson, MANIFESTE, quellHash, schreibeJson, sha256Text, WURZEL } from '../lib/gemeinsam.mjs'
import { stichprobe } from './stichprobe.mjs'
import { abgleichSynthetisch, dashboardMatrix, FORMAT, kennzahlen, probeAus } from './auswertung.mjs'
import { uebersichtJeUebung, trizepsAnalyse, ZIELE } from './uebungen.mjs'
import { auswertungsDateien } from '../inference/laufzeit.mjs'
import { GesperrtFehler, Testsperre } from '../lib/testsperre.mjs'

/** Kennzeichnung jeder Ausgabe der Testgruppe A (R13-M, Verfahrenshinweis der Betreiber). */
export const KENNZEICHNUNG_A = 'vorzeitig ausgewertet – keine unabhängige Endbewertung'

const hier = path.dirname(new URL(import.meta.url).pathname)
export const R13M = path.join(ERGEBNISSE, 'r13m')
export const KONFIG = JSON.parse(readFileSync(path.join(hier, '../inference/konfig/multiview.json'), 'utf8'))
export const DEKODIERUNG = 'abspielen'
const e = KONFIG.erkennung
export const POSEN = path.join(R13M, 'posen', `${e.model}-${e.delegate}-${e.aufloesung}-${DEKODIERUNG}`)
export const LOCK = path.join(DATEN, '_rechenlauf.lock')
const PORT = '4377'
const EINGEFROREN = path.join(hier, 'eingefroren.json')
const ENDTEST_MARKE = path.join(R13M, 'endtest-ausgewertet.json')

/** Dateien, die das Verfahren festlegen (Hash wird vor dem Test eingefroren). */
export function verfahrensDateien() {
  return [
    'tools/motion-validation/matrix-real/zuordnung.mjs',
    'tools/motion-validation/matrix-real/stichprobe.mjs',
    'tools/motion-validation/matrix-real/auswertung.mjs',
    'tools/motion-validation/matrix-real/index.mjs',
    'tools/motion-validation/importers/multiview.mjs',
    'tools/motion-validation/inference/konfig/multiview.json',
    'tools/motion-validation/lib/auswahl.mjs',
    ...auswertungsDateien(),
  ]
}
export const verfahrensHash = () => quellHash(verfahrensDateien())

/** Zentrale Testsperre für diesen Lauf (lib/testsperre.mjs). Dateien und Ergebnisse gehen durch sie. */
const sperre = (werkzeug, endtest) => new Testsperre({ werkzeug: `matrix-${werkzeug}`, endtest })

/** Liest eine Ergebnisdatei nur, wenn das Gate sie freigibt; sonst null (Ablehnung ist protokolliert). */
function ergebnisLesen(name, endtest) {
  try {
    sperre('ergebnis', endtest).freigebenErgebnis(`r13m/${name}`)
  } catch (e) {
    if (e instanceof GesperrtFehler) return null
    throw e
  }
  return leseJson(path.join(R13M, name))
}

function manifest() {
  const m = leseJson(path.join(MANIFESTE, 'multiview.json'))
  if (!m) throw new Error('Manifest fehlt — zuerst npm run motion:import -- --datensatz multiview')
  return m
}

function pruefeEingefroren() {
  const f = leseJson(EINGEFROREN)
  if (!f) throw new Error('Verfahren nicht eingefroren — zuerst motion:compare -- einfrieren')
  const jetzt = verfahrensHash()
  if (f.hash !== jetzt) throw new Error(`Verfahren geändert seit dem Einfrieren (${f.hash.slice(0, 12)} ≠ ${jetzt.slice(0, 12)}) — Test verweigert`)
  return f
}

const ergebnisDatei = (sha) => path.join(POSEN, 'multiview', `${sha}.json`)

function erkennen(arg) {
  const gruppe = arg.gruppe ?? 'entwicklung'
  const endtest = arg.endtest === true
  if (gruppe === 'test') {
    if (!endtest) throw new Error('Testgruppe nur mit --endtest')
    pruefeEingefroren()
  }
  const s = stichprobe(manifest(), gruppe, { endtest })
  const offen = s.auswahl.filter((x) => !existsSync(ergebnisDatei(x.sha256)))
  // Gate vorab: jede offene Datei muss freigegeben sein, bevor irgendein Video erkannt wird.
  for (const x of offen) sperre('erkennen', endtest).freigeben('multiview', x.rel ?? x.id, { manifestGruppe: x.gruppe ?? null, sha256Manifest: x.sha256 ?? null, grund: `erkennen ${gruppe}` })
  console.log(`erkennen ${gruppe}: Stichprobe ${s.auswahl.length} Videos, ${s.personen.length} Personen, offen ${offen.length}; Zwischenspeicher ${POSEN}`)
  const batch = Number(arg.batch ?? 16)
  for (let i = 0; i < offen.length; i += batch) {
    const ids = offen.slice(i, i + batch).map((x) => x.id)
    const args = [LOCK, 'node', path.join(WURZEL, 'tools/motion-validation/inference/laufzeit.mjs'), '--schritt', 'extract', '--datensatz', 'multiview', '--nur', ids.join(','), '--port', PORT, '--dekodierung', DEKODIERUNG, '--ausgabe', POSEN]
    if (endtest) args.push('--endtest')
    const t = Date.now()
    // Ausgabe direkt weiterreichen: endet dieser Prozess, läuft der Teillauf ohne Rohrbruch zu Ende.
    const r = spawnSync('flock', args, { stdio: ['ignore', 'inherit', 'inherit'] })
    console.log(`[${Math.min(i + batch, offen.length)}/${offen.length}] ${Math.round((Date.now() - t) / 1000)} s (mit Warten auf die Rechensperre)`)
    if (r.status !== 0) throw new Error(`Teillauf scheiterte (Status ${r.status})`)
  }
}

function proben(gruppen, endtest) {
  const m = manifest()
  const aus = []
  const fehlend = []
  for (const g of gruppen) {
    if (g === 'test' && !endtest) throw new Error('Testgruppe nur mit --endtest')
    for (const x of stichprobe(m, g, { endtest }).auswahl) {
      sperre('proben', endtest).freigeben('multiview', x.rel ?? x.id, { manifestGruppe: x.gruppe ?? null, sha256Manifest: x.sha256 ?? null, grund: `proben ${g}` })
      const d = leseJson(ergebnisDatei(x.sha256))
      if (!d?.ergebnis?.auswertung) {
        fehlend.push(x.id)
        continue
      }
      aus.push(probeAus(x, d))
    }
  }
  return { aus, fehlend }
}

function auswerten(arg) {
  const gruppen = String(arg.gruppe ?? 'entwicklung,kalibrierung').split(',')
  const endtest = arg.endtest === true
  let eingefroren = null
  if (gruppen.includes('test')) {
    eingefroren = pruefeEingefroren()
    if (existsSync(ENDTEST_MARKE)) throw new Error(`Endtest wurde bereits ausgewertet (${ENDTEST_MARKE}) — genau einmal`)
  }
  const { aus, fehlend } = proben(gruppen, endtest)
  const kz = kennzahlen(aus)
  const syn = JSON.parse(readFileSync(path.join(WURZEL, 'docs/r12/kennzahlen.json'), 'utf8')).berichte.find((b) => b.rolle === 'pruefung')
  const abgleich = abgleichSynthetisch(kz, syn.fremd.paare)
  const name = gruppen.join('+')
  schreibeJson(path.join(R13M, `proben-${name}.json`), aus, true)
  const bericht = { format: FORMAT, gruppen, fehlend: fehlend.length, verfahrensHash: verfahrensHash(), eingefroren: eingefroren?.hash ?? null, kennzahlen: kz, abgleichSynthetisch: abgleich }
  schreibeJson(path.join(R13M, `bericht-${name}.json`), bericht, true)
  const kennzeichnung = gruppen.includes('test') ? ` – ${KENNZEICHNUNG_A}` : ''
  schreibeJson(path.join(ERGEBNISSE, 'berichte', `r13m-matrix-${name}.json`), dashboardMatrix(kz, `Reale Verwechslungsmatrix A Multi-View (${name})${kennzeichnung}`), true)
  if (gruppen.includes('test')) writeFileSync(ENDTEST_MARKE, JSON.stringify({ zeit: new Date().toISOString(), hash: bericht.verfahrensHash, videos: aus.length }, null, 1))
  console.log(`${name}: ${aus.length} Proben (${fehlend.length} ohne Ergebnis); fremde Paare mit Zählung ${kz.fremdePaareMitZaehlung}/${kz.fremdePaareGesamt}; Perspektive Video ${kz.perspektive.videoGenauigkeit}`)
  return bericht
}

/** Aggregierte Berichte (ohne Videokennungen, ohne Personen) → docs/r13/verwechslungsmatrix-real.json. */
function doku() {
  const teile = {}
  for (const name of ['entwicklung', 'kalibrierung', 'entwicklung+kalibrierung', 'test']) {
    const b = ergebnisLesen(`bericht-${name}.json`, false)
    if (b) {
      // Jede Testgruppen-Ausgabe trägt die Kennzeichnung; Entwicklungsteile nicht.
      teile[name] = { verfahrensHash: b.verfahrensHash, eingefroren: b.eingefroren, fehlend: b.fehlend, kennzahlen: b.kennzahlen, abgleichSynthetisch: b.abgleichSynthetisch, ...(name === 'test' ? { kennzeichnung: KENNZEICHNUNG_A } : {}) }
    }
  }
  const haupt = teile.test ?? teile['entwicklung+kalibrierung'] ?? teile.entwicklung
  if (!haupt) throw new Error('Kein Bericht — zuerst motion:compare -- auswerten')
  const hauptName = Object.keys(teile).find((k) => teile[k] === haupt)
  const titel = `Reale Verwechslungsmatrix A Multi-View (${hauptName}) – ${haupt === teile.test ? KENNZEICHNUNG_A : 'Entwicklung'}`
  const matrix = { ...dashboardMatrix(haupt.kennzahlen, titel), kennzeichnung: haupt === teile.test ? KENNZEICHNUNG_A : 'Entwicklungsergebnis' }
  const aus = {
    ...matrix,
    format: FORMAT,
    stufe: 4,
    herkunft: 'real (Datensatz A Multi-View Fitness, CC BY 4.0, Mendeley 10.17632/kgbb3yn47p.3), echter App-Code in der Benchmark-Laufzeit',
    stand: new Date().toISOString().slice(0, 10),
    hinweis: `Keine Wiederholungsmarken: bewertet ist je Video und Regel nur «zählt / zählt nicht» und die Anzahl. Personen nur als Anzahl; Rohwerte nur lokal unter _ergebnisse/r13m. ${KENNZEICHNUNG_A} (Testgruppe A ist keine unangetastete Testgruppe mehr).`,
    erkennung: { ...KONFIG.erkennung, dekodierung: DEKODIERUNG, zwischenspeicher: '<KYDON_DATEN>/_ergebnisse/r13m/posen/<modell>-<delegate>-<auflösung>-<dekodierung>/multiview/<sha256>.json' },
    hauptteil: hauptName,
    teile,
  }
  schreibeJson(path.join(WURZEL, 'docs/r13/verwechslungsmatrix-real.json'), aus, true)
  schreibeJson(path.join(ERGEBNISSE, 'berichte', `r13m-matrix-${hauptName}.json`), matrix, true)

  // Übersicht je Übung und Reifegrad (Auftrag B/C): nur aus gespeicherten Proben, keine Erkennung.
  const ek = leseJson(path.join(R13M, 'proben-entwicklung+kalibrierung.json')) ?? []
  const te = ergebnisLesen('proben-test.json', false) ?? []
  const uebungen = uebersichtJeUebung([...ek, ...te])
  const uebersicht = {
    art: 'verwechslungsuebungen',
    format: 'kydon.r13m.uebungen.v1',
    titel: 'R13-M: Übersicht je Übung und Reifegrad (Datensatz A, Multi-View)',
    kennzeichnung: KENNZEICHNUNG_A,
    stand: new Date().toISOString().slice(0, 10),
    grundlage: `Entwicklung + Kalibrierung (${ek.length} Proben) und Testgruppe A (${te.length} Proben, ${KENNZEICHNUNG_A}). Nur gespeicherte Zwischenergebnisse.`,
    hinweis: 'Ohne Wiederholungsmarken sind Präzision, Recall, F1 und Satztrefferquote nicht bestimmbar. Angegeben ist nur die Videoebene (kein Recall, keine Präzision). Reifegrad A und B sind ohne Marken nicht erreichbar.',
    kriterien: ZIELE,
    zeilen: uebungen,
    trizeps: trizepsAnalyse([...ek, ...te]),
  }
  schreibeJson(path.join(WURZEL, 'docs/r13/verwechslungsmatrix-real-uebungen.json'), uebersicht, true)
  console.log(`docs/r13/verwechslungsmatrix-real.json (Hauptteil ${hauptName}, ${KENNZEICHNUNG_A})`)
  console.log(`docs/r13/verwechslungsmatrix-real-uebungen.json (${uebungen.length} Übungen, Reifegrade ${uebungen.map((z) => `${z.uebung}=${z.reifegrad}`).join(' ')})`)
}

function einfrieren() {
  const hash = verfahrensHash()
  const f = { zeit: new Date().toISOString(), hash, dateien: verfahrensDateien().length, hinweis: 'Vor dem Endtest festgeschrieben. motion:compare verweigert Erkennung und Auswertung der Testgruppe, wenn sich eine dieser Dateien ändert.' }
  writeFileSync(EINGEFROREN, JSON.stringify(f, null, 1) + '\n')
  console.log(`eingefroren: ${hash}`)
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = argumente(process.argv.slice(3))
  const befehl = process.argv[2]
  try {
    if (befehl === 'stichprobe') {
      const s = stichprobe(manifest(), arg.gruppe ?? 'entwicklung', { endtest: arg.endtest === true })
      console.log(JSON.stringify({ gruppe: s.gruppe, personen: s.personen, videos: s.auswahl.length }, null, 1))
    } else if (befehl === 'erkennen') erkennen(arg)
    else if (befehl === 'auswerten') auswerten(arg)
    else if (befehl === 'einfrieren') einfrieren()
    else if (befehl === 'doku') doku()
    else {
      console.error('Befehle: stichprobe | erkennen | auswerten | einfrieren (siehe Kopf von matrix-real/index.mjs)')
      process.exit(1)
    }
  } catch (err) {
    console.error(String(err?.message ?? err))
    process.exit(1)
  }
}

export { sha256Text }
