import { expect, test } from '@playwright/test'
import { createTelemetry, quantile, spread, type PointLike } from '../src/lib/camera/telemetry'
import { parseUserAgent } from '../src/lib/camera/device'
import { buildExport, countError, CSV_COLUMNS, DEVICE_CHECK_FORMAT, runsToCsv, totals, type DeviceCheckRun } from '../src/lib/camera/deviceCheck'
import { addEnergy, addRun, clearEnergy, clearRuns, DEVICE_CHECK_KEY, ENERGY_KEY, loadEnergy, loadRuns, MAX_ENERGY, MAX_RUNS } from '../src/lib/camera/deviceCheckStore'
import { binsFrom, energyCapabilities, isBatteryDefault, pushPressure, startEnergyRecorder, type EnergyRecord, type EnergySession } from '../src/lib/camera/energy'

/**
 * R12.17 Echtgeräte-Prüfmodus: Telemetrie, Gerätelesen, Export und Ablage —
 * rein, ohne Browser (`KYDON_NO_SERVER=1`). Die Oberfläche mit künstlicher
 * Kamera prüft `deviceCheckCamera.spec.ts`.
 */

/** 33 Punkte, alle sichtbar (oder ausgewählte unsichtbar). */
function pose(hidden: number[] = []): PointLike[] {
  return Array.from({ length: 33 }, (_, i) => ({ x: 0.3 + (i % 5) * 0.1, y: 0.1 + (i / 33) * 0.8, z: -0.1, visibility: hidden.includes(i) ? 0.1 : 0.95 }))
}

