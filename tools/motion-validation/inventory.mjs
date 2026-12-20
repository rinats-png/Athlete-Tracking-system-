#!/usr/bin/env node
// npm run motion:inventory -- --quelle B [--ohne-fingerabdruck] [--parallel 3]
// Bestandsaufnahme eines geladenen Datensatzes: tatsächliche Dateistruktur,
// Formate, Videos (ffprobe: Auflösung, Drehung, Bildrate, Bildzahl, Dauer,
// Codec), datensatzspezifische Auswertung (Personen, Übungen, Labels,
// Wiederholungen, Trennung) und Duplikate (SHA-256 + visueller Fingerabdruck).
// Ergebnis: <daten>/<kennung>/inventar.json (lokal, vollständig) und
// tools/motion-validation/manifests/<kennung>.inventar.json (nur Aggregate).

import { execFile } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, extname, join, relative } from 'node:path'
import { args, DATEN_DIR, ladeQuellen, leseJson, MANIFEST_REPO_DIR, schreibeJson, zeit } from './lib/common.mjs'
import { SPEZIAL } from './inventory-spezial.mjs'
import { Testsperre } from './lib/testsperre.mjs'

const A = args()
export const VIDEO_ENDUNGEN = new Set(['.mp4', '.mov', '.avi', '.webm', '.mkv', '.m4v'])

function sh(cmd, argv, opts = {}) {
  return new Promise((res, rej) =>
    execFile(cmd, argv, { maxBuffer: 64 * 1024 * 1024, encoding: opts.encoding ?? 'utf8' }, (e, out, err) =>
      e ? rej(new Error(String(err).slice(0, 300) || e.message)) : res(out)))
}

export function alleDateien(basis) {
  const aus = []
  const geh = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name)
      if (e.isDirectory()) geh(p)
      else if (e.isFile() && !e.name.endsWith('.part')) aus.push(p)
    }
  }
  geh(basis)
  return aus
}

function bruch(s) {
  if (!s || s === '0/0') return null
  const [a, b] = s.split('/').map(Number)
  return b ? a / b : a
}

export async function probe(pfad) {
  const out = await sh('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries',
    'stream=codec_name,width,height,r_frame_rate,avg_frame_rate,nb_frames,pix_fmt:stream_side_data=rotation:stream_tags=rotate:format=duration,bit_rate,format_name',
    '-of', 'json', pfad])
  const j = JSON.parse(out)
  const s = j.streams?.[0] ?? {}
  const rot = Number(s.side_data_list?.find((x) => x.rotation != null)?.rotation ?? s.tags?.rotate ?? 0)
  const gedreht = Math.abs(rot) % 180 === 90
  const avg = bruch(s.avg_frame_rate)
  const r = bruch(s.r_frame_rate)
  return {
    codec: s.codec_name,
    breite: s.width,
    hoehe: s.height,
    drehung: rot,
    anzeigeBreite: gedreht ? s.height : s.width,
    anzeigeHoehe: gedreht ? s.width : s.height,
    bildrate: avg ? Number(avg.toFixed(3)) : null,
    bildrateNominal: r ? Number(r.toFixed(3)) : null,
    // Abweichung avg/r als Hinweis auf variable Bildrate (VFR).
    vfrVerdacht: avg && r ? Math.abs(avg - r) > 0.5 : null,
    bilder: s.nb_frames ? Number(s.nb_frames) : null,
    dauer: j.format?.duration ? Number(Number(j.format.duration).toFixed(3)) : null,
    pixFmt: s.pix_fmt,
  }
}

/**
 * Visueller Fingerabdruck (Stufe 1, grob): 10 gleichmäßig verteilte Bilder,
 * je auf 16×16 Graustufen (Flächenmittel) verkleinert, als Hex gespeichert.
 * Robust gegen Neukodierung/Skalierung, nicht gegen andere Perspektive.
 */
export async function fingerabdruck(pfad, dauer, n = 10) {
  const fps = dauer > 0 ? n / dauer : 1
  const buf = await sh('ffmpeg', ['-v', 'error', '-threads', '1', '-i', pfad, '-vf', `fps=${fps.toFixed(6)},scale=16:16:flags=area,format=gray`,
    '-frames:v', String(n), '-f', 'rawvideo', '-'], { encoding: 'buffer' })
  const aus = []
  for (let k = 0; k + 256 <= buf.length; k += 256) aus.push(buf.subarray(k, k + 256).toString('hex'))
  return aus
}

