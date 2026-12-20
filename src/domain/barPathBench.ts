/**
 * Prüfstand Hantelgeschwindigkeit: Kamera gegen ein unabhängiges
 * Referenzgerät, z. B. einen linearen Wegaufnehmer (R12.11).
 *
 * Reine Rechnung — kein React, kein Netz, kein Speicher. Eingelesen wird
 * Text (CSV oder JSON), heraus kommen Zuordnung, Fehlermaße und ein Bericht.
 *
 * HERKUNFT STRIKT GETRENNT: Jede Datei trägt ihre Herkunft, ohne Angabe wird
 * sie abgewiesen. Kamera: `synthetisch` (künstliches Video) oder `real`
 * (echte Aufnahme). Referenz: `synthetisch` (gerechnete Wahrheit) oder
 * `referenz` (Messgerät). Zulässig sind nur synthetisch↔synthetisch (prüft die
 * Rechenkette, Entwicklungsstufe höchstens 3) und real↔referenz (Datenlage
 * für Stufe 5). Gemischtes wird nie zusammengerechnet.
 *
 * Der Prüfstand SETZT KEINE STUFE und gibt nichts frei: Er liefert die Zahlen,
 * über die eine fachliche Prüfung mit Name und Datum entscheidet
 * (`src/data/barPathValidation.ts`, `review`).
 *
 * Fehlermaße nach Bland & Altman (1986): mittlere Differenz (Bias),
 * Standardabweichung der Differenzen, 95-%-Grenzen der Übereinstimmung
 * (Bias ± 1,96 SD). Mehrere Wiederholungen derselben Person/Sitzung sind
 * nicht unabhängig; mit `cluster` zusätzlich die Grenzen nach Bland & Altman
 * (2007) mit Varianzanteilen innerhalb und zwischen den Gruppen.
 */

import type { BarPathResult } from '@/domain/barPath'

export type CameraOrigin = 'synthetisch' | 'real'
export type ReferenceOrigin = 'synthetisch' | 'referenz'

/** Eine Wiederholung, wie sie Kamera oder Gerät liefern. Zeiten in der Uhr der jeweiligen Quelle. */
export interface BenchRep {
  index: number
  /** Beginn und Ende der konzentrischen Phase, s. */
  startS: number | null
  endS: number | null
  /** Mittlere konzentrische Geschwindigkeit, m/s (null: nicht bestimmbar). */
  meanVelocity: number | null
  peakVelocity: number | null
  travelM: number | null
  /** Nur Kamera: 95-%-Fehlerband der mittleren Geschwindigkeit, relativ. */
  errRel95: number | null
}

/** Zeitreihe: t in s, Weg y in m (oben positiv) und/oder Geschwindigkeit v in m/s. */
export interface BenchSeries {
  t: number[]
  y: number[] | null
  v: number[] | null
}

export interface CameraRecord {
  format: 'kydon-hantel-kamera'
  version: 1
  herkunft: CameraOrigin
  analysisVersion: string
  fps: number
  plateCm: number | null
  /** Pseudonyme Gruppe (Person oder Sitzung) für die Auswertung nach Bland & Altman 2007; kein Name. */
  cluster: string | null
  reps: BenchRep[]
  series: BenchSeries | null
}

export interface ReferenceRecord {
  format: 'kydon-hantel-referenz'
  version: 1
  herkunft: ReferenceOrigin
  /** Gerät, frei (z. B. Hersteller und Modell des Wegaufnehmers). */
  geraet: string | null
  cluster: string | null
  reps: BenchRep[]
  series: BenchSeries | null
}

type Parsed<T> = { ok: true; record: T } | { ok: false, errors: string[] }

// ---------------------------------------------------------------------------
// Kamera-Seite: aus einem Ergebnis der App
// ---------------------------------------------------------------------------

/**
 * Datensatz der Kamera für den Prüfstand: je Wiederholung die Werte (nicht
 * bestimmbare als null) und die Zeitreihe der Hantel in der Scheibenebene.
 * KEIN Bild, keine Körperpunkte. Wird nur auf ausdrücklichen Wunsch als Datei
 * gesichert (Vorschau), nie automatisch.
 */