test.describe('Telemetrie (rein)', () => {
  test('Quantile und Streuung mit linearer Interpolation', () => {
    expect(quantile([], 0.5)).toBeNull()
    expect(quantile([4, 1, 3, 2], 0.5)).toBeCloseTo(2.5)
    expect(quantile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.95)).toBeCloseTo(9.55)
    const s = spread([10, 20, 30])!
    expect(s.median).toBe(20)
    expect(s.max).toBe(30)
    expect(s.mean).toBe(20)
    expect(s.n).toBe(3)
  })

  test('Bildraten, ausgelassene Bilder, Verzögerung aus gemeldeten Bildern', () => {
    const tel = createTelemetry({ points: ['hip', 'knee', 'ankle'] })
    tel.stage('setup', 0)
    // 30 Kamerabilder/s, erkannt wird jedes zweite (15/s): presentedFrames springt um 2.
    for (let i = 0; i < 31; i++) tel.frame({ t: i * (2000 / 30), procMs: 40 + (i % 3), latencyMs: 55, presented: i * 2, landmarks: pose(), counting: false })
    const s = tel.summary()
    expect(s.frames).toBe(31)
    expect(s.durationS).toBeCloseTo(2, 5)
    expect(s.inferenceFps).toBeCloseTo(15, 5)
    expect(s.cameraFps).toBeCloseTo(30, 5)
    expect(s.droppedFrames).toBe(30)
    expect(s.droppedShare).toBeCloseTo(0.5, 5)
    expect(s.procMs!.median).toBe(41)
    expect(s.latencyMs!.median).toBe(55)
    expect(s.poseShare).toBe(1)
    expect(s.trackedShare).toBe(1)
    expect(s.setupS).toBeCloseTo(2, 5)
    expect(s.countingS).toBeNull()
    const live = tel.live(1000)
    expect(live.inferenceFps).toBeCloseTo(15, 0)
    expect(live.cameraFps).toBeCloseTo(30, 0)
  })

  test('ohne Bild-Rückruf: keine Kamerabildrate, keine ausgelassenen Bilder (nicht messbar)', () => {
    const tel = createTelemetry()
    for (let i = 0; i < 10; i++) tel.frame({ t: i * 33, procMs: 20, landmarks: null, counting: false })
    const s = tel.summary()
    expect(s.cameraFps).toBeNull()
    expect(s.droppedFrames).toBeNull()
    expect(s.latencyMs).toBeNull()
    expect(s.poseShare).toBe(0)
  })

  test('Trackingverluste nur beim Zählen; lange Verluste über 0,24 s getrennt', () => {
    const tel = createTelemetry({ points: ['hip', 'knee', 'ankle'] })
    // Linkes und rechtes Knie (25, 26) unsichtbar = nötiges Gelenk fehlt.
    const lost = pose([25, 26])
    let t = 0
    const step = (lm: PointLike[] | null, counting: boolean) => {
      tel.frame({ t, procMs: 10, landmarks: lm, counting })
      t += 33
    }
    tel.stage('setup', 0)
    for (let i = 0; i < 5; i++) step(lost, false) // in der Aufstellhilfe: zählt nicht als Verlust
    tel.stage('counting', t)
    for (let i = 0; i < 5; i++) step(pose(), true)
    for (let i = 0; i < 3; i++) step(lost, true) // ~0,1 s: kurzer Verlust
    for (let i = 0; i < 5; i++) step(pose(), true)
    for (let i = 0; i < 12; i++) step(null, true) // ~0,4 s ohne Person: langer Verlust
    for (let i = 0; i < 5; i++) step(pose(), true)
    const s = tel.summary()
    expect(s.trackingLosses).toBe(2)
    expect(s.longTrackingLosses).toBe(1)
    expect(s.lostS).toBeCloseTo((3 + 12) * 0.033, 2)
    expect(s.joints.knee!.visibleShare).toBeLessThan(1)
    expect(s.joints.hip!.visibleShare).toBe(1)
    expect(s.countingS).toBeGreaterThan(0.9)
  })

  test('Wiederholungen, Korrekturen, Fertig-Zahl und Fehler werden gemerkt, Fehler begrenzt', () => {
    const tel = createTelemetry()
    tel.rep({ n: 1, t: 1000, romDeg: 80, timed: true, durationS: 1.2 })
    tel.rep({ n: 2, t: 2500, romDeg: 78, timed: false, durationS: null })
    tel.adjust(1)
    tel.adjust(-1)
    tel.adjust(1)
    tel.finish(2)
    tel.startAnyway()
    for (let i = 0; i < 50; i++) tel.detectError('kaputt', i)
    tel.error('getUserMedia', 'NotAllowedError: Permission denied', 0)
    const s = tel.summary()
    expect(s.reps.map((r) => r.n)).toEqual([1, 2])
    expect(s.adjust).toBe(1)
    expect(s.adjustTaps).toBe(3)
    expect(s.autoReps).toBe(2)
    expect(s.startedAnyway).toBe(true)
    expect(s.setupPassed).toBe(false)
    expect(s.detectErrors).toBe(50)
    // Erkennungsfehler: höchstens drei Einträge, dazu der Kamerafehler.
    expect(s.errors.filter((e) => e.code === 'detect')).toHaveLength(3)
    expect(s.errors.some((e) => e.code === 'getUserMedia')).toBe(true)
    // Ohne Bild gibt es keine gemeinsame Zeitbasis: Zeitpunkt leer statt Seitenuhr.
    expect(s.errors.every((e) => e.t === null)).toBe(true)
  })

  test('Zeiten in der Zusammenfassung zählen ab dem ersten Bild', () => {
    const tel = createTelemetry({ points: [] })
    tel.frame({ t: 50_000, procMs: 10, landmarks: null, counting: true })
    tel.frame({ t: 51_000, procMs: 10, landmarks: null, counting: true })
    tel.rep({ n: 1, t: 50_800 })
    tel.error('ended', 'Kameraspur beendet', 51_000)
    const s = tel.summary()
    expect(s.reps[0].t).toBe(800)
    expect(s.errors[0].t).toBe(1000)
  })

  test('Rohdaten nur eingeschaltet, gerundet und begrenzt; Reihe der Zeiten begrenzt', () => {
    const off = createTelemetry()
    off.frame({ t: 0, procMs: 1, landmarks: pose(), counting: true })
    expect(off.raw()).toBeNull()

    const tel = createTelemetry({ raw: { maxFrames: 5 }, keep: 100 })
    const world = pose().map((p) => ({ x: p.x - 0.5, y: p.y - 0.5, z: 0.12345, visibility: 0.9 }))
    // Bild 0 mit Anwesenheit je Punkt (liefert nicht jedes Modell), die anderen ohne.
    const withPresence = pose().map((p) => ({ ...p, z: -0.05, presence: 0.97 }))
    for (let i = 0; i < 8; i++) tel.frame({ t: 100 + i * 33, procMs: i, landmarks: i === 2 ? null : i === 0 ? withPresence : pose(), world, counting: i > 3, aspect: 9 / 16 })
    const raw = tel.raw()!
    expect(raw.version).toBe(2)
    expect(raw.imageStride).toBe(5)
    expect(raw.worldStride).toBe(4)
    expect(raw.frames[0].aspect).toBe(0.5625)
    // x, y, z, Sichtbarkeit, Anwesenheit (× 10 000)
    expect(raw.frames[0].image!.slice(2, 5)).toEqual([-500, 9500, 9700])
    expect(raw.frames[1].image![4]).toBeNull()
    expect(raw.frames).toHaveLength(5)
    expect(raw.truncated).toBe(true)
    expect(raw.frames[0].t).toBe(0)
    expect(raw.frames[1].t).toBe(33)
    expect(raw.frames[2].image).toBeNull()
    expect(raw.frames[0].image).toHaveLength(33 * 5)
    expect(raw.frames[0].image!.every((v) => Number.isInteger(v))).toBe(true)
    expect(raw.frames[0].world).toHaveLength(33 * 4)
    expect(raw.frames[0].world![2]).toBe(123) // 0,12345 m → 123 mm
    expect(raw.frames[0].world![3]).toBe(9000)
    // Reihe der Einzelwerte bleibt begrenzt.
    const big = createTelemetry({ keep: 100 })
    for (let i = 0; i < 500; i++) big.frame({ t: i, procMs: i, landmarks: null, counting: false })
    expect(big.summary().procMs!.n).toBe(100)
    expect(big.summary().frames).toBe(500)
  })
})

