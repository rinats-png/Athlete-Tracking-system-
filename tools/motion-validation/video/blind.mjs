#!/usr/bin/env node
/**
 * Blinde Bildpakete für die visuelle Gegenprüfung (R13 Nachtrag Punkt 7).
 *
 * Ein Paket in /home/user/kydon-daten/_blind/<zufallskennung>/ enthält NUR:
 *   bogen-01.jpg …   zeitlich sortierte Originalbilder (ohne Skelett) mit Bildnummer und Zeit
 *   aufgabe.md       neutrale Fragestellung und Antwortvorlage
 *   paket.json       technische Angaben (Bildnummern, Zeiten, Bildrate) und kiBildpruefung
 * Keine Dateinamen, Labels, KYDON-Ergebnisse, erwartete Zahl oder andere Vorhersagen.
 *
 * Die Zuordnung Kennung → Video liegt getrennt in _blind/_zuordnung.json; das
 * Paket verweist nicht darauf. Erst NACH gespeicherter Antwort (antwort.json im
 * Paket) vergleicht `vergleiche()` mit Referenz und KYDON (_blind/_vergleiche/).
 *
 * Zulässigkeit: Pakete nur für Datensätze mit `kiBildpruefung: zulaessig` UND
 * «zulaessig» für den gewählten Verarbeitungsort (lenovo_lokal |
 * gehostete_umgebung | externes_ki_modell | veroeffentlichung; ki-bildpruefung.json).
 * Das Paketformat ist modellunabhängig (Bilder + aufgabe.md + antwort.json) und
 * kann später auf dem Lenovo mit einem lokalen Modell beantwortet werden. Mehrere Prüfagenten desselben Modells gelten als EINE
 * Quelle (Herkunft `ki_visuell_geprueft`), nicht als mehrfache Bestätigung.
 *
 *   node blind.mjs pakete <video> [<video> …]     Pakete erzeugen (nur «zulaessig»)
 *   node blind.mjs pilot [--anzahl 10]             Pilotauswahl erzeugen
 *   node blind.mjs pruefe <kennung|alle>           technische Vollständigkeit
 *   node blind.mjs vergleiche <kennung|alle>       nach gespeicherter Antwort vergleichen
 */
import { randomBytes } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ausgabePfad, BLIND, ergebnis, findeEintrag, freigegeben, HIER, leseJson, pruefeFreigabe, schreibeJson, zeichne } from './lib.mjs'
import { meta } from './meta.mjs'
import { boegen, gleichmaessig, kachelFuer } from './werkzeuge.mjs'

export const ZUORDNUNG = () => path.join(BLIND, '_zuordnung.json')
export const VERGLEICHE = () => path.join(BLIND, '_vergleiche')

/** Ergebnis der KI-Bildprüfung eines Datensatzes; Unbekanntes gilt als «ungeklaert». */
export function kiBildpruefung(datensatz) {
  const reg = JSON.parse(readFileSync(path.join(HIER, 'ki-bildpruefung.json'), 'utf8'))
  const e = reg.datensaetze[datensatz]
  return e ? { status: e.kiBildpruefung, orte: e.orte ?? {}, begruendung: e.begruendung, quellen: e.quellen ?? [], geprueft: e.geprueft } : { status: 'ungeklaert', orte: {}, begruendung: 'Datensatz nicht geprüft', quellen: [] }
}

/** Verarbeitungsorte (Betreiberentscheidung 20.12.2026), getrennt zu bewerten. */
export const ORTE = ['lenovo_lokal', 'gehostete_umgebung', 'externes_ki_modell', 'veroeffentlichung']

