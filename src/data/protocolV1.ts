import type { Localized } from '@/i18n/pick'
import type { INVALID_REASONS } from './protocolTexts'

/**
 * Standardisierte Testdokumentation, Protokoll v1.0 (23.09.2026).
 *
 * Für dreizehn Tests sind die offenen Punkte der Durchführung entschieden:
 * Beep-Test-Fassung, Kniebeugentiefe, Kreuzhebe-Variante, Pause beim
 * Bankdrücken und so weiter. Diese Datei hält die Entscheidungen fest; die
 * Vorschrift in `testProcedure.ts` bekommt sie als Zusatzregeln angehängt.
 *
 * Ein Ergebnis trägt die Protokollversion, unter der es gemessen wurde.
 * Ältere Ergebnisse haben keine — sie gelten als «Protokoll unbekannt»,
 * nicht als ungültig. Zwei Messungen unter verschiedenen Protokollen lassen
 * sich nicht ohne Vorbehalt vergleichen; die Version macht das sichtbar.
 *
 * Nichts hier ist eine Empfehlung an eine Person (§81) oder eine
 * medizinische Aussage (§82): es sind Durchführungsregeln für die Messung.
 */

export const PROTOCOL_VERSION = '1.0'

/**
 * Wie gemessen wurde. Handzeit und Lichtschranke, direktes und geschätztes
 * 1RM sind verschiedene Messungen desselben Tests — deshalb steht die
 * Methode am Ergebnis und nicht am Test.
 */
export const MEASUREMENT_METHODS = [
  'direct_1rm',
  'estimated_e1rm',
  'hand_stopwatch',
  'light_gate',
  'ergometer_display',
  'tape_measure',
  'audio_protocol',
  'rep_count',
  // Sprunghöhe
  'contact_mat',
  'force_plate',
  'optical_system',
  'video_app',
  'reach_height',
  // Zeitnahme mit einer App (Video oder Start/Stopp am Telefon)
  'timing_app',
  // Belastungsform der gemessenen VO₂max
  'treadmill',
  'cycle_ergometer',
] as const
export type MeasurementMethod = (typeof MEASUREMENT_METHODS)[number]
export type InvalidReason = (typeof INVALID_REASONS)[number]

export interface ProtocolSpec {
  /** Zulässige Methoden; die erste ist die Standardmethode — ausser der Test steht in {@link METHOD_CHOICES}. */
  methods: MeasurementMethod[]
  /** Zusätzliche Gültigkeitsregeln aus v1.0. */
  valid?: Localized[]
  /** Zusätzliche Regeln zum Ablauf der Versuche. */
  attempts?: Localized
  /** Zusätzliche Standardisierungsregeln. */
  standardise?: Localized[]
  /** Was bei einer vom Standard abweichenden Methode festzuhalten ist. */
  methodNote?: Partial<Record<MeasurementMethod, Localized>>
}

/**
 * Tests, bei denen Protokoll v1.0 das Verfahren still vorbelegt hat. Neue
 * Messungen tragen `since`; an älteren mit genau dieser Vorgabe ist nicht zu
 * erkennen, ob sie jemand gewählt hat — sie gelten als unbekannt.
 */
export const PRESET_METHODS: Record<string, { method: MeasurementMethod; since: string }> = {
  illinois_agility: { method: 'light_gate', since: '1.1' },
}

/**
 * Am Original berichtigte Durchführungen: SJFT (Partner 6 m auseinander),
 * SWFT (20 s Pause), Anzuggriff (Ellenbogen gebeugt), TAAA (Tritte je Intervall
 * statt eines Punktwerts ohne Rechenregel). Ein Ergebnis dieser
 * Tests gehört nur dann zur berichtigten Anleitung, wenn es diese
 * Protokollversion trägt. Ohne sie wurde nach der alten gemessen: es bleibt
 * erhalten, wird aber weder mit neuen Messungen noch mit Referenzen
 * verglichen (`domain/protocolRevision.ts`). Wird eine Anleitung erneut
 * berichtigt, steigt hier die Version.
 */
export const REVISED_PROTOCOLS: Record<string, string> = {
  special_judo_fitness_test: '1.1',
  special_wrestling_fitness_test: '1.1',
  gi_grip_hang: '1.1',
  taaa_test: '1.1',
}

// Erst mit den Bildschirmen gebraucht: `protocolTexts.ts` (nicht von hier weiterreichen, sonst kommt es mit dem Start).