test.describe('Gerät lesen (User-Agent-Rückfall)', () => {
  test('Chrome auf Android mit gekürztem User-Agent: kein erfundenes Modell', () => {
    const p = parseUserAgent('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36')
    expect(p.platform).toBe('android')
    expect(p.reduced).toBe(true)
    expect(p.model).toBeNull()
    expect(p.osVersion).toBeNull()
    expect(p.browser).toBe('chrome')
    expect(p.browserVersion).toBe('143.0.0.0')
    expect(p.mobile).toBe(true)
  })

  test('Android mit Modell, Samsung Internet, iPhone Safari, iPad als Mac, Firefox', () => {
    const a = parseUserAgent('Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36')
    expect([a.platform, a.osVersion, a.model, a.browser, a.browserVersion]).toEqual(['android', '14', 'SM-S911B', 'samsung', '25.0'])
    const i = parseUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1')
    expect([i.platform, i.osVersion, i.browser, i.browserVersion]).toEqual(['ios', '18.2', 'safari', '18.2'])
    const pad = parseUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15', 5)
    expect([pad.platform, pad.osVersion, pad.model]).toEqual(['ipados', '18.1', 'iPad'])
    const mac = parseUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15', 0)
    expect(mac.platform).toBe('macos')
    const ff = parseUserAgent('Mozilla/5.0 (Android 15; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0')
    expect([ff.platform, ff.osVersion, ff.browser]).toEqual(['android', '15', 'firefox'])
    const crios = parseUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1')
    expect([crios.platform, crios.browser]).toEqual(['ios', 'chrome'])
  })
})

function run(over: Partial<DeviceCheckRun> & { auto?: number | null; ref?: number | null; status?: 'completed' | 'aborted' } = {}): DeviceCheckRun {
  const tel = createTelemetry({ points: ['hip', 'knee'] })
  tel.stage('setup', 0)
  for (let i = 0; i < 10; i++) tel.frame({ t: i * 33, procMs: 30, latencyMs: 50, presented: i, landmarks: pose(), counting: i > 4 })
  tel.rep({ n: 1, t: 200, timed: true })
  tel.rep({ n: 2, t: 1450, timed: true })
  if (over.auto != null) tel.finish(over.auto)
  const status = over.status ?? 'completed'
  const auto = over.auto ?? null
  const ref = over.ref ?? null
  return {
    id: over.id ?? `run-${Math.random().toString(36).slice(2)}`,
    startedAt: '2026-12-20T10:00:00.000Z',
    origin: 'real',
    appVersion: '0.1.0',
    build: { trainingPlan: 'preview' },
    exercise: { ruleId: 'back_squat', exerciseId: 'EX_X', name: 'Kniebeuge, «tief»; =SUMME(A1)', view: 'side' },
    protocol: { targetReps: 10, light: 'normal', distanceM: 2.5, note: 'Notiz, mit Komma' },
    reference: { method: 'manual', reps: ref },
    result: { status, abortStage: status === 'aborted' ? 'setup' : null, autoReps: auto, shownReps: auto, countError: countError(auto, ref) },
    device: { platform: 'android', osVersion: '16.0.0', model: 'Pixel 10 Pro XL', browser: 'chrome', browserVersion: '143.0', standalone: false, cores: 8, memoryGb: 8, gpu: null },
    camera: { label: null, facingMode: 'user', width: 640, height: 480, frameRate: 30, resizeMode: null, capabilities: null },
    pipeline: { pose: { model: 'lite', delegate: 'GPU', loadMs: 900, gpuError: null }, loop: 'videoFrameCallback', timeBase: 'capture', worker: false, throttled: false },
    telemetry: tel.summary(),
    ...over,
  }
}

