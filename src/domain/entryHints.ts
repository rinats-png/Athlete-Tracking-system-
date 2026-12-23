import { CS_MIN_SHARE_OF_LONGEST, jumpHeightFromFlightTime, jumpProfileLine, jumpProfilePoints, samozinoJumpProfile } from '@/domain/fieldPhysiology'

/**
 * Widersprüche innerhalb einer Messung, bei denen die Rechnung keinen oder nur
 * einen unsicheren Wert liefert. Eine Stelle für beides: der Hinweis am
 * Eingabefeld (`validation.ts`) und die Begründung am Ergebnis
 * (`dataQuality.ts`). Nichts davon sperrt das Speichern.
 */

type Values = Record<string, number | null | undefined>
export interface EntryHint {
  /** Eingabefeld, an dem der Hinweis steht. */
  field: string
  messageKey: string
}

/**
 * Lauftempo im Koppeltest, dessen Zeit Rad und Lauf umfasst. Keine Zahl, wenn
 * nach Abzug der Radzeit keine mögliche Laufzeit bleibt; meist wurde dann nur
 * die Laufzeit eingetragen. 2:00 min je km ist dieselbe Untergrenze wie beim
 * Lauf der HYROX-Simulation und schneller als der Weltrekord über 1000 m (2:11,96).
 */
const FASTEST_RUN_S_PER_KM = 120
export function brickPace(totalS: number, bikeMin: number, runM: number): number | null {
  const pace = ((totalS - bikeMin * 60) / runM) * 1000
  return runM > 0 && pace >= FASTEST_RUN_S_PER_KM ? pace : null
}

/**
 * Warum aus 400 m und 200 m kein Schwellentempo entsteht. Unter dem Doppelten
 * der 200-m-Zeit wäre D′ negativ. Nach oben gilt dieselbe vorläufige
 * KYDON-Grenze wie im Lauftest: liegt CS weit unter dem Tempo der längeren
 * Strecke, war diese nicht maximal.
 */
export function swimCssIssue(t400: number, t200: number): 'quality.cssOrder' | 'quality.cssSpread' | null {
  if (t400 < 2 * t200) return 'quality.cssOrder'
  return 200 / (t400 - t200) < CS_MIN_SHARE_OF_LONGEST * (400 / t400) - 1e-9 ? 'quality.cssSpread' : null
}

/** Ab dieser mittleren Flugzeit je Sprung (rund 1,2 m Höhe) stimmt die Eingabe einer Serie nicht. Festlegung von KYDON. */
export const SERIES_MAX_FLIGHT_S = 1

/** Höhenunterschied grösser als die Strecke gibt es auf keinem Weg. */
export const climbTooSteep = (elevationM: number | null | undefined, distanceM: number | null | undefined): boolean =>
  elevationM != null && distanceM != null && elevationM > distanceM

/** Drei Elemente je Runde: mit dem dritten ist die Runde voll, mehr als zwei bleiben nie übrig. */
export const GRAPPLING_MAX_PARTIAL = 2

/**
 * Widersprüche, die den Hauptwert oder seine Vorgaben unmöglich machen. Einmal
 * bestimmt: als Hinweis an der Eingabe und als Grund gegen jeden Vergleich
 * (`protocolMatch.ts`).
 */
export function impossibleEntry(testSlug: string, values: Values): { field: string; messageKey: 'quality.roundGap' | 'quality.powerOrder' | 'quality.climbOverDistance' | 'quality.partialReps' } | null {
  if (testSlug === 'combat_rounds') {
    const given = [1, 2, 3, 4, 5].map((n) => values[`round${n}Actions`] != null)
    const gap = given.findIndex((is, i) => !is && given.indexOf(true, i + 1) > i)
    if (gap >= 0) return { field: `round${gap + 1}Actions`, messageKey: 'quality.roundGap' }
  }
  if (testSlug === 'wingate_30s') {
    const { peakPowerW: peak, avgPowerW: avg, minPowerW: min } = values
    if (peak != null && avg != null && avg > peak) return { field: 'avgPowerW', messageKey: 'quality.powerOrder' }
    if (min != null && ((avg != null && min > avg) || (peak != null && min > peak))) return { field: 'minPowerW', messageKey: 'quality.powerOrder' }
  }
  if (testSlug === 'grappling_circuit_5min' && (values.partialReps ?? 0) > GRAPPLING_MAX_PARTIAL) return { field: 'partialReps', messageKey: 'quality.partialReps' }
  const climbKey = testSlug === 'uphill_run_test' ? 'elevationGainM' : testSlug === 'downhill_run_test' ? 'elevationLossM' : null
  if (climbKey && climbTooSteep(values[climbKey], values.distanceM)) return { field: climbKey, messageKey: 'quality.climbOverDistance' }
  return null
}

