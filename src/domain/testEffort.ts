/**
 * Wie weit ein Test an die Grenze geht. Eine Stelle für beide Fragen
 * (Vorschläge zu den Schwellen, Nr. 5 und 45).
 */

// KYDON-Regel ohne Quelle: Unter RPE 8 war ein Maximaltest vielleicht nicht ausbelastet. Nur ein Vorbehalt, der Wert bleibt.
export const SUBMAXIMAL_RPE = 8

/*
 * Diese Tests gehen nach ihrer eigenen Vorschrift nicht oder nicht zwingend bis
 * zur Ausbelastung; eine tiefe RPE ist dort kein Mangel. Neuer Test nur mit
 * Beleg aus dem Katalogtext. Eine tiefe RPE hebt die Startbestätigung nicht auf.
 */
const LOW_EFFORT_FINE = new Set(['submax_efficiency_bike', 'hr_drift_test', 'vt1_talk_test', 'opener_simulation', 'downhill_run_test', 'lactate_step_test'])

/**
 * Tests, die nach ihrem eigenen Katalogtext NICHT an die Leistungsgrenze gehen.
 * Die Liste ist bewusst die Ausnahme: ein neuer Test verlangt die Bestätigung,
 * bis jemand ihn hier begründet einträgt.
 */
const START_WITHOUT_CONFIRMATION = new Set(['reaction_simple_tap', 'reaction_choice_tap', 'vt1_talk_test', 'submax_efficiency_bike', 'hr_drift_test'])

export const lowEffortIsFine = (slug: string): boolean => LOW_EFFORT_FINE.has(slug)
export const startsWithoutConfirmation = (slug: string): boolean => START_WITHOUT_CONFIRMATION.has(slug)