export function cameraRecordFrom(
  result: Pick<BarPathResult, 'reps' | 'series' | 'fps'>,
  ctx: { herkunft: CameraOrigin; analysisVersion: string; plateCm: number | null; cluster?: string | null },
): CameraRecord {
  const num = (v: number) => (Number.isFinite(v) ? v : null)
  const r4 = (v: number) => Math.round(v * 1e4) / 1e4
  return {
    format: 'kydon-hantel-kamera',
    version: 1,
    herkunft: ctx.herkunft,
    analysisVersion: ctx.analysisVersion,
    fps: Number.isFinite(result.fps) ? result.fps : 0,
    plateCm: ctx.plateCm,
    cluster: ctx.cluster ?? null,
    reps: result.reps.map((r) => {
      const ok = r.velocityOk !== false
      return {
        index: r.index,
        startS: num(r.startS),
        endS: num(r.endS),
        meanVelocity: ok ? num(r.meanVelocity) : null,
        peakVelocity: ok ? num(r.peakVelocity) : null,
        travelM: ok ? num(r.travelM) : null,
        errRel95: ok ? num(r.errRel95) : null,
      }
    }),
    series: result.series && result.series.t.length
      ? { t: result.series.t.map(r4), y: result.series.y.map(r4), v: result.series.vy.map(r4) }
      : null,
  }
}

// ---------------------------------------------------------------------------
// Einlesen
// ---------------------------------------------------------------------------

/**
 * Spalten der CSV-Datei (Groß/Klein egal). Zwei Formen:
 *
 *  Wiederholungen: `wdh` und `mittel_ms`; dazu wahlweise `spitze_ms`,
 *  `beginn_s`, `ende_s`, `weg_m`.
 *  Zeitreihe: `t_s` (oder `t_ms`) und `pos_m` (oder `pos_cm`, `pos_mm`)
 *  und/oder `v_ms`.
 *
 * Kopfzeilen mit `#`: `# herkunft: referenz|synthetisch` (Pflicht),
 * `# geraet: …`, `# cluster: …`. Trennzeichen Komma, Semikolon oder
 * Tabulator; bei Semikolon und Tabulator ist das Dezimalkomma erlaubt.
 */
const ALIASES: Record<string, string> = {
  wdh: 'rep', rep: 'rep', wiederholung: 'rep',
  mittel_ms: 'mean', mean_velocity: 'mean', mv: 'mean', mean_m_s: 'mean',
  spitze_ms: 'peak', peak_velocity: 'peak', pv: 'peak', peak_m_s: 'peak',
  beginn_s: 'start', start_s: 'start',
  ende_s: 'end', end_s: 'end',
  weg_m: 'travel', travel_m: 'travel', rom_m: 'travel',
  t_s: 't', t: 't', zeit_s: 't', time_s: 't',
  t_ms: 't_ms', zeit_ms: 't_ms', time_ms: 't_ms',
  pos_m: 'pos', position_m: 'pos', y_m: 'pos',
  pos_cm: 'pos_cm', position_cm: 'pos_cm',
  pos_mm: 'pos_mm', position_mm: 'pos_mm',
  v_ms: 'v', v_m_s: 'v', velocity_m_s: 'v', geschwindigkeit_ms: 'v',
}

