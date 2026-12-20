/**
 * Adapter MyDeadlift (Mendeley 10.17632/w5prmmxyt9.1, CC BY 4.0).
 *
 * Aufbau laut Originaleintrag: 191 Videos (iPhone 13, 1920 × 1080, 30 fps,
 * seitlich), je Video EINE Wiederholung, drei Ordner nach Ausführungskategorie
 * (Gerakan Benar = korrekt, Punggung Bungkuk = runder Rücken, Lutut Lebih Jari
 * Kaki = Knie über Zehen) und `Extracted_keypoints.csv` mit 21.813 Bildzeilen
 * (Gruppe, Label, Quellvideo, Bildnummer, Knie-, Hüft-, Rücken-zu-Senkrechte-
 * Winkel).
 *
 * WICHTIG:
 * - Die Kategorien sind DATENSATZLABELS, keine fachlichen Fehlerdefinitionen.
 * - Die Winkel der CSV stammen ebenfalls aus MediaPipe Pose: KEINE
 *   unabhängige Referenz, nur ein Vergleich zweier Kameraverfahren.
 * - Die Gruppen (Training 131 Videos/5 Personen, Test 60/2) kommen aus der
 *   Spalte der CSV. Ein Video ohne Zeile in der CSV gilt als 'unbekannt' und
 *   ist damit gesperrt wie die Testgruppe.
 * - Testvideos werden weder gehasht noch geprüft (nicht angefasst): Ihr
 *   Manifesteintrag enthält nur Pfad und Gruppe; die `id` ist ein Hash des
 *   relativen Pfades.
 *
 * Die Referenz der Zählung ist der Datensatzaufbau: genau 1 Wiederholung je
 * Video (`erwartet: 1`, Herkunft «Datensatzaufbau», nicht annotiert).
 */
import path from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { dateienUnter, sha256Datei, sha256Text } from '../lib/gemeinsam.mjs'
import { erkenneFormat, leseCsv, videoMeta } from './formate.mjs'
import { Testsperre } from '../lib/testsperre.mjs'

export const id = 'mydeadlift'
export const beschreibung = 'MyDeadlift – Kreuzheben seitlich, 191 Videos, 7 Personen, je 1 Wiederholung (CC BY 4.0)'
export const KATEGORIEN = { 'Gerakan Benar': 'GB', 'Punggung Bungkuk': 'PB', 'Lutut Lebih Jari Kaki': 'LLK' }

const spalte = (kopf, ...namen) => kopf.find((k) => namen.some((n) => k.toLowerCase().replace(/[^a-z]/g, '').includes(n)))

/** Gruppe je Video aus der CSV: Name (ohne Endung) → { gruppe, label, bilder, winkel }. */
export function csvIndex(csvText) {
  const { kopf, zeilen } = leseCsv(csvText)
  const cVideo = spalte(kopf, 'video', 'source', 'file')
  const cSplit = spalte(kopf, 'split', 'subset', 'set')
  const cLabel = spalte(kopf, 'label', 'class')
  const cFrame = spalte(kopf, 'frame')
  const cKnie = spalte(kopf, 'knee', 'lutut')
  const cHuefte = spalte(kopf, 'hip', 'pinggul')
  const cRuecken = spalte(kopf, 'back', 'trunk', 'torso', 'punggung')
  const idx = new Map()
  for (const z of zeilen) {
    const name = path.basename(String(z[cVideo] ?? '')).replace(/\.[^.]+$/, '')
    if (!name) continue
    const s = String(z[cSplit] ?? '').toLowerCase()
    const gruppe = s.startsWith('train') ? 'entwicklung' : s.startsWith('test') ? 'test' : 'unbekannt'
    const e = idx.get(name) ?? { gruppe, label: z[cLabel] ?? null, zeilen: [] }
    if (e.gruppe !== gruppe) e.gruppe = 'unbekannt' // widersprüchlich → gesperrt
    e.zeilen.push({ bild: z[cFrame], knie: z[cKnie], huefte: z[cHuefte], ruecken: z[cRuecken] })
    idx.set(name, e)
  }
  return { idx, spalten: { cVideo, cSplit, cLabel, cFrame, cKnie, cHuefte, cRuecken } }
}

