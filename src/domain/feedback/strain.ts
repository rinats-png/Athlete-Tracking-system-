/**
 * Belastung im Satz: wann die Engine im Satz schweigt (R12.8).
 *
 * Während schwerer Übungen oder bei hoher Last spricht und zeigt die Engine
 * im Satz nur Aufnahme- oder Sicherheitshinweise; Beobachtungen und Urteile
 * kommen in der Pause bzw. in der Zusammenfassung.
 *
 * KEIN LASTGRENZWERT: KYDON kennt die relative Last eines Satzes nicht
 * verlässlich (kein gemessenes 1RM je Übung, kein %-Bezug im Kamerazähler),
 * und eine Grenze wie «ab x % 1RM» wäre ohne geprüfte Quelle erfunden. Darum
 * entscheidet — wie verlangt «im Zweifel nach Übungsart» — die Art der
 * Übung, und zwar vorsichtig:
 *
 * - `freeLoad`: freie Last, die über dem Kopf, auf dem Rumpf, vom Boden oder
 *   frei in der Hand geführt wird (Langhantel, Kurzhantel, Kettlebell). Die
 *   Last muss im Gleichgewicht gehalten werden; ein Blick auf das Telefon oder
 *   eine Ansage konkurriert um Aufmerksamkeit. Immer «schwer» — auch eine
 *   leichte Hantel, weil die Kamera die Last nicht kennt.
 * - `ballistic`: Sprünge und schnelle Abfangbewegungen (Landung). Immer «schwer».
 * - `guided`: Kabel und Maschine (Latzug, Kabelrudern, Butterfly): die Last
 *   ist geführt und fällt nicht auf den Körper. «normal».
 * - `bodyweight`: Körpergewicht ohne Zusatzlast. «normal» — mit angegebener
 *   Zusatzlast (Gewichtsweste, Dip-Gürtel: `weightKg > 0`) «schwer».
 *
 * Eine Regel ohne Eintrag gilt als `freeLoad` (im Zweifel schweigen). Wo eine
 * Regel mehrere Übungen abdeckt (z. B. vorgebeugtes Rudern und Australian
 * Pull-up), gilt die vorsichtigere Klasse.
 *
 * Rein: keine Logik außer Nachschlagen.
 */
import type { Strain } from './types'

export type LoadClass = 'freeLoad' | 'ballistic' | 'guided' | 'bodyweight'

/** Klasse je Kamera-Zählregel (`src/data/cameraExercises.ts`). */
export const LOAD_CLASS: Readonly<Record<string, LoadClass>> = {
  back_squat: 'freeLoad',
  front_squat: 'freeLoad',
  deadlift: 'freeLoad',
  hip_hinge: 'freeLoad',
  lunge: 'freeLoad',
  thruster: 'freeLoad',
  hip_thrust: 'freeLoad',
  bench_press: 'freeLoad',
  shoulder_press: 'freeLoad',
  bent_over_row: 'freeLoad',
  biceps_curl: 'freeLoad',
  clean_and_jerk: 'freeLoad',
  kettlebell_clean_press: 'freeLoad',
  kettlebell_swing: 'ballistic',
  squat_jump: 'ballistic',
  lat_pulldown: 'guided',
  seated_cable_row: 'guided',
  butterfly: 'guided',
  push_up: 'bodyweight',
  dip: 'bodyweight',
  pull_up: 'bodyweight',
  sit_up: 'bodyweight',
  crunch: 'bodyweight',
  jumping_jack: 'bodyweight',
}

export const loadClassFor = (ruleId: string): LoadClass => LOAD_CLASS[ruleId] ?? 'freeLoad'

/**
 * Belastung eines Satzes. `heavy: true` erzwingt «schwer» (z. B. künftig aus
 * einer geprüften Lastregel); herabstufen lässt sich eine Übungsart nicht.
 */
export function setStrain(o: { ruleId: string; weightKg?: number | null; heavy?: boolean }): Strain {
  if (o.heavy) return 'heavy'
  const c = loadClassFor(o.ruleId)
  if (c === 'freeLoad' || c === 'ballistic') return 'heavy'
  if (c === 'bodyweight' && (o.weightKg ?? 0) > 0) return 'heavy'
  return 'normal'
}