export function parseReferenceCsv(text: string): Parsed<ReferenceRecord> {
  const errors: string[] = []
  const meta: Record<string, string> = {}
  const rows: { line: number; cells: string[] }[] = []
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  let sep: string | null = null
  let header: string[] | null = null
  lines.forEach((raw, k) => {
    const line = raw.trim()
    if (!line) return
    if (line.startsWith('#')) {
      const m = line.slice(1).match(/^\s*([a-zäöü_]+)\s*:\s*(.*)$/i)
      if (m) meta[m[1].toLowerCase()] = m[2].trim()
      return
    }
    if (!header) {
      sep = line.includes(';') ? ';' : line.includes('\t') ? '\t' : ','
      header = line.split(sep).map((h) => h.trim().toLowerCase())
      return
    }
    rows.push({ line: k + 1, cells: line.split(sep!).map((c) => c.trim()) })
  })
  const herkunft = meta.herkunft
  if (herkunft !== 'referenz' && herkunft !== 'synthetisch') errors.push('Herkunft fehlt oder ist unbekannt: Kopfzeile «# herkunft: referenz» oder «# herkunft: synthetisch».')
  if (!header) return { ok: false, errors: [...errors, 'Keine Kopfzeile mit Spaltennamen.'] }
  const cols: Record<string, number> = {}
  ;(header as string[]).forEach((h, i) => {
    const key = ALIASES[h]
    if (key && cols[key] == null) cols[key] = i
  })
  const decimalComma = sep !== ','
  const num = (s: string | undefined): number => {
    if (s == null || s === '') return NaN
    return Number(decimalComma ? s.replace(',', '.') : s)
  }
  const perRep = cols.rep != null && cols.mean != null
  const timeCol = cols.t ?? cols.t_ms
  const posCol = cols.pos ?? cols.pos_cm ?? cols.pos_mm
  const isSeries = !perRep && timeCol != null && (posCol != null || cols.v != null)
  if (!perRep && !isSeries) errors.push('Unbekannte Spalten: erwartet «wdh, mittel_ms» (Wiederholungen) oder «t_s, pos_m / v_ms» (Zeitreihe).')
  if (errors.length) return { ok: false, errors }
  const base = { format: 'kydon-hantel-referenz' as const, version: 1 as const, herkunft: herkunft as ReferenceOrigin, geraet: meta.geraet || null, cluster: meta.cluster || null }

  if (perRep) {
    const reps: BenchRep[] = []
    for (const r of rows) {
      const idx = num(r.cells[cols.rep])
      const mean = num(r.cells[cols.mean])
      if (!Number.isInteger(idx) || idx < 1) errors.push(`Zeile ${r.line}: Wiederholung muss eine ganze Zahl ≥ 1 sein.`)
      if (!(mean >= 0 && mean < 20)) errors.push(`Zeile ${r.line}: mittlere Geschwindigkeit fehlt oder liegt außerhalb 0–20 m/s.`)
      const opt = (key: string) => (cols[key] != null ? num(r.cells[cols[key]]) : NaN)
      const val = (v: number) => (Number.isFinite(v) ? v : null)
      reps.push({ index: idx, startS: val(opt('start')), endS: val(opt('end')), meanVelocity: Number.isFinite(mean) ? mean : null, peakVelocity: val(opt('peak')), travelM: val(opt('travel')), errRel95: null })
    }
    if (!reps.length) errors.push('Keine Wiederholungen.')
    return errors.length ? { ok: false, errors } : { ok: true, record: { ...base, reps, series: null } }
  }

  const t: number[] = []
  const y: number[] = []
  const v: number[] = []
  const posScale = cols.pos != null ? 1 : cols.pos_cm != null ? 0.01 : 0.001
  for (const r of rows) {
    let tt = num(r.cells[timeCol!])
    if (cols.t == null) tt /= 1000
    if (!Number.isFinite(tt)) errors.push(`Zeile ${r.line}: Zeit fehlt.`)
    if (t.length && !(tt > t[t.length - 1])) errors.push(`Zeile ${r.line}: Zeit steigt nicht.`)
    t.push(tt)
    if (posCol != null) {
      const p = num(r.cells[posCol]) * posScale
      if (!Number.isFinite(p)) errors.push(`Zeile ${r.line}: Weg fehlt.`)
      y.push(p)
    }
    if (cols.v != null) {
      const vv = num(r.cells[cols.v])
      if (!Number.isFinite(vv)) errors.push(`Zeile ${r.line}: Geschwindigkeit fehlt.`)
      v.push(vv)
    }
    if (errors.length > 20) break
  }
  if (t.length < 10) errors.push('Zeitreihe zu kurz (mindestens 10 Werte).')
  if (errors.length) return { ok: false, errors: errors.slice(0, 20) }
  const series: BenchSeries = { t, y: posCol != null ? y : null, v: cols.v != null ? v : null }
  return { ok: true, record: { ...base, reps: repsFromSeries(series), series } }
}

