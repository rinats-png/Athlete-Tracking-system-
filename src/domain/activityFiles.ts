import { isImplausible, classifySport, localParts, type ActivitySport, type ImportReport, type ParsedActivity } from '@/domain/activityImport'

/**
 * Aktivitätsdateien von Uhr und Radcomputer lesen: FIT, GPX, TCX
 * (docs/laeufe.md, Stufe 2). Rein: kein Speicher, keine Oberfläche, kein Netz.
 *
 * Eine Datei ist EINE Aktivität. Heraus kommt dieselbe `ParsedActivity` wie
 * beim CSV-Export (`activityImport.ts`); der Rest der App unterscheidet nicht,
 * woher eine Einheit stammt.
 *
 * NICHTS WIRD GERATEN, wie beim CSV: Was die Datei nicht trägt, bleibt `null`.
 * GPX kennt keine Bewegungszeit und keine Kalorien; der Anstieg aus den
 * Höhenpunkten eines GPS-Tracks hängt stark von Glättung und Gerät ab und
 * wird deshalb nicht berechnet, nur übernommen, wo das Gerät ihn selbst
 * summiert hat (FIT, `total_ascent`).
 *
 * SICHERHEIT. Die Dateien kommen von irgendwoher und werden wie fremde Eingabe
 * behandelt:
 *  - FIT ist binär. Jeder Versatz und jede Länge wird gegen den Puffer geprüft,
 *    die angegebene Datengrösse und eine harte Satzgrenze begrenzen die Arbeit,
 *    die Prüfsumme am Ende wird verifiziert.
 *  - GPX und TCX sind XML, werden aber NICHT mit einem XML-Parser gelesen.
 *    Gelesen werden nur wenige, starre Tags mit `indexOf`-Läufen. Es gibt
 *    keine Entitäten-Auflösung (keine «Billion Laughs», kein XXE), DOCTYPE
 *    und ENTITY werden abgewiesen, Kommentare vor dem Lesen entfernt, und
 *    kein regulärer Ausdruck läuft über die ganze Datei.
 *  - Grösse, Zahl der Punkte und Runden sind gedeckelt; jeder Wert, der in
 *    den Bestand geht, liegt in denselben Grenzen wie im Schema.
 *
 * HERKUNFT. Aufbau und Sicherheitsregeln der drei Leser folgen GymCoach
 * (github.com/gymcoach-app/gymcoach, lib/import/{fit,gpx,tcx}.ts),
 * © 2026 GymCoach contributors, MIT-Lizenz — Hinweis in
 * THIRD_PARTY_NOTICES.md und docs/fremdquellen.md.
 */

export type ActivityFileKind = 'fit' | 'gpx' | 'tcx'

/** Grösste Datei, die gelesen wird. Eine 10-Stunden-Fahrt mit Sekundenpunkten ist als FIT etwa 3 MB. */
export const ACTIVITY_FILE_MAX_BYTES = 15 * 1024 * 1024

export type ActivityFileError =
  | 'too_large'
  | 'unknown_format'
  | 'corrupt'
  | 'no_activity'
  | 'no_time'
  | 'out_of_range'
  | 'unsafe_xml'

export type ActivityFileResult = { ok: true; activity: ParsedActivity } | { ok: false; error: ActivityFileError }

const fail = (error: ActivityFileError): ActivityFileResult => ({ ok: false, error })

/** Früher gab es keine Sportuhren; später als morgen ist ein falsch gestellter Zeitgeber. */
const MIN_START_MS = Date.UTC(2000, 0, 1)
const FUTURE_SLACK_MS = 24 * 3600 * 1000
const MAX_DURATION_S = 7 * 24 * 3600

/** Dateiart aus Name und ersten Bytes. FIT erkennt man an «.FIT» ab Byte 8. */
export function detectActivityFile(name: string, head: Uint8Array): ActivityFileKind | null {
  if (head.length >= 12 && head[8] === 0x2e && head[9] === 0x46 && head[10] === 0x49 && head[11] === 0x54) return 'fit'
  const lower = name.toLowerCase()
  const text = new TextDecoder().decode(head.subarray(0, 2048))
  if (lower.endsWith('.gpx') || text.includes('<gpx')) return 'gpx'
  if (lower.endsWith('.tcx') || text.includes('TrainingCenterDatabase')) return 'tcx'
  return null
}

