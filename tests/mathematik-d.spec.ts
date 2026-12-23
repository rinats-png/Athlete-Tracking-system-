import { expect, test } from '@playwright/test'
import { haversineM, parseActivityFile, parseFit, parseGpx, parseTcx, reportFromFiles } from '../src/domain/activityFiles'
import { classifySport, localParts, localToUtc, parseActivityExport, readDuration, readNumber, readWallTime } from '../src/domain/activityImport'
import { parseWorkoutExport, readWorkoutTime } from '../src/domain/workoutImport'
import { clockAt, clockCues, clockPhases, clockTotalS, formatClock, normalizeClock, runningMs, type ClockSpec } from '../src/domain/workoutClock'
import { forgottenElapsedS, isForgotten, measuredMinutes, pauseWorkout, resumeWorkout, startWorkout, workoutElapsedS } from '../src/domain/activeWorkout'
import { canStartCustom, customSession, wholeRepsInput } from '../src/domain/freeSession'
import { cockpitOverview, cockpitSignals, decisionEffect, effectReport, metricSeries, overdueDecisions, DEFAULT_THRESHOLDS } from '../src/domain/cockpit'
import { mondayBrief } from '../src/domain/mondayBrief'
import { daysTo, hasTarget, weeksAgainstTarget } from '../src/domain/weeklyPlan'
import { availabilitySignals, newcomerSignals } from '../src/domain/availability'
import { assessmentCoverage, basisSummary, dimensionRows, recentChanges } from '../src/domain/performanceView'
import { meaningLines, paceFigure } from '../src/domain/meaning'
import { limiters, nextAssessment, recommendations, strengths, testsForDimension } from '../src/domain/insights'
import { dueTests, overdueTests, planRetest, suggestedIntervalDays } from '../src/domain/reminders'
import { auditDeload, checkDose, checkDoseExtra, nextMonday, parseAmount, plannedDose, planFit, substitutes } from '../src/domain/library'
import { deleteTemplate, deleteVersion, latestVersion, saveAsTemplate } from '../src/domain/planLibrary'
import { muscleHeat } from '../src/domain/muscleMap'
import { bestInputIndex, isRepeatSave, kioskResult, kioskSupported, nextOpen } from '../src/domain/kiosk'
import { fromOffProduct, rateDelay } from '../src/lib/openFoodFacts'
import type { CardContent } from '../src/lib/performanceCard'
import { buildIcs, buildPlanIcs } from '../src/lib/export/ics'
import { offsetMinutes, transitions, vtimezone, zonedInstant, zonedStamp } from '../src/lib/export/timeZone'
import { angleBetween2, angleBetween3, inclinationFromVertical2, jointAngle2, lineAngle2, planeJointAngle3, projectOnPlane3, signedAngle2 } from '../src/domain/skeleton/geometry'
import { mad, mean, median, quantile, rms } from '../src/domain/skeleton/stats'
import { fillGaps, hampel, localPolynomial, smoothSeries } from '../src/domain/smoothing'
import { coverage, extremeOf, frameInterval, maxQuantile95, noiseSd, smoothValues, stretchOf, valueAt, yawFromFront, yawFromSide } from '../src/domain/biomech/measure'
import { calibrate, calibrationIssues, summarizeCalibration } from '../src/domain/biomech/calibration'
import { analyzeFrontal } from '../src/domain/gaitFrontal'
import { gaitView, legFrequencyHz } from '../src/domain/gaitView'
import { comparePhases, compactWorkoutsMotion, condenseFeatures, fromCounterSummary, keepCalibrations, keepMotionEntries, metricOf, motionTrend, sideDifferences, withBarPathDetail, withGaitProfile } from '../src/domain/motionRecord'
import { TEST_CATALOG } from '../src/data/testCatalog'

/*
 * Mathematikprüfung Teil D: Rechenwege, die bisher kein Teil erfasst hat.
 * Jeder Sollwert entsteht hier aus Definition oder Quelle, nie aus einer Funktion der App.
 */

// --- Werkzeug -----------------------------------------------------------------

function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s >>>= 0
    s ^= s >>> 17
    s ^= s << 5
    s >>>= 0
    return s / 4294967296
  }
}
const int = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1))
const sum = (a: number[]) => a.reduce((s, x) => s + x, 0)
const avg = (a: number[]) => sum(a) / a.length
const med = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y)
  const n = s.length
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2
}
const sdev = (a: number[]) => Math.sqrt(sum(a.map((x) => (x - avg(a)) ** 2)) / (a.length - 1))
const r1 = (v: number) => Math.round(v * 10) / 10
const r2 = (v: number) => Math.round(v * 100) / 100
function near(actual: unknown, expected: number, tol = 1e-9, label = '') {
  expect(Number.isFinite(expected), `Sollwert endlich ${label}`).toBe(true)
  expect(typeof actual, `Zahl erwartet ${label}, ist ${String(actual)}`).toBe('number')
  expect(Math.abs((actual as number) - expected), `${label} App ${actual} / eigen ${expected}`).toBeLessThanOrEqual(tol)
}
/** Gregorianische Tageszählung, unabhängig von Date. */
function jdn(day: string): number {
  const [y, m, d] = day.split('-').map(Number)
  const a = Math.floor((14 - m) / 12)
  const yy = y + 4800 - a
  const mm = m + 12 * a - 3
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045
}
function fromJdn(j: number): string {
  const a = j + 32044
  const b = Math.floor((4 * a + 3) / 146097)
  const c = a - Math.floor((146097 * b) / 4)
  const d = Math.floor((4 * c + 3) / 1461)
  const e = c - Math.floor((1461 * d) / 4)
  const m = Math.floor((5 * e + 2) / 153)
  const day = e - Math.floor((153 * m + 2) / 5) + 1
  const month = m + 3 - 12 * Math.floor(m / 10)
  const year = 100 * b + d - 4800 + Math.floor(m / 10)
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}
const add = (day: string, n: number) => fromJdn(jdn(day) + n)
/** 0 = Montag. */
const wd = (day: string) => jdn(day) % 7
function withTz<T>(tz: string, f: () => T): T {
  const before = process.env.TZ
  process.env.TZ = tz
  try {
    return f()
  } finally {
    if (before === undefined) delete process.env.TZ
    else process.env.TZ = before
  }
}

/** Sommerzeitregeln selbst gerechnet (EU: letzter So März/Okt 01:00 UTC; USA: 2. So März / 1. So Nov, 02:00 Ortszeit). */
const sundays = (y: number, month: number) => {
  const out: number[] = []
  const first = jdn(`${y}-${String(month).padStart(2, '0')}-01`)
  const next = jdn(month === 12 ? `${y + 1}-01-01` : `${y}-${String(month + 1).padStart(2, '0')}-01`)
  for (let j = first; j < next; j++) if (j % 7 === 6) out.push(j - first + 1)
  return out
}
function ownOffset(zone: 'Europe/Berlin' | 'America/New_York', ms: number): number {
  const y = new Date(ms).getUTCFullYear()
  if (zone === 'Europe/Berlin') {
    const a = Date.UTC(y, 2, sundays(y, 3).at(-1)!, 1)
    const b = Date.UTC(y, 9, sundays(y, 10).at(-1)!, 1)
    return ms >= a && ms < b ? 120 : 60
  }
  const a = Date.UTC(y, 2, sundays(y, 3)[1], 7)
  const b = Date.UTC(y, 10, sundays(y, 11)[0], 6)
  return ms >= a && ms < b ? -240 : -300
}

// --- Aktivitätsdateien --------------------------------------------------------

const NOW = Date.UTC(2026, 3, 15)
const TZ = 'Europe/Berlin'
/** Winkel zwischen zwei Punkten auf der Kugel über Einheitsvektoren (unabhängig von Haversine). */
function sphere(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const v = (la: number, lo: number) => {
    const p = (la * Math.PI) / 180
    const l = (lo * Math.PI) / 180
    return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)]
  }
  const a = v(lat1, lon1)
  const b = v(lat2, lon2)
  const c = Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
  return 6_371_000 * Math.atan2(c, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])
}
const trkpt = (lat: number, lon: number, time: string, ext = '') => `<trkpt lat="${lat}" lon="${lon}"><ele>100</ele><time>${time}</time>${ext}</trkpt>`
const gpxDoc = (tracks: string, type = 'running') => `<?xml version="1.0"?><gpx version="1.1"><trk><type>${type}</type>${tracks}</trk></gpx>`

test('D-01 Haversine gegen Vektorwinkel, 2000 Punktpaare', () => {
  const r = rng(101)
  for (let i = 0; i < 2000; i++) {
    const lat1 = r() * 170 - 85
    const lon1 = r() * 360 - 180
    const step = i % 2 ? 0.001 : 40
    const lat2 = Math.max(-89, Math.min(89, lat1 + (r() - 0.5) * step))
    const lon2 = lon1 + (r() - 0.5) * step
    const own = sphere(lat1, lon1, lat2, lon2)
    near(haversineM(lat1, lon1, lat2, lon2), own, Math.max(1e-6, own * 1e-9), `Paar ${i}`)
  }
  near(haversineM(0, 0, 0, 1), (6_371_000 * Math.PI) / 180, 1e-6)
})

test('D-02 GPX: Distanz, Dauer, Puls, Schrittfrequenz, Starttag', () => {
  const r = rng(102)
  for (let n = 0; n < 40; n++) {
    const points = int(r, 3, 60)
    let lat = 48 + r()
    let lon = 11 + r()
    let t = Date.UTC(2026, 0, int(r, 1, 28), int(r, 0, 23), int(r, 0, 59))
    const start = t
    let meters = 0
    let prev: [number, number] | null = null
    const hrs: number[] = []
    const cads: number[] = []
    let body = ''
    for (let i = 0; i < points; i++) {
      const hr = int(r, 100, 180)
      const cad = int(r, 75, 95)
      hrs.push(hr)
      cads.push(cad)
      body += trkpt(lat, lon, new Date(t).toISOString(), `<extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${hr}</gpxtpx:hr><gpxtpx:cad>${cad}</gpxtpx:cad></gpxtpx:TrackPointExtension></extensions>`)
      if (prev) meters += sphere(prev[0], prev[1], lat, lon)
      prev = [lat, lon]
      if (i < points - 1) t += int(r, 1, 30) * 1000
      lat += (r() - 0.4) * 0.001
      lon += (r() - 0.4) * 0.001
    }
    const res = parseGpx(gpxDoc(`<trkseg>${body}</trkseg>`), TZ, NOW)
    expect(res.ok).toBe(true)
    if (!res.ok) return
    const a = res.activity
    near(a.distanceM, Math.round(meters), 0, 'Distanz')
    near(a.elapsedS, Math.round((t - start) / 1000), 0, 'Dauer')
    near(a.avgHr, Math.round(avg(hrs)), 0, 'Puls')
    near(a.maxHr, Math.max(...hrs), 0, 'Maximalpuls')
    // Laufdateien zählen eine Seite: verdoppelt
    near(a.cadence, Math.round(avg(cads) * 2), 0, 'Schrittfrequenz')
    const local = start + ownOffset(TZ, start) * 60000
    expect(a.day).toBe(new Date(local).toISOString().slice(0, 10))
    expect(a.hour).toBe(new Date(local).getUTCHours())
  }
})

const gapDoc = () => {
  // Zwei Abschnitte zu je gut 111 m, dazwischen 20 km mit ausgeschaltetem Gerät (z. B. Zugfahrt).
  const seg = (lat: number, t0: number) => `<trkseg>${trkpt(lat, 11, new Date(t0).toISOString())}${trkpt(lat + 0.001, 11, new Date(t0 + 30_000).toISOString())}</trkseg>`
  const t = Date.UTC(2026, 0, 5, 7)
  return gpxDoc(seg(48, t) + seg(48.181, t + 1_800_000))
}

test('D-03 GPX über zwei Abschnitte (M-D01)', () => {
  const res = parseGpx(gapDoc(), TZ, NOW)
  expect(res.ok).toBe(true)
  if (!res.ok) return
  const own = Math.round(sphere(48, 11, 48.001, 11) + sphere(48.181, 11, 48.182, 11))
  near(res.activity.distanceM, own, 1, 'M-D01 Distanz')
})

test('D-04 TCX: Rundensummen, zeitgewichteter Puls', () => {
  const r = rng(104)
  for (let n = 0; n < 60; n++) {
    const laps = int(r, 1, 8)
    let xml = '<TrainingCenterDatabase><Activities><Activity Sport="Running"><Id>2026-02-01T08:00:00Z</Id>'
    const secs: number[] = []
    const dist: number[] = []
    const kcal: number[] = []
    const hr: number[] = []
    const max: number[] = []
    let clock = Date.UTC(2026, 1, 1, 8)
    for (let i = 0; i < laps; i++) {
      const s = int(r, 60, 900) + 0.5 * int(r, 0, 1)
      const d = int(r, 100, 3000) + 0.25
      const k = int(r, 5, 200)
      const h = int(r, 110, 180)
      const m = h + int(r, 0, 15)
      secs.push(s)
      dist.push(d)
      kcal.push(k)
      hr.push(h)
      max.push(m)
      const a = new Date(clock).toISOString()
      clock += s * 1000
      const b = new Date(clock).toISOString()
      clock += 20_000
      xml += `<Lap StartTime="${a}"><TotalTimeSeconds>${s}</TotalTimeSeconds><DistanceMeters>${d}</DistanceMeters><Calories>${k}</Calories><AverageHeartRateBpm><Value>${h}</Value></AverageHeartRateBpm><MaximumHeartRateBpm><Value>${m}</Value></MaximumHeartRateBpm><Track><Trackpoint><Time>${a}</Time><DistanceMeters>99999</DistanceMeters></Trackpoint><Trackpoint><Time>${b}</Time></Trackpoint></Track></Lap>`
    }
    const res = parseTcx(`${xml}</Activity></Activities></TrainingCenterDatabase>`, TZ, NOW)
    expect(res.ok).toBe(true)
    if (!res.ok) return
    near(res.activity.movingS, Math.round(sum(secs)), 0)
    near(res.activity.distanceM, Math.round(sum(dist)), 0)
    near(res.activity.calories, sum(kcal), 0)
    near(res.activity.avgHr, Math.round(sum(hr.map((h, i) => h * secs[i])) / sum(secs)), 0, 'Puls zeitgewichtet')
    near(res.activity.maxHr, Math.max(...max), 0)
    near(res.activity.elapsedS, Math.round((sum(secs) + 20 * (laps - 1))), 1, 'verstrichen')
  }
})