/** JSON-Datei eines Datensatzes (Kamera oder Referenz) — Format und Herkunft werden geprüft. */
export function parseBenchJson(text: string): Parsed<CameraRecord | ReferenceRecord> {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, errors: ['Kein gültiges JSON.'] }
  }
  const d = (data ?? {}) as { format?: string; herkunft?: string; version?: number; reps?: unknown }
  if (d?.format === 'kydon-hantel-kamera') {
    if (d.herkunft !== 'real' && d.herkunft !== 'synthetisch') return { ok: false, errors: ['Kamera: Herkunft muss «real» oder «synthetisch» sein.'] }
  } else if (d?.format === 'kydon-hantel-referenz') {
    if (d.herkunft !== 'referenz' && d.herkunft !== 'synthetisch') return { ok: false, errors: ['Referenz: Herkunft muss «referenz» oder «synthetisch» sein.'] }
  } else return { ok: false, errors: ['Unbekanntes Format (erwartet kydon-hantel-kamera oder kydon-hantel-referenz).'] }
  if (d.version !== 1 || !Array.isArray(d.reps)) return { ok: false, errors: ['Version 1 mit Liste «reps» erwartet.'] }
  return { ok: true, record: data as CameraRecord | ReferenceRecord }
}

// ---------------------------------------------------------------------------
// Wiederholungen aus einer Referenz-Zeitreihe
// ---------------------------------------------------------------------------

/**
 * Konzentrische Phasen einer Referenz-Zeitreihe: zusammenhängende Abschnitte
 * mit v > 0, Beginn und Ende am linear eingepassten Nulldurchgang, mit
 * mindestens `minTravelM` Weg. Fehlt v, wird es aus dem Weg mit zentralen
 * Differenzen gebildet; fehlt der Weg, wird v aufsummiert (Trapez).
 * Mittel = Weg / Dauer, Spitze = größtes v. Glättung macht diese Funktion
 * NICHT: Messgeräte liefern ihre Reihe meist schon gefiltert; verrauschte
 * Rohdaten vorher glätten (im Bericht angeben).
 */
export function repsFromSeries(series: BenchSeries, minTravelM = 0.15): BenchRep[] {
  const { t } = series
  const n = t.length
  let v = series.v
  let y = series.y
  if (!v && y) {
    const yy = y
    v = t.map((_, i) => {
      const a = Math.max(0, i - 1)
      const b = Math.min(n - 1, i + 1)
      return (yy[b] - yy[a]) / (t[b] - t[a])
    })
  }
  if (!v) return []
  if (!y) {
    const vv = v
    const acc = [0]
    for (let i = 1; i < n; i++) acc.push(acc[i - 1] + 0.5 * (vv[i] + vv[i - 1]) * (t[i] - t[i - 1]))
    y = acc
  }
  const yAt = (tq: number) => {
    let j = 1
    while (j < n - 1 && t[j] < tq) j++
    const w = (tq - t[j - 1]) / (t[j] - t[j - 1])
    return y![j - 1] + w * (y![j] - y![j - 1])
  }
  const zero = (i: number) => {
    // Nulldurchgang zwischen i−1 und i.
    const a = v![i - 1]
    const b = v![i]
    return a === b ? t[i] : t[i - 1] + ((t[i] - t[i - 1]) * a) / (a - b)
  }
  const reps: BenchRep[] = []
  let i = 1
  while (i < n) {
    if (!(v[i] > 0 && v[i - 1] <= 0)) {
      i++
      continue
    }
    const start = zero(i)
    let j = i
    let peak = v[i]
    while (j < n && v[j] > 0) {
      peak = Math.max(peak, v[j])
      j++
    }
    if (j >= n) break // Phase endet nicht in der Reihe
    const end = zero(j)
    const travel = yAt(end) - yAt(start)
    if (travel >= minTravelM && end > start) {
      reps.push({ index: reps.length + 1, startS: start, endS: end, meanVelocity: travel / (end - start), peakVelocity: peak, travelM: travel, errRel95: null })
    }
    i = j + 1
  }
  return reps
}

// ---------------------------------------------------------------------------
// Zuordnung der Wiederholungen
// ---------------------------------------------------------------------------

export interface RepMatch {
  /** Versatz der Uhren: Referenzzeit = Kamerazeit + offsetS (nur bei Zuordnung über die Zeit). */
  offsetS: number | null
  method: 'zeit' | 'reihenfolge'
  pairs: { cam: BenchRep; ref: BenchRep }[]
  onlyCamera: BenchRep[]
  onlyReference: BenchRep[]
}

