/**
 * Wie viel Anstrengung ein Test nach seiner eigenen Vorschrift verlangt.
 * EINE Liste für die Datenqualität, die Markierungen und die Startbestätigung
 * (Vorschläge zu den Schwellen, Nr. 5 und 45).
 */

// KYDON-Regel ohne Quelle: Unter RPE 8 war ein Maximaltest vielleicht nicht ausbelastet. Nur ein Vorbehalt, der Wert bleibt.
export const SUBMAXIMAL_RPE = 8

// Diese Tests gehen nach ihrer eigenen Vorschrift nicht oder nicht zwingend bis zur Ausbelastung; eine tiefe RPE ist dort kein Mangel.
// Die Liste ist bewusst die Ausnahme: ein neuer Test verlangt die Bestätigung, bis jemand ihn hier mit Beleg aus dem Katalogtext einträgt.
// Eine tiefe RPE hebt die Startbestätigung nicht auf.
const EFFORT: Record<string, { lowRpeFine: boolean; startWithoutConfirmation: boolean }> = {
  submax_efficiency_bike: { lowRpeFine: true, startWithoutConfirmation: true },
  hr_drift_test: { lowRpeFine: true, startWithoutConfirmation: true },
  vt1_talk_test: { lowRpeFine: true, startWithoutConfirmation: true },
  opener_simulation: { lowRpeFine: true, startWithoutConfirmation: false },
  downhill_run_test: { lowRpeFine: true, startWithoutConfirmation: false },
  lactate_step_test: { lowRpeFine: true, startWithoutConfirmation: false },
  reaction_simple_tap: { lowRpeFine: false, startWithoutConfirmation: true },
  reaction_choice_tap: { lowRpeFine: false, startWithoutConfirmation: true },
}

export const lowEffortIsFine = (slug: string): boolean => EFFORT[slug]?.lowRpeFine ?? false

export const startsWithoutConfirmation = (slug: string): boolean => EFFORT[slug]?.startWithoutConfirmation ?? false