/** Eine Datei lesen. `timeZone` bestimmt Tag und Startstunde, wie beim CSV. */
export function parseActivityFile(name: string, bytes: Uint8Array, timeZone: string, nowMs = Date.now()): ActivityFileResult {
  if (bytes.length > ACTIVITY_FILE_MAX_BYTES) return fail('too_large')
  const kind = detectActivityFile(name, bytes)
  if (kind === 'fit') return parseFit(bytes, timeZone, nowMs)
  if (kind === 'gpx' || kind === 'tcx') {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes)
    return kind === 'gpx' ? parseGpx(text, timeZone, nowMs) : parseTcx(text, timeZone, nowMs)
  }
  return fail('unknown_format')
}

// --- gemeinsames Ergebnis ----------------------------------------------------

interface Totals {
  startMs: number
  sport: ActivitySport
  name: string
  distanceM: number | null
  movingS: number | null
  elapsedS: number | null
  avgHr: number | null
  maxHr: number | null
  elevM: number | null
  calories: number | null
  cadence: number | null
}

const within = (v: number | null, min: number, max: number): number | null => (v != null && Number.isFinite(v) && v >= min && v <= max ? v : null)

function toActivity(kind: ActivityFileKind, t: Totals, timeZone: string, nowMs: number): ActivityFileResult {
  if (!Number.isFinite(t.startMs) || t.startMs < MIN_START_MS || t.startMs > nowMs + FUTURE_SLACK_MS) return fail('out_of_range')
  const moving = within(t.movingS, 1, MAX_DURATION_S)
  const elapsed = within(t.elapsedS, 1, MAX_DURATION_S)
  if (moving == null && elapsed == null) return fail('no_time')
  const startedAt = new Date(t.startMs).toISOString()
  const { day, hour } = localParts(t.startMs, timeZone)
  const distanceM = within(t.distanceM, 1, 1_000_000)
  const avgHr = within(t.avgHr, 30, 230)
  const maxHr = within(t.maxHr, 60, 230)
  let cadence = within(t.cadence, 1, 300)
  // Uhren zählen beim Laufen Schritte EINES Fusses; der Bestand führt beide (wie beim CSV).
  if (cadence != null && (t.sport === 'run' || t.sport === 'trail') && cadence < 120) cadence *= 2
  return {
    ok: true,
    activity: {
      id: `${kind}:${startedAt}:${t.sport}:${Math.round(distanceM ?? 0)}`,
      source: kind,
      startedAt,
      day,
      hour,
      sport: t.sport,
      name: t.name.slice(0, 120),
      distanceM: distanceM != null ? Math.round(distanceM) : null,
      movingS: moving != null ? Math.round(moving) : null,
      elapsedS: elapsed != null ? Math.round(elapsed) : null,
      avgHr: avgHr != null ? Math.round(avgHr) : null,
      maxHr: maxHr != null ? Math.round(maxHr) : null,
      elevM: within(t.elevM, 0, 20000),
      gear: null,
      calories: within(t.calories, 1, 50000),
      cadence: cadence != null ? Math.round(cadence) : null,
    },
  }
}

// --- FIT ---------------------------------------------------------------------

/** Sekunden zwischen 1970-01-01 und dem FIT-Nullpunkt 1989-12-31. */
const FIT_EPOCH_S = 631_065_600
const MESG_SESSION = 18
/** Feldnummern der Session-Nachricht laut FIT-Profil. Skalen in Klammern. */
const F = {
  startTime: 2,
  sport: 5,
  subSport: 6,
  elapsed: 7, // ×1000 → s
  timer: 8, // ×1000 → s
  distance: 9, // ×100 → m
  calories: 11, // kcal
  avgHr: 16,
  maxHr: 17,
  avgCadence: 18, // Schritte bzw. Umdrehungen je Minute
  totalAscent: 22, // m
} as const
const MAX_RECORDS = 2_000_000