const hexCache = new Map()
function hexBuf(h) {
  let b = hexCache.get(h)
  if (!b) { b = Buffer.from(h, 'hex'); hexCache.set(h, b) }
  return b
}

/** Mittlere absolute Grauwertdifferenz (0–255) zweier Bildfolgen gleicher Position. */
export function abstand(fa, fb) {
  const n = Math.min(fa.length, fb.length)
  if (!n) return 255
  let s = 0
  for (let i = 0; i < n; i++) {
    const a = hexBuf(fa[i])
    const b = hexBuf(fb[i])
    let d = 0
    for (let j = 0; j < a.length; j++) d += Math.abs(a[j] - b[j])
    s += d / a.length
  }
  return s / n
}

const feinCache = new Map()
/** Stufe 2 (fein): alle Bilder in 64×64 Graustufen. */
async function feinFolge(pfad) {
  if (!feinCache.has(pfad)) {
    const buf = await sh('ffmpeg', ['-v', 'error', '-threads', '1', '-i', pfad, '-vf', 'scale=64:64:flags=area,format=gray', '-f', 'rawvideo', '-'], { encoding: 'buffer' })
    const bilder = []
    for (let k = 0; k + 4096 <= buf.length; k += 4096) bilder.push(buf.subarray(k, k + 4096))
    if (feinCache.size > 200) feinCache.clear()
    feinCache.set(pfad, bilder)
  }
  return feinCache.get(pfad)
}

/**
 * Feinprüfung eines Kandidatenpaars: gleiche Bildzahl (±2) und je Bild
 * mittlere Differenz – Median < 0,6 und 90-%-Quantil < 1,0 Grauwerte.
 * Verschiedene Wiederholungen derselben Person vor fester Kamera liegen in
 * MyDeadlift bei Median ≈ 1,4 (gemessen), echte Neukodierungen deutlich darunter.
 */
export async function visuellGleich(pa, pb) {
  const a = await feinFolge(pa)
  const b = await feinFolge(pb)
  if (Math.abs(a.length - b.length) > 2) return { gleich: false, grund: 'bildzahl' }
  const n = Math.min(a.length, b.length)
  const d = []
  for (let i = 0; i < n; i++) {
    let s = 0
    for (let j = 0; j < 4096; j++) s += Math.abs(a[i][j] - b[i][j])
    d.push(s / 4096)
  }
  d.sort((x, y) => x - y)
  const median = d[Math.floor(n / 2)] ?? 255
  const p90 = d[Math.floor(n * 0.9)] ?? 255
  return { gleich: median < 0.6 && p90 < 1.0, median, p90 }
}

/** Gruppiert Einträge über eine Gleichheits-/Nähefunktion (Union-Find). */
export function gruppen(eintraege, gleich) {
  const eltern = eintraege.map((_, i) => i)
  const f = (i) => (eltern[i] === i ? i : (eltern[i] = f(eltern[i])))
  for (let i = 0; i < eintraege.length; i++)
    for (let j = i + 1; j < eintraege.length; j++) if (gleich(eintraege[i], eintraege[j])) eltern[f(i)] = f(j)
  const m = new Map()
  eintraege.forEach((e, i) => { const r = f(i); if (!m.has(r)) m.set(r, []); m.get(r).push(e) })
  return [...m.values()].filter((g) => g.length > 1)
}

async function parallel(items, n, fn) {
  const aus = new Array(items.length)
  let i = 0
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const k = i++; aus[k] = await fn(items[k], k) }
  }))
  return aus
}

function verteilung(werte) {
  const m = {}
  for (const w of werte) m[w] = (m[w] ?? 0) + 1
  return m
}

