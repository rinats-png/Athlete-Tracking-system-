/**
 * Geführter Testablauf am Echtgerät (R12.19d) — reine Fachlogik.
 *
 * Ein Protokoll = vierzehn feste Schritte für die Abnahme auf dem
 * Google Pixel 10 Pro XL (Weg A: USB und Chrome Remote Debugging,
 * docs/r12/pixel-test-anleitung.md). Je Schritt hält der Prüfer ein Urteil
 * fest (bestanden / Mangel / nicht geprüft) und eine Notiz; dazu kommen die
 * Messwerte, die die App selbst erfasst:
 *
 * - Durchgänge des Prüfmodus (`lib/camera/deviceCheck`), als kurze Abschrift
 *   (`RunLink`) — so bleibt der Schritt aussagekräftig, auch wenn ältere
 *   Durchgänge aus der begrenzten Ablage herausfallen.
 * - Bei den Zählschritten 4–8 trägt der Prüfer die tatsächliche Zahl ein
 *   (Referenz), die App vergleicht mit der gezählten Zahl.
 * - Öffnen/Schließen (Schritt 12): je Zyklus, ob Kamera und Modell liefen,
 *   und — nur wo der Browser ihn nennt — der JS-Speicher.
 * - Modellvergleich (Schritt 13): Messwerte des Kameraleistungstests; ein
 *   Modell, das der Bau nicht enthält, steht als «nicht verfügbar» da.
 * - Akku und Wärme (Schritt 14): nur echte Browserwerte; fehlt eine
 *   Schnittstelle, steht «nicht verfügbar», nie ein geschätzter Wert.
 *
 * Rein: kein DOM, kein Speicher, keine Uhr (Zeitpunkte werden übergeben).
 * Ablage in `lib/camera/deviceCheckStore.ts`, CSV in `lib/camera/deviceCheck.ts`.
 */

export const PROTOCOL_FORMAT = 'kydon.deviceprotocol'
export const PROTOCOL_VERSION = 1
export const PROTOCOL_DEVICE = 'Google Pixel 10 Pro XL'

export type ProtocolStepId =
  | 'camera_basic'
  | 'camera_switch'
  | 'skeleton'
  | 'squat'
  | 'push_up'
  | 'biceps_curl'
  | 'lunge'
  | 'shoulder_press'
  | 'bad_angle'
  | 'occlusion'
  | 'tracking_loss'
  | 'open_close'
  | 'model_compare'
  | 'energy'

/**
 * Art des Schritts:
 * - `run`: ein oder mehrere Durchgänge mit der Kamera, Urteil nach Augenschein
 * - `reps`: Durchgang mit Zählung, Prüfer nennt die tatsächliche Zahl
 * - `cycles`: Kamera wiederholt öffnen und schließen
 * - `bench`: Kameraleistungstest (Modelle)
 * - `energy`: Akku und Wärme
 */
export type StepKind = 'run' | 'reps' | 'cycles' | 'bench' | 'energy'

export interface ProtocolStepDef {
  id: ProtocolStepId
  /** Laufende Nummer 1–14 wie im Auftrag. */
  no: number
  kind: StepKind
  /** Zählregel (`data/cameraExercises`), mit der der Schritt die Kamera öffnet; null ohne Kamera. */
  ruleId: string | null
  /** Vorgegebene Wiederholungen (nur `reps`). */
  target: number | null
  /** Mindestzahl der Zyklen (nur `cycles`). */
  minCycles: number | null
}

/** Übung für Schritte ohne bestimmte Übung: Hampelmann (eigene Kamerazählung, ganzer Körper im Bild). */
export const FREE_RULE = 'jumping_jack'
export const MIN_CYCLES = 20

const step = (id: ProtocolStepId, no: number, kind: StepKind, ruleId: string | null, target: number | null = null, minCycles: number | null = null): ProtocolStepDef => ({ id, no, kind, ruleId, target, minCycles })

