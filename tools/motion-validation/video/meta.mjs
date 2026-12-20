/**
 * Metadaten und ECHTE Bildzeitpunkte (ffprobe -show_frames,
 * best_effort_timestamp_time) sowie ein Bewegungssignal aus Bilddifferenzen.
 *
 * Es wird nichts interpoliert: jede Zeitangabe stammt aus dem dekodierten Bild.
 */
import { lauf, r3 } from './lib.mjs'

/** Container- und Stromdaten plus Zeitstempel jedes dekodierten Bildes. */
export function meta(datei) {
  const s = JSON.parse(lauf('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', datei]).stdout)
  const v = s.streams.find((x) => x.codec_type === 'video')
  if (!v) throw new Error('kein Videostrom')
  const zeilen = lauf('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_frames', '-show_entries', 'frame=best_effort_timestamp_time,duration_time,key_frame,pict_type', '-of', 'csv=p=0', datei]).stdout.trim().split('\n')
  const zeiten = []
  const schluessel = []
  for (const z of zeilen) {
    // Reihenfolge der Felder laut ffprobe: key_frame, best_effort_timestamp_time, duration_time, pict_type
    const [key, t] = z.split(',')
    const tt = Number(t)
    if (!Number.isFinite(tt)) continue
    zeiten.push(tt)
    if (key === '1') schluessel.push(zeiten.length - 1)
  }
  const bruch = (b) => { const [a, c] = String(b).split('/').map(Number); return c ? a / c : a }
  const fpsNominal = bruch(v.r_frame_rate)
  const abst = zeiten.slice(1).map((t, i) => t - zeiten[i])
  const sortiert = [...abst].sort((a, b) => a - b)
  const median = sortiert.length ? sortiert[sortiert.length >> 1] : 1 / fpsNominal
  const luecken = []
  abst.forEach((d, i) => { if (d > 1.5 * median) luecken.push({ nachBild: i, von: r3(zeiten[i]), bis: r3(zeiten[i + 1]), fehlendeBilderEtwa: Math.round(d / median) - 1 }) })
  const abweichend = abst.filter((d) => Math.abs(d - median) > 0.25 * median).length
  const drehung = Number(v.tags?.rotate ?? v.side_data_list?.find((x) => x.rotation != null)?.rotation ?? 0)
  return {
    codec: v.codec_name,
    breite: v.width,
    hoehe: v.height,
    drehung,
    fpsNominal: Math.round(fpsNominal * 1000) / 1000,
    fpsMittel: zeiten.length > 1 ? Math.round(((zeiten.length - 1) / (zeiten.at(-1) - zeiten[0])) * 1000) / 1000 : null,
    dauerContainer: Number(s.format.duration),
    bilder: zeiten.length,
    erstesBild: r3(zeiten[0]),
    letztesBild: r3(zeiten.at(-1)),
    abstandMedian: r3(median),
    abstandMin: r3(sortiert[0]),
    abstandMax: r3(sortiert.at(-1)),
    variableBildrate: abweichend > 0,
    abweichendeAbstaende: abweichend,
    luecken,
    schluesselbilder: schluessel.length,
    bytes: Number(s.format.size),
    zeiten: zeiten.map(r3),
  }
}

/**
 * Bewegungssignal: mittlere absolute Differenz aufeinanderfolgender Bilder
 * (Graustufen, 64 px breit), dazu Helligkeit und Schärfe (Gradientenenergie)
 * je Bild. Ein Wert je dekodiertem Bild (passthrough, keine Bildratenwandlung).
 */
