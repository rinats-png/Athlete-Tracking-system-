#!/usr/bin/env node
/**
 * Importer für kydon.annotation.v1 (R13-V).
 *
 *  - MyDeadlift-Originalangaben (Mendeley 10.17632/w5prmmxyt9.1): Aufbau «eine
 *    vollständige Wiederholung je Video», Kategorie (Ordner/CSV-Label), Split.
 *    Herkunft `original`. Die CSV-Winkel sind «MediaPipe aus Datensatz»:
 *    Herkunft `auto_einzelmodell`, `referenzTauglich: false` – keine Referenz.
 *  - KYDON-Ergebnisse des produktiven Laufs: Herkunft `auto_einzelmodell`,
 *    `system: 'kydon'` – nie Referenz (der Validator verhindert alles andere).
 *  - `alsBewegungsprobe`: Übergang in das App-Format kydon.bewegung.v1.
 *
 * Nur Entwicklungsgruppe; Testgruppe wird nicht gelesen. Ausgabe:
 *   /home/user/kydon-daten/_annotationen/<datensatz>/<id16>.original.json
 *   /home/user/kydon-daten/_annotationen/<datensatz>/<id16>.kydon.json
 *
 *   node tools/motion-validation/annotations/importer.mjs mydeadlift [--ohne-winkel]
 */
import path from 'node:path'
import { ANNOTATIONEN, ausgabePfad, ergebnis, freigegeben } from '../video/lib.mjs'
import { csvWinkel, videoName } from '../video/werkzeuge.mjs'
import { speichere, validiere } from './validator.mjs'

const DOI = 'doi:10.17632/w5prmmxyt9.1'
const UEBUNG = { GB: 'korrekt', PB: 'runder_ruecken', LLK: 'knie_ueber_zehen' }

/** Originalannotation eines MyDeadlift-Eintrags (Entwicklungsgruppe). */
export function mydeadliftOriginal(e, { winkel = true } = {}) {
  const h = { art: 'original', quelle: `${DOI} (Ordnerstruktur, Extracted_keypoints.csv)`, verfahren: 'Datensatzaufbau und Labels der Autoren', version: 'Datensatz v1', erstellt: new Date().toISOString() }
  const hMp = { art: 'auto_einzelmodell', quelle: `${DOI} Extracted_keypoints.csv`, verfahren: 'MediaPipe Pose (aus Datensatz), Winkel nach Methode Schritt 11', version: 'Datensatz v1' }
  const csv = csvWinkel(videoName(e))
  const a = {
    format: 'kydon.annotation.v1',
    video: { datensatz: 'mydeadlift', sha256: e.sha256, bilder: e.meta?.bilder, fps: e.meta?.fpsNominal },
    herkunft: h,
    uebung: { wert: 'kreuzheben', konfidenz: null },
    // Laut Methode: «each MP4 file contains one complete repetition … Remove inactive segments».
    // Keine Zeitpunkte im Datensatz → keine Ereignisse erfunden.
    wiederholungen: { vollstaendig: 1, teil: null, konfidenz: null },
    ereignisse: [],
    labels: [
      { schluessel: 'kategorie', wert: e.labels?.kategorie ?? '?' },
      { schluessel: 'ausfuehrung', wert: UEBUNG[e.labels?.kategorie] ?? 'unbekannt' },
      { schluessel: 'kategorieCsv', wert: String(e.labels?.kategorieCsv ?? '') },
      { schluessel: 'split', wert: 'train (Entwicklung)' },
      { schluessel: 'person', wert: e.person ?? '?' },
      { schluessel: 'ansicht', wert: 'seitlich (laut Methode)' },
    ],
  }
  if (winkel && csv) {
    // CSV-Bildnummer ab 1 in Dekodierreihenfolge → Bildindex = Frame − 1.
    const reihe = (name, feld) => ({ name, einheit: 'deg', referenzTauglich: false, herkunft: hMp, werte: csv.map((z) => ({ bild: z.bild - 1, wert: z[feld] })) })
    a.messreihen = [reihe('knie', 'knie'), reihe('huefte', 'huefte'), reihe('ruecken_zur_senkrechten', 'ruecken')]
  }
  return a
}