/** CRC-16/ARC bitweise (Polynom 0xA001, Start 0) — die FIT-Prüfsumme nach Garmin-SDK. */
function crcArc(bytes: number[]): number {
  let c = 0
  for (const b of bytes) {
    c ^= b
    for (let i = 0; i < 8; i++) c = c & 1 ? (c >>> 1) ^ 0xa001 : c >>> 1
  }
  return c
}
type Field = [num: number, size: number, value: number]
function fit(fields: Field[], big = false): Uint8Array {
  const le = (v: number, size: number) => Array.from({ length: size }, (_, i) => Math.floor(v / 256 ** i) % 256)
  const val = (v: number, size: number) => (big ? le(v, size).reverse() : le(v, size))
  const data = [0x40, 0, big ? 1 : 0, ...val(18, 2), fields.length, ...fields.flatMap(([n, s]) => [n, s, 0]), 0x00, ...fields.flatMap(([, s, v]) => val(v, s))]
  const head = [14, 16, 0, 0, ...le(data.length, 4), 0x2e, 0x46, 0x49, 0x54, 0, 0]
  const all = [...head, ...data]
  return Uint8Array.from([...all, ...le(crcArc(all), 2)])
}

test('D-05 FIT: Skalierung, Ungültig-Werte, Prüfsumme, beide Byte-Reihenfolgen', () => {
  const r = rng(105)
  const EPOCH = Date.UTC(1989, 11, 31) / 1000
  for (let n = 0; n < 200; n++) {
    const startUnix = Date.UTC(2026, 0, 1) / 1000 + int(r, 0, 80 * 86400)
    const elapsed = int(r, 2000, 20_000_000)
    const timer = int(r, 1000, elapsed)
    const dist = int(r, 200, 30_000_000)
    const kcal = int(r, 1, 6000)
    const hr = int(r, 40, 220)
    const max = int(r, 60, 230)
    const cad = int(r, 1, 100)
    const up = int(r, 0, 5000)
    const fields: Field[] = [
      [2, 4, startUnix - EPOCH],
      [5, 1, 1],
      [7, 4, elapsed],
      [8, 4, timer],
      [9, 4, dist],
      [11, 2, kcal],
      [16, 1, hr],
      [17, 1, max],
      [18, 1, cad],
      [22, 2, up],
    ]
    const bytes = fit(fields, n % 2 === 1)
    const res = parseFit(bytes, TZ, NOW)
    expect(res.ok, `Datei ${n}`).toBe(true)
    if (!res.ok) return
    const a = res.activity
    near(Date.parse(a.startedAt) / 1000, startUnix, 0)
    near(a.elapsedS, Math.round(elapsed / 1000), 0)
    near(a.movingS, Math.round(timer / 1000), 0)
    near(a.distanceM, Math.round(dist / 100), 0)
    near(a.calories, kcal, 0)
    near(a.avgHr, hr, 0)
    near(a.maxHr, max, 0)
    near(a.cadence, cad < 120 ? cad * 2 : cad, 0)
    near(a.elevM, up, 0)
    const broken = Uint8Array.from(bytes)
    broken[20] ^= 0x10
    expect(parseFit(broken, TZ, NOW)).toEqual({ ok: false, error: 'corrupt' })
  }
  // 0xFF… heisst «nicht gemessen» und darf nie als Zahl erscheinen
  const inval = parseFit(fit([[2, 4, 1_130_000_000], [8, 4, 600_000], [9, 4, 0xffffffff], [16, 1, 0xff], [22, 2, 0xffff]]), TZ, NOW)
  expect(inval.ok).toBe(true)
  if (inval.ok) expect([inval.activity.distanceM, inval.activity.avgHr, inval.activity.elevM]).toEqual([null, null, null])
})

test('D-06 Grenzen und Sammelbericht', () => {
  const run = (t: string) => parseActivityFile('a.gpx', new TextEncoder().encode(gpxDoc(`<trkseg>${trkpt(48, 11, t)}${trkpt(48.01, 11, new Date(Date.parse(t) + 600_000).toISOString())}</trkseg>`)), TZ, NOW)
  expect(run('1999-12-31T23:00:00Z')).toEqual({ ok: false, error: 'out_of_range' })
  expect(run('2026-05-01T00:00:00Z')).toEqual({ ok: false, error: 'out_of_range' })
  const a = run('2026-02-01T23:30:00Z')
  const b = run('2026-01-01T00:00:00Z')
  const rep = reportFromFiles([{ name: 'a', result: a }, { name: 'a2', result: a }, { name: 'b', result: b }, { name: 'x', result: { ok: false, error: 'corrupt' } }], TZ)
  expect(rep.report.activities).toHaveLength(2)
  expect(rep.report.firstDay).toBe('2026-01-01')
  expect(rep.report.lastDay).toBe('2026-02-02')
  expect(rep.report.countsBySport.run).toBe(2)
  expect(rep.report.withoutHr).toBe(2)
  expect(rep.failed).toHaveLength(1)
})

// --- CSV-Abgleich --------------------------------------------------------------

test('D-07 Zahlen und Dauern aus CSV', () => {
  const cases: [string, number | null][] = [
    ['1.234,56', 1234.56], ['1,234.56', 1234.56], ['10,5', 10.5], ['10.5', 10.5], ['1,234', 1234], ['1,234,567', 1234567],
    ['−3,5', -3.5], ['', null], ['--', null], ['abc', null], [' 42 km', 42], ['0', 0],
  ]
  for (const [raw, own] of cases) expect(readNumber(raw), raw).toBe(own)
  const r = rng(107)
  for (let i = 0; i < 500; i++) {
    const h = int(r, 0, 30)
    const m = int(r, 0, 59)
    const s = int(r, 0, 59)
    expect(readDuration(`${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`)).toBe(h * 3600 + m * 60 + s)
    expect(readDuration(`${m}:${String(s).padStart(2, '0')}`)).toBe(m * 60 + s)
  }
  expect(readDuration('1:2:3:4')).toBeNull()
  expect(readDuration('754.5')).toBe(754.5)
  expect(readWallTime('Jan 5, 2026, 12:07:09 AM')).toEqual({ y: 2026, mo: 1, d: 5, h: 0, mi: 7, s: 9 })
  expect(readWallTime('Jan 5, 2026, 12:07:09 PM')).toMatchObject({ h: 12 })
  expect(readWallTime('05.03.2026 18:30')).toEqual({ y: 2026, mo: 3, d: 5, h: 18, mi: 30, s: 0 })
})

test('D-08 führende Null ist kein Tausenderpunkt (M-D02)', () => {
  near(readNumber('0,850'), 0.85, 1e-12, 'M-D02')
})

test('D-09 Ortszeit → UTC und zurück über die Zeitumstellung', () => {
  const r = rng(109)
  for (const zone of ['Europe/Berlin', 'America/New_York'] as const) {
    const instants: number[] = []
    for (let i = 0; i < 400; i++) instants.push(Date.UTC(2024, 0, 1) + int(r, 0, 3 * 365 * 24 * 60) * 60000)
    // dicht um die Umstellungen
    for (const t of [Date.UTC(2026, 2, 29, 1), Date.UTC(2026, 9, 25, 1), Date.UTC(2026, 2, 8, 7), Date.UTC(2026, 10, 1, 6)])
      for (let k = -5; k <= 5; k++) instants.push(t + k * 37 * 60000)
    for (const t of instants) {
      const off = ownOffset(zone, t)
      const local = new Date(t + off * 60000)
      const p = localParts(t, zone)
      expect(p.day).toBe(local.toISOString().slice(0, 10))
      expect(p.hour).toBe(local.getUTCHours())
      // doppelte Stunde im Herbst: beide Augenblicke sind richtig
      const other = [t - 3_600_000, t + 3_600_000].some((u) => u + ownOffset(zone, u) * 60000 === t + off * 60000)
      if (other) continue
      const wall = { y: local.getUTCFullYear(), mo: local.getUTCMonth() + 1, d: local.getUTCDate(), h: local.getUTCHours(), mi: local.getUTCMinutes(), s: 0 }
      expect(localToUtc(wall, zone), `${zone} ${local.toISOString()}`).toBe(t)
    }
  }
})

test('D-10 CSV-Abgleich: Einheiten, Kadenz, Grenzen, Dubletten', () => {
  const head = 'Activity Type,Date,Title,Distance,Avg HR,Max HR,Avg Cadence,Moving Time,Elapsed Time'
  const rows = [
    'Running,2026-03-29 03:30:00,A,"10,50",150,180,85,0:50:00,0:52:00',
    'Running,2026-03-29 03:30:00,A,"10,50",150,180,85,0:50:00,0:52:00',
    'Cycling,2026-03-01 09:00:00,B,42.20,250,40,85,1:30:00,1:40:00',
    'Running,kein Datum,C,5,1,1,1,1,1',
  ]
  const rep = parseActivityExport([head, ...rows].join('\n'), TZ)!
  expect(rep.activities).toHaveLength(2)
  expect(rep.skipped).toBe(1)
  const [bike, run] = rep.activities
  near(run.distanceM, 10500, 0)
  near(run.cadence, 170, 0)
  near(run.movingS, 3000, 0)
  near(run.elapsedS, 3120, 0)
  expect(run.startedAt).toBe('2026-03-29T01:30:00.000Z')
  near(bike.distanceM, 42200, 0)
  near(bike.cadence, 85, 0)
  expect([bike.avgHr, bike.maxHr]).toEqual([null, null])
  expect(rep.countsBySport).toMatchObject({ run: 1, bike: 1 })
  // Strava: zwei Distanzspalten (km und m); die Meterspalte gilt
  const strava = parseActivityExport('Activity ID,Activity Date,Activity Type,Distance,Distance\n1,"Jan 5, 2026, 10:00:00 AM",Run,10.00,10012.4', TZ)!
  near(strava.activities[0].distanceM, 10012, 0)
  expect(strava.activities[0].startedAt).toBe('2026-01-05T10:00:00.000Z')
  for (const [t, s] of [['Trail Run', 'trail'], ['Laufen', 'run'], ['Radfahren', 'bike'], ['Krafttraining', 'strength'], ['Wandern', 'hike'], ['Schwimmen', 'swim'], ['Yoga', 'other']]) expect(classifySport(t)).toBe(s)
})

// --- Fremde Trainingsexporte -----------------------------------------------------

test('D-11 lb → kg (1 lb = 0,45359237 kg), Meilen, Zählung', () => {
  const r = rng(111)
  const lines = ['title,start_time,exercise_title,set_index,weight_lbs,reps,rpe,set_type,duration_seconds,distance_miles']
  const own: number[] = []
  for (let i = 0; i < 20; i++) {
    const lb = int(r, 1, 900) / 2
    own.push(r2(lb * 0.45359237))
    lines.push(`A,"5 Jan 2026, 18:00",Ex${Math.floor(i / 10)},${i},${lb},${int(r, 1, 20)},,normal,,`)
  }
  lines.push('A,"5 Jan 2026, 18:00",Lauf,0,,,,normal,600,1.2')
  lines.push('A,"5 Jan 2026, 18:00",Leer,0,100,0,,normal,,')
  lines.push('A,"5 Jan 2026, 18:00",Zu schwer,0,2300,5,,normal,,')
  const rep = parseWorkoutExport(lines.join('\n'))!
  expect(rep.fromPounds).toBe(true)
  expect([rep.setCount, rep.skippedNoReps, rep.skippedInvalid, rep.trimmed]).toEqual([21, 1, 1, 0])
  const sets = rep.workouts[0].exercises.flatMap((e) => e.sets)
  sets.slice(0, 20).forEach((s, i) => near(s.weightKg, own[i], 1e-9, `Satz ${i}`))
  near(sets[20].distanceM, Math.round(1.2 * 1609.344), 0)
  near(sets[20].durationS, 600, 0)
  const strong = parseWorkoutExport('Date;Workout Name;Exercise Name;Set Order;Weight;Weight Unit;Reps;RPE\n2026-01-06 07:00:00;B;Squat;W;135;lbs;5;\n2026-01-06 07:00:00;B;Squat;1;225,5;lbs;3;8')!
  near(strong.workouts[0].exercises[0].sets[0].weightKg, r2(135 * 0.45359237), 1e-9)
  near(strong.workouts[0].exercises[0].sets[1].weightKg, r2(225.5 * 0.45359237), 1e-9)
  expect(strong.workouts[0].exercises[0].sets[0].kind).toBe('warmup')
  expect(readWorkoutTime('2026-02-29 10:00')).toBeNull()
  expect(readWorkoutTime('2028-02-29 10:00')).toEqual({ day: '2028-02-29', time: '10:00' })
})

const rirOf = (rpe: string) => parseWorkoutExport(`title,start_time,exercise_title,set_index,weight_kg,reps,rpe\nA,2026-01-05 18:00,Squat,0,100,3,${rpe}`)!.workouts[0].exercises[0].sets[0].rir

test('D-12 RPE → RIR (Zourdos 2016: RIR = 10 − RPE, ganze und 8,5er Stufen)', () => {
  for (const [rpe, rir] of [[10, 0], [9, 1], [8, 2], [7, 3], [6, 4], [5, 5]]) expect(rirOf(String(rpe)), `RPE ${rpe}`).toBe(rir)
  expect([1, 2]).toContain(rirOf('8.5'))
  expect(rirOf('4.5')).toBeNull()
  expect(rirOf('11')).toBeNull()
  expect(rirOf('')).toBeNull()
})

test('D-13 RPE 9,5 heisst 0 Wiederholungen in Reserve (M-D03)', () => {
  // Zourdos et al. 2016: 9,5 = «keine weitere Wiederholung, aber mehr Last wäre möglich»; 9 = 1 Wiederholung.
  expect(rirOf('9.5')).toBe(0)
})

// --- Uhr, laufende Einheit, freie Einheit ----------------------------------------