/** Kleinste Zusatzlast, die die Anleitung des Sprungprofils vorschlägt, als Anteil der Körpermasse. Keine Gültigkeitsgrenze. */
const FV_SUGGESTED_LOAD_SHARE = 0.25

export function entryHints(testSlug: string, values: Values | undefined, bodyWeightKg?: number | null): EntryHint[] {
  if (!values) return []
  const hints: EntryHint[] = []
  const { time200S, time400S, durationSeconds, bikeMinutes, runDistanceM } = values

  if (testSlug === 'swim_css_test' && time400S != null && time200S != null) {
    const issue = swimCssIssue(time400S, time200S)
    if (issue) hints.push({ field: 'time400S', messageKey: issue })
  }

  if (testSlug === 'brick_bike_run' && durationSeconds != null && bikeMinutes != null && runDistanceM != null && brickPace(durationSeconds, bikeMinutes, runDistanceM) == null) {
    hints.push({ field: 'durationSeconds', messageKey: 'quality.brickTotal' })
  }

  const impossible = impossibleEntry(testSlug, values)
  if (impossible) hints.push(impossible)

  const { jumpCount, totalHeightCm, contactTimeMs, flightTimeMs, reboundHeightCm, reps, repsFirst30 } = values
  // Dieselbe Grenze wie bei der Flugzeit je Sprung, als Höhe.
  if (testSlug === 'repeated_jump_15s' && jumpCount != null && jumpCount > 0 && totalHeightCm != null && totalHeightCm / jumpCount > jumpHeightFromFlightTime(SERIES_MAX_FLIGHT_S)!) {
    hints.push({ field: 'totalHeightCm', messageKey: 'quality.jumpMean' })
  }
  if (testSlug === 'drop_jump_rsi' && contactTimeMs != null && flightTimeMs == null && reboundHeightCm == null) {
    hints.push({ field: 'flightTimeMs', messageKey: 'quality.rsiNoHeight' })
  }
  if (reps != null && repsFirst30 != null && repsFirst30 > reps) hints.push({ field: 'repsFirst30', messageKey: 'quality.repsFirst30' })

  if (testSlug === 'fv_profile_jump') {
    // Eine halbe Angabe geht nicht in das Profil ein.
    for (const n of [1, 2]) {
      const [load, height] = [values[`load${n}Kg`], values[`sjHeight${n}Cm`]]
      if ((load == null) !== (height == null)) hints.push({ field: load == null ? `load${n}Kg` : `sjHeight${n}Cm`, messageKey: 'quality.fvPair' })
    }
    const loads = [[0, 'sjHeight0Cm'], [values.load1Kg, 'sjHeight1Cm'], [values.load2Kg, 'sjHeight2Cm']] as const
    const points = loads.flatMap(([addedKg, key]) => (addedKg == null || values[key] == null ? [] : [{ addedKg, jumpHeightCm: values[key] as number }]))
    const heaviest = Math.max(...points.map((p) => p.addedKg))
    if (points.length >= 2 && !jumpProfilePoints(points)) {
      hints.push({ field: values.sjHeight2Cm != null && values.load2Kg != null ? 'sjHeight2Cm' : 'sjHeight1Cm', messageKey: 'quality.fvOrder' })
    } else if (points.length >= 2 && bodyWeightKg) {
      if (values.pushOffCm && !samozinoJumpProfile(bodyWeightKg, values.pushOffCm / 100, points)) {
        hints.push({ field: values.load2Kg != null ? 'sjHeight2Cm' : 'sjHeight1Cm', messageKey: jumpProfileLine(bodyWeightKg, values.pushOffCm / 100, points) ? 'quality.fvUnstable' : 'quality.fvNoLine' })
      }
      if (Math.round((heaviest / bodyWeightKg) * 100) < FV_SUGGESTED_LOAD_SHARE * 100) {
        hints.push({ field: values.load2Kg != null ? 'load2Kg' : 'load1Kg', messageKey: 'quality.fvNarrow' })
      }
    }
  }

  // Nach einer Minute Pause höher als am Ende: vertauscht oder verlesen.
  for (const [end, after] of [['hrEnd', 'hrAfter1min'], ['hrEndBpm', 'hrAfter60Bpm']]) {
    const [atEnd, later] = [values[end], values[after]]
    if (atEnd != null && later != null && later > atEnd) hints.push({ field: after, messageKey: 'quality.hrRise' })
  }
  return hints
}