export const AUFGABE = (p) => `# Aufgabe

Die Bilder in diesem Ordner stammen aus EINEM Video. Sie sind zeitlich sortiert
(${p.bilder} Bilder auf ${p.boegen} Bögen, etwa ${p.abstandS} s Abstand). Jede Kachel
zeigt oben links die Bildnummer (#) und den Zeitpunkt (t, Sekunden ab Videobeginn).

Beantworte nur anhand der Bilder:

1. Welche Übung ist zu sehen?
2. Wie viele vollständige Wiederholungen?
3. Gibt es Teilwiederholungen oder abgebrochene Bewegungen?
4. Zeitpunkte der Umkehrpunkte (Bildnummer und t)?
5. Unsichere Stellen (Zeitbereich und Grund), z. B. verdeckt, unscharf, Bild fehlt?

Wenn eine Frage aus den Bildern nicht sicher beantwortbar ist, schreibe das so
und nenne den Zeitbereich, für den mehr Bilder nötig wären.

Speichere die Antwort als \`antwort.json\` in diesem Ordner:

\`\`\`json
{
  "uebung": "",
  "vollstaendigeWiederholungen": null,
  "teilwiederholungen": 0,
  "umkehrpunkte": [{ "bild": 0, "t": 0.0, "art": "unten|oben" }],
  "unsicher": [{ "vonT": 0.0, "bisT": 0.0, "grund": "" }],
  "konfidenz": "hoch|mittel|niedrig",
  "mehrBilderNoetig": [{ "vonT": 0.0, "bisT": 0.0 }],
  "bemerkungen": ""
}
\`\`\`
`

/** Ein blindes Paket für einen Eintrag (Manifest-Eintrag mit datei, sha256, datensatz, gruppe). */
export function erzeugePaket(eintrag, { anzahl = 24, proBogen = 12, spalten = 4, breite = 1024, ort = 'externes_ki_modell' } = {}) {
  pruefeFreigabe(eintrag)
  if (!ORTE.includes(ort)) throw new Error(`unbekannter Verarbeitungsort ${ort}`)
  const ki = kiBildpruefung(eintrag.datensatz)
  if (ki.status !== 'zulaessig') throw new Error(`Kein blindes Paket: kiBildpruefung für ${eintrag.datensatz} ist «${ki.status}»`)
  if (ki.orte[ort] !== 'zulaessig') throw new Error(`Kein blindes Paket: Verarbeitungsort ${ort} für ${eintrag.datensatz} ist «${ki.orte[ort] ?? 'ungeklaert'}»`)
  const m = meta(eintrag.datei)
  const kennung = `p-${randomBytes(6).toString('hex')}`
  const ordner = path.join(BLIND, kennung)
  // Gleichmäßig über das ganze Video – unabhängig von KYDON-Ergebnissen, damit
  // die Auswahl keine Erwartung verrät.
  const idx = gleichmaessig(0, m.bilder - 1, Math.min(anzahl, m.bilder))
  const r = zeichne({ video: eintrag.datei, ausgaben: boegen(path.join(ordner, 'bogen-{n}.jpg'), idx.map((j) => kachelFuer(m, j)), { proBogen, spalten, breite }) })
  const abstand = idx.length > 1 ? (m.zeiten[idx.at(-1)] - m.zeiten[idx[0]]) / (idx.length - 1) : 0
  writeFileSync(ausgabePfad(path.join(ordner, 'aufgabe.md')), AUFGABE({ bilder: idx.length, boegen: r.ausgaben.length, abstandS: abstand.toFixed(2) }))
  schreibeJson(path.join(ordner, 'paket.json'), {
    format: 'blindpaket.v1',
    kennung,
    erstellt: new Date().toISOString(),
    bilder: idx.map((j) => ({ bild: j, t: m.zeiten[j] })),
    boegen: r.ausgaben.map((a) => ({ datei: path.basename(a.datei), breite: a.breite, hoehe: a.hoehe, kacheln: a.kacheln })),
    video: { bilderGesamt: m.bilder, fpsNominal: m.fpsNominal, dauerS: m.letztesBild },
    kiBildpruefung: ki,
    verarbeitungsort: ort,
    herkunftDerAntwort: 'ki_visuell_geprueft',
    hinweis: 'Mehrere Prüfagenten desselben Modells sind keine unabhängigen Messsysteme: ihre Übereinstimmung zählt als EINE Quelle.',
  })
  const z = leseJson(ZUORDNUNG()) ?? { format: 'kydon.r13v.blindzuordnung.v1', hinweis: 'Nie an Prüfagenten weitergeben.', pakete: {} }
  z.pakete[kennung] = { datensatz: eintrag.datensatz, sha256: eintrag.sha256, rel: eintrag.rel ?? null, erstellt: new Date().toISOString() }
  schreibeJson(ZUORDNUNG(), z)
  return { kennung, ordner }
}

