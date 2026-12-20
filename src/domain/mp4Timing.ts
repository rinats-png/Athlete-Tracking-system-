/**
 * Zeitangaben aus dem Kopf einer MP4-/MOV-Datei (R12.10, Zeitbasis der
 * Laufanalyse, docs/r12/laufanalyse.md).
 *
 * WARUM: Der Browser zeigt beim Abspielen nicht an, wie viele Bilder die Datei
 * hat, ob ihre Abstände schwanken oder mit welcher Rate eine Zeitlupe
 * aufgenommen wurde. Die Datei selbst sagt es im `moov`-Kasten:
 *   - `mdhd` (Zeitskala, Dauer) und `stts` (Abstand je Bild) der Videospur:
 *     Bildzahl, nominale Bildrate, kleinster und größter Abstand → variable
 *     Bildrate und, verglichen mit den gelesenen Bildern, verlorene Bilder
 *   - Android schreibt bei Zeitlupe die Aufnahmerate als Schlüssel
 *     `com.android.capture.fps` (`meta` → `keys` + `ilst`, Gleitkommazahl).
 *     Ist sie größer als die Bildrate der Datei, läuft die Datei langsamer
 *     als die Wirklichkeit.
 *
 * Nach ISO/IEC 14496-12 (ISO-Basis-Mediendateiformat) und der
 * QuickTime-Dateibeschreibung von Apple (`keys`/`ilst` mit Typ 23 =
 * Gleitkommazahl 32 Bit). Gelesen wird nur der Kopf, keine Bilddaten.
 *
 * GRENZEN: Fragmentierte Dateien (`moof`) und die Zeitlupen-Zeitkarte von
 * Apple werden nicht gelesen; dann bleibt es bei der Angabe des Nutzers.
 * Noch nicht an einer echten Telefondatei geprüft (Stufe 3).
 *
 * Rein: arbeitet auf Bytes, kein DOM, kein Netz, kein Speicher.
 */

export interface Mp4Track {
  /** Einheiten je Sekunde der Spur */
  timescale: number
  durationS: number
  sampleCount: number
  /** Bildrate aus Bildzahl und Dauer */
  fps: number
  /** kleinster und größter Abstand zweier Bilder, s */
  minDeltaS: number
  maxDeltaS: number
  /** mehr als ein Abstand in der Datei (variable Bildrate) */
  variable: boolean
  /** Abstände als Läufe (Anzahl, Dauer in Einheiten), für `framesUpTo` */
  stts: [number, number][]
}

export interface Mp4Timing {
  video: Mp4Track | null
  /** Aufnahmerate laut Android-Metadaten (`com.android.capture.fps`), sonst null */
  captureFps: number | null
}

const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'udta', 'edts'])
const KNOWN_META_CHILD = new Set(['hdlr', 'keys', 'ilst', 'ID32', 'xml ', 'iloc', 'pitm', 'iinf'])

interface Box {
  type: string
  start: number
  /** Beginn des Inhalts (nach Kopf) */
  body: number
  end: number
}

function fourcc(v: DataView, at: number): string {
  let s = ''
  for (let i = 0; i < 4; i++) s += String.fromCharCode(v.getUint8(at + i))
  return s
}

/** Kästen zwischen `from` und `to` (ein Kasten, der über `to` hinausgeht, beendet die Liste). */
function boxes(v: DataView, from: number, to: number): Box[] {
  const out: Box[] = []
  let at = from
  while (at + 8 <= to) {
    let size = v.getUint32(at)
    const type = fourcc(v, at + 4)
    let body = at + 8
    if (size === 1) {
      if (at + 16 > to) break
      const hi = v.getUint32(at + 8)
      const lo = v.getUint32(at + 12)
      size = hi * 2 ** 32 + lo
      body = at + 16
    } else if (size === 0) size = to - at
    if (size < body - at || at + size > to) break
    out.push({ type, start: at, body, end: at + size })
    at += size
  }
  return out
}