/** FIT-Sportarten (Profil-Enum) → Sportart des Bestands. */
const FIT_SPORT: Record<number, ActivitySport> = { 1: 'run', 2: 'bike', 5: 'swim', 11: 'hike', 17: 'hike', 4: 'strength', 10: 'strength' }
/** Unter-Sportart 'trail' (3) beim Laufen. */
const FIT_SUB_TRAIL = 3

const FIT_CRC = [0x0000, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401, 0xa001, 0x6c00, 0x7800, 0xb401, 0x5000, 0x9c01, 0x8801, 0x4400]
function fitCrc(buf: Uint8Array, start: number, end: number): number {
  let crc = 0
  for (let i = start; i < end; i++) {
    const byte = buf[i]
    let tmp = FIT_CRC[crc & 0xf]
    crc = ((crc >> 4) & 0x0fff) ^ tmp ^ FIT_CRC[byte & 0xf]
    tmp = FIT_CRC[crc & 0xf]
    crc = ((crc >> 4) & 0x0fff) ^ tmp ^ FIT_CRC[(byte >> 4) & 0xf]
  }
  return crc & 0xffff
}

/** Ganzzahl ohne Vorzeichen; Multiplikation statt Bitschieben, damit uint32 exakt bleibt. */
function readUint(buf: Uint8Array, pos: number, size: number, bigEndian: boolean): number {
  let v = 0
  if (bigEndian) for (let i = 0; i < size; i++) v = v * 256 + buf[pos + i]
  else for (let i = size - 1; i >= 0; i--) v = v * 256 + buf[pos + i]
  return v
}

interface FitDef {
  globalNum: number
  bigEndian: boolean
  fields: { num: number; size: number }[]
  dataSize: number
}

export function parseFit(input: Uint8Array, timeZone: string, nowMs = Date.now()): ActivityFileResult {
  if (input.length > ACTIVITY_FILE_MAX_BYTES) return fail('too_large')
  if (input.length < 14) return fail('corrupt')
  const headerSize = input[0]
  if (headerSize < 12 || headerSize > input.length - 2) return fail('corrupt')
  if (input[8] !== 0x2e || input[9] !== 0x46 || input[10] !== 0x49 || input[11] !== 0x54) return fail('unknown_format')
  const dataEnd = headerSize + readUint(input, 4, 4, false)
  if (dataEnd + 2 > input.length || dataEnd < headerSize) return fail('corrupt')
  if (fitCrc(input, 0, dataEnd) !== readUint(input, dataEnd, 2, false)) return fail('corrupt')

  const defs = new Map<number, FitDef>()
  let session: Map<number, number> | null = null
  let pos = headerSize
  let count = 0

  const readMessage = (def: FitDef, at: number) => {
    if (def.globalNum !== MESG_SESSION || session) return
    const values = new Map<number, number>()
    let offset = at
    for (const f of def.fields) {
      // Nur Felder der Grössen 1, 2 und 4 sind Zahlen, die hier gebraucht werden.
      if (f.size === 1 || f.size === 2 || f.size === 4) {
        const v = readUint(input, offset, f.size, def.bigEndian)
        // Lauter Einsen heisst «nicht aufgezeichnet».
        if (v !== 2 ** (8 * f.size) - 1) values.set(f.num, v)
      }
      offset += f.size
    }
    session = values
  }

  while (pos < dataEnd) {
    if (++count > MAX_RECORDS) return fail('corrupt')
    const header = input[pos]
    pos += 1
    if (header & 0x80) {
      // Kopf mit verkürztem Zeitstempel: immer eine Datennachricht, lokaler Typ in Bit 5–6.
      const def = defs.get((header >> 5) & 0x03)
      if (!def || pos + def.dataSize > dataEnd) return fail('corrupt')
      readMessage(def, pos)
      pos += def.dataSize
      continue
    }
    const localType = header & 0x0f
    if (header & 0x40) {
      if (pos + 5 > dataEnd) return fail('corrupt')
      const bigEndian = input[pos + 1] === 1
      const globalNum = readUint(input, pos + 2, 2, bigEndian)
      const numFields = input[pos + 4]
      pos += 5
      if (pos + numFields * 3 > dataEnd) return fail('corrupt')
      const fields: FitDef['fields'] = []
      let dataSize = 0
      for (let i = 0; i < numFields; i++) {
        fields.push({ num: input[pos], size: input[pos + 1] })
        dataSize += input[pos + 1]
        pos += 3
      }
      if (header & 0x20) {
        // Entwicklerfelder: nicht gelesen, aber ihre Bytes zählen für die Versätze.
        if (pos >= dataEnd) return fail('corrupt')
        const numDev = input[pos]
        pos += 1
        if (pos + numDev * 3 > dataEnd) return fail('corrupt')
        for (let i = 0; i < numDev; i++) {
          dataSize += input[pos + 1]
          pos += 3
        }
      }
      defs.set(localType, { globalNum, bigEndian, fields, dataSize })
      continue
    }
    const def = defs.get(localType)
    if (!def || pos + def.dataSize > dataEnd) return fail('corrupt')
    readMessage(def, pos)
    pos += def.dataSize
  }

  const s = session as Map<number, number> | null
  if (!s) return fail('no_activity')
  const start = s.get(F.startTime)
  if (start == null) return fail('no_time')
  const fitSport = s.get(F.sport)
  let sport: ActivitySport = fitSport != null ? (FIT_SPORT[fitSport] ?? 'other') : 'other'
  if (sport === 'run' && s.get(F.subSport) === FIT_SUB_TRAIL) sport = 'trail'
  const scaled = (n: number, k: number) => (s.get(n) != null ? (s.get(n) as number) / k : null)
  return toActivity(
    'fit',
    {
      startMs: (FIT_EPOCH_S + start) * 1000,
      sport,
      name: '',
      distanceM: scaled(F.distance, 100),
      movingS: scaled(F.timer, 1000),
      elapsedS: scaled(F.elapsed, 1000),
      avgHr: s.get(F.avgHr) ?? null,
      maxHr: s.get(F.maxHr) ?? null,
      elevM: s.get(F.totalAscent) ?? null,
      calories: s.get(F.calories) ?? null,
      cadence: s.get(F.avgCadence) ?? null,
    },
    timeZone,
    nowMs,
  )
}

