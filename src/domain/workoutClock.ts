/**
 * Uhrenmotor für Training: Runden (Kampfsport), Tabata, EMOM, AMRAP,
 * Intervalle, «auf Zeit» und Leitern. Eine Uhr, viele Formen — alle sind eine
 * Folge von Phasen (Vorlauf, Arbeit, Pause, Auslaufen) mit fester Dauer.
 *
 * ZEIT IST NICHT ARBEIT: die Uhr weiß, was abgelaufen ist, nicht, was jemand
 * geschafft hat. Stationen, Leiterstufen, EMOM-Minuten und Sprints mit offenem
 * Ende zählen nur, wenn sie angetippt wurden ({@link tapProgress}).
 *
 * GEGEN DIE WANDUHR: die Anzeige rechnet aus Startzeit und Pausensumme, nie
 * aus gezählten Ticks. Ein gedrosselter Timer im Hintergrund oder ein
 * neu geladener Bildschirm zeigt deshalb trotzdem die richtige Zeit.
 *
 * KEINE TRAININGSREGEL: die Voreinstellungen sind gängige Formate (eine
 * Boxrunde dauert drei Minuten, Tabata ist 8 × 20/10), keine Empfehlung,
 * was jemand trainieren soll. Jede Zahl lässt sich ändern.
 *
 * Rein: kein React, kein Speicher, keine eigene Uhr — die Zeit wird übergeben.
 */

export type ClockKind = 'rounds' | 'tabata' | 'emom' | 'amrap' | 'intervals' | 'forTime' | 'ladder'

/**
 * Wie eine Leiterstufe bei einseitigen Übungen gemeint ist: beide Seiten
 * zusammen oder je Seite. Vor dem Start festzulegen — sonst sind «32
 * Wiederholungen» zweideutig.
 */
export type RepSides = 'total' | 'each'

export interface ClockSpec {
  kind: ClockKind
  /** Arbeitszeit je Runde in Sekunden (AMRAP: Gesamtdauer). */
  workS: number
  /** Pause zwischen den Runden in Sekunden (EMOM und AMRAP: 0). */
  restS: number
  /** Zahl der Runden (AMRAP: 1). */
  rounds: number
  /** Vorwarnung vor dem Ende einer Arbeitsphase in Sekunden (0 = keine). */
  warnS: number
  /** Vorlauf vor der ersten Runde in Sekunden. */
  prepS: number
  /** Blöcke zu je `rounds` Runden (fehlt = einer). */
  blocks?: number
  /** Pause zwischen zwei Blöcken in Sekunden. */
  blockRestS?: number
  /** Auslaufen nach der letzten Arbeit, eigene Phase (fehlt = keins). */
  cooldownS?: number
  /** Arbeit endet mit einem Tipp (Sprint), `workS` ist nur die Obergrenze. */
  openWork?: boolean
  /** Strecke je Runde in Metern (Sprint). */
  metres?: number
  /** Wiederholungen je Station (AMRAP, auf Zeit) bzw. je Stufe (Leiter). */
  steps?: number[]
  sides?: RepSides
  /** «Auf Zeit» mit Lauf und Station im Wechsel: je Runde zwei Tipps, jeder hält die Zeit fest ({@link legTimes}). `metres` ist dann die Laufstrecke. */
  legs?: true
}

export type PhaseKind = 'prep' | 'work' | 'rest' | 'cooldown'

export interface Phase {
  kind: PhaseKind
  /** Runde, zu der die Phase gehört (1-basiert, über alle Blöcke; Vorlauf: 0). */
  round: number
  durationS: number
  /** Beginn relativ zum Start in Sekunden. */
  startS: number
}

export interface ClockState {
  phaseIndex: number
  phase: Phase | null
  /** Restzeit der laufenden Phase in Sekunden (gebrochen). */
  remainingS: number
  /** Laufende Runde (0 im Vorlauf). */
  round: number
  /** Vorwarnung aktiv: Arbeitsphase und Restzeit ≤ warnS. */
  warn: boolean
  done: boolean
  /** Gesamtdauer aller Phasen in Sekunden. */
  totalS: number
  elapsedS: number
}