export function bewegungssignal(datei, m) {
  const w = 64
  const h = Math.max(2, Math.round((m.hoehe / m.breite) * w / 2) * 2)
  const roh = lauf('ffmpeg', ['-v', 'error', '-i', datei, '-an', '-fps_mode', 'passthrough', '-vf', `scale=${w}:${h}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { binaer: true }).stdout
  const n = Math.floor(roh.length / (w * h))
  const diff = [0]
  const hell = []
  const schaerfe = []
  for (let i = 0; i < n; i++) {
    const b = roh.subarray(i * w * h, (i + 1) * w * h)
    let s = 0
    let g = 0
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const k = y * w + x
        s += b[k]
        if (x + 1 < w) g += Math.abs(b[k + 1] - b[k])
        if (y + 1 < h) g += Math.abs(b[k + w] - b[k])
      }
    }
    hell.push(s / (w * h))
    schaerfe.push(g / (w * h))
    if (i > 0) {
      const a = roh.subarray((i - 1) * w * h, i * w * h)
      let d = 0
      for (let k = 0; k < w * h; k++) d += Math.abs(b[k] - a[k])
      diff.push(d / (w * h))
    }
  }
  return { bilder: n, diff, hell, schaerfe }
}

/** Gleitender Mittelwert (ungerade Fensterbreite). */
export function glaette(xs, fenster = 5) {
  const k = Math.floor(fenster / 2)
  return xs.map((_, i) => {
    let s = 0
    let c = 0
    for (let j = Math.max(0, i - k); j <= Math.min(xs.length - 1, i + k); j++) if (xs[j] != null) { s += xs[j]; c++ }
    return c ? s / c : null
  })
}

/**
 * Aktive Abschnitte aus einem Bewegungssignal: über einer Schwelle zwischen
 * Ruhepegel (20. Perzentil) und Spitze; kurze Lücken werden geschlossen.
 */
export function abschnitte(signal, { anteil = 0.25, minLaenge = 5, luecke = 4 } = {}) {
  const g = glaette(signal, 5)
  const s = [...g].filter((x) => x != null).sort((a, b) => a - b)
  if (!s.length) return []
  const ruhe = s[Math.floor(s.length * 0.2)]
  const spitze = s.at(-1)
  const schwelle = ruhe + anteil * (spitze - ruhe)
  const aus = []
  let start = null
  g.forEach((x, i) => {
    const aktiv = x != null && x >= schwelle
    if (aktiv && start == null) start = i
    if (!aktiv && start != null) { aus.push([start, i - 1]); start = null }
  })
  if (start != null) aus.push([start, g.length - 1])
  const zus = []
  for (const a of aus) {
    const l = zus.at(-1)
    if (l && a[0] - l[1] <= luecke) l[1] = a[1]
    else zus.push([...a])
  }
  return zus.filter(([a, b]) => b - a + 1 >= minLaenge).map(([a, b]) => ({ von: a, bis: b }))
}

/**
 * Umkehrpunkte (Zickzack): ein Maximum/Minimum gilt erst, wenn der Wert danach
 * um `prominenz` zurückgelaufen ist. Das letzte, unbestätigte Extremum wird
 * mit `bestaetigt: false` angehängt. Liefert Bildindizes der Eingabe.
 */
export function extrema(werte, prominenz = 15) {
  const idx = werte.map((v, i) => (v == null ? null : i)).filter((i) => i != null)
  if (idx.length < 3) return []
  const aus = []
  let hi = idx[0]
  let lo = idx[0]
  let richtung = 0
  for (const i of idx.slice(1)) {
    const v = werte[i]
    if (richtung >= 0 && v > werte[hi]) hi = i
    if (richtung <= 0 && v < werte[lo]) lo = i
    if (richtung >= 0 && werte[hi] - v >= prominenz && (richtung === 1 || hi > lo || werte[hi] - werte[lo] >= prominenz)) {
      aus.push({ art: 'max', bild: hi, wert: werte[hi], bestaetigt: true }); richtung = -1; lo = i
    } else if (richtung <= 0 && v - werte[lo] >= prominenz) {
      aus.push({ art: 'min', bild: lo, wert: werte[lo], bestaetigt: true }); richtung = 1; hi = i
    }
  }
  if (richtung === 1) aus.push({ art: 'max', bild: hi, wert: werte[hi], bestaetigt: false })
  if (richtung === -1) aus.push({ art: 'min', bild: lo, wert: werte[lo], bestaetigt: false })
  return aus
}