// --- XML ohne XML-Parser -----------------------------------------------------

/** Längster Wert, den wir je brauchen (ein ISO-Zeitstempel, ein Name). Länger ist Müll oder Absicht. */
const MAX_VALUE_CHARS = 200

/** Kommentare entfernen; ein offener Kommentar verschluckt den Rest, wie bei einem echten Parser. */
function stripComments(xml: string): string {
  if (!xml.includes('<!--')) return xml
  let out = ''
  let from = 0
  for (;;) {
    const at = xml.indexOf('<!--', from)
    if (at === -1) return out + xml.slice(from)
    out += xml.slice(from, at)
    const end = xml.indexOf('-->', at + 4)
    if (end === -1) return out
    from = end + 3
  }
}

/** Kommentarfreies XML oder null, wenn es DTD, Entitäten oder seltsame «<!»-Deklarationen trägt. */
function safeXml(input: string): string | null {
  const xml = stripComments(input)
  const upper = xml.toUpperCase()
  if (upper.includes('<!DOCTYPE') || upper.includes('<!ENTITY')) return null
  let bang = xml.indexOf('<!')
  while (bang !== -1) {
    const next = xml[bang + 2]
    if (next === undefined || !/[A-Za-z]/.test(next)) return null
    bang = xml.indexOf('<!', bang + 2)
  }
  return xml
}

function findOpenTag(xml: string, tag: string, from: number): { tagStart: number; contentStart: number; selfClosing: boolean } | null {
  const needle = `<${tag}`
  let i = from
  for (;;) {
    const at = xml.indexOf(needle, i)
    if (at === -1) return null
    const after = xml[at + needle.length]
    if (after === '>' || after === ' ' || after === '\t' || after === '\n' || after === '\r' || after === '/') {
      const gt = xml.indexOf('>', at)
      if (gt === -1) return null
      return { tagStart: at, contentStart: gt + 1, selfClosing: xml[gt - 1] === '/' }
    }
    i = at + needle.length
  }
}