export const CLOCK_LIMITS = {
  workS: { min: 5, max: 3600 },
  restS: { min: 0, max: 900 },
  rounds: { min: 1, max: 99 },
  warnS: { min: 0, max: 60 },
  prepS: { min: 0, max: 60 },
  blocks: { min: 1, max: 10 },
  blockRestS: { min: 0, max: 900 },
  cooldownS: { min: 0, max: 1800 },
} as const

/** Kurze Serien (z. B. 3 s am Sandsack) gibt es nur bei Intervallen. */
const MIN_INTERVAL_WORK_S = 2
export const MAX_STEPS = 20
const MAX_STEP_REPS = 999

/**
 * Übliche Formate als Startpunkt, keine Trainingsregel und kein geprüftes
 * Wettkampfreglement (Rundenzeiten unterscheiden sich nach Verband, Alter und
 * Klasse); jede Zahl bleibt änderbar.
 */
export const CLOCK_PRESETS: Record<string, ClockSpec> = {
  boxing: { kind: 'rounds', workS: 180, restS: 60, rounds: 12, warnS: 10, prepS: 10 },
  mma: { kind: 'rounds', workS: 300, restS: 60, rounds: 3, warnS: 10, prepS: 10 },
  grappling: { kind: 'rounds', workS: 360, restS: 60, rounds: 5, warnS: 10, prepS: 10 },
  tabata: { kind: 'tabata', workS: 20, restS: 10, rounds: 8, warnS: 3, prepS: 10 },
  emom: { kind: 'emom', workS: 60, restS: 0, rounds: 10, warnS: 5, prepS: 10 },
  amrap: { kind: 'amrap', workS: 720, restS: 0, rounds: 1, warnS: 10, prepS: 10 },
  intervals: { kind: 'intervals', workS: 40, restS: 20, rounds: 10, warnS: 3, prepS: 10 },
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number.isFinite(v) ? v : lo)))

const KINDS: readonly ClockKind[] = ['rounds', 'tabata', 'emom', 'amrap', 'intervals', 'forTime', 'ladder']

/** Eine einzige Arbeitsphase, Fortschritt nur über Antippen. */
export const isTapped = (kind: ClockKind): boolean => kind === 'amrap' || kind === 'forTime' || kind === 'ladder'
/** Die Uhr zeigt die verstrichene statt der verbleibenden Zeit. */
export const countsUp = (spec: ClockSpec): boolean => spec.kind === 'forTime' || spec.kind === 'ladder' || spec.openWork === true
/** Alle Arbeitsphasen einer Vorgabe über alle Blöcke. */
export const totalRounds = (spec: ClockSpec): number => (isTapped(spec.kind) ? 1 : spec.rounds * (spec.blocks ?? 1))

const cleanSteps = (raw: unknown): number[] =>
  Array.isArray(raw) ? raw.filter((n): n is number => typeof n === 'number' && Number.isFinite(n)).slice(0, MAX_STEPS).map((n) => clamp(n, 1, MAX_STEP_REPS)) : []

/** «5, 7, 8» oder «2/4/6» als Zahlenfolge lesen. */
export const parseSteps = (text: string): number[] => cleanSteps((text.match(/\d+/g) ?? []).map(Number))

