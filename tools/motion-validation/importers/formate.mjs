/**
 * Formaterkennung und Adapterschnittstelle der Importer (R13.4).
 *
 * Erkannt wird am INHALT (Magische Bytes, ffprobe), nicht allein an der
 * Endung: Fremde Archive tragen oft falsche Endungen.
 *
 * SICHERHEIT (R13.4): Keine fremden Skripte, keine unsichere Deserialisierung.
 * - Video: nur ffprobe liest Metadaten (kein Dekodieren beliebiger Container
 *   im eigenen Prozess).
 * - CSV/JSON: als Text gelesen und geparst (JSON.parse ist sicher).
 * - C3D, TRC, MAT, HDF5, NPY, NPZ: hier nur ERKANNT und mit Kopfdaten
 *   beschrieben. Gelesen werden sie später von eigenen, begrenzten Lesern
 *   (z. B. NPY nur numerische dtypes ohne `allow_pickle`, MAT v5/v7.3 nur
 *   numerische Felder, C3D nach Spezifikation). Pickle, Objekt-Arrays und
 *   eingebetteter Code werden abgelehnt, nicht ausgeführt.
 *
 * ADAPTER: Ein Datensatz-Adapter (z. B. `mydeadlift.mjs`) exportiert
 *   { id, beschreibung, erkenne(wurzel) → boolean, manifest(wurzel) → Manifest }
 * und benutzt diese Erkennung für jede Datei.
 */
import { execFileSync } from 'node:child_process'
import { closeSync, openSync, readSync } from 'node:fs'
import path from 'node:path'

const kopf = (datei, n = 512) => {
  const fd = openSync(datei, 'r')
  try {
    const buf = Buffer.alloc(n)
    const gelesen = readSync(fd, buf, 0, n, 0)
    return buf.subarray(0, gelesen)
  } finally {
    closeSync(fd)
  }
}

/**
 * Format einer Datei am Inhalt. Rückgabe: { art, format, hinweis? }.
 * art: 'video' | 'tabelle' | 'json' | 'bewegung' | 'matrix' | 'archiv' | 'unbekannt'
 */
export function erkenneFormat(datei) {
  const b = kopf(datei)
  const endung = path.extname(datei).toLowerCase()
  const ascii = b.toString('latin1')
  // Videocontainer
  if (b.length > 12 && ascii.slice(4, 8) === 'ftyp') return { art: 'video', format: ascii.slice(8, 12).trim() === 'qt' ? 'mov' : 'mp4' }
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { art: 'video', format: endung === '.mkv' ? 'mkv' : 'webm' }
  if (ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'AVI ') return { art: 'video', format: 'avi' }
  // Archive (nur erkennen; Entpacken prüft der Download-Teil auf Pfadausbrüche)
  if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04) return { art: 'archiv', format: endung === '.npz' ? 'npz' : 'zip' }
  if (b[0] === 0x1f && b[1] === 0x8b) return { art: 'archiv', format: 'gzip' }
  // Wissenschaftliche Formate (nur Kopf)
  if (b[0] === 0x93 && ascii.slice(1, 6) === 'NUMPY') return { art: 'matrix', format: 'npy', hinweis: npyKopf(b) }
  if (b[0] === 0x89 && ascii.slice(1, 4) === 'HDF') return { art: 'matrix', format: 'hdf5' }
  if (ascii.startsWith('MATLAB 5.0 MAT-file')) return { art: 'matrix', format: ascii.includes('7.3') ? 'mat73' : 'mat5' }
  // C3D: Byte 2 = 0x50 (Kennung des Parameterblocks laut Spezifikation)
  if (b.length > 2 && b[1] === 0x50 && endung === '.c3d') return { art: 'bewegung', format: 'c3d' }
  if (ascii.startsWith('PathFileType')) return { art: 'bewegung', format: 'trc' }
  // Text
  const text = ascii.trimStart()
  if (text.startsWith('{') || text.startsWith('[')) return { art: 'json', format: 'json' }
  if (endung === '.csv' || endung === '.tsv' || /^[^\n]*[,;\t][^\n]*\n/.test(text)) return { art: 'tabelle', format: endung === '.tsv' ? 'tsv' : 'csv' }
  return { art: 'unbekannt', format: endung.replace('.', '') || '?' }
}