/** Inhalt jedes `<tag>…</tag>` in Reihenfolge, höchstens `max`. */
function blocks(xml: string, tag: string, max: number): { tagStart: number; content: string }[] {
  const out: { tagStart: number; content: string }[] = []
  const close = `</${tag}>`
  let from = 0
  while (out.length < max) {
    const open = findOpenTag(xml, tag, from)
    if (!open) break
    if (open.selfClosing) {
      out.push({ tagStart: open.tagStart, content: '' })
      from = open.contentStart
      continue
    }
    const end = xml.indexOf(close, open.contentStart)
    if (end === -1) break
    out.push({ tagStart: open.tagStart, content: xml.slice(open.contentStart, end) })
    from = end + close.length
  }
  return out
}

function firstText(xml: string, tag: string): string | null {
  const open = findOpenTag(xml, tag, 0)
  if (!open || open.selfClosing) return null
  const end = xml.indexOf(`</${tag}>`, open.contentStart)
  if (end === -1 || end - open.contentStart > MAX_VALUE_CHARS) return null
  const v = xml.slice(open.contentStart, end).trim()
  return v === '' ? null : v
}

function attr(xml: string, tagStart: number, name: string): string | null {
  const gt = xml.indexOf('>', tagStart)
  const openTag = xml.slice(tagStart, gt === -1 ? Math.min(xml.length, tagStart + 512) : gt)
  for (const q of ['"', "'"]) {
    const needle = `${name}=${q}`
    const at = openTag.indexOf(needle)
    if (at === -1) continue
    const start = at + needle.length
    const end = openTag.indexOf(q, start)
    if (end === -1 || end - start > MAX_VALUE_CHARS) return null
    return openTag.slice(start, end)
  }
  return null
}

const num = (s: string | null): number | null => {
  if (s == null) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}
const timeMs = (s: string | null): number | null => {
  if (!s) return null
  const t = Date.parse(s)
  return Number.isFinite(t) ? t : null
}
/** Die fünf üblichen Entitäten in Namen; keine anderen, keine numerischen über das Nötige hinaus. */
const plainText = (s: string | null): string =>
  (s ?? '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim()

const EARTH_RADIUS_M = 6_371_000
/** Grosskreis-Abstand zweier Punkte in Metern. */
export function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = (d: number) => (d * Math.PI) / 180
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lon2 - lon1) / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// --- GPX ---------------------------------------------------------------------

const MAX_TRACKPOINTS = 200_000
const MAX_TRACKS = 50