export const PROTOCOL_STEPS: readonly ProtocolStepDef[] = [
  step('camera_basic', 1, 'run', FREE_RULE),
  step('camera_switch', 2, 'run', FREE_RULE),
  step('skeleton', 3, 'run', FREE_RULE),
  step('squat', 4, 'reps', 'back_squat', 10),
  step('push_up', 5, 'reps', 'push_up', 10),
  step('biceps_curl', 6, 'reps', 'biceps_curl', 10),
  step('lunge', 7, 'reps', 'lunge', 10),
  step('shoulder_press', 8, 'reps', 'shoulder_press', 10),
  step('bad_angle', 9, 'run', FREE_RULE),
  step('occlusion', 10, 'run', FREE_RULE),
  step('tracking_loss', 11, 'run', FREE_RULE),
  step('open_close', 12, 'cycles', FREE_RULE, null, MIN_CYCLES),
  step('model_compare', 13, 'bench', null),
  step('energy', 14, 'energy', null),
]

export const stepDef = (id: ProtocolStepId): ProtocolStepDef => PROTOCOL_STEPS.find((s) => s.id === id)!

export type Verdict = 'passed' | 'defect' | 'not_tested'
export const VERDICTS: readonly Verdict[] = ['passed', 'defect', 'not_tested']

/** Kurze Abschrift eines Durchgangs des Prüfmodus. */
export interface RunLink {
  runId: string
  at: string
  ruleId: string
  status: 'completed' | 'aborted'
  /** Kamera laut Browser: `user` (vorn), `environment` (hinten) oder anderes; null unbekannt. */
  facing: string | null
  autoReps: number | null
  referenceReps: number | null
  countError: number | null
  inferenceFps: number | null
  poseShare: number | null
  trackingLosses: number | null
  lostS: number | null
  model: string | null
  delegate: string | null
}

/** Ein Zyklus «Kamera öffnen und schließen». */
export interface CycleRecord {
  n: number
  at: string
  /** Kamerabild kam an (Spur vorhanden). */
  cameraLive: boolean
  /** Erkennung geladen. */
  modelLoaded: boolean
  /** Letzte Stufe der Kamerazählung beim Schließen. */
  stage: string | null
  loadMs: number | null
  /** JS-Speicher beim Schließen (MB), nur wo der Browser ihn nennt; sonst null. */
  heapMb: number | null
  error: string | null
}

/** Ein Messwert des Modellvergleichs. `available: false` = nicht im Bau oder nicht ladbar. */
export interface BenchEntry {
  model: string
  delegate: string | null
  resolution: number | null
  available: boolean
  inferenceFps: number | null
  procMsMedian: number | null
  procMsP95: number | null
  poseShare: number | null
  loadMs: number | null
  error: string | null
}

export type Availability = 'available' | 'unavailable'

/** Akku und Wärme: was der Browser anbietet, und die zuletzt verknüpfte Messung. */
export interface EnergyProbe {
  checkedAt: string
  battery: Availability
  pressure: Availability
  memory: Availability
  /** Verknüpfte Messung (freie Messung oder Durchgang); null ohne. */
  source: { kind: 'session' | 'run'; id: string } | null
  durationS: number | null
  batteryStartPct: number | null
  batteryEndPct: number | null
  /** Zahl der gemeldeten CPU-Druckzustände und der höchste; null, wenn nicht verfügbar. */
  pressureStates: number | null
  pressureMax: string | null
}

export interface ProtocolStepResult {
  verdict: Verdict
  note: string
  /** Zuletzt bearbeitet; null = noch nicht angefasst. */
  updatedAt: string | null
  runs: RunLink[]
  cycles: CycleRecord[]
  bench: BenchEntry[] | null
  energy: EnergyProbe | null
}

export interface DeviceProtocol {
  format: typeof PROTOCOL_FORMAT
  version: typeof PROTOCOL_VERSION
  id: string
  device: typeof PROTOCOL_DEVICE
  startedAt: string
  updatedAt: string
  steps: Record<ProtocolStepId, ProtocolStepResult>
}