async function main() {
  const kennung = readdirSync(DATEN_DIR).find((d) => d === A.quelle || d.startsWith(`${A.quelle}-`))
  if (!kennung) throw new Error(`Kein Datensatz für ${A.quelle}`)
  const dir = join(DATEN_DIR, kennung)
  const manifest = leseJson(join(dir, 'manifest.json'), {})
  const dateien = alleDateien(dir).filter((p) => /\/(raw|extracted)\//.test(p) && !/\/_aria2\.log$/.test(p))
  const rel = (p) => relative(dir, p)

  const formate = verteilung(dateien.map((p) => extname(p).toLowerCase() || '(ohne)'))
  const ordner = verteilung(dateien.map((p) => rel(p).split('/').slice(0, 3).join('/')))
  const bytes = dateien.reduce((s, p) => s + statSync(p).size, 0)

  const alleVideos = dateien.filter((p) => VIDEO_ENDUNGEN.has(extname(p).toLowerCase()))
  // Zentrale Testsperre (lib/testsperre.mjs, Aufteilung in lib/aufteilung.json): gesperrte Dateien
  // werden VOR dem Öffnen ausgeschlossen – kein ffprobe, kein Fingerabdruck, keine Bildauszüge.
  // Nur Dateigröße und SHA-256 aus dem Manifest bleiben.
  const sperre = new Testsperre({ werkzeug: 'inventar' })
  const sperreQuelle = ladeQuellen().quellen.find((q) => q.kennung === kennung)?.sperre
  const gesperrt = (p) => !sperre.entscheide(kennung, rel(p)).erlaubt || Boolean(sperreQuelle && new RegExp(sperreQuelle.muster).test(basename(p)))
  const videos = alleVideos.filter((p) => !gesperrt(p))
  const n = Number(A.parallel ?? 3)
  let fertig = 0
  // Zwischenspeicher je Video (Pfad+Größe+Änderungszeit) → Bestandsaufnahme ist fortsetzbar.
  const cachePfad = join(dir, 'inventar-cache.json')
  const cache = leseJson(cachePfad, {})
  const videoInfos = await parallel(videos, n, async (p) => {
    sperre.freigeben(kennung, rel(p), { sha256Manifest: null, grund: 'Bestandsaufnahme' })
    const st = statSync(p)
    const schluessel = `${rel(p)}|${st.size}|${st.mtimeMs}`
    if (cache[schluessel] && (A['ohne-fingerabdruck'] || cache[schluessel].fingerabdruck)) { fertig++; return cache[schluessel] }
    const info = { pfad: rel(p), groesse: st.size }
    try {
      Object.assign(info, await probe(p))
      if (!A['ohne-fingerabdruck']) info.fingerabdruck = await fingerabdruck(p, info.dauer)
    } catch (e) {
      info.fehler = e.message
    }
    if (!info.fehler) cache[schluessel] = info
    if (++fertig % 25 === 0) {
      process.stdout.write(`  ${fertig}/${videos.length} Videos geprüft\n`)
      schreibeJson(cachePfad, cache)
    }
    return info
  })
  schreibeJson(cachePfad, cache)
  const gesperrtInfos = alleVideos.filter(gesperrt).map((p) => ({ pfad: rel(p), groesse: statSync(p).size, gesperrt: true }))
  sperre.protokolliere({ ereignis: 'suche', kennung, datei: null, gruppe: null, grund: `Bestandsaufnahme: ${videos.length} Videos freigegeben, ${gesperrtInfos.length} gesperrt (nicht geöffnet)` })

  // SHA-256 aus dem Manifest bzw. Entpackliste übernehmen (bereits berechnet).
  const shaNach = new Map()
  for (const e of manifest.dateien ?? []) shaNach.set(`raw/${e.pfad}`, e.sha256)
  for (const info of Object.values(manifest.entpackt ?? {}))
    for (const d of info.liste ?? []) shaNach.set(`extracted/${info.ziel.split('/').slice(-1)[0]}/${d.pfad}`, d.sha256)
  for (const v of [...videoInfos, ...gesperrtInfos]) v.sha256 = shaNach.get(v.pfad) ?? null

  const exakt = gruppen(videoInfos.filter((v) => v.sha256), (a, b) => a.sha256 === b.sha256)
  // Visuell: Stufe 1 grob (Dauer ±0,2 s, 16×16-Abstand < 2,5), Stufe 2 fein.
  const kandidaten = []
  const mitFp = videoInfos.filter((v) => v.fingerabdruck?.length)
  for (let i = 0; i < mitFp.length; i++)
    for (let j = i + 1; j < mitFp.length; j++) {
      const a = mitFp[i], b = mitFp[j]
      if (a.sha256 && a.sha256 === b.sha256) continue
      if (Math.abs((a.dauer ?? 0) - (b.dauer ?? 0)) > 0.2) continue
      if (abstand(a.fingerabdruck, b.fingerabdruck) < 2.5) kandidaten.push([a, b])
    }
  const bestaetigt = new Set()
  const paare = []
  for (const [a, b] of kandidaten) {
    const r = await visuellGleich(join(dir, a.pfad), join(dir, b.pfad))
    paare.push({ a: a.pfad, b: b.pfad, ...r })
    if (r.gleich) { bestaetigt.add(`${a.pfad}|${b.pfad}`) }
  }
  const visuell = gruppen(mitFp, (a, b) => bestaetigt.has(`${a.pfad}|${b.pfad}`) || bestaetigt.has(`${b.pfad}|${a.pfad}`))

  const inventar = {
    schema: 'kydon.datensatz-inventar.v1',
    kennung,
    erstellt: zeit(),
    dateien: dateien.length,
    bytes,
    formate,
    ordner,
    videos: {
      anzahl: alleVideos.length,
      gesperrt: gesperrtInfos.length,
      gesperrtRegel: `Testsperre (lib/aufteilung.json) – nicht geöffnet (kein ffprobe, kein Fingerabdruck); Kennzahlen unten nur über ${videos.length} Videos`,
      fehler: videoInfos.filter((v) => v.fehler).length,
      aufloesung: verteilung(videoInfos.map((v) => `${v.anzeigeBreite}x${v.anzeigeHoehe}`)),
      aufloesungGespeichert: verteilung(videoInfos.map((v) => `${v.breite}x${v.hoehe}${v.drehung ? ` rot${v.drehung}` : ''}`)),
      bildrate: verteilung(videoInfos.map((v) => v.bildrate)),
      vfrVerdacht: videoInfos.filter((v) => v.vfrVerdacht).length,
      codec: verteilung(videoInfos.map((v) => v.codec)),
      dauerSumme: Number(videoInfos.reduce((s, v) => s + (v.dauer ?? 0), 0).toFixed(1)),
      dauerMin: Math.min(...videoInfos.map((v) => v.dauer ?? Infinity)),
      dauerMax: Math.max(...videoInfos.map((v) => v.dauer ?? 0)),
      bilderSumme: videoInfos.reduce((s, v) => s + (v.bilder ?? 0), 0),
    },
    duplikate: {
      verfahren: 'exakt: SHA-256 der Datei; visuell: Stufe 1 – 10 Bilder je Video auf 16×16 Graustufen, Dauer ±0,2 s, mittlere Differenz < 2,5; Stufe 2 – alle Bilder 64×64, Bildzahl ±2, Median < 0,6 und P90 < 1,0 Grauwerte',
      kandidatenStufe1: kandidaten.length,
      kandidatenPaare: paare.slice(0, 200),
      exakteGruppen: exakt.map((g) => g.map((v) => v.pfad)),
      visuelleGruppen: visuell.map((g) => g.map((v) => v.pfad)),
    },
  }
  const spezial = SPEZIAL[kennung]
  if (spezial) inventar.spezial = await spezial({ dir, dateien, videoInfos: [...videoInfos, ...gesperrtInfos], manifest, rel, inventar })
  schreibeJson(join(dir, 'inventar.json'), { ...inventar, videoListe: [...videoInfos, ...gesperrtInfos] })
  // Repo: nur Aggregate, keine Dateinamen (Personenbezug in Namen möglich).
  const { duplikate, ordner: _o, ...agg } = inventar
  schreibeJson(join(MANIFEST_REPO_DIR, `${kennung}.inventar.json`), {
    ...agg,
    spezial: inventar.spezial?.aggregat ?? undefined,
    duplikate: { verfahren: duplikate.verfahren, kandidatenStufe1: duplikate.kandidatenStufe1, exakteGruppen: duplikate.exakteGruppen.length, visuelleGruppen: duplikate.visuelleGruppen.length },
  })
  const { videoListe, ...kurz } = { ...inventar }
  console.log(JSON.stringify({ ...kurz, spezial: inventar.spezial?.aggregat, ordner: undefined }, null, 1).slice(0, 6000))
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e.message); process.exit(1) })
export { readFileSync }