/** Kopf einer NPY-Datei (dtype, Form) ohne Daten zu laden; Objekt-dtype wird markiert und später abgelehnt. */
function npyKopf(b) {
  const major = b[6]
  const len = major === 1 ? b.readUInt16LE(8) : b.readUInt32LE(8)
  const start = major === 1 ? 10 : 12
  const h = b.subarray(start, start + len).toString('latin1')
  return { kopf: h.trim(), objekt: /'descr':\s*'\|O'/.test(h) }
}

/**
 * Metadaten eines Videos über ffprobe: Auflösung, Bildrate, Dauer, Codec,
 * Drehung, Anzahl Bilder und — auf Wunsch — die echten Zeitstempel jedes
 * Bildes (pts), relativ zum Beginn der Videospur.
 */
export function videoMeta(datei, { mitZeitstempeln = false } = {}) {
  const j = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', datei], { encoding: 'utf8', maxBuffer: 64 << 20 }))
  const v = (j.streams ?? []).find((s) => s.codec_type === 'video')
  if (!v) throw new Error('keine Videospur')
  const bruch = (s) => {
    const [a, b] = String(s ?? '0/1').split('/').map(Number)
    return b ? a / b : 0
  }
  const sideRot = (v.side_data_list ?? []).find((s) => s.rotation != null)?.rotation
  const drehung = Number(v.tags?.rotate ?? sideRot ?? 0)
  const meta = {
    codec: v.codec_name,
    breite: v.width,
    hoehe: v.height,
    drehung,
    fpsNominal: bruch(v.r_frame_rate),
    fpsMittel: bruch(v.avg_frame_rate),
    dauer: Number(v.duration ?? j.format?.duration ?? 0),
    bilder: Number(v.nb_frames ?? 0) || null,
    start: Number(v.start_time ?? 0),
    container: j.format?.format_name,
    bytes: Number(j.format?.size ?? 0),
  }
  if (mitZeitstempeln) {
    const out = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'frame=best_effort_timestamp_time', '-of', 'csv=p=0', datei], { encoding: 'utf8', maxBuffer: 64 << 20 })
    const pts = out
      .split('\n')
      .map((z) => Number(z.split(',')[0]))
      .filter((x) => Number.isFinite(x))
      .sort((a, b) => a - b)
    const t0 = pts.length ? pts[0] : 0
    meta.pts = pts.map((t) => Math.round((t - t0) * 1e6) / 1e6)
    meta.bilder = pts.length
    const d = pts.slice(1).map((t, i) => t - pts[i])
    meta.vfr = d.length > 1 ? Math.max(...d) - Math.min(...d) > 0.002 : false
  }
  return meta
}

/** Einfaches CSV (Kommas, Anführungszeichen) → { kopf, zeilen }. Zahlen werden Zahlen. */
export function leseCsv(text, trenner = null) {
  const zeilen = text.replace(/\r/g, '').split('\n').filter((z) => z.trim().length)
  if (!zeilen.length) return { kopf: [], zeilen: [] }
  const sep = trenner ?? ([',', ';', '\t'].map((s) => [s, zeilen[0].split(s).length]).sort((a, b) => b[1] - a[1])[0][0])
  const teile = (z) => {
    const aus = []
    let cur = ''
    let q = false
    for (const c of z) {
      if (c === '"') q = !q
      else if (c === sep && !q) {
        aus.push(cur)
        cur = ''
      } else cur += c
    }
    aus.push(cur)
    return aus.map((x) => x.trim())
  }
  const kopf = teile(zeilen[0])
  return {
    kopf,
    zeilen: zeilen.slice(1).map((z) => {
      const w = teile(z)
      // Dezimalkomma (Semikolon-CSV, z. B. «110,34») als Zahl lesen.
      const zahl = (x) => (sep !== ',' && /^-?\d+,\d+$/.test(x) ? Number(x.replace(',', '.')) : Number(x))
      return Object.fromEntries(kopf.map((k, i) => [k, w[i] !== undefined && w[i] !== '' && Number.isFinite(zahl(w[i])) ? zahl(w[i]) : w[i] ?? null]))
    }),
  }
}