const printable = (s: string) => /^[\x20-\x7e]{4}$/.test(s)

/** `meta` ist in ISO ein Kasten mit Version/Flags, in QuickTime nicht: beides versuchen. */
function metaChildren(v: DataView, b: Box): Box[] {
  for (const skip of [0, 4]) {
    const kids = boxes(v, b.body + skip, b.end)
    if (kids.length && kids.every((k) => printable(k.type)) && kids.some((k) => KNOWN_META_CHILD.has(k.type))) return kids
  }
  return []
}

function readKeys(v: DataView, b: Box): string[] {
  const out: string[] = []
  if (b.body + 8 > b.end) return out
  const n = v.getUint32(b.body + 4)
  let at = b.body + 8
  for (let i = 0; i < n && at + 8 <= b.end; i++) {
    const size = v.getUint32(at)
    if (size < 8 || at + size > b.end) break
    let key = ''
    for (let k = at + 8; k < at + size; k++) key += String.fromCharCode(v.getUint8(k))
    out.push(key)
    at += size
  }
  return out
}

/** Zahlenwert eines `data`-Kastens (Typ 23 float32, 24 float64, 21/22 Ganzzahl). */
function dataNumber(v: DataView, b: Box): number | null {
  const data = boxes(v, b.body, b.end).find((k) => k.type === 'data')
  if (!data || data.body + 8 > data.end) return null
  const type = v.getUint32(data.body) & 0xffffff
  const at = data.body + 8
  const len = data.end - at
  if (type === 23 && len >= 4) return v.getFloat32(at)
  if (type === 24 && len >= 8) return v.getFloat64(at)
  if ((type === 21 || type === 22) && len >= 1 && len <= 4) {
    let x = 0
    for (let i = 0; i < len; i++) x = x * 256 + v.getUint8(at + i)
    if (type === 21 && x >= 2 ** (8 * len - 1)) x -= 2 ** (8 * len)
    return x
  }
  return null
}

function captureFpsOf(v: DataView, meta: Box): number | null {
  const kids = metaChildren(v, meta)
  const keys = kids.find((k) => k.type === 'keys')
  const ilst = kids.find((k) => k.type === 'ilst')
  if (!keys || !ilst) return null
  const names = readKeys(v, keys)
  const idx = names.indexOf('com.android.capture.fps')
  if (idx < 0) return null
  for (const item of boxes(v, ilst.body, ilst.end)) {
    // Der Kastentyp ist hier die Nummer des Schlüssels (ab 1)
    if (v.getUint32(item.start + 4) !== idx + 1) continue
    const x = dataNumber(v, item)
    return x != null && Number.isFinite(x) && x > 0 ? x : null
  }
  return null
}