/**
 * Zuordnung über die Zeit, wenn beide Seiten Beginnzeiten haben: Der
 * Uhrenversatz wird aus allen Paaren (Kamera i, Referenz j) gesucht — der
 * Versatz, bei dem die meisten Wiederholungen innerhalb `toleranceS`
 * zusammenfallen (bei Gleichstand die kleinste Restabweichung), danach als
 * Median der zugeordneten Differenzen verfeinert. Ohne Zeiten nur über die
 * Reihenfolge, und nur bei gleicher Anzahl.
 *
 * `toleranceS` 0,25 s: Zwei Wiederholungen liegen mindestens eine Ab- und
 * Aufwärtsbewegung auseinander (≫ 0,25 s); innerhalb davon ist es dieselbe.
 */
export function matchReps(cam: BenchRep[], ref: BenchRep[], toleranceS = 0.25): { ok: true; match: RepMatch } | { ok: false; reason: 'countMismatch' | 'empty' } {
  if (!cam.length || !ref.length) return { ok: false, reason: 'empty' }
  const timed = cam.every((r) => r.startS != null) && ref.every((r) => r.startS != null)
  if (!timed) {
    if (cam.length !== ref.length) return { ok: false, reason: 'countMismatch' }
    return { ok: true, match: { offsetS: null, method: 'reihenfolge', pairs: cam.map((c, k) => ({ cam: c, ref: ref[k] })), onlyCamera: [], onlyReference: [] } }
  }
  const greedy = (d: number) => {
    const used = new Set<number>()
    const pairs: { cam: BenchRep; ref: BenchRep; diff: number }[] = []
    for (const c of cam) {
      let best = -1
      let bestD = Infinity
      ref.forEach((r, j) => {
        if (used.has(j)) return
        const diff = Math.abs(r.startS! - (c.startS! + d))
        if (diff <= toleranceS && diff < bestD) {
          best = j
          bestD = diff
        }
      })
      if (best >= 0) {
        used.add(best)
        pairs.push({ cam: c, ref: ref[best], diff: ref[best].startS! - c.startS! })
      }
    }
    return pairs
  }
  let bestD = 0
  let bestN = -1
  let bestRes = Infinity
  for (const c of cam) {
    for (const r of ref) {
      const d = r.startS! - c.startS!
      const p = greedy(d)
      const res = p.reduce((s, x) => s + Math.abs(x.diff - d), 0)
      if (p.length > bestN || (p.length === bestN && res < bestRes)) {
        bestN = p.length
        bestRes = res
        bestD = d
      }
    }
  }
  const first = greedy(bestD)
  const diffs = first.map((p) => p.diff).sort((a, b) => a - b)
  const offset = diffs.length ? diffs[Math.floor(diffs.length / 2)] : bestD
  const pairs = greedy(offset)
  const camUsed = new Set(pairs.map((p) => p.cam))
  const refUsed = new Set(pairs.map((p) => p.ref))
  return {
    ok: true,
    match: {
      offsetS: offset,
      method: 'zeit',
      pairs: pairs.map(({ cam: c, ref: r }) => ({ cam: c, ref: r })),
      onlyCamera: cam.filter((c) => !camUsed.has(c)),
      onlyReference: ref.filter((r) => !refUsed.has(r)),
    },
  }
}

// ---------------------------------------------------------------------------
// Fehlermaße
// ---------------------------------------------------------------------------

export interface Agreement {
  n: number
  /** Mittlere Differenz Kamera − Referenz (Einheit der Kennzahl). */
  bias: number
  /** Standardabweichung der Differenzen. */
  sd: number
  /** 95-%-Grenzen der Übereinstimmung: Bias ± 1,96 SD (Bland & Altman 1986). */
  loa: [number, number]
  /** Mittlerer absoluter Fehler. */
  mae: number
  /** Mittlerer absoluter Fehler in Prozent der Referenz. */
  mapePct: number
  /** Bias in Prozent des Referenzmittels. */
  biasPct: number
  /** Steigung der Differenzen über dem Mittel beider Werte (proportionaler Fehler; 0 = keiner). */
  proportionalSlope: number
  /** Grenzen mit Gruppen (Bland & Altman 2007), wenn mindestens zwei Gruppen vorliegen. */
  clustered: { groups: number; sdTotal: number; loa: [number, number] } | null
  /** Nur mittlere Geschwindigkeit: Anteil der Paare, deren Abweichung im Fehlerband der App liegt. */
  withinAppBand: { n: number; share: number } | null
}

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length