export function erkenne(wurzel) {
  return dateienUnter(wurzel, (p) => /Extracted_keypoints\.csv$/i.test(p), wurzel).length > 0
}

/** Person aus dem Dateinamen (z. B. GB_S01_R01 → S01) — nur für Gruppenstatistik, nie für die Erkennung. */
export const personAus = (name) => /_(S\d+)_/i.exec(name)?.[1]?.toUpperCase() ?? null

export async function manifest(wurzel) {
  const csvDatei = dateienUnter(wurzel, (p) => /Extracted_keypoints\.csv$/i.test(p), wurzel)[0]
  // Die Tabelle enthält Zeilen beider Gruppen. Ohne Freigabe (lib/aufteilung.json) bricht der Import
  // ab, statt ein Manifest ohne Gruppen zu schreiben, das die Entwicklungsgruppe verlieren würde.
  if (csvDatei) new Testsperre({ werkzeug: 'importer-mydeadlift' }).freigeben('B-mydeadlift', `raw/${csvDatei}`, { grund: 'Manifestbildung' })
  const { idx, spalten } = csvDatei ? csvIndex(readFileSync(path.join(wurzel, csvDatei), 'utf8')) : { idx: new Map(), spalten: null }
  const videos = dateienUnter(wurzel, (p) => /\.(mp4|mov|avi|webm|m4v)$/i.test(p), wurzel)
  const eintraege = []
  const probleme = []
  for (const rel of videos) {
    const datei = path.join(wurzel, rel)
    const name = path.basename(rel).replace(/\.[^.]+$/, '')
    const ordner = rel.split(path.sep).find((t) => KATEGORIEN[t])
    const c = idx.get(name)
    const gruppe = c?.gruppe ?? 'unbekannt'
    const basis = { datei, rel, gruppe, person: personAus(name), labels: { kategorie: ordner ? KATEGORIEN[ordner] : c?.label ?? null, kategorieCsv: c?.label ?? null }, referenz: { wiederholungen: 1, herkunft: 'Datensatzaufbau (je Video eine Wiederholung), nicht annotiert' } }
    if (gruppe !== 'entwicklung') {
      // Gesperrt: nicht hashen, nicht prüfen, nicht ansehen.
      eintraege.push({ ...basis, id: `pfad-${sha256Text(rel).slice(0, 16)}`, sha256: null, gesperrt: true })
      continue
    }
    try {
      const fmt = erkenneFormat(datei)
      if (fmt.art !== 'video') throw new Error(`kein Video (${fmt.art}/${fmt.format})`)
      const sha256 = await sha256Datei(datei)
      const meta = videoMeta(datei)
      eintraege.push({ ...basis, id: sha256.slice(0, 16), sha256, format: fmt.format, meta, csvBilder: c?.zeilen.length ?? 0 })
    } catch (e) {
      probleme.push({ rel, fehler: String(e).slice(0, 300) })
    }
  }
  // Doppelte Dateien (gleicher Inhalt) nur einmal zählen.
  const gesehen = new Map()
  for (const e of eintraege) {
    if (!e.sha256) continue
    if (gesehen.has(e.sha256)) {
      e.duplikatVon = gesehen.get(e.sha256)
      probleme.push({ rel: e.rel, fehler: `Duplikat von ${gesehen.get(e.sha256)}` })
    } else gesehen.set(e.sha256, e.rel)
  }
  return {
    format: 'kydon.manifest.v1',
    datensatz: id,
    quelle: { doi: '10.17632/w5prmmxyt9.1', lizenz: 'CC BY 4.0' },
    csv: csvDatei ?? null,
    csvSpalten: spalten,
    csvVideos: idx.size,
    eintraege: eintraege.filter((e) => !e.duplikatVon).sort((a, b) => a.rel.localeCompare(b.rel)),
    probleme,
    erstellt: new Date().toISOString(),
  }
}

/** Mitgelieferte Winkel eines Videos (nur Entwicklungsgruppe; aus MediaPipe, keine Referenz). */
export function csvWinkel(wurzel, csvRel, name) {
  if (!csvRel || !existsSync(path.join(wurzel, csvRel))) return null
  const { idx } = csvIndex(readFileSync(path.join(wurzel, csvRel), 'utf8'))
  const e = idx.get(name)
  return e && e.gruppe === 'entwicklung' ? e.zeilen : null
}