export function parseGpx(input: string, timeZone: string, nowMs = Date.now()): ActivityFileResult {
  if (input.length > ACTIVITY_FILE_MAX_BYTES) return fail('too_large')
  const xml = safeXml(input)
  if (xml == null) return fail('unsafe_xml')
  if (!xml.includes('<gpx')) return fail('unknown_format')
  const tracks = blocks(xml, 'trk', MAX_TRACKS)
  if (tracks.length === 0) return fail('no_activity')

  let count = 0
  let prev: { lat: number; lon: number } | null = null
  let meters = 0
  let first: number | null = null
  let last: number | null = null
  let hrSum = 0
  let hrN = 0
  let hrMax: number | null = null
  let cadSum = 0
  let cadN = 0
  for (const trk of tracks) {
    let from = 0
    // Zwischen Spuren und Abschnitten (trkseg) war nichts aufgezeichnet: der Sprung zählt nicht als Strecke.
    prev = null
    while (count < MAX_TRACKPOINTS) {
      const open = findOpenTag(trk.content, 'trkpt', from)
      if (!open) break
      if (trk.content.slice(from, open.tagStart).includes('</trkseg>')) prev = null
      let content = ''
      if (open.selfClosing) from = open.contentStart
      else {
        const end = trk.content.indexOf('</trkpt>', open.contentStart)
        if (end === -1) break
        content = trk.content.slice(open.contentStart, end)
        from = end + 8
      }
      const lat = num(attr(trk.content, open.tagStart, 'lat'))
      const lon = num(attr(trk.content, open.tagStart, 'lon'))
      if (lat == null || lon == null || lat < -90 || lat > 90 || lon < -180 || lon > 180) continue
      count++
      if (prev) meters += haversineM(prev.lat, prev.lon, lat, lon)
      prev = { lat, lon }
      const t = timeMs(firstText(content, 'time'))
      if (t != null) {
        if (first == null || t < first) first = t
        if (last == null || t > last) last = t
      }
      for (const tag of ['gpxtpx:hr', 'ns3:hr', 'hr']) {
        const hr = num(firstText(content, tag))
        if (hr != null && hr > 0) {
          hrSum += hr
          hrN++
          hrMax = hrMax == null ? hr : Math.max(hrMax, hr)
          break
        }
      }
      for (const tag of ['gpxtpx:cad', 'ns3:cad', 'cad']) {
        const cad = num(firstText(content, tag))
        if (cad != null && cad > 0) {
          cadSum += cad
          cadN++
          break
        }
      }
    }
    if (count >= MAX_TRACKPOINTS) return fail('too_large')
  }
  if (count === 0) return fail('no_activity')
  if (first == null || last == null || last <= first) return fail('no_time')
  const firstTrk = tracks[0].content
  const type = firstText(firstTrk, 'type') ?? ''
  return toActivity(
    'gpx',
    {
      startMs: first,
      sport: type ? classifySport(type) : 'other',
      name: plainText(firstText(firstTrk, 'name')),
      distanceM: count >= 2 ? meters : null,
      movingS: null,
      elapsedS: (last - first) / 1000,
      avgHr: hrN > 0 ? hrSum / hrN : null,
      maxHr: hrMax,
      elevM: null,
      calories: null,
      cadence: cadN > 0 ? cadSum / cadN : null,
    },
    timeZone,
    nowMs,
  )
}

// --- TCX ---------------------------------------------------------------------

const MAX_LAPS = 500
/** Das Sport-Attribut kennt genau diese drei Werte. */
const TCX_SPORT: Record<string, ActivitySport> = { Running: 'run', Biking: 'bike', Other: 'other' }