/** Übereinstimmung zweier Messverfahren für eine Kennzahl. `groups` (gleich lang) für die Auswertung mit Gruppen. */
export function agreement(cam: number[], ref: number[], opts: { groups?: (string | null)[]; appBand?: (number | null)[] } = {}): Agreement | null {
  const idx = cam.map((_, i) => i).filter((i) => Number.isFinite(cam[i]) && Number.isFinite(ref[i]))
  const n = idx.length
  if (n < 2) return null
  const d = idx.map((i) => cam[i] - ref[i])
  const m = idx.map((i) => (cam[i] + ref[i]) / 2)
  const bias = mean(d)
  const sd = Math.sqrt(d.reduce((s, x) => s + (x - bias) ** 2, 0) / (n - 1))
  const refMean = mean(idx.map((i) => ref[i]))
  const mae = mean(d.map(Math.abs))
  const mapePct = 100 * mean(idx.map((i) => Math.abs(cam[i] - ref[i]) / Math.abs(ref[i])))
  const mm = mean(m)
  const sxx = m.reduce((s, x) => s + (x - mm) ** 2, 0)
  const proportionalSlope = sxx > 0 ? m.reduce((s, x, k) => s + (x - mm) * (d[k] - bias), 0) / sxx : 0
  let clustered: Agreement['clustered'] = null
  if (opts.groups) {
    const byGroup = new Map<string, number[]>()
    idx.forEach((i, k) => {
      const g = opts.groups![i]
      if (g == null) return
      byGroup.set(g, [...(byGroup.get(g) ?? []), d[k]])
    })
    const groups = [...byGroup.values()]
    const N = groups.reduce((s, g) => s + g.length, 0)
    if (groups.length >= 2 && N > groups.length) {
      // Einweg-Varianzanalyse der Differenzen: innerhalb (MSw) und zwischen (MSb) den Gruppen.
      const grand = mean(groups.flat())
      const ssb = groups.reduce((s, g) => s + g.length * (mean(g) - grand) ** 2, 0)
      const ssw = groups.reduce((s, g) => s + g.reduce((a, x) => a + (x - mean(g)) ** 2, 0), 0)
      const msb = ssb / (groups.length - 1)
      const msw = ssw / (N - groups.length)
      const n0 = (N - groups.reduce((s, g) => s + g.length ** 2, 0) / N) / (groups.length - 1)
      const varB = Math.max(0, (msb - msw) / n0)
      const sdTotal = Math.sqrt(varB + msw)
      clustered = { groups: groups.length, sdTotal, loa: [grand - 1.96 * sdTotal, grand + 1.96 * sdTotal] }
    }
  }
  let withinAppBand: Agreement['withinAppBand'] = null
  if (opts.appBand) {
    const withBand = idx.filter((i) => opts.appBand![i] != null && Number.isFinite(opts.appBand![i]!))
    if (withBand.length) {
      const inside = withBand.filter((i) => Math.abs(cam[i] - ref[i]) <= opts.appBand![i]! * Math.abs(cam[i])).length
      withinAppBand = { n: withBand.length, share: inside / withBand.length }
    }
  }
  return { n, bias, sd, loa: [bias - 1.96 * sd, bias + 1.96 * sd], mae, mapePct, biasPct: (100 * bias) / refMean, proportionalSlope, clustered, withinAppBand }
}

// ---------------------------------------------------------------------------
// Prüfstand: Paare von Datensätzen
// ---------------------------------------------------------------------------

export type BenchFailure = 'herkunftGemischt' | 'herkunftUnzulaessig' | 'keinPaar' | 'zuordnung'

export interface BenchResult {
  herkunft: { kamera: CameraOrigin; referenz: ReferenceOrigin }
  /** Höchste Stufe, die diese Datenlage stützen KANN (3 synthetisch, 5 mit Messgerät) — keine Freigabe. */
  stufeHoechstens: 3 | 5
  matches: { cameraIndex: number; match: RepMatch | null; failure: 'countMismatch' | 'empty' | null }[]
  /** Paare über alle Datensätze, ohne nicht bestimmbare Kamerawerte. */
  pairs: { cam: BenchRep; ref: BenchRep; cluster: string | null }[]
  /** Kamera-Wiederholungen ohne Geschwindigkeit («nicht bestimmbar»), die eine Referenz hatten. */
  omittedByCamera: number
  meanVelocity: Agreement | null
  peakVelocity: Agreement | null
  travel: Agreement | null
}