/** Annotation aus dem Ergebnis des produktiven KYDON-Laufs (nie Referenz). */
export function kydonAnnotation(e, regelName = 'deadlift') {
  const d = ergebnis(e)
  const r = d?.ergebnis?.auswertung?.regeln?.find((x) => x.regel === regelName)
  if (!r) return null
  const h = {
    art: 'auto_einzelmodell',
    system: 'kydon',
    quelle: `KYDON produktiver Lauf (${d.format}), Regel ${r.regel}`,
    verfahren: 'detectPose → appLandmarks → stepCounter',
    version: `algo ${d.ergebnis.auswertung.algo}; Modell ${d.umgebung?.modell?.variante ?? '?'} ${String(d.umgebung?.modell?.sha256 ?? '').slice(0, 8)}`,
    erstellt: d.erstellt,
  }
  const ereignisse = []
  for (const w of r.summary.reps) {
    ereignisse.push({ id: `wdh-${w.index}`, art: 'wiederholung', von: w.startT, bis: w.endT, konfidenz: null, details: { umfangDeg: w.romDeg, urteil: w.assessment?.verdict ?? null } })
    if (w.turnT != null) ereignisse.push({ id: `umkehr-${w.index}`, art: 'umkehrpunkt', t: w.turnT, konfidenz: null })
    for (const [i, p] of (w.phases ?? []).entries()) ereignisse.push({ id: `phase-${w.index}-${i}`, art: p.kind === 'concentric' ? 'konzentrisch' : 'exzentrisch', von: p.startT, bis: p.endT, konfidenz: null })
  }
  for (const [i, s] of (r.summary.skipped ?? []).entries()) ereignisse.push({ id: `verworfen-${i}`, art: s.assessment?.verdict === 'partial' ? 'teilwiederholung' : 'unsicher', von: s.startT, bis: s.endT, konfidenz: null, details: { urteil: s.assessment?.verdict, grund: s.assessment?.reason } })
  // Trackingverlust: Folgen von Bildern ohne Punkte der Regel.
  let start = null
  r.bilder.forEach((b, i) => {
    const weg = (b.fehlend ?? []).length > 0
    if (weg && start == null) start = i
    if ((!weg || i === r.bilder.length - 1) && start != null) {
      const ende = weg ? i : i - 1
      ereignisse.push({ id: `verlust-${start}`, art: 'trackingverlust', von: d.ergebnis.bilder[start].ms / 1000, bis: d.ergebnis.bilder[ende].ms / 1000, konfidenz: null })
      start = null
    }
  })
  return {
    format: 'kydon.annotation.v1',
    video: { datensatz: e.datensatz, sha256: e.sha256, bilder: d.ergebnis.meta.bilder, dauer: d.ergebnis.meta.dauer },
    herkunft: h,
    wiederholungen: { vollstaendig: r.summary.reps.length, teil: (r.summary.skipped ?? []).length, konfidenz: null },
    ereignisse,
  }
}

/**
 * Übergang nach kydon.bewegung.v1 (src/domain/motionValidation.ts). Als
 * Markierung taugen nur original, professionell, mensch_geprueft und
 * synthetisch – automatische oder KI-visuelle Angaben NIE (sonst würde eine
 * Schätzung zur Vergleichsbasis). Ohne Zeitpunkte der Wiederholungen ist keine
 * Probe möglich (MyDeadlift-Original: nur die Anzahl).
 */
export function alsBewegungsprobe(markierung, zaehlung, { lizenz = 'U', regel = 'deadlift', ausgefuehrt = 'kreuzheben' } = {}) {
  const art = markierung.herkunft.art
  const zuordnung = { original: ['real', 'annotation'], mensch_geprueft: ['real', 'hand'], professionell: ['referenz', 'markerbasiert'], synthetisch: ['synthetisch', 'generator'] }
  if (!zuordnung[art]) return { ok: false, fehler: [`Herkunft «${art}» taugt nicht als Markierung`] }
  const wdh = markierung.ereignisse.filter((x) => x.art === 'wiederholung' || x.art === 'teilwiederholung')
  if (!wdh.length || wdh.some((w) => w.von == null || w.bis == null)) return { ok: false, fehler: ['Markierung ohne Zeitpunkte der Wiederholungen – keine Probe möglich (nur Anzahl vorhanden)'] }
  const [herkunft, messsystem] = zuordnung[art]
  return {
    ok: true,
    probe: {
      format: 'kydon.bewegung.v1',
      herkunft,
      messsystem,
      lizenz,
      aufnahme: { id: markierung.video.sha256.slice(0, 16), bildrate: markierung.video.fps },
      uebung: { ausgefuehrt, regel },
      markierung: { durch: art, wiederholungen: wdh.map((w) => ({ start: w.von, ende: w.bis, vollstaendig: w.art === 'wiederholung' })) },
      zaehlung: { ereignisse: zaehlung.ereignisse.filter((x) => x.art === 'wiederholung').map((x) => x.bis) },
    },
  }
}

export function importiereMydeadlift({ winkel = true } = {}) {
  const zahlen = { original: 0, kydon: 0, ungueltig: 0 }
  for (const e of freigegeben('mydeadlift')) {
    const id = e.sha256.slice(0, 16)
    const o = mydeadliftOriginal(e, { winkel })
    const v = validiere(o)
    if (!v.ok) { zahlen.ungueltig++; console.error(id, v.fehler); continue }
    speichere(ausgabePfad(path.join(ANNOTATIONEN, 'mydeadlift', `${id}.original.json`)), o, { schreiber: 'import_original' })
    zahlen.original++
    const k = kydonAnnotation(e)
    if (k) { speichere(ausgabePfad(path.join(ANNOTATIONEN, 'mydeadlift', `${id}.kydon.json`)), k, { schreiber: 'automatisch' }); zahlen.kydon++ }
  }
  return zahlen
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [ds, ...rest] = process.argv.slice(2)
  if (ds !== 'mydeadlift') { console.log('Aufruf: importer.mjs mydeadlift [--ohne-winkel]'); process.exit(1) }
  console.log(importiereMydeadlift({ winkel: !rest.includes('--ohne-winkel') }))
}