/** Höchstens so viele Durchgänge und Zyklen je Schritt (die Ablage bleibt klein). */
export const MAX_LINKS = 20
export const MAX_CYCLES = 100
export const MAX_NOTE = 500

const emptyStep = (): ProtocolStepResult => ({ verdict: 'not_tested', note: '', updatedAt: null, runs: [], cycles: [], bench: null, energy: null })

export function newProtocol(id: string, now: string): DeviceProtocol {
  const steps = {} as Record<ProtocolStepId, ProtocolStepResult>
  for (const s of PROTOCOL_STEPS) steps[s.id] = emptyStep()
  return { format: PROTOCOL_FORMAT, version: PROTOCOL_VERSION, id, device: PROTOCOL_DEVICE, startedAt: now, updatedAt: now, steps }
}

/** Gelesenes Protokoll auf die aktuellen Schritte bringen (fehlende ergänzen, Fremdes verwerfen); null bei Unbrauchbarem. */
export function normalizeProtocol(raw: unknown): DeviceProtocol | null {
  if (!raw || typeof raw !== 'object') return null
  const p = raw as Partial<DeviceProtocol>
  if (p.format !== PROTOCOL_FORMAT || typeof p.id !== 'string' || typeof p.startedAt !== 'string') return null
  const base = newProtocol(p.id, p.startedAt)
  base.updatedAt = typeof p.updatedAt === 'string' ? p.updatedAt : p.startedAt
  const got = (p.steps ?? {}) as Partial<Record<ProtocolStepId, Partial<ProtocolStepResult>>>
  for (const s of PROTOCOL_STEPS) {
    const r = got[s.id]
    if (!r || typeof r !== 'object') continue
    base.steps[s.id] = {
      verdict: VERDICTS.includes(r.verdict as Verdict) ? (r.verdict as Verdict) : 'not_tested',
      note: typeof r.note === 'string' ? r.note.slice(0, MAX_NOTE) : '',
      updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : null,
      runs: Array.isArray(r.runs) ? r.runs.slice(-MAX_LINKS) : [],
      cycles: Array.isArray(r.cycles) ? r.cycles.slice(-MAX_CYCLES) : [],
      bench: Array.isArray(r.bench) ? r.bench : null,
      energy: r.energy && typeof r.energy === 'object' ? r.energy : null,
    }
  }
  return base
}

const patch = (p: DeviceProtocol, id: ProtocolStepId, now: string, change: (s: ProtocolStepResult) => Partial<ProtocolStepResult>): DeviceProtocol => {
  const cur = p.steps[id]
  return { ...p, updatedAt: now, steps: { ...p.steps, [id]: { ...cur, ...change(cur), updatedAt: now } } }
}

export const setVerdict = (p: DeviceProtocol, id: ProtocolStepId, verdict: Verdict, now: string) => patch(p, id, now, () => ({ verdict }))
export const setNote = (p: DeviceProtocol, id: ProtocolStepId, note: string, now: string) => patch(p, id, now, () => ({ note: note.slice(0, MAX_NOTE) }))

/** Durchgang anhängen (oder ersetzen, falls schon verknüpft). */
export const linkRun = (p: DeviceProtocol, id: ProtocolStepId, link: RunLink, now: string) =>
  patch(p, id, now, (s) => ({ runs: [...s.runs.filter((r) => r.runId !== link.runId), link].slice(-MAX_LINKS) }))

/** Zyklus anhängen; die Nummer zählt fortlaufend weiter. */
export const addCycle = (p: DeviceProtocol, id: ProtocolStepId, cycle: Omit<CycleRecord, 'n'>, now: string) =>
  patch(p, id, now, (s) => ({ cycles: [...s.cycles, { ...cycle, n: (s.cycles.at(-1)?.n ?? 0) + 1 }].slice(-MAX_CYCLES) }))