/**
 * Prüfstand über Paare (Kamera k ↔ Referenz k). Herkunft: alle Kameras
 * gleich, alle Referenzen gleich, und nur synthetisch↔synthetisch oder
 * real↔referenz — sonst Abbruch mit Grund.
 */
export function runBench(cams: CameraRecord[], refs: ReferenceRecord[], toleranceS = 0.25): { ok: true; result: BenchResult } | { ok: false; reason: BenchFailure; detail?: string } {
  if (!cams.length || cams.length !== refs.length) return { ok: false, reason: 'keinPaar', detail: `${cams.length} Kamera-, ${refs.length} Referenzdatensätze` }
  const camOrigins = new Set(cams.map((c) => c.herkunft))
  const refOrigins = new Set(refs.map((r) => r.herkunft))
  if (camOrigins.size !== 1 || refOrigins.size !== 1) return { ok: false, reason: 'herkunftGemischt' }
  const kamera = cams[0].herkunft
  const referenz = refs[0].herkunft
  const allowed = (kamera === 'synthetisch' && referenz === 'synthetisch') || (kamera === 'real' && referenz === 'referenz')
  if (!allowed) return { ok: false, reason: 'herkunftUnzulaessig', detail: `Kamera ${kamera} gegen Referenz ${referenz}` }
  const matches: BenchResult['matches'] = []
  const pairs: BenchResult['pairs'] = []
  let omittedByCamera = 0
  cams.forEach((c, k) => {
    const m = matchReps(c.reps, refs[k].reps, toleranceS)
    if (!m.ok) {
      matches.push({ cameraIndex: k, match: null, failure: m.reason })
      return
    }
    matches.push({ cameraIndex: k, match: m.match, failure: null })
    for (const p of m.match.pairs) {
      if (p.cam.meanVelocity == null) omittedByCamera++
      else pairs.push({ ...p, cluster: c.cluster ?? refs[k].cluster ?? null })
    }
  })
  const metric = (key: 'meanVelocity' | 'peakVelocity' | 'travelM') => {
    const sel = pairs.filter((p) => p.cam[key] != null && p.ref[key] != null)
    return agreement(
      sel.map((p) => p.cam[key]!),
      sel.map((p) => p.ref[key]!),
      { groups: sel.map((p) => p.cluster), appBand: key === 'meanVelocity' ? sel.map((p) => p.cam.errRel95) : undefined },
    )
  }
  return {
    ok: true,
    result: {
      herkunft: { kamera, referenz },
      stufeHoechstens: kamera === 'real' ? 5 : 3,
      matches,
      pairs,
      omittedByCamera,
      meanVelocity: metric('meanVelocity'),
      peakVelocity: metric('peakVelocity'),
      travel: metric('travelM'),
    },
  }
}

// ---------------------------------------------------------------------------
// Bericht
// ---------------------------------------------------------------------------