export function parseTcx(input: string, timeZone: string, nowMs = Date.now()): ActivityFileResult {
  if (input.length > ACTIVITY_FILE_MAX_BYTES) return fail('too_large')
  const xml = safeXml(input)
  if (xml == null) return fail('unsafe_xml')
  if (!xml.includes('TrainingCenterDatabase')) return fail('unknown_format')
  const activity = blocks(xml, 'Activity', 1)[0]
  if (!activity) return fail('no_activity')

  const sportAttr = attr(xml, activity.tagStart, 'Sport') ?? ''
  let start = timeMs(firstText(activity.content, 'Id'))
  let timer = 0
  let meters = 0
  let sawMeters = false
  let calories = 0
  let sawCalories = false
  let hrWeighted = 0
  let hrSeconds = 0
  let hrMax: number | null = null
  let cadWeighted = 0
  let cadSeconds = 0
  let firstPoint: number | null = null
  let lastPoint: number | null = null

  for (const lap of blocks(activity.content, 'Lap', MAX_LAPS)) {
    if (start == null) start = timeMs(attr(activity.content, lap.tagStart, 'StartTime'))
    // Rundensummen nur aus der Rundenebene: die Trackpunkte tragen ebenfalls
    // DistanceMeters (kumuliert) und Puls, die nicht aufsummiert werden dürfen.
    const trackAt = lap.content.indexOf('<Track>')
    const trackEnd = lap.content.lastIndexOf('</Track>')
    const totals = trackAt === -1 ? lap.content : lap.content.slice(0, trackAt) + (trackEnd > trackAt ? lap.content.slice(trackEnd + 8) : '')
    const secs = num(firstText(totals, 'TotalTimeSeconds'))
    if (secs != null && secs > 0) timer += secs
    const m = num(firstText(totals, 'DistanceMeters'))
    if (m != null && m >= 0) {
      meters += m
      sawMeters = true
    }
    const kcal = num(firstText(totals, 'Calories'))
    if (kcal != null && kcal > 0) {
      calories += kcal
      sawCalories = true
    }
    const avg = num(firstText(blocks(totals, 'AverageHeartRateBpm', 1)[0]?.content ?? '', 'Value'))
    if (avg != null && avg > 0 && secs != null && secs > 0) {
      hrWeighted += avg * secs
      hrSeconds += secs
    }
    const max = num(firstText(blocks(totals, 'MaximumHeartRateBpm', 1)[0]?.content ?? '', 'Value'))
    if (max != null && max > 0) hrMax = hrMax == null ? max : Math.max(hrMax, max)
    const cad = num(firstText(totals, 'Cadence'))
    if (cad != null && cad > 0 && secs != null && secs > 0) {
      cadWeighted += cad * secs
      cadSeconds += secs
    }
    // Erster und letzter Zeitpunkt der Trackpunkte ergeben die Gesamtzeit (mit Pausen).
    if (trackAt !== -1) {
      const firstAt = lap.content.indexOf('<Time>', trackAt)
      const lastAt = lap.content.lastIndexOf('<Time>')
      for (const at of firstAt === -1 ? [] : [firstAt, lastAt]) {
        const t = timeMs(firstText(lap.content.slice(at, at + 80), 'Time'))
        if (t != null) {
          if (firstPoint == null || t < firstPoint) firstPoint = t
          if (lastPoint == null || t > lastPoint) lastPoint = t
        }
      }
    }
  }
  if (start == null) return fail('no_time')
  return toActivity(
    'tcx',
    {
      startMs: start,
      sport: TCX_SPORT[sportAttr] ?? 'other',
      name: plainText(firstText(activity.content, 'Notes')),
      distanceM: sawMeters ? meters : null,
      movingS: timer > 0 ? timer : null,
      elapsedS: firstPoint != null && lastPoint != null && lastPoint > firstPoint ? (lastPoint - firstPoint) / 1000 : null,
      avgHr: hrSeconds > 0 ? hrWeighted / hrSeconds : null,
      maxHr: hrMax,
      elevM: null,
      calories: sawCalories ? calories : null,
      cadence: cadSeconds > 0 ? cadWeighted / cadSeconds : null,
    },
    timeZone,
    nowMs,
  )
}

// --- mehrere Dateien zu einer Vorschau ---------------------------------------

export interface FileImportReport {
  report: ImportReport
  /** Dateien, die nicht gelesen werden konnten, mit Grund. */
  failed: { name: string; error: ActivityFileError }[]
}

/**
 * Viele Uhrdateien zu einer Vorschau wie beim CSV. Doppelte Einheiten (dieselbe
 * Datei zweimal, oder FIT und GPX derselben Einheit mit gleichem Start und
 * gleicher Strecke) zählen einmal.
 */
export function reportFromFiles(results: { name: string; result: ActivityFileResult }[], timeZone: string): FileImportReport {
  const byId = new Map<string, ParsedActivity>()
  const failed: FileImportReport['failed'] = []
  for (const { name, result } of results) {
    if (result.ok) byId.set(result.activity.id, result.activity)
    else failed.push({ name, error: result.error })
  }
  const activities = [...byId.values()].sort((a, b) => a.startedAt.localeCompare(b.startedAt))
  const kinds = new Set(activities.map((a) => a.source))
  const countsBySport: Record<ActivitySport, number> = { run: 0, trail: 0, bike: 0, strength: 0, hike: 0, swim: 0, other: 0 }
  for (const a of activities) countsBySport[a.sport]++
  return {
    report: {
      source: kinds.size === 1 ? [...kinds][0] : 'files',
      timeZone,
      activities,
      skipped: 0,
      columns: [],
      firstDay: activities[0]?.day ?? null,
      lastDay: activities[activities.length - 1]?.day ?? null,
      countsBySport,
      withoutHr: activities.filter((a) => a.avgHr == null).length,
      ambiguousNumber: null,
      implausible: activities.filter(isImplausible).length,
    },
    failed,
  }
}