test('D-14 Kampfuhr: Phasen, Gesamtzeit, Zustand Sekunde für Sekunde', () => {
  const r = rng(114)
  for (let n = 0; n < 150; n++) {
    const kind = (['rounds', 'tabata', 'emom', 'amrap', 'intervals'] as const)[n % 5]
    const spec: ClockSpec = { kind, workS: int(r, 5, 90), restS: int(r, 0, 40), rounds: int(r, 1, 6), warnS: int(r, 0, 20), prepS: int(r, 0, 15) }
    const rest = kind === 'emom' || kind === 'amrap' ? 0 : spec.restS
    const rounds = kind === 'amrap' ? 1 : spec.rounds
    const warn = Math.min(spec.warnS, Math.floor(spec.workS / 2))
    // eigene Sekundenfolge
    const seq: { k: string; round: number; left: number }[] = []
    const push = (k: string, round: number, len: number) => {
      for (let i = 0; i < len; i++) seq.push({ k, round, left: len - i })
    }
    push('prep', 0, spec.prepS)
    for (let i = 1; i <= rounds; i++) {
      push('work', i, spec.workS)
      if (i < rounds) push('rest', i, rest)
    }
    near(clockTotalS(spec), seq.length, 0, 'gesamt')
    near(seq.length, spec.prepS + rounds * spec.workS + (rounds - 1) * rest, 0)
    for (let s = 0; s < seq.length; s++) {
      const st = clockAt(spec, s)
      expect([st.phase?.kind, st.round, st.remainingS, st.warn], `s=${s}`).toEqual([seq[s].k, seq[s].round, seq[s].left, seq[s].k === 'work' && warn > 0 && seq[s].left <= warn])
    }
    const end = clockAt(spec, seq.length + 5)
    expect([end.done, end.remainingS, end.elapsedS]).toEqual([true, 0, seq.length])
    expect(clockPhases(spec).length).toBe((spec.prepS > 0 ? 1 : 0) + rounds + (rest > 0 ? rounds - 1 : 0))
  }
  expect(normalizeClock({ kind: 'rounds', workS: NaN, restS: -5, rounds: 1000, warnS: Infinity, prepS: 99 })).toEqual({ kind: 'rounds', workS: 5, restS: 0, rounds: 99, warnS: 0, prepS: 60 })
})

test('D-15 Anzeige, Pausen und Signale der Uhr', () => {
  const own = (s: number) => {
    const c = Math.ceil(s - 1e-9)
    const h = Math.floor(c / 3600)
    const m = Math.floor(c / 60) % 60
    const p = (v: number) => String(v).padStart(2, '0')
    return h ? `${h}:${p(m)}:${p(c % 60)}` : `${m}:${p(c % 60)}`
  }
  const r = rng(115)
  for (let i = 0; i < 1000; i++) {
    const s = i % 2 ? r() * 8000 : int(r, 0, 8000)
    expect(formatClock(s)).toBe(own(s))
  }
  expect(formatClock(-3)).toBe('0:00')
  expect(runningMs(1000, 500, null, 5000)).toBe(3500)
  expect(runningMs(1000, 500, 3000, 9000)).toBe(1500)
  expect(runningMs(5000, 0, null, 1000)).toBe(0)
  const spec: ClockSpec = { kind: 'rounds', workS: 30, restS: 10, rounds: 2, warnS: 10, prepS: 0 }
  expect(clockCues(clockAt(spec, 19.5), clockAt(spec, 20))).toEqual([{ kind: 'warn' }])
  expect(clockCues(clockAt(spec, 26.9), clockAt(spec, 27.1))).toEqual([{ kind: 'count', n: 3 }])
  expect(clockCues(clockAt(spec, 29.9), clockAt(spec, 30))).toEqual([{ kind: 'phase', phase: 'rest', round: 1 }])
  expect(clockCues(clockAt(spec, 69.5), clockAt(spec, 70))).toEqual([{ kind: 'done' }])
})

test('D-16 laufende Einheit: Dauer mit Pausen, Minuten, vergessene Einheit', () => {
  const r = rng(116)
  for (let n = 0; n < 200; n++) {
    let w = startWorkout({ kind: 'free', title: 'x', path: '/plan/x', now: 1_000_000 })
    let t = 1_000_000
    let active = 0
    for (let i = 0; i < int(r, 0, 5); i++) {
      const run = int(r, 1, 3_000_000)
      t += run
      active += run
      w = pauseWorkout(w, t)
      w = pauseWorkout(w, t + 5)
      t += int(r, 1, 900_000)
      w = resumeWorkout(w, t)
    }
    const tail = int(r, 0, 2_000_000)
    near(workoutElapsedS(w, t + tail), (active + tail) / 1000, 1e-9)
    near(measuredMinutes(w, t + tail), Math.min(600, Math.max(1, Math.round((active + tail) / 60000))), 0)
  }
  const h = 3_600_000
  const w = { startedAt: 0, pausedMs: 0, pausedAt: null, lastActiveAt: h }
  expect(isForgotten(w, 4 * h - 1)).toBe(false)
  expect(isForgotten(w, 4 * h)).toBe(true)
  // geplante 5 h: erst nach Plan + 60 min
  expect(isForgotten({ ...w, plannedMin: 300 }, 5.9 * h)).toBe(false)
  expect(isForgotten({ ...w, plannedMin: 300 }, 6 * h)).toBe(true)
  near(forgottenElapsedS(w, 20 * h), 3600, 0)
  near(forgottenElapsedS({ ...w, plannedMin: 300 }, 20 * h), 300 * 60, 0)
})

test('D-17 freie Einheit: Grenzen und Rundung', () => {
  const s = customSession('id', 't', [
    { exerciseId: '', name: 'n', sets: 0.4, reps: ' 8 ' },
    { exerciseId: '', name: 'n', sets: 99, reps: '8-10' },
    { exerciseId: '', name: 'n', sets: 2.5, reps: '101' },
    { exerciseId: 'EX', name: 'n', sets: 3.49, reps: '8-10', restS: 5000 },
  ])
  expect(s.blocks.map((b) => (b as { sets: number }).sets)).toEqual([1, 20, 3, 3])
  expect(s.blocks.map((b) => (b as { reps: unknown }).reps)).toEqual([8, null, null, '8-10'])
  expect((s.blocks[3] as { restS: number }).restS).toBe(1200)
  expect([wholeRepsInput('012'), wholeRepsInput('8-10'), wholeRepsInput('500'), wholeRepsInput('x')]).toEqual(['12', '8', '100', ''])
  expect(canStartCustom('a', Array(12).fill({}))).toBe(true)
  expect(canStartCustom('a', Array(13).fill({}))).toBe(false)
  expect(canStartCustom(' ', [{} as never])).toBe(false)
})

// --- Cockpit ---------------------------------------------------------------------

const entry = (day: string, o: Record<string, unknown> = {}) => ({ day, weightKg: null, sleepHours: null, energy: null, stress: null, soreness: null, adherence: null, sessions: [], nutrition: null, note: '', updatedAt: '', ...o }) as never
const sess = (durationMin: number, rpe: number) => ({ id: 's', kind: 'strength', durationMin, rpe, note: '' })
const TODAY = '2026-04-15'

test('D-18 Signale: 7 gegen 28 Tage, Datenlücken (mit Zeitumstellung und Zeitzone)', () => {
  const r = rng(118)
  for (const tz of ['Europe/Berlin', 'America/New_York', 'Pacific/Auckland']) {
    withTz(tz, () => {
      for (let n = 0; n < 60; n++) {
        const days = Array.from({ length: 40 }, (_, i) => add(TODAY, -i)).filter(() => r() > 0.25)
        const diary = days.map((d) => entry(d, { sleepHours: int(r, 8, 20) / 2, energy: int(r, 1, 10), stress: int(r, 1, 10), adherence: int(r, 1, 5) }))
        const get = (field: string, span: number) => (diary as unknown as Record<string, unknown>[]).filter((e) => (e.day as string) >= add(TODAY, 1 - span) && (e.day as string) <= TODAY).map((e) => e[field] as number)
        const out = cockpitSignals(diary, DEFAULT_THRESHOLDS, TODAY)
        const byKey = new Map(out.map((s) => [s.key, s.values as Record<string, number>]))
        for (const [field, key, sign, limit] of [['sleepHours', 'sleep_below_baseline', -1, 15], ['energy', 'energy_below_baseline', -1, 15], ['stress', 'stress_above_baseline', 1, 25]] as const) {
          const a = get(field, 7)
          const b = get(field, 28)
          const pct = a.length >= 3 && b.length >= 10 ? ((avg(a) - avg(b)) / avg(b)) * 100 : null
          const expected = pct != null && sign * pct > limit
          expect(byKey.has(key), `${tz} ${key} ${pct}`).toBe(expected)
          if (expected) near(byKey.get(key)!.pct, Math.abs(pct!), 1e-9)
        }
        const adh = get('adherence', 7)
        expect(byKey.has('adherence_low')).toBe(adh.length >= 3 && avg(adh) < 4)
        const have = days.filter((d) => d >= add(TODAY, -13) && d <= TODAY).length
        const oldest = [...days].sort()[0]
        const thin = jdn(TODAY) - jdn(oldest) >= 13 && (have / 14) * 100 < 70
        // «vollständig» zählt Kernfelder; alle Einträge hier tragen Schlaf und Energie
        expect(byKey.has('data_thin'), `${tz} Lücken ${have}/14`).toBe(thin)
      }
    })
  }
})

test('D-19 Übersicht, Wirkungsbericht, Fenster um die Entscheidung', () => {
  const r = rng(119)
  const diary = Array.from({ length: 40 }, (_, i) => entry(add(TODAY, -i), { sleepHours: 7, weightKg: 80, sessions: i % 3 === 0 ? [sess(int(r, 20, 90), int(r, 1, 10))] : [] }))
  const load = (e: unknown) => sum((e as { sessions: { durationMin: number; rpe: number }[] }).sessions.map((s) => s.durationMin * s.rpe))
  const o = cockpitOverview(diary, TODAY)
  near(o.load.recent, sum(diary.slice(0, 7).map(load)), 1e-9)
  near(o.load.baseWeekly, sum(diary.slice(7, 35).map(load)) / 4, 1e-9)
  for (let n = 0; n < 200; n++) {
    const before = Array.from({ length: int(r, 4, 12) }, () => int(r, 50, 150))
    const after = Array.from({ length: int(r, 2, 8) }, () => int(r, 50, 150))
    const rep = effectReport(before, after)
    const s = Math.sqrt(sum(before.slice(1).map((x, i) => (x - before[i]) ** 2)) / (2 * (before.length - 1)))
    near(rep.before!.mean, avg(before))
    near(rep.after!.mean, avg(after))
    near(rep.changePercent, ((avg(after) - avg(before)) / Math.abs(avg(before))) * 100)
    // Die grössere aus Folgedifferenzen und Standardabweichung.
    const plain = Math.sqrt(sum(before.map((x) => (x - avg(before)) ** 2)) / (before.length - 1))
    near(rep.typicalErrorPercent, r2((Math.max(s, plain) / avg(before)) * 100), 1e-9)
    // Urteil: ausserhalb der Grenzfälle dicht an der Schwelle eindeutig
    const t = tQ((2 * (before.length - 1) ** 2) / (3 * before.length - 4))
    const limit = Math.max(t * s, tQ(before.length - 1) * plain) * Math.SQRT2
    // von Neumann: Folgedifferenzen auffällig klein gegen die Varianz, einseitig 95 %.
    const n = before.length
    const linked = (2 * s ** 2) / plain ** 2 < 2 - 3.29 * Math.sqrt((n - 2) / (n ** 2 - 1))
    const d = Math.abs(avg(after) - avg(before))
    if (linked) expect(rep.verdict).toBe('observed')
    else if (Math.abs(d - limit) > 0.02 * limit) expect(rep.verdict).toBe(d <= limit ? 'within_noise' : avg(after) > avg(before) ? 'above_noise_up' : 'above_noise_down')
  }
  expect(effectReport([1, 2, 3], [1, 2]).verdict).toBe('insufficient')
  expect(effectReport([1, 2, 3, 4], [1]).verdict).toBe('insufficient')
  expect(effectReport([0, 0, 0, 0], [1, 1]).verdict).toBe('insufficient')
  const d2 = [-30, -28, -27, -20, -10, -1, 0, 3, 10, 11].map((k) => entry(add('2026-03-29', k), { energy: 30 + k }))
  withTz('America/New_York', () => {
    const rep = decisionEffect({ metric: { kind: 'diary', key: 'energy' }, decidedOn: '2026-03-29', reviewOn: '2026-04-08' } as never, d2, [], [], TODAY)!
    // davor: [decidedOn−28, decidedOn), danach: [decidedOn, reviewOn]
    near(rep.before!.n, 5, 0)
    near(rep.after!.n, 3, 0)
    near(rep.before!.mean, avg([2, 3, 10, 20, 29]), 1e-9)
  })
  expect(metricSeries({ kind: 'diary', key: 'load' } as never, [entry(TODAY), entry(add(TODAY, -1), { sessions: [sess(10, 5)] })], [], [])).toEqual([{ day: add(TODAY, -1), value: 50 }])
  const dec = (reviewOn: string | null, status = 'open') => ({ reviewOn, status }) as never
  expect(overdueDecisions([dec(add(TODAY, -1)), dec(TODAY), dec(null), dec(add(TODAY, -5), 'done')], TODAY)).toHaveLength(1)
})

/** Wie in Teil C: ganzzahlige Quantile auf 3 Stellen, dazwischen linear in 1/df. */
function tApp(df: number): number {
  const a = Math.floor(df)
  const q = (n: number) => Math.round(tQ(n) * 1000) / 1000
  return a === df ? q(a) : q(a) + ((q(a + 1) - q(a)) * (1 / a - 1 / df)) / (1 / a - 1 / (a + 1))
}

