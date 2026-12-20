/**
 * Zusammenfassung nach dem Satz (R12.8): die Wiederholungen im Vergleich
 * (Dauer, Umfang, Tempo gegen den Satzbeginn, jeweils mit Fehlerband), die
 * Hinweise des Satzes (alles Belegte, je Konfliktgruppe einmal) und — wenn
 * frühere Sätze übergeben werden — der Vergleich mit früheren Einheiten.
 *
 * Messwerte, keine Urteile. Wo keine Unsicherheit bestimmbar ist, steht
 * kein Vergleich (null), nicht «gleich».
 *
 * Rein.
 */
import type { CameraVelocityLoss, Rep, RepPhase, SkippedCycle } from '@/domain/repCounter'
import type { UnassessableReason } from '@/domain/motionModels/types'
import type { Detection } from './detect'
import type { HistoryComparison } from './history'
import { repQuality, type SetStartReference } from './observe'
import type { PlannedHint } from './types'
import { assessTempo, type TempoAssessment, type TempoBands } from '@/domain/repTempo'
import { compareToReference, type ReferenceComparison, type ReferenceRepsV1 } from '@/domain/referenceReps'

export interface RepRow {
  index: number
  timed: boolean
  /** Dauer der Wiederholung (s, erster Weg + Rückweg bis zur Zählung); null ohne belastbare Zeit. */
  durationS: number | null
  /** Dauer des ersten Wegs und des Rückwegs (s); null ohne belastbare Zeit. */
  firstS: number | null
  secondS: number | null
  /** Art der beiden Wege (exzentrisch/konzentrisch bzw. hin/zurück, aus `Rep.phases`). */
  phases: [RepPhase['kind'], RepPhase['kind']]
  /** Bewegungsumfang der Zählgröße (Grad bzw. Prozent). */
  rom: number
  /** Abweichung zum Satzbeginn; null für die Referenz selbst oder ohne Messfehler. */
  romDelta: number | null
  /** 'below'/'above' nur über dem Messfehler; 'within' im Messfehler; null = kein Vergleich. */
  romVsStart: 'below' | 'above' | 'within' | null
  /** Tempo in Prozent des Satzbeginns (100 = gleich); null ohne belastbare Zeit. */
  tempoPct: number | null
  /** 'slower'/'faster' nur über dem Fehlerband; 'within' darin; null = kein Vergleich. */
  tempoVsStart: 'slower' | 'faster' | 'within' | null
  /** Teil der Referenz «Satzbeginn». */
  reference: boolean
  /** Messqualität (0–1); null = unbekannt. */
  quality: number | null
}

export interface SetSummary {
  ruleId: string
  unit: 'deg' | 'percent'
  count: number
  rows: RepRow[]
  /** Referenz des Umfangs und Unsicherheit je Wiederholung; null = nicht bestimmbar. */
  romReference: SetStartReference | null
  romU: number | null
  velocityLoss: CameraVelocityLoss | null
  /**
   * Tempo und Umfang getrennt (R12.19c, `domain/repTempo.ts`): Kenngrößen je
   * Wiederholung und die Aussage zur letzten gegen den Satzbeginn. Ersetzt in
   * der Anzeige die Zeile «Tempoverlust» (Grad/s vermengt Umfang und Tempo).
   */
  tempo: TempoAssessment
  /**
   * Satz gegen die eigenen Referenzwiederholungen der Kalibrierung (R12.19c):
   * Umfang und Dauer, nur über dem Messfehler beider Seiten; null ohne
   * passende Referenz (Übung, Ansicht, Modell).
   */
  reference: ReferenceComparison | null
  /** Nicht gezählte Zyklen (ohne das Abfangen nach Sprüngen). */
  notCounted: { total: number; unassessable: Partial<Record<UnassessableReason, number>>; rejected: number; rejectedBy: Partial<Record<string, number>> }
  hints: PlannedHint[]
  history: HistoryComparison | null
  /** Ungültige Eingänge aus Nachbarpaketen (Anzahl). */
  contractIssues: number
}

const round1 = (v: number) => Math.round(v * 10) / 10

/**
 * Die Zeile zum Tempoverlust im Satz (Zähler live und Zusammenfassung).
 * `velocityLossPercent` ist negativ, wenn die letzte Wiederholung schneller
 * war als die schnellere der ersten zwei — das ist kein Verlust. Dann steht
 * die Zahl als Zuwachs ohne Minus in der Zeile `gain` (R12.18; vorher
 * «Tempoverlust … −-25 %»). Im Messfehler wie bisher keine Zahl.
 */