/** Verräterische Inhalte in Textdateien eines Pakets finden (Dateiname, Labels, Hash, Erwartung). */
export function verraet(text, eintrag) {
  const funde = []
  const name = eintrag.rel ? path.basename(eintrag.rel).replace(/\.[^.]+$/, '') : null
  const pruef = [name, eintrag.sha256, eintrag.sha256?.slice(0, 16), eintrag.person, eintrag.labels?.kategorie, eintrag.labels?.kategorieCsv, eintrag.rel?.split('/')[0], 'deadlift', 'kreuzheben', 'kydon', 'erwartet']
  for (const p of pruef) if (p && p.length >= 2 && new RegExp(`\\b${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text)) funde.push(p)
  return funde
}

function eintragZu(z) {
  try { return findeEintrag(z.sha256, z.datensatz) } catch { return null }
}

/** Technische Vollständigkeit eines Pakets – ohne Bildinhalte anzusehen. */
export function pruefePaket(kennung) {
  const ordner = path.join(BLIND, kennung)
  const probleme = []
  const dateien = existsSync(ordner) ? readdirSync(ordner) : []
  const p = leseJson(path.join(ordner, 'paket.json'))
  if (!p) probleme.push('paket.json fehlt')
  if (!dateien.includes('aufgabe.md')) probleme.push('aufgabe.md fehlt')
  const boegenDa = dateien.filter((d) => /^bogen-\d+\.jpg$/.test(d))
  if (p && boegenDa.length !== p.boegen.length) probleme.push(`Bögen: ${boegenDa.length} statt ${p.boegen.length}`)
  const groessen = boegenDa.map((d) => statSync(path.join(ordner, d)).size)
  if (groessen.some((g) => g < 5000)) probleme.push('Bogen verdächtig klein')
  const kacheln = p ? p.boegen.reduce((s, b) => s + b.kacheln, 0) : 0
  if (p && kacheln !== p.bilder.length) probleme.push(`Kacheln ${kacheln} ≠ Bilder ${p.bilder.length}`)
  const erlaubt = new Set(['aufgabe.md', 'paket.json', 'antwort.json', ...boegenDa])
  for (const d of dateien) if (!erlaubt.has(d)) probleme.push(`unerwartete Datei ${d}`)
  const z = leseJson(ZUORDNUNG())?.pakete?.[kennung]
  if (z) {
    const e = { ...z, ...(eintragZu(z) ?? {}) }
    for (const d of ['aufgabe.md', 'paket.json']) {
      const f = verraet(readFileSync(path.join(ordner, d), 'utf8'), e)
      if (f.length) probleme.push(`${d} verrät: ${f.join(', ')}`)
    }
  }
  return { kennung, ok: probleme.length === 0, dateien: dateien.length, boegen: boegenDa.length, bilder: p?.bilder.length ?? 0, bytes: groessen.reduce((s, g) => s + g, 0), probleme }
}

/**
 * Nach gespeicherter Antwort: Vergleich mit Referenz (Datensatzaufbau bzw.
 * Annotation) und KYDON. Bei Widerspruch Vorschlag zur Nachextraktion.
 */
export function vergleiche(kennung) {
  const ordner = path.join(BLIND, kennung)
  const antwort = leseJson(path.join(ordner, 'antwort.json'))
  if (!antwort) return { kennung, status: 'keineAntwort' }
  const z = leseJson(ZUORDNUNG())?.pakete?.[kennung]
  if (!z) return { kennung, status: 'keineZuordnung' }
  const e = findeEintrag(z.sha256, z.datensatz)
  const referenz = e.referenz?.wiederholungen ?? null
  const erg = ergebnis(e)
  const regel = erg?.ergebnis?.auswertung?.regeln?.find((r) => r.regel === 'deadlift') ?? erg?.ergebnis?.auswertung?.regeln?.[0]
  const kydon = regel ? regel.summary.reps.length : null
  const ki = antwort.vollstaendigeWiederholungen
  const widerspruch = []
  if (referenz != null && ki != null && ki !== referenz) widerspruch.push(`KI ${ki} ≠ Referenz ${referenz}`)
  if (kydon != null && ki != null && ki !== kydon) widerspruch.push(`KI ${ki} ≠ KYDON ${kydon}`)
  const nach = [...(antwort.mehrBilderNoetig ?? []), ...(antwort.unsicher ?? []).map((u) => ({ vonT: u.vonT, bisT: u.bisT }))]
  if (widerspruch.length && regel) for (const r of regel.summary.reps) nach.push({ vonT: r.startT, bisT: r.endT })
  const aus = {
    format: 'kydon.r13v.blindvergleich.v1',
    kennung,
    video: e.sha256.slice(0, 16),
    verglichen: new Date().toISOString(),
    antwort: { herkunft: 'ki_visuell_geprueft', ...antwort },
    referenz: { wiederholungen: referenz, herkunft: e.referenz?.herkunft ?? null },
    kydon: { wiederholungen: kydon, regel: regel?.regel ?? null },
    widerspruch,
    nachextraktion: widerspruch.length || nach.length ? nach : [],
    hinweis: 'Antworten mehrerer Agenten desselben Modells zählen als eine Quelle.',
  }
  schreibeJson(path.join(VERGLEICHE(), `${kennung}.json`), aus)
  return aus
}

export function allePakete() {
  return existsSync(BLIND) ? readdirSync(BLIND).filter((d) => d.startsWith('p-')) : []
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [befehl, ...rest] = process.argv.slice(2)
  const ziele = (x) => (x === 'alle' ? allePakete() : [x])
  if (befehl === 'pakete') {
    const oi = rest.indexOf('--ort')
    const ort = oi >= 0 ? rest.splice(oi, 2)[1] : 'externes_ki_modell'
    for (const k of rest) {
      const { kennung, ordner } = erzeugePaket(findeEintrag(k), { ort })
      console.log(ordner, JSON.stringify(pruefePaket(kennung)))
    }
  } else if (befehl === 'pilot') {
    const i = rest.indexOf('--anzahl')
    const { pilotAuswahl } = await import('./pilot.mjs')
    const auswahl = pilotAuswahl(freigegeben('mydeadlift'), i >= 0 ? Number(rest[i + 1]) : 10)
    const ki = kiBildpruefung('mydeadlift')
    if (ki.status !== 'zulaessig') {
      console.log(`Keine Pakete: kiBildpruefung mydeadlift = «${ki.status}». ${ki.begruendung}`)
      console.log(`Vorbereitete Pilotauswahl (${auswahl.length} Videos, nur lokal): ${auswahl.map((x) => x.e.sha256.slice(0, 16)).join(' ')}`)
      process.exit(0)
    }
    for (const x of auswahl) { const { kennung, ordner } = erzeugePaket(x.e); console.log(ordner, pruefePaket(kennung).ok) }
  } else if (befehl === 'pruefe') {
    for (const k of ziele(rest[0])) console.log(JSON.stringify(pruefePaket(k)))
  } else if (befehl === 'vergleiche') {
    for (const k of ziele(rest[0])) console.log(JSON.stringify(vergleiche(k)))
  } else {
    console.log('Aufruf: blind.mjs pakete|pilot|pruefe|vergleiche …')
  }
}