/** 97,5-%-Quantil der t-Verteilung durch Integration und Bisektion. */
function tQ(df: number): number {
  const lg = (x: number): number => (x < 8 ? lg(x + 1) - Math.log(x) : (x - 0.5) * Math.log(x) - x + 0.5 * Math.log(2 * Math.PI) + 1 / (12 * x) - 1 / (360 * x ** 3) + 1 / (1260 * x ** 5))
  const c = Math.exp(lg((df + 1) / 2) - lg(df / 2)) / Math.sqrt(df * Math.PI)
  const cdf = (t: number) => {
    const u1 = Math.atan(t)
    const n = 400
    const f = (u: number) => (c * (1 + Math.tan(u) ** 2 / df) ** (-(df + 1) / 2)) / Math.cos(u) ** 2
    let s = f(0) + f(u1)
    for (let i = 1; i < n; i++) s += f((u1 * i) / n) * (i % 2 ? 4 : 2)
    return 0.5 + (s * u1) / n / 3
  }
  let lo = 0
  let hi = 100
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2
    if (cdf(m) < 0.975) lo = m
    else hi = m
  }
  return lo
}

// --- Montagsbericht, Wochenziel, Verfügbarkeit ------------------------------------

const result = (slug: string, day: string, score: number | null = 100, o: Record<string, unknown> = {}) =>
  ({ id: `${slug}-${day}`, testSlug: slug, performedAt: `${day}T12:00:00.000Z`, createdAt: `${day}T12:00:00.000Z`, values: {}, metrics: {}, score, protocol: null, context: null, note: '', attempts: [], ...o }) as never
const profile = (o: Record<string, unknown> = {}) => ({ sex: 'male', birthDate: '1995-01-01', weeklyTarget: { sessions: null, loadAU: null }, reminderIntervalDays: {}, remindersEnabled: true, disciplineId: null, additionalDisciplineIds: [], goalKey: null, competition: null, ...o })

/** Ortszeit statt UTC: D-20, D-25 und D-26 zählen Kalendertage, der Tag muss in jeder Zeitzone derselbe sein. */
const mittags = (day: string) => new Date(`${day}T12:00:00`).toISOString()
const amOrtstag = (slug: string, day: string) => result(slug, day, 100, { performedAt: mittags(day), createdAt: mittags(day) })

test('D-20 Montagsbericht: Wettkampf-Countdown, nächste Messung, leerer Befund', () => {
  const asOf = new Date('2026-04-15T12:00:00')
  for (const days of [0, 1, 40, 200]) {
    const b = mondayBrief({ athlete: { profile: profile({ competition: { name: 'W', on: add(TODAY, days) } }), results: [], workouts: [], diary: [] } as never, reminders: { remindersEnabled: true, reminderIntervalDays: {} } }, asOf)
    const all = JSON.stringify(b)
    expect(all).toContain(`"days":${days}`)
  }
  const past = mondayBrief({ athlete: { profile: profile({ competition: { name: 'W', on: add(TODAY, -1) } }), results: [], workouts: [], diary: [] } as never, reminders: { remindersEnabled: true, reminderIntervalDays: {} } }, asOf)
  expect(JSON.stringify(past)).not.toContain('countdown')
  const due = mondayBrief({ athlete: { profile: profile(), results: [amOrtstag('standing_broad_jump', add(TODAY, -50))], workouts: [], diary: [] } as never, reminders: { remindersEnabled: true, reminderIntervalDays: {} } }, asOf)
  // 50 Tage seit der Messung, Intervall 42 Tage: 8 Tage überfällig
  expect(JSON.stringify(due)).toMatch(/nextOverdue.*?"days":8\b/)
  const none = mondayBrief({ athlete: { profile: profile(), results: [], workouts: [], diary: [] } as never, reminders: { remindersEnabled: true, reminderIntervalDays: {} } }, asOf)
  expect(JSON.stringify(none)).toMatch(/noFinding/)
})

test('D-21 Wochenziel: vier Fenster, Abweichung, Tage bis', () => {
  const r = rng(121)
  for (const tz of ['Europe/Berlin', 'America/New_York']) {
    withTz(tz, () => {
      for (const today of ['2026-03-29', '2026-03-30', '2026-10-25', '2026-11-02', '2026-01-01']) {
        const asOf = new Date(`${today}T12:00:00`)
        const diary = Array.from({ length: 40 }, (_, i) => entry(add(today, -i), { sessions: Array.from({ length: int(r, 0, 2) }, () => sess(int(r, 10, 100), int(r, 1, 10))) }))
        const rows = weeksAgainstTarget(diary, { sessions: 4, loadAU: 2000 }, asOf)
        expect(rows).toHaveLength(4)
        rows.forEach((w, k) => {
          const part = diary.slice(7 * k, 7 * k + 7) as unknown as { sessions: { durationMin: number; rpe: number }[] }[]
          const n = sum(part.map((e) => e.sessions.length))
          const load = sum(part.flatMap((e) => e.sessions.map((s) => s.durationMin * s.rpe)))
          expect([w.to, w.from, w.sessions, w.loadAU, w.sessionsDelta, w.loadDelta]).toEqual([add(today, -7 * k), add(today, -7 * k - 6), n, load, n - 4, load - 2000])
        })
        for (const d of [-400, -1, 0, 1, 7, 365]) expect(daysTo(add(today, d), asOf)).toBe(d)
      }
    })
  }
  expect([hasTarget({ sessions: null, loadAU: null }), hasTarget({ sessions: 0, loadAU: null })]).toEqual([false, true])
})

test('D-22 Verfügbarkeit: Median davor, Abfall, Neuzugänge', () => {
  const r = rng(122)
  const own = (x: Record<string, number>) => {
    const p = [(x.sleepQuality - 1) / 9, 1 - (x.fatigue - 1) / 9, 1 - (x.stress - 1) / 9, 1 - (x.soreness - 1) / 9, (x.motivation - 1) / 9, Math.min(1, x.sleepMinutes / 480)]
    return Math.round(avg(p) * 100)
  }
  const athletes = Array.from({ length: 80 }, (_, n) => {
    const forms = Array.from({ length: int(r, 1, 7) }, () => ({ sleepQuality: int(r, 1, 10), fatigue: int(r, 1, 10), stress: int(r, 1, 10), soreness: int(r, 1, 10), motivation: int(r, 1, 10), sleepMinutes: int(r, 200, 600) }))
    return { id: `a${n}`, name: `P${n}`, isSelf: false, archived: false, profile: {}, results: [], forms, assessments: forms.map((f, i) => ({ performedOn: add('2026-01-01', i), readiness: f })) }
  })
  const out = availabilitySignals(athletes as never)
  expect(out).toHaveLength(80)
  for (const a of athletes) {
    const got = out.find((o) => o.athleteId === a.id)!
    const scores = a.forms.map(own)
    near(got.latest, scores.at(-1)!, 0)
    if (scores.length < 3) {
      expect(got.status).toBe('insufficient')
      continue
    }
    const base = med(scores.slice(0, -1))
    near(got.baseline, Math.round(base), 0)
    near(got.drop, Math.round(base - scores.at(-1)!), 0)
    expect(got.status).toBe(Math.round(base - scores.at(-1)!) >= 15 && scores.at(-2)! < base ? 'declining' : 'steady')
  }
  const newcomer = (first: number) => ({ id: `n${first}`, name: 'N', isSelf: false, archived: false, profile: { disciplineId: null, sex: 'male', birthDate: '1995-01-01' }, assessments: [], results: [result('standing_broad_jump', add(TODAY, -first))] })
  const list = newcomerSignals([newcomer(46), newcomer(45), newcomer(0), newcomer(10)] as never, new Date('2026-04-15T12:00:00Z'))
  expect(list.map((x) => x.daysSinceFirst)).toEqual([0, 10, 45])
})

// --- Ansichten, Bedeutung, Hinweise, Erinnerungen ----------------------------------

test('D-23 Abdeckung, Dimensionszeilen, jüngste Veränderungen, Stufen', () => {
  const asOf = new Date('2026-04-15T12:00:00Z')
  const rows = dimensionRows(
    [
      { axisId: 'a', score: 50, hasData: true, testCount: 2, latestPerformedAt: '2026-04-05T12:00:00.000Z' },
      { axisId: 'b', score: null, hasData: true, testCount: 1, latestPerformedAt: '2026-04-16T12:00:00.000Z' },
      { axisId: 'c', score: null, hasData: false, testCount: 0, latestPerformedAt: null },
    ] as never,
    [{ axisId: 'a', open: true }] as never,
    asOf,
  )
  expect(rows.map((x) => [x.status, x.ageDays, x.open])).toEqual([['referenced', 10, true], ['noReference', 0, false], ['unmeasured', null, false]])
  const nobody = { sex: null, birthDate: null, disciplineIds: [] }
  expect(basisSummary(null, [], nobody, asOf).measured).toBe(0)
  expect(basisSummary(null, [result('standing_broad_jump', TODAY, null)], nobody, asOf).measured).toBe(0)
  for (const n of [1, 2, 6]) {
    const res = Array.from({ length: n }, (_, i) => result(['standing_broad_jump', 'sprint_10m', 'run_5k', 'plank_hold', 'grip_strength', 'cooper_12min'][i], add(TODAY, -i * 3)))
    const b = basisSummary(null, res, nobody, asOf)
    expect([b.measured, b.counts.noRepeat]).toEqual([n, n])
  }
  expect(assessmentCoverage(null, [], asOf)).toBeNull()
  const probe = assessmentCoverage('powerlifting', [], asOf)!
  expect(probe.measured).toBe(0)
  expect(probe.missing).toHaveLength(probe.total)
  const [first, second, third] = probe.missing
  const cov = assessmentCoverage('powerlifting', [result(first, add(TODAY, -90)), result(second, add(TODAY, -92)), ...(third ? [result(third, add(TODAY, -550))] : [])], asOf)!
  expect(cov.measured).toBe(2)
  expect(cov.stale).toEqual([second])
  const changes = recentChanges([
    result('standing_broad_jump', '2026-01-01', 200), result('standing_broad_jump', '2026-02-01', 210),
    result('sprint_10m', '2026-01-02', 2), result('sprint_10m', '2026-03-01', 2),
    result('plank_hold', '2026-04-01', 90),
  ])
  expect(changes.map((c) => c.slug).sort()).toEqual(['sprint_10m', 'standing_broad_jump'])
})

test('D-24 Tempo und Perzentil von 100', () => {
  const r = rng(124)
  const clock = (s: number) => {
    const p = (v: number) => String(v).padStart(2, '0')
    return s >= 3600 ? `${Math.floor(s / 3600)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` : `${Math.floor(s / 60)}:${p(s % 60)}`
  }
  for (let i = 0; i < 200; i++) {
    const secs = int(r, 45, 900) + 0.3
    const swim = paceFigure(result('swim_400m', TODAY, 1, { values: { durationSeconds: secs } }))!
    expect(swim.unit).toBe('min/100 m')
    expect(swim.pace).toContain(clock(Math.round(secs / 4)))
    const run = paceFigure(result('run_5k', TODAY, 1, { metrics: { avg_pace_s_per_km: secs } }))!
    expect([run.unit, run.pace.includes(clock(Math.round(secs)))]).toEqual(['min/km', true])
  }
  expect(paceFigure(result('run_5k', TODAY, 1, { metrics: { avg_pace_s_per_km: 0 } }))).toBeNull()
  expect(paceFigure(result('swim_400m', TODAY))).toBeNull()
  // Entscheidung 02: Aus einem gerechneten Rang wird nie ein Satz, auch nicht an den Enden.
  for (const p of [0, 0.4, 50.5, 99.6, 100]) {
    const lines = meaningLines({
      result: result('standing_broad_jump', TODAY, 200),
      rating: { comparison: { percentile: p, entry: { cohortLabel: { de: 'G', en: 'G' }, direction: 'higher_is_better', method: 'x' } } } as never,
      results: [],
      locale: 'de',
      nextInput: { disciplineId: null, additionalDisciplineIds: [], goalKey: null, sex: 'male', birthDate: '1995-01-01', reminderIntervalDays: {}, results: [] } as never,
    })
    expect(lines.filter((l) => /percentile|rank/i.test(l.key)), `P${p}`).toEqual([])
  }
})

test('D-25 Begrenzer, Stärken, nächster Termin, Empfehlungen', () => {
  const r = rng(125)
  const asOf = new Date('2026-04-15T12:00:00')
  for (let n = 0; n < 200; n++) {
    const axes = Array.from({ length: int(r, 2, 8) }, (_, i) => ({ axisId: `x${i}`, dimension: null, score: int(r, 0, 1000) / 10, testCount: int(r, 1, 4) }))
    const own = axes.map((a) => ({ id: a.axisId, gap: r1(a.score - (sum(axes.map((b) => b.score)) - a.score) / (axes.length - 1)), m: a.testCount }))
    const low = limiters(axes as never, [])
    const high = strengths(axes as never, [])
    if (axes.length < 3) {
      expect([low.length, high.length]).toEqual([0, 0])
      continue
    }
    expect(low.map((x) => x.gapToMean)).toEqual(own.filter((x) => x.gap <= -10).map((x) => x.gap).sort((a, b) => a - b))
    expect(high.map((x) => x.gapToMean)).toEqual(own.filter((x) => x.gap >= 10).map((x) => x.gap).sort((a, b) => b - a))
    for (const f of [...low, ...high]) expect(f.evidence).toBe(f.measurements >= 3 ? 'strong' : f.measurements === 2 ? 'moderate' : 'weak')
  }
  for (let i = 0; i < 300; i++) {
    const day = add('2024-01-01', int(r, 0, 900))
    const interval = int(r, 1, 400)
    const a = nextAssessment([{ status: 'completed', performedOn: day, nextAssessmentOn: null }] as never, [], asOf, interval)
    expect([a.date, a.overdue, a.basis]).toEqual([add(day, interval), add(day, interval) < TODAY, 'last_assessment'])
  }
  expect(nextAssessment([], [], asOf).basis).toBe('none')
  expect(nextAssessment([], [amOrtstag('plank_hold', '2026-01-15')], asOf)).toMatchObject({ date: add('2026-01-15', 90), basis: 'last_result', overdue: false })
  expect(nextAssessment([], [amOrtstag('plank_hold', '2026-01-14')], asOf).overdue).toBe(true)
  const rec = recommendations([], [amOrtstag('standing_broad_jump', add(TODAY, -120)), amOrtstag('sprint_10m', add(TODAY, -119))], { sex: null, birthDate: null }, asOf)
  expect(rec[0].kind).toBe('add_profile_data')
  expect(rec.filter((x) => x.kind === 'retest_stale').map((x) => x.values.days)).toEqual([120])
  expect(rec.map((x) => x.priority)).toEqual([...rec.map((x) => x.priority)].sort((a, b) => a - b))
  const t = testsForDimension('endurance' as never)
  const order = t.map((s) => TEST_CATALOG.find((x) => x.slug === s)!.sortOrder)
  expect(order).toEqual([...order].sort((a, b) => a - b))
  expect(t.length).toBe(TEST_CATALOG.filter((x) => 'endurance' in x.dimensionMetrics).length)
})