test.describe('Export und Ablage (rein)', () => {
  test('Fehlzählung = Erkennung minus Referenz; Auszählung nur aus Summen', () => {
    expect(countError(9, 10)).toBe(-1)
    expect(countError(11, 10)).toBe(1)
    expect(countError(null, 10)).toBeNull()
    const t = totals([run({ auto: 10, ref: 10 }), run({ auto: 9, ref: 10 }), run({ auto: 12, ref: 10 }), run({ status: 'aborted' })])
    expect(t).toMatchObject({ runs: 4, completed: 3, aborted: 1, withReference: 3, exact: 1, referenceReps: 30, detectedReps: 31, overCounted: 2, underCounted: 1 })
    expect(t.byRule.back_squat).toMatchObject({ runs: 3, exact: 1 })
  })

  test('CSV: feste Spalten, eine Zeile je Durchgang, Formeln und Trennzeichen maskiert', () => {
    const csv = runsToCsv([run({ auto: 9, ref: 10 }), run({ status: 'aborted' })])
    const lines = csv.split('\r\n')
    expect(lines).toHaveLength(3)
    expect(lines[0].split(',')).toEqual([...CSV_COLUMNS])
    expect(lines[1]).toContain(`"Kniebeuge, «tief»;' =SUMME(A1)"`)
    expect(lines[1]).toContain(',real,completed,,back_squat,')
    expect(lines[1]).toContain(',manual,10,9,9,0,-1,')
    // Zeitpunkte der Wiederholungen relativ zur ersten.
    expect(lines[1]).toContain(',0 1.25,')
    expect(lines[2]).toContain(',aborted,setup,')
    const injected = runsToCsv([run({ auto: 1, ref: 1, protocol: { targetReps: 1, light: null, distanceM: null, note: '=HYPERLINK("x")' } })])
    expect(injected).toContain(`"'=HYPERLINK(""x"")"`)
  })

  test('JSON-Export: Format, Herkunft real, Referenz manuell', () => {
    const e = buildExport([run({ auto: 10, ref: 10 })], null, '2026-12-20T11:00:00.000Z', '0.1.0')
    expect(e.format).toBe(DEVICE_CHECK_FORMAT)
    expect(e.version).toBe(1)
    expect(e.runs[0].origin).toBe('real')
    expect(e.runs[0].reference.method).toBe('manual')
    expect(e.totals.exact).toBe(1)
    expect(JSON.parse(JSON.stringify(e)).runs[0].telemetry.frames).toBe(10)
  })

  test('Ablage: ohne Rohdaten im Speicher, begrenzt auf die letzten Durchgänge', () => {
    const mem = new Map<string, string>()
    const g = globalThis as unknown as { localStorage?: Storage }
    const before = g.localStorage
    g.localStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
      clear: () => mem.clear(),
      key: () => null,
      length: 0,
    } as Storage
    try {
      clearRuns()
      const withRaw = { ...run({ id: 'r-raw', auto: 3, ref: 3 }), raw: { format: 'kydon.pose.raw' as const, version: 2 as const, points: 33, imageStride: 5 as const, worldStride: 4 as const, scale: 10000, frames: [{ t: 0, aspect: 0.75, image: [1, 2, 3, 4, null], world: null, counting: true }], truncated: false } }
      const res = addRun(withRaw)
      expect(res.ok).toBe(true)
      expect(mem.get(DEVICE_CHECK_KEY)).not.toContain('kydon.pose.raw')
      // In dieser Sitzung bleiben die Rohdaten im Arbeitsspeicher erreichbar.
      expect(loadRuns()[0].raw?.frames).toHaveLength(1)
      for (let i = 0; i < MAX_RUNS + 5; i++) addRun(run({ id: `r-${i}`, auto: 1, ref: 1 }))
      const runs = loadRuns()
      expect(runs).toHaveLength(MAX_RUNS)
      expect(runs.at(-1)!.id).toBe(`r-${MAX_RUNS + 4}`)
      expect(runs.some((r) => r.id === 'r-raw')).toBe(false)
      clearRuns()
      expect(loadRuns()).toEqual([])
    } finally {
      g.localStorage = before
    }
  })
})