export const setBench = (p: DeviceProtocol, id: ProtocolStepId, bench: BenchEntry[], now: string) => patch(p, id, now, () => ({ bench }))
export const setEnergyProbe = (p: DeviceProtocol, id: ProtocolStepId, energy: EnergyProbe, now: string) => patch(p, id, now, () => ({ energy }))

/** Schritt zurücksetzen (Messwerte, Urteil und Notiz). */
export const resetStep = (p: DeviceProtocol, id: ProtocolStepId, now: string): DeviceProtocol => ({ ...p, updatedAt: now, steps: { ...p.steps, [id]: emptyStep() } })

export interface ProtocolProgress {
  total: number
  /** Angefasste Schritte (Urteil, Notiz oder Messung). */
  touched: number
  passed: number
  defect: number
  /** Ausdrücklich oder noch nicht geprüft. */
  notTested: number
}

export function protocolProgress(p: DeviceProtocol): ProtocolProgress {
  const out: ProtocolProgress = { total: PROTOCOL_STEPS.length, touched: 0, passed: 0, defect: 0, notTested: 0 }
  for (const s of PROTOCOL_STEPS) {
    const r = p.steps[s.id]
    if (r.updatedAt) out.touched++
    if (r.verdict === 'passed') out.passed++
    else if (r.verdict === 'defect') out.defect++
    else out.notTested++
  }
  return out
}

/** Erster Schritt ohne Urteil «bestanden» oder «Mangel»; sonst der letzte. */
export function nextOpenStep(p: DeviceProtocol): ProtocolStepId {
  return (PROTOCOL_STEPS.find((s) => p.steps[s.id].verdict === 'not_tested' && !p.steps[s.id].updatedAt) ?? PROTOCOL_STEPS[PROTOCOL_STEPS.length - 1]).id
}

export interface RepsSummary {
  /** Abgeschlossene Durchgänge mit Referenz und Erkennung. */
  runs: number
  exact: number
  referenceReps: number
  detectedReps: number
  overCounted: number
  underCounted: number
}

/** Zählschritt: Erkennung gegen die Zahl des Prüfers — nur Summen, keine abgeleitete «Genauigkeit». */
export function repsSummary(links: readonly RunLink[]): RepsSummary {
  const out: RepsSummary = { runs: 0, exact: 0, referenceReps: 0, detectedReps: 0, overCounted: 0, underCounted: 0 }
  for (const l of links) {
    if (l.status !== 'completed' || l.referenceReps == null || l.autoReps == null) continue
    const e = l.autoReps - l.referenceReps
    out.runs++
    out.referenceReps += l.referenceReps
    out.detectedReps += l.autoReps
    if (e === 0) out.exact++
    else if (e > 0) out.overCounted += e
    else out.underCounted += -e
  }
  return out
}

export interface CycleSummary {
  count: number
  live: number
  failed: number
  /** Erreicht die Mindestzahl (Schritt 12: 20). */
  reachedMin: boolean
  /** JS-Speicher beim ersten und letzten Schließen und höchster Wert; null, wenn nicht verfügbar. */
  heapFirstMb: number | null
  heapLastMb: number | null
  heapMaxMb: number | null
}

export function cycleSummary(cycles: readonly CycleRecord[], min = MIN_CYCLES): CycleSummary {
  const heaps = cycles.map((c) => c.heapMb).filter((v): v is number => v != null && Number.isFinite(v))
  const live = cycles.filter((c) => c.cameraLive).length
  return {
    count: cycles.length,
    live,
    failed: cycles.length - live,
    reachedMin: cycles.length >= min,
    heapFirstMb: heaps.length ? heaps[0] : null,
    heapLastMb: heaps.length ? heaps[heaps.length - 1] : null,
    heapMaxMb: heaps.length ? Math.max(...heaps) : null,
  }
}

/** Kameras, die in den Durchgängen eines Schritts liefen (Schritt 2: vorn und hinten). */
export function facingsSeen(links: readonly RunLink[]): string[] {
  return [...new Set(links.map((l) => l.facing).filter((f): f is string => !!f))].sort()
}