export type LossLine =
  | { key: 'lossNone' }
  | { key: 'lossUnknown' }
  | { key: 'lossNoise'; band: number }
  | { key: 'loss' | 'gain'; percent: number; band: number }

export function lossLine(count: number, loss: CameraVelocityLoss | null): LossLine {
  if (count < 2) return { key: 'lossNone' }
  if (!loss || loss.bandPct == null) return { key: 'lossUnknown' }
  if (loss.withinNoise) return { key: 'lossNoise', band: loss.bandPct }
  return loss.percent < 0 ? { key: 'gain', percent: -loss.percent, band: loss.bandPct } : { key: 'loss', percent: loss.percent, band: loss.bandPct }
}

export function summarizeSet(o: {
  ruleId: string
  /** Richtung der Wege (für die Hebephase); ohne sie gilt die Gesamtdauer. */
  firstPhase?: 'eccentric' | 'concentric' | null
  tempoBands?: TempoBands | null
  reference?: ReferenceRepsV1 | null
  noise?: number | null
  unit: 'deg' | 'percent'
  reps: readonly Rep[]
  skipped: readonly SkippedCycle[]
  velocityLoss: CameraVelocityLoss | null
  detection: Detection
  hints: readonly PlannedHint[]
}): SetSummary {
  const { rom, tempo } = o.detection
  const romBy = new Map(rom.obs.map((x) => [x.reps[0], x]))
  const tempoBy = new Map(tempo.obs.map((x) => [x.reps[0], x]))
  const refReps = new Set(rom.reference?.reps ?? [])
  const timed = o.reps.filter((r) => r.timed)
  const tempoRef = new Set(timed.slice(0, 2).map((r) => r.index))
  const rows = o.reps.map((r): RepRow => {
    const ro = romBy.get(r.index)
    const to = tempoBy.get(r.index)
    return {
      index: r.index,
      timed: r.timed,
      durationS: r.timed ? round1(r.phase1S + r.upS) : null,
      firstS: r.timed ? r.phase1S : null,
      secondS: r.timed ? r.upS : null,
      phases: [r.phases[0]?.kind ?? 'out', r.phases[1]?.kind ?? 'back'],
      rom: r.romDeg,
      romDelta: ro ? ro.delta : null,
      romVsStart: ro ? (ro.beyondError ? (ro.delta < 0 ? 'below' : 'above') : 'within') : null,
      tempoPct: r.timed && tempo.best ? Math.round((r.speed / tempo.best) * 100) : null,
      tempoVsStart: to ? (to.beyondError ? (to.delta < 0 ? 'slower' : 'faster') : 'within') : null,
      reference: refReps.has(r.index) || tempoRef.has(r.index),
      quality: repQuality(r),
    }
  })
  const skipped = o.skipped.filter((k) => k.assessment.reason !== 'landing')
  const unassessable: SetSummary['notCounted']['unassessable'] = {}
  const rejectedBy: SetSummary['notCounted']['rejectedBy'] = {}
  let rejected = 0
  for (const k of skipped) {
    if (k.assessment.verdict === 'unassessable') {
      const r = k.assessment.reason as UnassessableReason
      unassessable[r] = (unassessable[r] ?? 0) + 1
    } else {
      rejected++
      // Grund: das erste nicht erfüllte Merkmal bzw. «sequence» (Bewegungsmodell).
      const r = k.assessment.reason ?? 'sequence'
      rejectedBy[r] = (rejectedBy[r] ?? 0) + 1
    }
  }
  return {
    ruleId: o.ruleId,
    unit: o.unit,
    count: o.reps.length,
    rows,
    romReference: rom.reference,
    romU: rom.uRep,
    velocityLoss: o.velocityLoss,
    tempo: assessTempo({ rule: { firstPhase: o.firstPhase ?? null }, reps: o.reps, bands: o.tempoBands ?? null }),
    reference: o.reference ? compareToReference(o.reps, o.reference, { rule: { firstPhase: o.firstPhase ?? null }, noise: o.noise ?? null, bands: o.tempoBands ?? null }) : null,
    notCounted: { total: skipped.length, unassessable, rejected, rejectedBy },
    hints: [...o.hints],
    history: o.detection.history,
    contractIssues: o.detection.issues.length,
  }
}