/** Kleiner Speicher statt localStorage (Node). */
function withMemoryStorage<T>(fn: (mem: Map<string, string>) => T): T {
  const mem = new Map<string, string>()
  const g = globalThis as unknown as { localStorage?: Storage }
  const before = g.localStorage
  g.localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: () => null,
    length: 0,
  } as Storage
  try {
    return fn(mem)
  } finally {
    g.localStorage = before
  }
}

const flush = () => new Promise((r) => setTimeout(r, 0))

/** Durchgang ohne Kommas in Name und Notiz: die CSV-Zeile lässt sich dann einfach an «,» trennen. */
const plainRun = (over: Partial<DeviceCheckRun> = {}) =>
  run({ auto: 1, ref: 1, exercise: { ruleId: 'back_squat', exerciseId: 'EX_X', name: 'Kniebeuge', view: 'side' }, protocol: { targetReps: 10, light: 'normal', distanceM: 2.5, note: '' }, ...over })

test.describe('Akku und Wärme (R12.16 Teil 2, rein)', () => {
  test('Zeitfenster: Erkennungen je Fenster, letztes Fenster über seine echte Länge; mittlere Dauer', () => {
    const bins = binsFrom([300, 280, 150], [6000, 7000, 4500], 10, 25)
    expect(bins).toEqual([
      { t: 0, frames: 300, fps: 30, procMsMean: 20 },
      { t: 10, frames: 280, fps: 28, procMsMean: 25 },
      { t: 20, frames: 150, fps: 30, procMsMean: 30 },
    ])
    // Fenster ohne Erkennung (z. B. Hintergrund) bleiben sichtbar: 0 statt Lücke.
    expect(binsFrom([10], [50], 10, 30).map((b) => b.frames)).toEqual([10, 0, 0])
    expect(binsFrom([], [], 10, 0)).toEqual([])
  })

  test('CPU-Druck: nur Wechsel, unbekannte Zustände verworfen', () => {
    const states: { t: number; state: 'nominal' | 'fair' | 'serious' | 'critical' }[] = []
    expect(pushPressure(states, 0, 'nominal')).toBe(true)
    expect(pushPressure(states, 1, 'nominal')).toBe(false)
    expect(pushPressure(states, 2.04, 'fair')).toBe(true)
    expect(pushPressure(states, 3, 'hot')).toBe(false)
    expect(states).toEqual([
      { t: 0, state: 'nominal' },
      { t: 2, state: 'fair' },
    ])
  })

  test('ohne Schnittstellen: «nicht verfügbar», nichts geschätzt', async () => {
    const g = globalThis as unknown as { PressureObserver?: unknown }
    expect(g.PressureObserver).toBeUndefined()
    const rec = startEnergyRecorder()
    await flush()
    const r = rec.stop()
    expect(r.battery).toEqual({ status: 'unavailable', start: null, end: null })
    expect(r.pressure).toEqual({ status: 'unavailable', states: [], truncated: false })
    expect(r.timeline.binS).toBe(10)
    // Zweites stop() liefert dasselbe Ergebnis (Durchgang und Abbruch rufen es beide).
    expect(rec.stop()).toBe(r)
    const csv = runsToCsv([plainRun({ energy: r })]).split('\r\n')
    const head = csv[0].split(',')
    const row = csv[1].split(',')
    const col = (name: string) => row[head.indexOf(name)]
    expect(col('battery_status')).toBe('unavailable')
    expect(col('battery_start_pct')).toBe('')
    expect(col('pressure_status')).toBe('unavailable')
    // Ohne Mitschnitt: leer (nicht «unavailable»).
    const plain = runsToCsv([plainRun()]).split('\r\n')[1].split(',')
    expect(plain[head.indexOf('battery_status')]).toBe('')
  })

  test('mit Schnittstellen: Akku zu Beginn und am Ende, CPU-Druck als Verlauf der Wechsel', async () => {
    const battery = { level: 0.8, charging: false }
    const nav = globalThis.navigator as unknown as Record<string, unknown>
    Object.defineProperty(nav, 'getBattery', { value: async () => battery, configurable: true })
    let push: ((records: { state: string; time?: number }[]) => void) | null = null
    let disconnected = false
    const g = globalThis as unknown as { PressureObserver?: unknown }
    g.PressureObserver = class {
      constructor(cb: (records: { state: string; time?: number }[]) => void) {
        push = cb
      }
      async observe() {}
      disconnect() {
        disconnected = true
      }
    }
    try {
      const rec = startEnergyRecorder()
      await flush()
      const t = performance.now()
      push!([{ state: 'nominal', time: t }])
      push!([{ state: 'nominal', time: t + 1000 }, { state: 'serious', time: t + 2000 }])
      battery.level = 0.77
      battery.charging = true
      const r: EnergyRecord = rec.stop()
      expect(r.battery.status).toBe('ok')
      expect(r.battery.start).toEqual({ level: 0.8, charging: false })
      expect(r.battery.end).toEqual({ level: 0.77, charging: true })
      expect(r.pressure.status).toBe('ok')
      expect(r.pressure.states.map((s) => s.state)).toEqual(['nominal', 'serious'])
      expect(disconnected).toBe(true)
      const csv = runsToCsv([plainRun({ energy: r })]).split('\r\n')
      const head = csv[0].split(',')
      const row = csv[1].split(',')
      expect(row[head.indexOf('battery_start_pct')]).toBe('80')
      expect(row[head.indexOf('battery_end_pct')]).toBe('77')
      expect(row[head.indexOf('charging_end')]).toBe('true')
      expect(row[head.indexOf('pressure_states')]).toMatch(/^0:nominal \d+(\.\d)?:serious$/)
    } finally {
      delete nav.getBattery
      delete g.PressureObserver
    }
  })

  test('Akku-Vorgabe ohne Akku (voll, lädt, 0, unendlich) zu Beginn und am Ende gilt als «nicht verfügbar» (R12.19e)', async () => {
    // So meldet Headless-Chromium 158 auf einem Rechner ohne Akku: kein Messwert.
    const battery = { level: 1, charging: true, chargingTime: 0, dischargingTime: Infinity }
    expect(isBatteryDefault(battery)).toBe(true)
    expect(isBatteryDefault({ ...battery, dischargingTime: 7200 })).toBe(false)
    expect(isBatteryDefault({ level: 1, charging: true })).toBe(false)
    const nav = globalThis.navigator as unknown as Record<string, unknown>
    Object.defineProperty(nav, 'getBattery', { value: async () => battery, configurable: true })
    try {
      const rec = startEnergyRecorder()
      await flush()
      const r = rec.stop()
      expect(r.battery).toEqual({ status: 'unavailable', start: null, end: null })
      // Auch die Abfrage für Schritt 14 (R12.19d) weist keinen Akku aus.
      expect((await energyCapabilities()).battery).toBe(false)
      // Wird das Gerät unterwegs vom Netz getrennt, ist es ein echter Akku: gemessen.
      const rec2 = startEnergyRecorder()
      await flush()
      battery.charging = false
      battery.dischargingTime = 20_000
      battery.level = 0.99
      const r2 = rec2.stop()
      expect(r2.battery.status).toBe('ok')
      expect(r2.battery.start).toEqual({ level: 1, charging: true })
      expect(r2.battery.end).toEqual({ level: 0.99, charging: false })
    } finally {
      delete nav.getBattery
    }
  })

  test('freie Messungen: im JSON-Export, eigene Ablage, höchstens MAX_ENERGY, Löschen', () => {
    const record: EnergyRecord = { durationS: 30, battery: { status: 'unavailable', start: null, end: null }, pressure: { status: 'unavailable', states: [], truncated: false }, timeline: { binS: 10, bins: binsFrom([290, 300, 310], [1, 2, 3], 10, 30), truncated: false } }
    const session = (id: string): EnergySession => ({ id, startedAt: '2026-12-20T10:00:00.000Z', endedAt: '2026-12-20T10:00:30.000Z', origin: 'real', appVersion: '0.1.0', record })
    const e = buildExport([], null, '2026-12-20T11:00:00.000Z', '0.1.0', { energy: [session('e-1')] })
    expect(e.energy).toHaveLength(1)
    expect(JSON.parse(JSON.stringify(e)).energy[0].record.timeline.bins[1].fps).toBe(30)
    withMemoryStorage((mem) => {
      clearEnergy()
      for (let i = 0; i < MAX_ENERGY + 3; i++) addEnergy(session(`e-${i}`))
      expect(loadEnergy()).toHaveLength(MAX_ENERGY)
      expect(loadEnergy()[0].id).toBe('e-3')
      expect(mem.has(ENERGY_KEY)).toBe(true)
      clearEnergy()
      expect(mem.has(ENERGY_KEY)).toBe(false)
    })
  })
})