/** Bericht als Markdown (deutsch). `meta.datum` wird übergeben (keine Zeit ohne Parameter). */
export function benchReport(r: BenchResult, meta: { datum: string; titel?: string; analysisVersion?: string; geraet?: string | null }): string {
  const f = (v: number, d = 3) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '–')
  const pct = (v: number) => `${f(v, 1)} %`
  const lines: string[] = []
  lines.push(`# ${meta.titel ?? 'Prüfstand Hantelgeschwindigkeit'}`, '')
  lines.push(`Datum: ${meta.datum}${meta.analysisVersion ? ` · Auswertung ${meta.analysisVersion}` : ''}${meta.geraet ? ` · Referenzgerät: ${meta.geraet}` : ''}`, '')
  lines.push(`**Herkunft:** Kamera ${r.herkunft.kamera}, Referenz ${r.herkunft.referenz}.`)
  lines.push(
    r.stufeHoechstens === 3
      ? '**Aussagekraft:** künstliche Daten auf beiden Seiten — geprüft ist die Rechenkette, nicht die Messung. Stützt höchstens Entwicklungsstufe 3.'
      : '**Aussagekraft:** echte Aufnahmen gegen ein Messgerät — Datenlage für Stufe 5. Die Freigabe entscheidet eine fachliche Prüfung mit Name und Datum; dieser Bericht gibt nichts frei.',
    '',
  )
  const matched = r.matches.filter((m) => m.match)
  const onlyCam = matched.reduce((s, m) => s + m.match!.onlyCamera.length, 0)
  const onlyRef = matched.reduce((s, m) => s + m.match!.onlyReference.length, 0)
  lines.push('## Zuordnung', '')
  lines.push(`Datensätze: ${r.matches.length}, zugeordnet: ${matched.length}. Paare mit Kamerawert: ${r.pairs.length}; von der Kamera «nicht bestimmbar»: ${r.omittedByCamera}; nur Kamera: ${onlyCam}; nur Referenz: ${onlyRef}.`)
  for (const m of r.matches) {
    if (!m.match) lines.push(`- Datensatz ${m.cameraIndex + 1}: keine Zuordnung (${m.failure === 'countMismatch' ? 'ungleiche Anzahl ohne Zeiten' : 'leer'}).`)
    else lines.push(`- Datensatz ${m.cameraIndex + 1}: ${m.match.method === 'zeit' ? `über die Zeit, Uhrenversatz ${f(m.match.offsetS ?? NaN, 3)} s` : 'über die Reihenfolge'}, ${m.match.pairs.length} Paare.`)
  }
  lines.push('', '## Fehlermaße (Kamera − Referenz)', '')
  lines.push('| Kennzahl | n | Bias | Bias % | SD | 95-%-Grenzen (Bland & Altman 1986) | MAE | MAPE | Prop. Steigung | Grenzen mit Gruppen (2007) |')
  lines.push('|---|---|---|---|---|---|---|---|---|---|')
  const row = (name: string, unit: string, a: Agreement | null) => {
    if (!a) return `| ${name} | < 2 | – | – | – | – | – | – | – | – |`
    const cl = a.clustered ? `${f(a.clustered.loa[0])} … ${f(a.clustered.loa[1])} ${unit} (${a.clustered.groups} Gruppen)` : '–'
    return `| ${name} | ${a.n} | ${f(a.bias)} ${unit} | ${pct(a.biasPct)} | ${f(a.sd)} ${unit} | ${f(a.loa[0])} … ${f(a.loa[1])} ${unit} | ${f(a.mae)} ${unit} | ${pct(a.mapePct)} | ${f(a.proportionalSlope, 3)} | ${cl} |`
  }
  lines.push(row('mittlere konz. Geschwindigkeit', 'm/s', r.meanVelocity))
  lines.push(row('höchste Geschwindigkeit', 'm/s', r.peakVelocity))
  lines.push(row('Weg', 'm', r.travel))
  if (r.meanVelocity?.withinAppBand) {
    const w = r.meanVelocity.withinAppBand
    lines.push('', `Im Fehlerband der App (±, 95 %) lagen ${Math.round(w.share * 100)} % der ${w.n} Paare. Ein ehrliches 95-%-Band hält etwa 95 %; deutlich weniger heißt: das Band ist für echte Videos zu schmal.`)
  }
  lines.push('', '## Grenzen', '')
  lines.push('- Mehrere Wiederholungen derselben Person sind nicht unabhängig; ohne Gruppenangabe sind die Grenzen eher zu schmal (Bland & Altman 2007).')
  lines.push('- Definition der Phase: Kamera verlängert die Flanke 5–25 % der Spitze auf null, die Referenz-Zeitreihe nimmt den Nulldurchgang; beide zielen auf denselben Zeitpunkt. Liefert das Gerät eigene Kennzahlen (z. B. «mean propulsive velocity»), sind sie NICHT dieselbe Größe.')
  lines.push('- Ein Prüfstand mit künstlichen Daten zeigt nur, dass die Rechnung stimmt, nicht dass die Kamera echte Hanteln richtig misst.')
  lines.push('', 'Quellen: Bland JM, Altman DG (1986), Lancet 1(8476): 307–310; Bland JM, Altman DG (2007), J Biopharm Stat 17(4): 571–582.')
  return lines.join('\n') + '\n'
}
