import { expect, test } from '@playwright/test'
import {
  addCycle,
  cycleSummary,
  facingsSeen,
  linkRun,
  MAX_CYCLES,
  newProtocol,
  nextOpenStep,
  normalizeProtocol,
  PROTOCOL_STEPS,
  protocolProgress,
  repsSummary,
  setNote,
  setVerdict,
  type CycleRecord,
  type RunLink,
} from '../src/domain/deviceProtocol'
import { benchEntries, buildExport, PROTOCOL_CSV_COLUMNS, protocolToCsv } from '../src/lib/camera/deviceCheck'
import { clearProtocol, loadProtocol, PROTOCOL_KEY, saveProtocol } from '../src/lib/camera/deviceCheckStore'
import { energyCapabilities, energyProbe, heapMb, type EnergyRecord } from '../src/lib/camera/energy'
import type { BenchResult } from '../src/lib/camera/adaptive'

/**
 * R12.19d Geführter Testablauf am Echtgerät (Pixel 10 Pro XL) — rein, ohne
 * Browser (`KYDON_NO_SERVER=1`). Die Oberfläche mit künstlicher Kamera prüft
 * `pixelProtocolCamera.spec.ts`.
 */

const T0 = '2026-12-20T10:00:00.000Z'
const T1 = '2026-12-20T10:05:00.000Z'

const link = (over: Partial<RunLink> = {}): RunLink => ({
  runId: 'run-1',
  at: T0,
  ruleId: 'back_squat',
  status: 'completed',
  facing: 'user',
  autoReps: 9,
  referenceReps: 10,
  countError: -1,
  inferenceFps: 28.5,
  poseShare: 0.97,
  trackingLosses: 0,
  lostS: 0,
  model: 'lite',
  delegate: 'GPU',
  ...over,
})

const cycle = (over: Partial<Omit<CycleRecord, 'n'>> = {}): Omit<CycleRecord, 'n'> => ({ at: T0, cameraLive: true, modelLoaded: true, stage: 'setup', loadMs: 300, heapMb: null, error: null, ...over })

