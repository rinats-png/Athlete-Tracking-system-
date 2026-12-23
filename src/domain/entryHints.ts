import { CS_MIN_SHARE_OF_LONGEST, jumpProfileLine, jumpProfilePoints, samozinoJumpProfile } from '@/domain/fieldPhysiology'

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

  if (testSlug === 'fv_profile_jump') {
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
