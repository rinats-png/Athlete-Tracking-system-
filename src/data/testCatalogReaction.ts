import type { TestBlueprint, TestField } from './testCatalog'

/**
 * Reaktionszeit am Bildschirm (Tippen) — Einfach- und Wahlreaktion als eigene
 * Tests. Im Check-in abgelehnt (Millisekunden hängen am Gerät, der Check-in
 * bleibt Selbsteinschätzung); als Test mit Geräteangabe beschlossen am 27.10.
 *
 * Verfahren angelehnt an die Deary-Liewald-Aufgabe (Deary, Liewald & Nissan
 * 2011, doi:10.3758/s13428-010-0024-1); Ablauf und Auswertung in
 * `domain/reactionTime.ts`, Durchführung in `features/tests/ReactionRunner.tsx`.
 *
 * - Keine Referenzwerte, keine Normen (Regel 6): der Test zahlt auf keine
 *   Profilachse ein (`dimensionMetrics: {}` in `testClassification.ts`), also
 *   auch nicht in Perzentil, Radar oder Score.
 * - `deviceBound: 'critical'`: die Geräteangabe ist Pflicht und steht im
 *   Ergebnis (`context.equipment`); verglichen wird nur auf demselben Gerät
 *   (`changeReport`), «schneller/langsamer» nur über dem eigenen Messfehler.
 * - Die Werte füllt der Ablauf am Bildschirm; von Hand eintragen geht auch
 *   (z. B. aus einer früheren Messung), dann ohne Gewähr fürs Gerät.
 */

const rt = (key: string, required: boolean): TestField => ({ key, type: 'integer', unit: 'ms', required, min: required ? 100 : 0, max: 2000 })
const count = (key: string, max: number): TestField => ({ key, type: 'integer', required: false, min: 0, max })
const hz: TestField = { key: 'refreshHz', type: 'integer', unit: 'Hz', required: false, min: 20, max: 500 }

const common = {
  primaryMetric: 'rtMedianMs',
  primaryUnit: 'ms',
  protocol: { mode: 'stopwatch' as const },
  requiresBodyWeight: false,
  deviceBound: 'critical' as const,
  derivedMetrics: [],
  equipmentIds: [['screen_device']] as TestBlueprint['equipmentIds'],
  equipment: { de: 'Telefon, Tablet oder Computer mit Touch oder Maus; immer dasselbe Gerät', en: 'Phone, tablet or computer with touch or mouse; always the same device' },
}

export const REACTION_TESTS: TestBlueprint[] = [
  {
    ...common,
    slug: 'reaction_simple_tap',
    fields: [rt('rtMedianMs', true), rt('rtSdMs', false), count('rtValidTrials', 60), count('rtFalseStarts', 60), hz],
    sortOrder: 980,
    name: { de: 'Einfachreaktion am Bildschirm', en: 'Simple reaction time on screen' },
    shortName: { de: 'Einfachreaktion', en: 'Simple reaction' },
    summary: {
      de: 'Tippen, sobald das Zeichen erscheint. Median und Streuung in Millisekunden – nur mit eigenen Messungen auf demselben Gerät vergleichbar, ohne Bewertung gegen Normen.',
      en: 'Tap as soon as the sign appears. Median and spread in milliseconds – comparable only with your own measurements on the same device, not rated against norms.',
    },
    instructions: {
      de: 'Ruhig sitzen, Gerät fest auflegen, immer mit demselben Finger tippen. Nach 8 Übungsdurchgängen folgen 20 gewertete. Zu frühes Tippen ist ein Fehlstart und zählt nicht.',
      en: 'Sit still, rest the device firmly, always tap with the same finger. 8 practice trials are followed by 20 scored ones. Tapping too early is a false start and does not count.',
    },
  },
  {
    ...common,
    slug: 'reaction_choice_tap',
    fields: [rt('rtMedianMs', true), rt('rtSdMs', false), count('rtValidTrials', 60), count('rtFalseStarts', 60), count('rtErrors', 60), hz],
    sortOrder: 981,
    name: { de: 'Wahlreaktion am Bildschirm (4 Felder)', en: 'Choice reaction time on screen (4 boxes)' },
    shortName: { de: 'Wahlreaktion', en: 'Choice reaction' },
    summary: {
      de: 'Das Feld antippen, in dem das Zeichen erscheint. Median und Streuung der richtigen Antworten in Millisekunden, dazu die Fehler – nur mit eigenen Messungen auf demselben Gerät vergleichbar.',
      en: 'Tap the box in which the sign appears. Median and spread of correct responses in milliseconds, plus errors – comparable only with your own measurements on the same device.',
    },
    instructions: {
      de: 'Ruhig sitzen, Gerät fest auflegen, Finger zwischen den Durchgängen in der Mitte halten. Nach 8 Übungsdurchgängen folgen 40 gewertete. Falsches Feld zählt als Fehler, zu frühes Tippen als Fehlstart.',
      en: 'Sit still, rest the device firmly, keep your finger in the middle between trials. 8 practice trials are followed by 40 scored ones. A wrong box counts as an error, tapping too early as a false start.',
    },
  },
]