test('D-26 Erinnerungen: Fälligkeit, Überfälligkeit, Intervallvorschlag', () => {
  const r = rng(126)
  const settings = { remindersEnabled: true, reminderIntervalDays: {} }
  for (let n = 0; n < 200; n++) {
    const last = add('2025-01-01', int(r, 0, 400))
    const interval = int(r, 1, 730)
    const res = [amOrtstag('plank_hold', add(last, -20)), amOrtstag('plank_hold', last)]
    const now = add(last, int(r, 0, 800))
    const d = dueTests(res, { remindersEnabled: true, reminderIntervalDays: { plank_hold: interval } }, new Date(`${now}T12:00:00`))
    expect(d).toHaveLength(1)
    expect([d[0].dueOn, d[0].overdueDays]).toEqual([add(last, interval), jdn(now) - jdn(last) - interval])
    expect(overdueTests(res, { remindersEnabled: true, reminderIntervalDays: { plank_hold: interval } }, new Date(`${now}T12:00:00`)).length).toBe(jdn(now) - jdn(last) >= interval ? 1 : 0)
    expect(overdueTests(res, { ...settings, remindersEnabled: false }, new Date(`${now}T12:00:00`))).toEqual([])
  }
  for (let n = 0; n < 200; n++) {
    let day = '2024-01-01'
    const days = [day]
    for (let i = 0; i < int(r, 0, 8); i++) days.push((day = add(day, int(r, 1, 400))))
    const res = days.map((d) => amOrtstag('plank_hold', d))
    const gaps = days.slice(1).map((d, i) => jdn(d) - jdn(days[i]))
    const own = days.length < 3 ? null : Math.round(Math.min(180, Math.max(14, med(gaps))))
    expect(suggestedIntervalDays(res, 'plank_hold')).toBe(own)
  }
  for (const [d, own] of [[0, 1], [-4, 1], [1000, 730], [41.5, 42]]) expect(planRetest('x', d, settings).reminderIntervalDays.x).toBe(own)
})

// --- Bibliothek, Vorlagen, Muskeln, Kiosk -------------------------------------------

test('D-27 Mengenangaben, Dosisgrenzen, Entlastungswoche, Montag', () => {
  const cases: [string, unknown][] = [
    ['8', { kind: 'reps', min: 8, max: 8 }], ['6–8', { kind: 'reps', min: 6, max: 8 }], ['20 m', { kind: 'distance_m', min: 20, max: 20 }],
    ['30-45 s', { kind: 'seconds', min: 30, max: 45 }], ['1,5-2 min', { kind: 'seconds', min: 90, max: 120 }], ['10/Seite', { kind: 'reps', min: 10, max: 10 }], ['AMRAP', null],
  ]
  for (const [raw, own] of cases) expect(parseAmount(raw), raw).toEqual(own)
  expect(plannedDose('6–8')).toMatchObject({ reps: 6 })
  expect(plannedDose('45 s')).toMatchObject({ reps: null, durationS: 45 })
  expect(plannedDose('2 min')).toMatchObject({ durationS: 120 })
  expect(plannedDose('200m')).toMatchObject({ distanceM: 200 })
  const rule = { dose_bounds: { sets: [2, 5], reps: [3, 6], rest_s: [120, 300], intensity_pct_1rm: [70, 85] } } as never
  expect(checkDose({ sets: 6, reps: '2-8', rpe: null } as never, rule).map((v) => [v.field, v.value])).toEqual([['sets', 6], ['reps', 2]])
  expect(checkDose({ sets: 2, reps: '3-6', rpe: null } as never, rule)).toEqual([])
  expect(checkDoseExtra({ rest_s: 90, intensity: '80–90 % 1RM' } as never, rule).map((f) => [f.field, f.value])).toEqual([['rest_s', 90], ['intensity_pct_1rm', 90]])
  const week = (w: number, reduced: boolean, sets: number[]) => ({ week: w, reduced, sessions: [{ items: sets.map((s) => ({ kind: 'exercise', sets: s, rpe: null })) }] })
  const index = { methodRules: [{ rule_id: 'MR_TS5', dose_bounds: { volume_share_of_normal: [0.4, 0.6] } }] } as never
  const audit = (deload: number) => auditDeload({ method_rule_ids: ['MR_TS5'] } as never, [week(1, false, [10, 10]), week(2, false, [15, 15]), week(3, true, [deload])] as never, index)
  // Mittel der Arbeitswochen 25 Sätze; Band 0,4–0,6 mit Toleranz 0,05
  for (const [sets, flagged] of [[8, true], [9, false], [16, false], [17, true]] as const) expect(audit(sets).length > 0, `${sets} Sätze`).toBe(flagged)
  near(audit(20)[0].value, 0.8, 1e-12)
  for (let i = 0; i < 40; i++) {
    const d = add('2026-03-20', i)
    const m = nextMonday(d)
    expect(wd(m)).toBe(0)
    expect(jdn(m) - jdn(d)).toBe((7 - wd(d)) % 7)
  }
})

test('D-28 «AMRAP−2» wird nicht als 2 Wiederholungen vorbelegt (M-D04)', () => {
  // «so viele wie möglich minus 2»: die Zahl der Wiederholungen ist vorab unbekannt
  for (const s of ['AMRAP−2', 'AMRAP −2', 'AMRAP-2', 'amrap']) expect(plannedDose(s)).toEqual({ reps: null, durationS: null, distanceM: null })
  expect([plannedDose('8-10').reps, plannedDose('30 s').durationS, plannedDose('5 min').durationS]).toEqual([8, 30, 300])
})

test('D-29 Ersatzübungen (Rangpunkte), Passung', () => {
  const ex = (id: string, patterns: string[], complexity = 'LOW', caution: string[] = []) => ({ id, name: id, patterns, complexity, caution, category: 'S', equipment: ['eq_bodyweight'], regressions: [], progressions: [] }) as never
  const target = ex('t', ['SQUAT', 'HINGE'], 'LOW', ['knee'])
  const out = substitutes(target, [target, ex('two', ['SQUAT', 'HINGE']), ex('one', ['SQUAT']), ex('hard', ['SQUAT', 'HINGE'], 'HIGH'), ex('warn', ['SQUAT', 'HINGE'], 'LOW', ['back', 'hip', 'x']), ex('none', ['PUSH'])], [], 9)
  // Punkte: two 20, warn 17, one 10, hard 20−8 = 12
  expect((out as { id: string }[]).map((e) => e.id)).toEqual(['two', 'warn', 'hard', 'one'])
  expect(planFit('HYROX', { id: 'hyrox', dimensionWeights: {} })).toBe('match')
  expect(planFit('RUN_5K', { id: 'zzz', dimensionWeights: { endurance: 0.7 } })).toBe('supports')
  expect(planFit('RUN_5K', { id: 'zzz', dimensionWeights: { endurance: 0.69 } })).toBe('other')
})

test('D-30 Vorlagen: Fassungen zählen, Grenzen', () => {
  const block = { sessions: [customSession('s', 'Tag', [{ exerciseId: '', name: 'Kniebeuge', sets: 3, reps: '5' }])], weeks: 4, name: 'B', completions: [], moves: [], adjustments: [], retestMetrics: [], family: null, disciplineId: null, phase: 'BUILD', startDay: '2026-01-05', templateId: null, eventDay: null, assignmentId: null, status: 'active', planVersion: 1, id: 'b', createdAt: '', updatedAt: '' } as never
  let list: never[] = []
  let ids = 0
  for (let i = 1; i <= 8; i++) {
    const res = saveAsTemplate(list, block, i % 2 ? 'Plan A' : ' plan a ', () => `id${ids++}`, `t${i}`)
    expect(res.ok, JSON.stringify(res)).toBe(true)
    if (!res.ok) return
    list = res.list as never[]
    near(res.version, i, 0)
  }
  const t = list[0] as never as { id: string; versions: { version: number }[] }
  expect(list).toHaveLength(1)
  expect(t.versions.map((v) => v.version)).toEqual([4, 5, 6, 7, 8])
  expect(latestVersion(t as never).version).toBe(8)
  expect((deleteVersion(list, t.id, 6)[0].versions as { version: number }[]).map((v) => v.version)).toEqual([4, 5, 7, 8])
  expect(deleteTemplate(list, t.id)).toEqual([])
  for (let i = 1; i < 20; i++) {
    const res = saveAsTemplate(list, block, `P${i}`, () => `id${ids++}`, 'x')
    if (res.ok) list = res.list as never[]
  }
  expect(list).toHaveLength(20)
  expect(saveAsTemplate(list, block, 'P21', () => 'z', 'x')).toEqual({ ok: false, error: 'too_many' })
  expect(saveAsTemplate(list, block, '  ', () => 'z', 'x')).toEqual({ ok: false, error: 'no_name' })
})

test('D-31 Muskelstufen = aufgerundete Drittel des Höchstwerts', () => {
  const r = rng(131)
  const keys = Object.keys(muscleHeat({} as never))
  expect(keys.length).toBeGreaterThan(5)
  for (let n = 0; n < 300; n++) {
    const sets = Object.fromEntries(keys.map((k) => [k, r() < 0.3 ? 0 : int(r, 1, 40) / 2]))
    const max = Math.max(...Object.values(sets))
    const out = muscleHeat(sets as never) as Record<string, number>
    for (const k of keys) expect(out[k]).toBe(sets[k] === 0 ? 0 : sets[k] * 3 > max * 2 ? 3 : sets[k] * 3 > max ? 2 : 1)
  }
})

test('D-32 Kiosk: bester gültiger Versuch in jedem unterstützten Test', () => {
  // weniger ist besser: Zeiten über eine Strecke oder Aufgabe (Halte- und Ausdauerzeiten nicht)
  const lower = new Set(['row_2000m', 'row_500m', 'row_1000m', 'illinois_agility', 'sprint_10m', 'sprint_20m', 'sprint_30m', 'sprint_40yd', 'shuttle_5_10_5', 't_test_agility', 'run_1_5_mile', 'run_5k', 'run_10k', 'run_2_mile', 'run_1000m', 'fran', 'grace', 'murph', 'burpee_broad_jump_80m', 'swim_50m', 'swim_100m', 'swim_400m', 'swim_incremental', 'ski_erg_1000m', 'crawl_30m', 'sprint_drag_carry', 'reactive_agility_test', 'shuttle_5x5m', 'lunge_time', 'pencak_silat_agility', 'marathon_finish_time', 'triathlon_sprint_time', 'triathlon_olympic_time', 'hyrox_half_sim', 'gpp_circuit', 'bronco_shuttle_1200m', 'flying_sprint_20m', 'shuttle_4x10m', 'reaction_simple_tap', 'reaction_choice_tap'])
  const r = rng(132)
  let checked = 0
  for (const t of TEST_CATALOG) {
    if (!kioskSupported(t.slug)) continue
    const key = t.fields.find((f) => f.key === t.primaryMetric)!
    const lo = key.min ?? 1
    const hi = Math.min(key.max ?? lo + 100, lo + 100)
    for (let n = 0; n < 20; n++) {
      const inputs = Array.from({ length: 3 }, () => ({ value: r() < 0.15 ? null : key.type === 'integer' ? int(r, Math.ceil(lo), Math.floor(hi)) : lo + r() * (hi - lo), valid: r() > 0.25 }))
      const res = kioskResult(t.slug, inputs)
      const good = inputs.filter((i) => i.value != null && i.valid).map((i) => i.value as number)
      if (!good.length) {
        expect(res, t.slug).toBeNull()
        continue
      }
      const own = lower.has(t.slug) ? Math.min(...good) : Math.max(...good)
      expect(res, t.slug).not.toBeNull()
      near(res!.values[t.primaryMetric], own, 0, t.slug)
      expect(bestInputIndex(t.slug, inputs)).toBe(inputs.findIndex((i) => i.valid && i.value === own))
      near(res!.attempts.length, inputs.filter((i) => i.value != null).length, 0)
      near(res!.invalidIndexes.length, inputs.filter((i) => i.value != null && !i.valid).length, 0)
      checked++
    }
  }
  expect(checked).toBeGreaterThan(1000)
  expect(nextOpen(['a', 'b', 'c'], new Set(['b']), 'a')).toBe('c')
  expect(nextOpen(['a', 'b', 'c'], new Set(['a', 'b', 'c']), 'a')).toBeNull()
  expect(nextOpen(['a', 'b'], new Set(['b']), 'a')).toBe('a')
  const saved = [{ testSlug: 's', performedAt: 'p', createdAt: new Date(1000).toISOString(), values: { a: 1 }, attempts: [{ a: 1 }] }] as never
  const next = { testSlug: 's', performedAt: 'p', values: { a: 1 }, attempts: [{ a: 1 }] }
  expect([isRepeatSave(saved, next, 10_999), isRepeatSave(saved, next, 11_000), isRepeatSave(saved, { ...next, values: { a: 2 } }, 5000)]).toEqual([true, false, false])
})

// --- Open Food Facts, Jahreskarte, Kalender ----------------------------------------