/** Eine Vorgabe in die erlaubten Grenzen bringen; EMOM und angetippte Formen haben keine Pause. */
export function normalizeClock(spec: ClockSpec): ClockSpec {
  const kind: ClockKind = KINDS.includes(spec.kind) ? spec.kind : 'rounds'
  const tapped = isTapped(kind)
  const workS = clamp(spec.workS, kind === 'intervals' ? MIN_INTERVAL_WORK_S : CLOCK_LIMITS.workS.min, CLOCK_LIMITS.workS.max)
  const blocks = tapped || kind === 'emom' ? 1 : clamp(spec.blocks ?? 1, CLOCK_LIMITS.blocks.min, CLOCK_LIMITS.blocks.max)
  const blockRestS = clamp(spec.blockRestS ?? 0, CLOCK_LIMITS.blockRestS.min, CLOCK_LIMITS.blockRestS.max)
  const cooldownS = clamp(spec.cooldownS ?? 0, CLOCK_LIMITS.cooldownS.min, CLOCK_LIMITS.cooldownS.max)
  const legs = kind === 'forTime' && spec.legs === true
  const steps = tapped && !legs ? cleanSteps(spec.steps) : []
  const metres = spec.metres ? clamp(spec.metres, 1, 10_000) : 0
  return {
    kind,
    workS,
    restS: kind === 'emom' || tapped ? 0 : clamp(spec.restS, CLOCK_LIMITS.restS.min, CLOCK_LIMITS.restS.max),
    rounds: kind === 'amrap' || kind === 'ladder' ? 1 : clamp(spec.rounds, CLOCK_LIMITS.rounds.min, CLOCK_LIMITS.rounds.max),
    warnS: Math.min(clamp(spec.warnS, CLOCK_LIMITS.warnS.min, CLOCK_LIMITS.warnS.max), Math.floor(workS / 2)),
    prepS: clamp(spec.prepS, CLOCK_LIMITS.prepS.min, CLOCK_LIMITS.prepS.max),
    // Nur gesetzt, wenn es sie gibt: ein einfacher Zwischenstand bleibt, wie er war.
    ...(blocks > 1 ? { blocks, blockRestS } : {}),
    ...(cooldownS > 0 ? { cooldownS } : {}),
    ...(spec.openWork === true && !tapped ? { openWork: true } : {}),
    ...(metres > 0 ? { metres } : {}),
    ...(legs ? { legs: true as const } : {}),
    ...(steps.length > 0 ? { steps } : {}),
    ...(steps.length > 0 && (spec.sides === 'total' || spec.sides === 'each') ? { sides: spec.sides } : {}),
  }
}

/** Die Phasen einer Vorgabe; nach der letzten Arbeitsphase keine Pause, höchstens das Auslaufen. */
export function clockPhases(input: ClockSpec): Phase[] {
  const spec = normalizeClock(input)
  const out: Phase[] = []
  let t = 0
  const push = (kind: PhaseKind, round: number, durationS: number) => {
    if (durationS <= 0) return
    out.push({ kind, round, durationS, startS: t })
    t += durationS
  }
  const total = totalRounds(spec)
  push('prep', 0, spec.prepS)
  for (let r = 1; r <= total; r++) {
    push('work', r, spec.workS)
    if (r < total) push('rest', r, spec.blocks != null && r % spec.rounds === 0 ? (spec.blockRestS ?? 0) : spec.restS)
  }
  push('cooldown', total, spec.cooldownS ?? 0)
  return out
}

const sumOf = (spec: ClockSpec, kind: PhaseKind) => clockPhases(spec).reduce((s, p) => s + (p.kind === kind ? p.durationS : 0), 0)
/** Geplante Arbeitszeit, ohne Vorlauf, Pausen und Auslaufen. */
export const plannedWorkS = (spec: ClockSpec): number => sumOf(spec, 'work')
/** Geplante Pausen zwischen den Runden, ohne Auslaufen. */
export const plannedRestS = (spec: ClockSpec): number => sumOf(spec, 'rest')

/** Stand einer angetippten Form (AMRAP, auf Zeit, Leiter). */
export interface TapProgress {
  /** Fertige Runden (Leiter: fertige Stufen). */
  rounds: number
  /** Laufende Station bzw. Stufe, 0-basiert. */
  station: number
  /** Wiederholungen der laufenden Station; ohne Angabe null. */
  stepReps: number | null
  /** Wiederholungen aller fertigen Stationen, beide Seiten zusammen; ohne Angabe null. */
  reps: number | null
  /** Dasselbe je Seite, wenn die Angabe je Seite gilt. */
  repsPerSide: number | null
  /** Alles Geplante ist angetippt (AMRAP: nie). */
  finished: boolean
}