function trackOf(v: DataView, trak: Box): Mp4Track | null {
  const mdia = boxes(v, trak.body, trak.end).find((b) => b.type === 'mdia')
  if (!mdia) return null
  const kids = boxes(v, mdia.body, mdia.end)
  const hdlr = kids.find((b) => b.type === 'hdlr')
  if (!hdlr || hdlr.body + 12 > hdlr.end || fourcc(v, hdlr.body + 8) !== 'vide') return null
  const mdhd = kids.find((b) => b.type === 'mdhd')
  if (!mdhd) return null
  const version = v.getUint8(mdhd.body)
  let timescale: number
  let duration: number
  if (version === 1) {
    if (mdhd.body + 32 > mdhd.end) return null
    timescale = v.getUint32(mdhd.body + 20)
    duration = v.getUint32(mdhd.body + 24) * 2 ** 32 + v.getUint32(mdhd.body + 28)
  } else {
    if (mdhd.body + 20 > mdhd.end) return null
    timescale = v.getUint32(mdhd.body + 12)
    duration = v.getUint32(mdhd.body + 16)
  }
  if (!(timescale > 0)) return null
  const minf = kids.find((b) => b.type === 'minf')
  const stbl = minf && boxes(v, minf.body, minf.end).find((b) => b.type === 'stbl')
  const stts = stbl && boxes(v, stbl.body, stbl.end).find((b) => b.type === 'stts')
  if (!stts || stts.body + 8 > stts.end) return null
  const n = v.getUint32(stts.body + 4)
  const runs: [number, number][] = []
  for (let i = 0; i < n; i++) {
    const at = stts.body + 8 + 8 * i
    if (at + 8 > stts.end) break
    runs.push([v.getUint32(at), v.getUint32(at + 4)])
  }
  const sampleCount = runs.reduce((a, r) => a + r[0], 0)
  const deltas = runs.filter((r) => r[0] > 0 && r[1] > 0).map((r) => r[1])
  if (!sampleCount || !deltas.length) return null
  const total = runs.reduce((a, r) => a + r[0] * r[1], 0)
  const durationS = (duration > 0 ? duration : total) / timescale
  return {
    timescale,
    durationS,
    sampleCount,
    fps: sampleCount / (total / timescale),
    minDeltaS: Math.min(...deltas) / timescale,
    maxDeltaS: Math.max(...deltas) / timescale,
    variable: new Set(deltas).size > 1,
    stts: runs,
  }
}

/** Liest Zeitangaben aus dem Inhalt eines `moov`-Kastens (mit Kopf) oder einer ganzen Datei. */
export function parseMp4Timing(bytes: Uint8Array): Mp4Timing {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const out: Mp4Timing = { video: null, captureFps: null }
  const walk = (list: Box[]) => {
    for (const b of list) {
      if (b.type === 'trak') {
        const tr = trackOf(v, b)
        if (tr && !out.video) out.video = tr
      } else if (b.type === 'meta') {
        const fps = captureFpsOf(v, b)
        if (fps != null && out.captureFps == null) out.captureFps = fps
      } else if (CONTAINERS.has(b.type)) walk(boxes(v, b.body, b.end))
    }
  }
  try {
    walk(boxes(v, 0, bytes.byteLength))
  } catch {
    // Kaputte oder abgeschnittene Datei: was gelesen ist, gilt; sonst nichts
  }
  return out
}

/** Bilder der Spur bis zur Zeit `seconds` (Dekodierzeit), für den Vergleich mit den gelesenen. */
export function framesUpTo(track: Mp4Track, seconds: number): number {
  let time = 0
  let n = 0
  const limit = seconds * track.timescale
  for (const [count, delta] of track.stts) {
    if (delta <= 0) {
      n += count
      continue
    }
    const fit = Math.min(count, Math.max(0, Math.floor((limit - time) / delta) + 1))
    n += fit
    if (fit < count) break
    time += count * delta
  }
  return Math.min(n, track.sampleCount)
}

/**
 * Lage des `moov`-Kastens aus den Köpfen der obersten Ebene. `head` liest
 * `length` Bytes ab `offset`; so bleibt das Suchen ohne Datei-Schnittstelle
 * prüfbar. Gibt `null` zurück, wenn kein `moov` gefunden wird.
 */
export async function locateMoov(size: number, head: (offset: number, length: number) => Promise<Uint8Array>): Promise<{ offset: number; length: number } | null> {
  let at = 0
  for (let guard = 0; guard < 64 && at + 8 <= size; guard++) {
    const h = await head(at, 16)
    if (h.byteLength < 8) return null
    const v = new DataView(h.buffer, h.byteOffset, h.byteLength)
    let len = v.getUint32(0)
    const type = fourcc(v, 4)
    if (len === 1) {
      if (h.byteLength < 16) return null
      len = v.getUint32(8) * 2 ** 32 + v.getUint32(12)
    } else if (len === 0) len = size - at
    if (len < 8) return null
    if (type === 'moov') return { offset: at, length: Math.min(len, size - at) }
    at += len
  }
  return null
}