test('D-33 Open Food Facts: kJ → kcal (4,184), je 100 g, g → mg', () => {
  const r = rng(133)
  for (let i = 0; i < 500; i++) {
    const kj = int(r, 0, 3700)
    const na = int(r, 0, 5000) / 1000
    const k = r2(r() * 3)
    const f = fromOffProduct({ code: '1', product_name: 'x', nutriments: { energy_100g: kj, sodium_100g: na, potassium_100g: String(k) } })!
    near(f.per100.kcal, Math.round(kj / 4.184), 0)
    near(f.per100.sodiumMg, na * 1000, 1e-9)
    near(f.per100.potassiumMg, k * 1000, 1e-9)
    expect(f.has).toEqual({ kcal: true, protein: false, fat: false, carbs: false, fiber: false })
    const p = int(r, 0, 90)
    const fat = int(r, 0, 90)
    const c = int(r, 0, 90)
    const g = fromOffProduct({ code: '1', product_name: 'x', nutriments: { proteins_100g: p, fat_100g: fat, carbohydrates_100g: c } })!
    near(g.per100.kcal, 4 * p + 4 * c + 9 * fat, 0)
    near(fromOffProduct({ code: '1', product_name: 'x', nutriments: { 'energy-kcal_100g': 123, energy_100g: kj } })!.per100.kcal, 123, 0)
  }
  expect(fromOffProduct({ code: '1', product_name: 'x', nutriments: { proteins_100g: 1 } })).toBeNull()
  expect(fromOffProduct({ product_name: 'x', nutriments: { energy_100g: 1 } })).toBeNull()
  expect(fromOffProduct({ code: '1', product_name: 'x', nutriments: { energy_100g: 'n/a' } })).toBeNull()
  near(rateDelay([0, 10, 20], 3, 30), 60_000 - 30, 0)
  near(rateDelay([0, 10], 3, 30), 0, 0)
  near(rateDelay([0, 10, 20], 3, 60_000), 0, 0)
})

/** performanceCard lädt SVG-Dateien, die Node nicht kennt: mit leeren Platzhaltern bündeln. */
async function loadCard(): Promise<(c: HTMLCanvasElement, content: CardContent) => void> {
  const { build } = await import('esbuild')
  const out = await build({
    entryPoints: [`${process.cwd()}/src/lib/performanceCard.ts`],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'card',
    alias: { '@': `${process.cwd()}/src` },
    plugins: [
      {
        name: 'svg',
        setup(b) {
          b.onResolve({ filter: /\.svg(\?.*)?$/ }, (a) => ({ path: a.path, namespace: 'svg' }))
          b.onLoad({ filter: /.*/, namespace: 'svg' }, () => ({ contents: 'export default \'<svg><path d="M0 0"/></svg>\'', loader: 'js' }))
        },
      },
    ],
  })
  return new Function(`${out.outputFiles[0].text};return card`)().drawPerformanceCard
}

function fakeCanvas() {
  const rects: { x: number; y: number; w: number; h: number; fill: string }[] = []
  const arcs: { x: number; y: number; r: number }[] = []
  const texts: string[] = []
  const state: Record<string, unknown> = {}
  const ctx = new Proxy(state, {
    get(t, p: string) {
      if (p in t) return t[p]
      if (p === 'measureText') return (s: string) => ({ width: s.length * 10 })
      if (p === 'createRadialGradient') return () => ({ addColorStop() {} })
      if (p === 'fillRect') return (x: number, y: number, w: number, h: number) => rects.push({ x, y, w, h, fill: String(t.fillStyle) })
      if (p === 'arc') return (x: number, y: number, r: number) => arcs.push({ x, y, r })
      if (p === 'fillText') return (s: string) => texts.push(s)
      return () => {}
    },
    set(t, p: string, v) {
      t[p] = v
      return true
    },
  })
  return { canvas: { width: 1080, height: 1350, getContext: () => ctx } as never, rects, arcs, texts }
}

test('D-34 Jahreskarte: Balkenlänge und -richtung, Radarpunkte', async () => {
  const drawPerformanceCard = await loadCard()
  const had = 'Path2D' in globalThis
  if (!had) (globalThis as Record<string, unknown>).Path2D = class {}
  const r = rng(134)
  for (let n = 0; n < 40; n++) {
    const changes = Array.from({ length: int(r, 1, 8) }, () => ({ label: 'L', change: 'c', up: r() > 0.5, percent: r() < 0.15 ? null : int(r, -300, 300) / 10, proven: r() < 0.2 ? null : r() > 0.3 }))
    const axes = Array.from({ length: int(r, 3, 7) }, () => ({ label: 'A', score: r() < 0.2 ? null : int(r, 0, 100) }))
    const content: CardContent = { title: 't', subtitle: 's', coverage: 'c', axes, changes, sentence: 'x', footer: 'f', caveat: 'v', labels: { proven: 'p', withinNoise: 'w', open: 'o', profile: 'pr', changes: 'ch' } }
    const f = fakeCanvas()
    drawPerformanceCard(f.canvas, content)
    const rows = changes.slice(0, 6)
    const max = Math.max(10, ...rows.map((x) => Math.abs(x.percent ?? 0)))
    const bars = f.rects.filter((x) => x.h === 16)
    expect(bars).toHaveLength(rows.length)
    // Balkenfeld 372…868, Nullachse 620, halbe Breite 248
    rows.forEach((row, i) => {
      const len = (Math.abs(row.percent ?? 0) / max) * 248
      near(bars[i].w, len, 1e-9)
      near(bars[i].x, row.up ? 620 : 620 - len, 1e-9)
    })
    const points = f.arcs.filter((a) => a.r === 4)
    const own = axes.flatMap((a, i) => {
      if (a.score == null) return []
      const rad = Math.max(0.04, a.score / 100) * 150
      const w = (i * 2 * Math.PI) / axes.length
      return [{ x: 1080 - 72 - 250 + rad * Math.sin(w), y: 72 + 150 + 120 - rad * Math.cos(w) }]
    })
    expect(points).toHaveLength(own.length)
    own.forEach((p, i) => {
      near(points[i].x, p.x, 1e-6)
      near(points[i].y, p.y, 1e-6)
    })
    // Kein Gesamtwert auf der Karte.
    expect(f.texts).toContain('c')
    expect(f.texts.filter((x) => /^\d+$/.test(x))).toEqual([])
  }
  if (!had) delete (globalThis as Record<string, unknown>).Path2D
})

test('D-35 Zeitzonen: Versatz, Ortszeit → Augenblick, Umstellungen', () => {
  const r = rng(135)
  for (const zone of ['Europe/Berlin', 'America/New_York'] as const) {
    for (let i = 0; i < 400; i++) {
      const t = Date.UTC(2024, 0, 1) + int(r, 0, 4 * 365 * 24 * 3600) * 1000
      const off = ownOffset(zone, t)
      expect(offsetMinutes(t, zone)).toBe(off)
      const local = new Date(t + off * 60000).toISOString()
      expect(zonedStamp(t, zone)).toBe(local.replace(/[-:]/g, '').slice(0, 15))
      const ambiguous = [t - 3_600_000, t + 3_600_000].some((u) => u + ownOffset(zone, u) * 60000 === t + off * 60000)
      if (!ambiguous) expect(zonedInstant(local.slice(0, 10), local.slice(11, 16), zone)).toBe(Math.floor(t / 60000) * 60000)
    }
    const found = transitions(zone, Date.UTC(2026, 0, 1), Date.UTC(2027, 0, 1))
    const expected = zone === 'Europe/Berlin' ? [Date.UTC(2026, 2, 29, 1), Date.UTC(2026, 9, 25, 1)] : [Date.UTC(2026, 2, 8, 7), Date.UTC(2026, 10, 1, 6)]
    expect(found.map((x) => x.at)).toEqual(expected)
  }
  // nicht vorhandene und doppelte Stunde (RFC 5545 §3.3.5: Versatz vor der Umstellung / erstes Auftreten)
  expect(zonedInstant('2026-03-29', '02:30', 'Europe/Berlin')).toBe(Date.UTC(2026, 2, 29, 1, 30))
  expect(zonedInstant('2026-10-25', '02:30', 'Europe/Berlin')).toBe(Date.UTC(2026, 9, 25, 0, 30))
  const v = vtimezone('Europe/Berlin', 2026, 2026).join('|')
  expect(v).toContain('BEGIN:DAYLIGHT|DTSTART:20260329T020000|TZOFFSETFROM:+0100|TZOFFSETTO:+0200')
  expect(v).toContain('BEGIN:STANDARD|DTSTART:20261025T030000|TZOFFSETFROM:+0200|TZOFFSETTO:+0100')
})

test('D-36 Kalenderdatei: Ganztag, Dauer über die Umstellung, Erinnerung, Zeilenlänge', () => {
  const r = rng(136)
  for (let i = 0; i < 200; i++) {
    const day = add('2026-01-01', int(r, 0, 700))
    const ics = buildIcs([{ slug: 'plank_hold', dueOn: day, lastPerformedAt: '2026-01-01T00:00:00Z', intervalDays: 42, overdueDays: 0 }], 'de', new Date('2026-04-15T01:02:03.456Z'))
    expect(ics).toContain(`DTSTART;VALUE=DATE:${day.replace(/-/g, '')}\r\n`)
    expect(ics).toContain(`DTEND;VALUE=DATE:${add(day, 1).replace(/-/g, '')}\r\n`)
    expect(ics).toContain('DTSTAMP:20260415T010203Z')
    expect(ics).toContain('TRIGGER:-P3D')
  }
  const long = 'Ä€🏃;,\\ '.repeat(60)
  const ev = buildPlanIcs([{ uid: 'u', date: '2026-03-28', title: long, description: 'a\nb', time: '23:30', durationMin: 240, alarm: { minutesBefore: 30, dayAt: '07:00' } }, { uid: 'v', date: '2026-12-31', title: 't', description: 'd', alarm: { minutesBefore: 30, dayAt: '07:05' } }], new Date(), 'Europe/Berlin')
  for (const line of ev.split('\r\n')) expect(Buffer.byteLength(line, 'utf8')).toBeLessThanOrEqual(75)
  const flat = ev.replace(/\r\n /g, '')
  expect(flat).toContain(`SUMMARY:${'Ä€🏃\\;\\,\\\\ '.repeat(60)}`)
  // 23:30 MEZ + 240 min über die Sommerzeit: Ende 04:30 MESZ
  expect(flat).toContain('DTSTART;TZID=Europe/Berlin:20260328T233000')
  expect(flat).toContain('DTEND;TZID=Europe/Berlin:20260329T043000')
  expect(flat).toContain('TRIGGER;RELATED=START:-PT30M')
  expect(flat).toContain('DTEND;VALUE=DATE:20270101')
  expect(flat).toContain('TRIGGER;RELATED=START:PT7H5M')
})

// --- Videoanalyse: Geometrie mit künstlichen Punkten ---------------------------------

test('D-37 Winkel in Ebene und Raum gegen Drehwinkel', () => {
  const r = rng(137)
  const DEG = Math.PI / 180
  for (let i = 0; i < 2000; i++) {
    const a = r() * 360 - 180
    const d = r() * 358 - 179
    const u = { x: Math.cos(a * DEG) * (1 + r()), y: Math.sin(a * DEG) * (1 + r() * 0) }
    const len = Math.hypot(u.x, u.y)
    const ua = Math.atan2(u.y, u.x) / DEG
    const k = 0.1 + r() * 5
    const v = { x: k * len * Math.cos((ua + d) * DEG), y: k * len * Math.sin((ua + d) * DEG) }
    near(angleBetween2(u, v), Math.abs(d), 1e-5)
    near(signedAngle2(u, v), d, 1e-7)
    near(lineAngle2(u, v), Math.min(Math.abs(d), 180 - Math.abs(d)), 1e-5)
    const o = { x: r(), y: r() }
    near(jointAngle2({ x: o.x + u.x, y: o.y + u.y }, o, { x: o.x + v.x, y: o.y + v.y }), Math.abs(d), 1e-5)
    near(inclinationFromVertical2({ x: Math.sin(d * DEG), y: -Math.cos(d * DEG) }), Math.abs(d), 1e-5)
    // Raum: zwei Vektoren mit bekanntem Winkel in einer gekippten Ebene, plus beliebiger Anteil entlang der Normale
    const tilt = r() * Math.PI
    const e1 = { x: 1, y: 0, z: 0 }
    const e2 = { x: 0, y: Math.cos(tilt), z: Math.sin(tilt) }
    const n = { x: 0, y: -Math.sin(tilt), z: Math.cos(tilt) }
    const mk = (ang: number, h: number) => ({ x: e1.x * Math.cos(ang * DEG) + e2.x * Math.sin(ang * DEG) + n.x * h, y: e1.y * Math.cos(ang * DEG) + e2.y * Math.sin(ang * DEG) + n.y * h, z: e1.z * Math.cos(ang * DEG) + e2.z * Math.sin(ang * DEG) + n.z * h })
    near(angleBetween3(mk(a, 0), mk(a + d, 0)), Math.abs(d), 1e-5)
    near(planeJointAngle3(mk(a, r()), { x: 0, y: 0, z: 0 }, mk(a + d, r() - 0.5), n), Math.abs(d), 1e-5)
    const p = projectOnPlane3(mk(a, 3), n)!
    near(p.x * n.x + p.y * n.y + p.z * n.z, 0, 1e-12)
  }
  expect(angleBetween2({ x: 0, y: 0 }, { x: 1, y: 0 })).toBeNull()
  expect(projectOnPlane3({ x: 1, y: 1, z: 1 }, { x: 0, y: 0, z: 0 })).toBeNull()
})

test('D-38 Quantile (Hyndman & Fan Typ 7), MAD, Mittel, quadratisches Mittel', () => {
  const r = rng(138)
  for (let n = 1; n <= 300; n++) {
    const xs = Array.from({ length: int(r, 1, 30) }, () => int(r, -100, 100) / 4)
    const s = [...xs].sort((a, b) => a - b)
    const q = r()
    const h = (s.length - 1) * q + 1
    const k = Math.floor(h)
    near(quantile(xs, q), k >= s.length ? s[s.length - 1] : s[k - 1] + (h - k) * (s[k] - s[k - 1]), 1e-9)
    near(median(xs), med(xs), 1e-12)
    near(mad(xs), med(xs.map((x) => Math.abs(x - med(xs)))), 1e-12)
    near(mean(xs), avg(xs))
    near(rms(xs), Math.sqrt(sum(xs.map((x) => x * x)) / xs.length))
  }
  for (const f of [quantile([], 0.5), median([]), mad([]), mean([]), rms([])]) expect(Number.isNaN(f)).toBe(true)
})