export function tapProgress(input: ClockSpec, taps: number): TapProgress {
  const spec = normalizeClock(input)
  const steps = spec.steps ?? []
  const n = spec.legs ? 2 : Math.max(1, steps.length)
  const limit = spec.kind === 'ladder' ? steps.length : spec.kind === 'forTime' ? spec.rounds * n : Number.POSITIVE_INFINITY
  const done = Math.min(limit, Math.max(0, Math.floor(taps)))
  const finished = Number.isFinite(limit) && done >= limit
  const station = done % n
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0)
  const base = steps.length ? Math.floor(done / n) * sum(steps) + sum(steps.slice(0, station)) : null
  return {
    rounds: spec.kind === 'ladder' ? done : Math.floor(done / n),
    station,
    stepReps: steps.length && !finished ? steps[station] : null,
    reps: base == null ? null : spec.sides === 'each' ? base * 2 : base,
    repsPerSide: base != null && spec.sides === 'each' ? base : null,
    finished,
  }
}

/**
 * Zeiten der Abschnitte aus den Tipps (Laufzeit der Uhr in Sekunden): Lauf,
 * Station, Lauf … Der Weg dazwischen steckt im nächsten Abschnitt, denn
 * getippt wird am Ende eines Abschnitts.
 */
export function legTimes(splits: readonly number[], prepS: number): { run: number[]; station: number[] } {
  const out = { run: [] as number[], station: [] as number[] }
  splits.forEach((at, i) => (i % 2 === 0 ? out.run : out.station).push(Math.max(0, at - (i === 0 ? prepS : splits[i - 1]))))
  return out
}

export const clockTotalS = (spec: ClockSpec): number => clockPhases(spec).reduce((s, p) => s + p.durationS, 0)

/** Zustand der Uhr nach `elapsedS` Sekunden Laufzeit (ohne Pausen des Nutzers). */
export function clockAt(spec: ClockSpec, elapsedS: number): ClockState {
  const norm = normalizeClock(spec)
  const phases = clockPhases(norm)
  const totalS = phases.reduce((s, p) => s + p.durationS, 0)
  const e = Math.max(0, elapsedS)
  if (e >= totalS) {
    const last = phases[phases.length - 1] ?? null
    return { phaseIndex: phases.length - 1, phase: last, remainingS: 0, round: totalRounds(norm), warn: false, done: true, totalS, elapsedS: totalS }
  }
  const phaseIndex = phases.findIndex((p) => e < p.startS + p.durationS)
  const phase = phases[phaseIndex]
  const remainingS = phase.startS + phase.durationS - e
  return {
    phaseIndex,
    phase,
    remainingS,
    round: phase.round,
    warn: phase.kind === 'work' && norm.warnS > 0 && remainingS <= norm.warnS,
    done: false,
    totalS,
    elapsedS: e,
  }
}

/**
 * Laufzeit aus Wanduhr: Start, Summe der abgeschlossenen Pausen und ggf. der
 * Beginn der laufenden Pause. Alles in Millisekunden.
 */
export function runningMs(startedAt: number, pausedMs: number, pausedAt: number | null, now: number): number {
  return Math.max(0, (pausedAt ?? now) - startedAt - pausedMs)
}

/**
 * Was zwischen zwei Zuständen hörbar werden soll: Phasenwechsel, Beginn der
 * Vorwarnung, letzte drei Sekunden (einmal je Sekunde), Ende.
 */
export type ClockCue = { kind: 'phase'; phase: PhaseKind; round: number } | { kind: 'warn' } | { kind: 'count'; n: number } | { kind: 'done' }

export function clockCues(prev: ClockState, next: ClockState): ClockCue[] {
  const out: ClockCue[] = []
  if (next.done && !prev.done) return [{ kind: 'done' }]
  if (next.done || !next.phase) return out
  if (next.phaseIndex !== prev.phaseIndex) out.push({ kind: 'phase', phase: next.phase.kind, round: next.round })
  else if (next.warn && !prev.warn) out.push({ kind: 'warn' })
  const sec = Math.ceil(next.remainingS)
  const prevSec = next.phaseIndex === prev.phaseIndex ? Math.ceil(prev.remainingS) : Number.POSITIVE_INFINITY
  if (sec <= 3 && sec >= 1 && sec < prevSec) out.push({ kind: 'count', n: sec })
  return out
}

/** m:ss oder h:mm:ss für Anzeigen. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds - 1e-9))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`
}