test.describe('Geführter Ablauf (rein)', () => {
  test('vierzehn Schritte in der Reihenfolge des Auftrags', () => {
    expect(PROTOCOL_STEPS.map((s) => s.no)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14])
    expect(PROTOCOL_STEPS.filter((s) => s.kind === 'reps').map((s) => s.ruleId)).toEqual(['back_squat', 'push_up', 'biceps_curl', 'lunge', 'shoulder_press'])
    expect(PROTOCOL_STEPS.find((s) => s.id === 'open_close')!.minCycles).toBe(20)
    const p = newProtocol('ablauf-1', T0)
    expect(p.device).toBe('Google Pixel 10 Pro XL')
    expect(Object.keys(p.steps)).toHaveLength(14)
    expect(protocolProgress(p)).toEqual({ total: 14, touched: 0, passed: 0, defect: 0, notTested: 14 })
    expect(nextOpenStep(p)).toBe('camera_basic')
  })

  test('Urteil, Notiz, Fortschritt und nächster offener Schritt', () => {
    let p = newProtocol('ablauf-1', T0)
    p = setVerdict(p, 'camera_basic', 'passed', T1)
    p = setVerdict(p, 'camera_switch', 'defect', T1)
    p = setNote(p, 'camera_switch', 'x'.repeat(600), T1)
    // Ausdrücklich «nicht geprüft» zählt als bearbeitet, bleibt aber «nicht geprüft».
    p = setVerdict(p, 'skeleton', 'not_tested', T1)
    expect(p.steps.camera_switch.note).toHaveLength(500)
    expect(p.updatedAt).toBe(T1)
    expect(protocolProgress(p)).toEqual({ total: 14, touched: 3, passed: 1, defect: 1, notTested: 12 })
    expect(nextOpenStep(p)).toBe('squat')
  })

  test('Durchgänge verknüpfen: ersetzen statt doppelt, Summen gegen die Zahl des Prüfers', () => {
    let p = newProtocol('ablauf-1', T0)
    p = linkRun(p, 'squat', link(), T1)
    p = linkRun(p, 'squat', link({ autoReps: 10 }), T1) // derselbe Durchgang, neu bestätigt
    p = linkRun(p, 'squat', link({ runId: 'run-2', autoReps: 12, referenceReps: 10 }), T1)
    p = linkRun(p, 'squat', link({ runId: 'run-3', status: 'aborted', autoReps: 3, referenceReps: null }), T1)
    expect(p.steps.squat.runs.map((r) => r.runId)).toEqual(['run-1', 'run-2', 'run-3'])
    expect(repsSummary(p.steps.squat.runs)).toEqual({ runs: 2, exact: 1, referenceReps: 20, detectedReps: 22, overCounted: 2, underCounted: 0 })
    expect(facingsSeen([link({ facing: 'environment' }), link({ facing: 'user' }), link({ facing: null })])).toEqual(['environment', 'user'])
  })

  test('Zyklen: fortlaufende Nummer, Mindestzahl, Speicher nur wenn gemeldet', () => {
    let p = newProtocol('ablauf-1', T0)
    for (let i = 0; i < 19; i++) p = addCycle(p, 'open_close', cycle(), T1)
    let s = cycleSummary(p.steps.open_close.cycles)
    expect(s).toMatchObject({ count: 19, live: 19, failed: 0, reachedMin: false, heapFirstMb: null, heapLastMb: null, heapMaxMb: null })
    p = addCycle(p, 'open_close', cycle({ cameraLive: false, error: 'denied: x' }), T1)
    s = cycleSummary(p.steps.open_close.cycles)
    expect(s).toMatchObject({ count: 20, live: 19, failed: 1, reachedMin: true })
    expect(p.steps.open_close.cycles.at(-1)!.n).toBe(20)
    s = cycleSummary([{ ...cycle({ heapMb: 40 }), n: 1 }, { ...cycle({ heapMb: null }), n: 2 }, { ...cycle({ heapMb: 55.5 }), n: 3 }, { ...cycle({ heapMb: 42 }), n: 4 }])
    expect(s).toMatchObject({ heapFirstMb: 40, heapLastMb: 42, heapMaxMb: 55.5 })
    for (let i = 0; i < MAX_CYCLES + 5; i++) p = addCycle(p, 'open_close', cycle(), T1)
    expect(p.steps.open_close.cycles).toHaveLength(MAX_CYCLES)
    expect(p.steps.open_close.cycles.at(-1)!.n).toBe(MAX_CYCLES + 25)
  })

  test('Lesen: fremde Daten verwerfen, fehlende Schritte ergänzen', () => {
    expect(normalizeProtocol(null)).toBeNull()
    expect(normalizeProtocol({ format: 'anders', id: 'x', startedAt: T0 })).toBeNull()
    const got = normalizeProtocol({ format: 'kydon.deviceprotocol', id: 'a', startedAt: T0, steps: { squat: { verdict: 'kaputt', note: 5, runs: [link()] }, unbekannt: {} } })!
    expect(Object.keys(got.steps)).toHaveLength(14)
    expect(got.steps.squat.verdict).toBe('not_tested')
    expect(got.steps.squat.note).toBe('')
    expect(got.steps.squat.runs).toHaveLength(1)
    expect('unbekannt' in got.steps).toBe(false)
  })

  test('Modellvergleich: heavy ist nicht im Bau und steht als nicht verfügbar', () => {
    const r = (model: 'lite' | 'full', delegate: 'GPU' | 'CPU', error: string | null = null): BenchResult =>
      ({ id: `${model}-${delegate}-480`, model, delegate, resolution: 480, width: 640, height: 480, frames: 60, inferenceFps: 25, cameraFps: 30, procMs: { median: 12, p95: 20, max: 30, mean: 13, n: 60 }, loadMs: 400, poseShare: 1, jitter: 0.001, meanVisibility: 0.9, error }) as unknown as BenchResult
    const e = benchEntries([r('lite', 'GPU'), r('lite', 'CPU'), r('full', 'GPU', 'gpu failed'), r('full', 'CPU')])
    expect(e.map((x) => `${x.model}:${x.delegate}:${x.available}`)).toEqual(['lite:GPU:true', 'lite:CPU:true', 'full:GPU:false', 'full:CPU:true', 'heavy:null:false'])
    expect(e.at(-1)).toMatchObject({ error: 'not_in_build', inferenceFps: null, procMsMedian: null })
    // Ohne Messung: alle drei Modelle «nicht verfügbar», keine Zahl.
    expect(benchEntries([]).map((x) => [x.model, x.available, x.inferenceFps])).toEqual([
      ['lite', false, null],
      ['full', false, null],
      ['heavy', false, null],
    ])
  })

  test('Akku und Wärme: ohne Schnittstellen alles «nicht verfügbar», nichts geschätzt', async () => {
    // Node hat weder getBattery noch PressureObserver noch performance.memory.
    const caps = await energyCapabilities()
    expect(caps).toEqual({ battery: false, pressure: false, memory: false })
    expect(heapMb()).toBeNull()
    const probe = energyProbe(caps, null, T1)
    expect(probe).toEqual({ checkedAt: T1, battery: 'unavailable', pressure: 'unavailable', memory: 'unavailable', source: null, durationS: null, batteryStartPct: null, batteryEndPct: null, pressureStates: null, pressureMax: null })
    // Messung ohne Akku, mit Druck: Akku bleibt null, Druck mit höchstem Zustand.
    const record: EnergyRecord = {
      durationS: 600,
      battery: { status: 'unavailable', start: null, end: null },
      pressure: { status: 'ok', states: [{ t: 0, state: 'nominal' }, { t: 120, state: 'serious' }, { t: 300, state: 'fair' }], truncated: false },
      timeline: { binS: 10, bins: [], truncated: false },
    }
    const withRun = energyProbe({ battery: false, pressure: true, memory: false }, { kind: 'run', id: 'run-9', record }, T1)
    expect(withRun).toMatchObject({ battery: 'unavailable', pressure: 'available', source: { kind: 'run', id: 'run-9' }, durationS: 600, batteryStartPct: null, batteryEndPct: null, pressureStates: 3, pressureMax: 'serious' })
    // Eingespielte Schnittstellen (wie Chrome): Akku wird gelesen, Druck angemeldet und gleich wieder getrennt.
    const g = globalThis as unknown as { navigator?: unknown; PressureObserver?: unknown }
    const navBefore = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
    let disconnected = 0
    Object.defineProperty(globalThis, 'navigator', { value: { getBattery: async () => ({ level: 0.8, charging: false }) }, configurable: true })
    g.PressureObserver = class {
      observe() {
        return Promise.resolve()
      }
      disconnect() {
        disconnected++
      }
    }
    try {
      expect(await energyCapabilities()).toEqual({ battery: true, pressure: true, memory: false })
      expect(disconnected).toBe(1)
    } finally {
      delete g.PressureObserver
      if (navBefore) Object.defineProperty(globalThis, 'navigator', navBefore)
      else delete g.navigator
    }
  })

  test('CSV: eine Zeile je Schritt, feste Spalten, «unavailable» statt Schätzung', () => {
    let p = newProtocol('ablauf-1', T0)
    p = setVerdict(p, 'squat', 'defect', T1)
    p = setNote(p, 'squat', '=SUMME(A1) «Socken»', T1) // ohne Komma: die Probe unten trennt einfach an Kommas
    p = linkRun(p, 'squat', link(), T1)
    p = addCycle(p, 'open_close', cycle(), T1)
    p = { ...p, steps: { ...p.steps, energy: { ...p.steps.energy, energy: energyProbe({ battery: false, pressure: false, memory: false }, null, T1), updatedAt: T1 } } }
    const csv = protocolToCsv(p)
    const lines = csv.split('\r\n')
    expect(lines[0]).toBe(PROTOCOL_CSV_COLUMNS.join(','))
    expect(lines).toHaveLength(15)
    const col = (line: string, name: (typeof PROTOCOL_CSV_COLUMNS)[number]) => line.split(',')[PROTOCOL_CSV_COLUMNS.indexOf(name)]
    const squat = lines[4]
    expect(col(squat, 'step_no')).toBe('4')
    expect(col(squat, 'verdict')).toBe('defect')
    expect(col(squat, 'auto_reps')).toBe('9')
    expect(col(squat, 'reference_reps')).toBe('10')
    expect(col(squat, 'under_counted')).toBe('1')
    expect(squat).toContain("'=SUMME(A1)") // Formelschutz aus escapeField
    const oc = lines[12]
    expect(col(oc, 'step_id')).toBe('open_close')
    expect(col(oc, 'cycles')).toBe('1')
    expect(col(oc, 'heap_first_mb')).toBe('unavailable')
    const en = lines[14]
    expect(col(en, 'battery_api')).toBe('unavailable')
    expect(col(en, 'battery_start_pct')).toBe('unavailable')
    expect(col(en, 'pressure_states')).toBe('unavailable')
    // Gesamtexport trägt das Protokoll mit.
    const ex = buildExport([], null, T1, 'test', { protocol: p })
    expect(ex.protocol?.steps.squat.verdict).toBe('defect')
  })

  test('Ablage: eigener Schlüssel, Rundreise, Löschen', () => {
    const g = globalThis as unknown as { localStorage?: Storage }
    const before = g.localStorage
    const mem = new Map<string, string>()
    g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) } as unknown as Storage
    try {
      expect(loadProtocol()).toBeNull()
      const p = setVerdict(newProtocol('ablauf-1', T0), 'energy', 'passed', T1)
      expect(saveProtocol(p)).toBe(true)
      expect([...mem.keys()]).toEqual([PROTOCOL_KEY])
      expect(PROTOCOL_KEY).toBe('kydon.pruefmodus.ablauf.v1')
      expect(loadProtocol()?.steps.energy.verdict).toBe('passed')
      clearProtocol()
      expect(loadProtocol()).toBeNull()
    } finally {
      g.localStorage = before
    }
  })
})