/** Kleinste Quadrate über orthogonale Polynome (Gram-Schmidt): Wert bei 0. */
function lsq0(x: number[], y: number[], order: number): number {
  const basis: { v: number[]; at0: number }[] = []
  let value = 0
  for (let d = 0; d <= order; d++) {
    let v = x.map((t) => t ** d)
    let at0 = d === 0 ? 1 : 0
    for (const b of basis) {
      const c = sum(v.map((e, i) => e * b.v[i])) / sum(b.v.map((e) => e * e))
      v = v.map((e, i) => e - c * b.v[i])
      at0 -= c * b.at0
    }
    basis.push({ v, at0 })
    value += (sum(y.map((e, i) => e * v[i])) / sum(v.map((e) => e * e))) * at0
  }
  return value
}

test('D-39 lokales Polynom, Lückenfüllen, Ausreisser', () => {
  const r = rng(139)
  for (let n = 0; n < 60; n++) {
    const N = int(r, 12, 40)
    let now = 0
    const t = Array.from({ length: N }, () => (now += 0.02 + r() * 0.03))
    const y = t.map((x) => (r() < 0.1 ? null : Math.sin(3 * x) + r() * 0.2))
    const half = 0.12
    const out = localPolynomial(t, y, half, 2)
    t.forEach((ti, i) => {
      const idx = t.map((_, j) => j).filter((j) => y[j] != null && Math.abs(t[j] - ti) <= half)
      if (idx.length < 4) return expect(out[i]).toBeNull()
      const dt = idx.map((j) => t[j] - ti)
      const two = dt.some((d) => d < 0) && dt.some((d) => d > 0)
      near(out[i], lsq0(dt, idx.map((j) => y[j] as number), two ? 2 : 1), 1e-7)
    })
    const filled = fillGaps(t, y, 0.1)
    t.forEach((ti, i) => {
      if (y[i] != null) return expect(filled[i]).toBe(y[i])
      let a = i - 1
      while (a >= 0 && y[a] == null) a--
      let b = i + 1
      while (b < N && y[b] == null) b++
      if (a < 0 || b >= N || t[b] - t[a] > 0.1) return expect(filled[i]).toBeNull()
      near(filled[i], (y[a] as number) + (((y[b] as number) - (y[a] as number)) * (ti - t[a])) / (t[b] - t[a]), 1e-12)
    })
  }
  // eine Gerade und eine Parabel bleiben unverändert; ein Sprung weit ausserhalb fällt heraus
  const t = Array.from({ length: 41 }, (_, i) => i / 30)
  const quad = t.map((x) => 2 + 3 * x - x * x)
  for (const [i, v] of smoothSeries(t, quad, { halfWidthS: 0.12, k: 3.5, order: 2, hampel: false }).entries()) if (i > 3 && i < 37) near(v, quad[i], 1e-9)
  const spiky: (number | null)[] = t.map((x) => x)
  spiky[20] = 50
  const clean = hampel(t, spiky, 0.12, 3.5)
  expect(clean[20]).toBeNull()
  expect(clean.filter((v) => v == null)).toHaveLength(1)
  expect(hampel([0, 1, 2, 3], [1, 2, 99, 4], 5)).toEqual([1, 2, 99, 4])
})

/** Φ⁻¹ über Simpson-Integration und Bisektion. */
function phiInv(p: number): number {
  const phi = (z: number) => {
    const n = 2000
    const f = (x: number) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI)
    let s = f(0) + f(z)
    for (let i = 1; i < n; i++) s += f((z * i) / n) * (i % 2 ? 4 : 2)
    return 0.5 + (s * z) / n / 3
  }
  let lo = -8
  let hi = 8
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2
    if (phi(m) < p) lo = m
    else hi = m
  }
  return lo
}

test('D-40 Rauschen, Glättung (Savitzky–Golay), Maximumschwelle, Blickwinkel', () => {
  // Savitzky-Golay-Gewichte selbst hergeleitet: quadratischer Ausgleich über −2…2, Wert in der Mitte
  const x = [-2, -1, 0, 1, 2]
  const w = x.map((_, k) => lsq0(x, x.map((_, i) => (i === k ? 1 : 0)), 2))
  const r = rng(140)
  for (let n = 0; n < 100; n++) {
    const y = Array.from({ length: int(r, 6, 40) }, () => r() * 100)
    const out = smoothValues(y)
    y.forEach((_, i) => {
      if (i >= 2 && i + 2 < y.length) near(out[i], sum(w.map((c, k) => c * y[i - 2 + k])), 1e-9)
      else near(out[i], avg(y.slice(Math.max(0, i - 1), i + 2)), 1e-9)
    })
    const s = { t: y.map((_, i) => i / 30), y }
    const d2 = y.slice(2).map((_, i) => y[i] - 2 * y[i + 1] + y[i + 2])
    if (d2.length >= 5) near(noiseSd(s), (1.4826 * med(d2.map((v) => Math.abs(v - med(d2))))) / Math.sqrt(6), 1e-9)
    else expect(noiseSd(s)).toBeNull()
  }
  // unabhängiger Nachweis: der Schätzer trifft die Standardabweichung eines bekannten Rauschens
  const gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r())
  const N = 40000
  const noisy = Array.from({ length: N }, (_, i) => 0.01 * i + 2 * gauss())
  near(noiseSd({ t: noisy.map((_, i) => i), y: noisy }), 2, 0.06)
  for (const m of [1, 2, 3, 5, 10, 50, 300]) near(maxQuantile95(m), phiInv(0.95 ** (1 / m)), 2e-6, `m=${m}`)
  near(maxQuantile95(0), phiInv(0.95), 2e-6)
  for (let i = 0; i <= 100; i++) {
    const q = i / 100
    near(yawFromSide(q * 0.6, null), (Math.asin(q) * 180) / Math.PI, 1e-6)
    near(yawFromSide(q * 0.5, 0.5), (Math.asin(q) * 180) / Math.PI, 1e-6)
    near(yawFromFront(q * 1.06, null), (Math.acos(q) * 180) / Math.PI, 1e-6)
    if (i < 89) near(stretchOf(i), 1 / Math.cos((i * Math.PI) / 180), 1e-9)
  }
  expect([yawFromSide(null, null), yawFromFront(null, null), stretchOf(89)]).toEqual([90, 90, Infinity])
  expect(coverage({ t: [0, 1, 2, 3], y: [1, null, 2, 3] })).toBe(0.75)
  expect(coverage({ t: [], y: [] })).toBe(0)
  near(frameInterval([0, 0.1, 0.2, 0.2, 0.5]), 0.1, 1e-12)
})

test('D-41 Scheitelwert einer störungsfreien Kurve', () => {
  const r = rng(141)
  for (let n = 0; n < 100; n++) {
    const N = int(r, 12, 40)
    const peak = int(r, 4, N - 5)
    const top = int(r, 10, 150)
    const a = 0.1 + r()
    const t = Array.from({ length: N }, (_, i) => i / 30)
    const y = t.map((_, i) => top - a * (i - peak) ** 2)
    const e = extremeOf({ t, y }, 'max')!
    near(e.value, top, 1e-6)
    near(e.t, peak / 30, 1e-12)
    near(e.sigma, 0, 1e-9)
    near(e.uRate, a / 2, 1e-6) // zweite Differenz 2a, geteilt durch 4
    near(extremeOf({ t, y: y.map((v) => -v) }, 'min')!.value, -top, 1e-6)
    near(valueAt({ t, y }, peak / 30 + 0.001)!.value, top, 1e-6)
  }
  expect(extremeOf({ t: [0, 1, 2], y: [1, 2, 3] }, 'max')).toBeNull()
})

function calFrame(t: number, o: { thigh: number; knee: number; shankTilt: number; trunk: number; v: number }) {
  const DEG = Math.PI / 180
  const ankle = { x: 0.5, y: 0.9, v: o.v }
  const knee = { x: ankle.x + 0.2 * Math.sin(o.shankTilt * DEG), y: ankle.y - 0.2 * Math.cos(o.shankTilt * DEG), v: o.v }
  const dir = o.shankTilt - o.knee
  const hip = { x: knee.x + o.thigh * Math.sin(dir * DEG), y: knee.y - o.thigh * Math.cos(dir * DEG), v: o.v }
  const shoulder = { x: hip.x, y: hip.y - o.trunk, v: o.v }
  const elbow = { x: shoulder.x, y: shoulder.y + 0.15, v: o.v }
  const wrist = { x: elbow.x, y: elbow.y + 0.12, v: o.v }
  const both = <T,>(p: T): [T, T] => [p, { ...p }]
  return {
    s: { t, ratio: 0.1, view: 'side' as const, trunk: o.trunk, p: { nose: both(shoulder), shoulder: both(shoulder), elbow: both(elbow), wrist: both(wrist), hip: both(hip), knee: both(knee), ankle: both(ankle), heel: both(ankle), footIndex: both(ankle) } },
    inFrame: true,
  }
}

test('D-42 Einmessung: Abschnittslängen, Ruhewinkel, Güte, Grenzen', () => {
  const r = rng(142)
  for (let n = 0; n < 40; n++) {
    const o = { thigh: 0.18 + r() * 0.05, knee: int(r, 1, 30), shankTilt: int(r, 0, 20), trunk: 0.2 + r() * 0.1, v: 0.6 + r() * 0.4 }
    const count = int(r, 46, 90) // mindestens 1,5 s bei 30 Bildern/s
    const state = { frames: Array.from({ length: count }, (_, i) => calFrame(i / 30, o)) }
    const s = summarizeCalibration(state as never)
    const used = state.frames.filter((f) => f.s.t >= (count - 1) / 30 - 3).length
    near(s.frames, used, 0)
    near(s.durationS, (used - 1) / 30, 1e-9)
    near(s.distance, o.trunk, 1e-9)
    near(s.spread, 0, 1e-9)
    near(s.visibility, o.v, 1e-12)
    expect(s.view).toBe('side')
    const r3 = (v: number) => Math.round(v * 1000) / 1000
    near(s.segments.thigh, r3(o.thigh / o.trunk), 1e-9)
    near(s.segments.shank, r3(0.2 / o.trunk), 1e-9)
    near(s.segments.upperArm, r3(0.15 / o.trunk), 1e-9)
    near(s.segments.forearm, r3(0.12 / o.trunk), 1e-9)
    near(s.neutral.kneeFlex, r1(o.knee), 0.051)
    near(s.neutral.shankIncl, r1(o.shankTilt), 0.051)
    near(s.neutral.elbowFlex, 0, 1e-6)
    near(s.neutral.trunkIncl, 0, 1e-6)
    const c = calibrate(s, null, { id: 'i', createdAt: 'c' })
    expect(c.issues).toEqual([])
    const vis = Math.max(0.05, (o.v - 0.5) / 0.5)
    near(c.record!.quality, r2(vis * 1 * Math.min(1, used / 60)), 1e-9)
    near(c.record!.distance, r3(o.trunk), 1e-9)
  }
  const base = { frames: 20, durationS: 1.5, view: 'side', distance: 0.12, inFrame: 0.8, visibility: 0.5, spread: 0.08 }
  expect(calibrationIssues(base as never)).toEqual([])
  expect(calibrationIssues({ ...base, frames: 19, distance: 0.11, visibility: 0.49, spread: 0.081 } as never)).toEqual(['fewFrames', 'tooFar', 'lowVisibility', 'notStill'])
  expect(calibrationIssues({ ...base, distance: 0.46, view: 'oblique' } as never)).toEqual(['wrongView', 'tooClose'])
})

/** Künstlicher Läufer von vorn: Fuss 35 % der Schrittzeit in der Luft, Becken kippt mit ±amp Grad. */
function frontal(strideS: number, amp: number, fps: number, seconds: number) {
  const t = Array.from({ length: Math.round(fps * seconds) }, (_, i) => i / fps)
  const lift = (x: number) => {
    const ph = ((x / strideS) % 1 + 1) % 1
    return ph < 0.35 ? 80 * Math.sin((Math.PI * ph) / 0.35) : 0
  }
  const frames = t.map((x) => {
    const pts = Array.from({ length: 33 }, () => ({ x: 500, y: 100, v: 1 }))
    const dy = 50 * Math.tan((amp * Math.sin((2 * Math.PI * x) / strideS) * Math.PI) / 180)
    pts[23] = { x: 475, y: 500 - dy / 1, v: 1 }
    pts[24] = { x: 525, y: 500, v: 1 }
    pts[25] = { x: 475, y: 700, v: 1 }
    pts[26] = { x: 525, y: 700, v: 1 }
    pts[27] = { x: 475, y: 900 - lift(x), v: 1 }
    pts[28] = { x: 525, y: 900 - lift(x + strideS / 2), v: 1 }
    return pts
  })
  return { t, frames }
}

test('D-43 Frontalansicht: Schrittfrequenz, Beckenbewegung, Hüftbreite', () => {
  for (const [strideS, amp] of [[0.7, 3], [0.75, 5], [0.66, 8], [0.8, 2]]) {
    const { t, frames } = frontal(strideS, amp, 60, 12)
    const a = analyzeFrontal(t, frames)
    expect(a.ok, `${strideS}`).toBe(true)
    if (!a.ok) return
    near(a.cadence.value, 120 / strideS, 0.3, 'Schrittfrequenz')
    near(a.stepTime, strideS / 2, 0.005)
    near(a.frameRate, 60, 1e-6)
    near(a.duration, t[t.length - 1], 1e-9)
    // peak-to-peak der Beckenneigung = 2 · amp; 50 px Hüftabstand
    near(a.pelvicRange.value, 2 * amp, 0.05 * amp, 'Beckenbewegung')
    near(a.hipWidthPx, med(frames.map((f) => Math.hypot(f[23].x - f[24].x, f[23].y - f[24].y))), 1e-9)
    near(a.legLengthPx, med(frames.flatMap((f) => [[23, 25, 27], [24, 26, 28]].map(([h, k, an]) => Math.hypot(f[k].x - f[h].x, f[k].y - f[h].y) + Math.hypot(f[an].x - f[k].x, f[an].y - f[k].y)))), 1e-9)
  }
  expect(analyzeFrontal([0, 1], [[], []] as never)).toEqual({ ok: false, reason: 'too_few_frames' })
})

test('D-44 Kameraansicht und Beinfrequenz', () => {
  const make = (hipHalf: number, shHalf: number, travel: number, grow: number, face = true) =>
    Array.from({ length: 100 }, (_, i) => {
      const k = 1 + (grow * i) / 99
      const x = 100 + (travel * i) / 99
      const pts = Array.from({ length: 33 }, () => ({ x, y: 100, v: face ? 1 : 0 }))
      const set = (j: number, px: number, py: number) => (pts[j] = { x: px, y: py, v: 1 })
      set(11, x + shHalf * k, 300)
      set(12, x - shHalf * k, 300)
      set(23, x + hipHalf * k, 300 + 200 * k)
      set(24, x - hipHalf * k, 300 + 200 * k)
      set(25, x, 300 + 400 * k)
      set(26, x, 300 + 400 * k)
      set(27, x, 300 + 600 * k)
      set(28, x, 300 + 600 * k)
      return pts
    })
  const side = gaitView(make(10, 12, 900, 0))
  expect([side.view, side.motion]).toEqual(['side', 'crosses'])
  near(side.hipRatio, 20 / 200, 1e-9)
  near(side.shoulderRatio, 24 / 200, 1e-9)
  // Erstes gegen letztes Zehntel: Median-Lagen 4,5/99 und 94,5/99 des Weges, Beinlänge aus den Punkten
  const legs = Math.hypot(10, 200) + 200
  near(side.travelLegs, ((900 * 90) / 99) / legs, 1e-6)
  near(side.scaleChange, 0, 1e-9)
  const front = gaitView(make(40, 70, 0, 0.4))
  expect([front.view, front.motion]).toEqual(['front', 'approaches'])
  near(front.scaleChange, (1 + (0.4 * 94.5) / 99) / (1 + (0.4 * 4.5) / 99) - 1, 1e-9)
  expect(gaitView(make(40, 70, 0, 0, false)).view).toBe('back')
  expect(gaitView(make(35, 40, 0, 0)).view).toBe('oblique')
  expect(gaitView([]).view).toBe('unknown')
  for (const f of [0.8, 1.2, 1.45, 2.5]) {
    const t = Array.from({ length: 600 }, (_, i) => i / 60)
    const frames = t.map((x) => {
      const pts = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 1 }))
      pts[27] = { x: 0, y: 50 * Math.sin(2 * Math.PI * f * x), v: 1 }
      pts[28] = { x: 0, y: -50 * Math.sin(2 * Math.PI * f * x), v: 1 }
      return pts
    })
    near(legFrequencyHz(t, frames), f, f * 0.01)
  }
})

// --- Bewegungsprotokoll -------------------------------------------------------------

const rep = (i: number, rom: number, o: Record<string, unknown> = {}) => ({ index: i, startT: i * 3, endT: i * 3 + 2, phase1S: 1, upS: 1, eccentricS: 1, concentricS: 1, romDeg: rom, topDeg: 170, bottomDeg: 80, angles: {}, features: {}, assessment: null, speed: 100 + i, timed: true, ...o })
const summaryOf = (roms: number[]) => ({ ruleId: 'x', unit: 'deg', reps: roms.map((v, i) => rep(i, v)), model: null, quality: { fps: 30, noiseDeg: 1 }, rejected: {}, unassessable: {} })
const extras = { id: 'i', at: 'a', model: null, loss: null, adjust: 0, setup: false }

test('D-45 Satz verdichten: Mittel, SD, Streuung in Prozent, Spannweiten', () => {
  const r = rng(145)
  for (let n = 0; n < 200; n++) {
    const roms = Array.from({ length: int(r, 1, 45) }, () => int(r, 600, 1400) / 10)
    const m = fromCounterSummary(summaryOf(roms) as never, extras)
    near(m.n, roms.length, 0)
    near(m.rom!.mean, r1(avg(roms)), 1e-9)
    if (roms.length >= 2) near(m.rom!.sd, r1(sdev(roms)), 1e-9)
    else expect(m.rom!.sd).toBeNull()
    near(m.rom!.min, Math.min(...roms), 1e-9)
    near(m.rom!.max, Math.max(...roms), 1e-9)
    if (roms.length >= 3) near(m.cv.rom, r1((sdev(roms) / avg(roms)) * 100), 1e-9)
    else expect(m.cv.rom).toBeNull()
    near(m.dur!.mean, 2, 1e-9)
    const k = Math.floor(roms.length / 2)
    if (k >= 3) near(m.romCh!.d, r1(avg(roms.slice(-k)) - avg(roms.slice(0, k))), 1e-9)
    else expect(m.romCh).toBeNull()
    expect(m.reps.length).toBe(Math.min(30, roms.length))
    if (roms.length >= 2) expect([m.fast, m.slow]).toEqual([roms.length - 1, 0])
  }
  const feat = condenseFeatures([{ features: [{ id: 'f', unit: 'deg', side: 'L', value: 1, u: -2, quality: 2 }] }, { features: [{ id: 'f', unit: 'deg', side: 'L', value: 4, u: 4, quality: 0.5 }, { id: 'g', unit: 'deg', value: NaN, u: 1, quality: 1 }] }] as never)
  expect(feat).toEqual([{ id: 'f', unit: 'deg', side: 'L', n: 2, m: 2.5, sd: Math.round(sdev([1, 4]) * 1000) / 1000, u: 3, q: 0.75 }])
})

test('D-46 Band «± x» bei 2 bis 3 Wiederholungen ist zu eng (M-D05)', () => {
  const roms = [80, 84, 88]
  const m = fromCounterSummary(summaryOf(roms) as never, extras)
  const got = metricOf(m, 'rom')!
  // 95-%-Bereich eines Mittels: t(n−1) · s / √n
  near(got.band, (tQ(2) * sdev(roms)) / Math.sqrt(3), 0.05, 'M-D05 Band')
})

test('D-47 Änderung des Bewegungsumfangs: Urteil bei 3 gegen 3 Wiederholungen (M-D06)', () => {
  const m = fromCounterSummary(summaryOf([80, 82, 84, 84, 86, 88]) as never, extras)
  near(m.romCh!.d, 4, 1e-9)
  // Welch: t(4) · √(2²/3 + 2²/3) = 2,776 · 1,633 = 4,53 > 4
  near(m.romCh!.band, r1(tQ(4) * Math.sqrt(8 / 3)), 0.05, 'M-D06 Band')
  expect(m.romCh!.beyond).toBe(false)
})

const sideFeat = (side: 'L' | 'R', m: number, sd: number, n: number) => ({ id: 'f', unit: 'deg', side, n, m, sd, u: 0.1, q: 1 })
const sides = () => sideDifferences([sideFeat('L', 11, Math.SQRT2, 2), sideFeat('R', 15, Math.SQRT2, 2)] as never)

test('D-48 Seitenunterschied: Differenz und Vorzeichen', () => {
  near(sides()[0].d, 4, 1e-9)
  near(sides()[0].l, 11, 0)
  expect(sideDifferences([sideFeat('L', 1, 1, 2)] as never)).toEqual([])
  near(sideDifferences([{ ...sideFeat('L', 1, 0, 1), sd: null, u: 0.4 }, { ...sideFeat('R', 2, 0, 1), sd: null, u: 0.3 }] as never)[0].u, 0.7, 1e-9)
})

test('D-49 Seitenunterschied bei je 2 Wiederholungen (M-D07)', () => {
  // Welch df = 2: 4,303 · √(1 + 1) = 6,09 > 4
  expect(tQ(2) * Math.sqrt(2)).toBeGreaterThan(4)
  expect(sides()[0].beyond).toBe(false)
})

const motion = (i: number, value: number, o: Record<string, unknown> = {}) => ({ id: `m${i}`, rule: 'x', unit: 'deg', algo: '1.3.0', model: null, qual: null, n: 5, nt: 5, rom: { mean: value, sd: 2 }, dur: null, vel: null, cv: { dur: null, rom: null }, reps: [], at: `2026-01-${String(i + 1).padStart(2, '0')}`, ...o })
const point = (i: number, value: number) => ({ motion: motion(i, value), day: `2026-01-${String(i + 1).padStart(2, '0')}`, workoutId: 'w', exerciseKey: 'e', name: '', weightKg: 100, reps: 5, kind: undefined })

test('D-50 Verlauf und Phasenvergleich gegen die eigene Streuung', () => {
  const r = rng(150)
  const scatter = (v: number[]) => ({ s: Math.sqrt(sum(v.slice(1).map((x, i) => (x - v[i]) ** 2)) / (2 * (v.length - 1))), df: (2 * (v.length - 1) ** 2) / (3 * v.length - 4) })
  for (let n = 0; n < 120; n++) {
    const values = Array.from({ length: int(r, 6, 14) }, () => int(r, 800, 1200) / 10)
    const points = values.map((v, i) => point(i, v))
    const key = 'x|deg|1.3.0|-|-'
    const trend = motionTrend(points as never, key, 'rom')
    near(trend.n, values.length, 0)
    near(trend.changePct, r1(((values.at(-1)! - values.at(-2)!) / values.at(-2)!) * 100), 1e-9)
    const s = scatter(values.slice(0, -1))
    const limit = tQ(s.df) * s.s * Math.SQRT2
    const diff = Math.abs(values.at(-1)! - values.at(-2)!)
    if (Math.abs(diff - limit) > 0.02 * limit) expect(trend.direction).toBe(diff <= limit ? 'within_noise' : values.at(-1)! > values.at(-2)! ? 'higher' : 'lower')
    const cut = int(r, 4, values.length - 2)
    const day = (i: number) => points[i].day
    const cmp = comparePhases(points as never, key, 'rom', { from: day(0), to: day(cut - 1) }, { from: day(cut), to: day(values.length - 1) })
    const A = values.slice(0, cut)
    const B = values.slice(cut)
    near(cmp.a.mean, r2(avg(A)), 1e-9)
    near(cmp.b.mean, r2(avg(B)), 1e-9)
    near(cmp.changePct, r1(((avg(B) - avg(A)) / avg(A)) * 100), 1e-9)
    const sa = scatter(A)
    const lim = tApp(sa.df) * sa.s * Math.sqrt(1 / B.length + 1 / A.length)
    near(cmp.detectablePct, r1((lim / avg(A)) * 100), 0.11)
    near(cmp.typicalErrorPct, r2((sa.s / avg(A)) * 100), 1e-9)
  }
  expect(motionTrend([], 'k', 'rom')).toMatchObject({ n: 0, latest: null, direction: 'unknown_error' })
})

test('D-51 Speichergrenzen und Zählungen', () => {
  const set = (i: number) => ({ motion: { id: `m${i}`, at: `2026-01-01T00:${String(i).padStart(2, '0')}`, reps: [{ i }] } })
  const workouts = [{ day: '2026-01-01', exercises: [{ sets: Array.from({ length: 25 }, (_, i) => set(i)) }] }]
  const out = compactWorkoutsMotion(workouts as never)
  const detailed = (out[0].exercises[0].sets as { motion: { reps: unknown[] } }[]).map((s) => s.motion.reps.length > 0)
  expect(detailed.filter(Boolean)).toHaveLength(20)
  expect(detailed.slice(0, 5)).toEqual([false, false, false, false, false])
  const small = compactWorkoutsMotion(workouts as never, { budget: 300 })
  const chars = sum((small[0].exercises[0].sets as { motion?: unknown }[]).map((s) => (s.motion ? JSON.stringify(s.motion).length : 0)))
  expect(chars).toBeLessThanOrEqual(300)
  expect(chars).toBeGreaterThan(150)
  const entries = Array.from({ length: 200 }, (_, i) => ({ id: `e${i}`, measuredAt: String(1000 + i) }))
  const kept = keepMotionEntries(entries as never, { id: 'neu', measuredAt: '5000' } as never)
  expect([kept.length, kept[0].id, kept.some((e) => e.id === 'e0')]).toEqual([200, 'neu', false])
  let cal: never[] = []
  for (let i = 0; i < 6; i++) cal = keepCalibrations(cal, { id: `c${i}`, view: 'side', createdAt: `2026-01-0${i + 1}` } as never) as never[]
  expect((cal as { id: string }[]).map((c) => c.id)).toEqual(['c5', 'c4', 'c3'])
})

test('D-52 Hantelbahn- und Gangwerte: Rundung und Klemmen beim Speichern', () => {
  const e = withBarPathDetail(
    { barPath: {} } as never,
    { reps: [{ index: 1, relativePct: 87.66, meanVelocity: 0.456, eccentricS: 1.234, bottomPauseS: 99, concentricS: 0.806, repDurationS: 2.345, velocityDip: { relPos: 0.333, dropPct: 120 }, lateralRelPct: 3.04 }, { index: 2, velocityOk: false, meanVelocity: 1, relativePct: 1 }] } as never,
    { loadKg: 100.06, stage: 9, withAbsolute: true },
  )
  const d = e.barPath.repDetail!
  expect([d[0].rel, d[0].mv, d[0].ecc, d[0].pause, d[0].con, d[0].lat, d[0].dip]).toEqual([87.7, 0.46, 1.23, 60, 0.81, 3, { pos: 0.33, drop: 100 }])
  expect([d[1].rel, d[1].mv]).toEqual([null, null])
  expect([e.barPath.loadKg, e.barPath.stage]).toEqual([100.1, 6])
  const g = withGaitProfile(
    { gait: {} } as never,
    { view: 'side', fps: 59.94, sides: { afterMs: { L: 340.04, R: 350 }, asymPct: -2.86, bandPct: -1, beyondError: true }, sections: [], metrics: { a: { shown: true, value: 171.456, band: 1.234, n: 40.4, unit: 'spm' }, b: { shown: true, value: 3.456, band: null, unit: 'deg' }, c: { shown: false, reason: 'view', unit: 'deg' } } } as never,
    null,
  )
  const pro = g.gait.pro!
  expect(pro.metrics).toEqual([{ id: 'a', unit: 'spm', value: 171.5, band: 1.23, n: 40, reason: null }, { id: 'b', unit: 'deg', value: null, band: null, n: null, reason: 'no_band' }, { id: 'c', unit: 'deg', value: null, band: null, n: null, reason: 'view' }])
  expect([pro.fps, pro.sides]).toEqual([59.9, { lMs: 340, rMs: 350, asymPct: -2.9, bandPct: 0, beyond: true }])
})
