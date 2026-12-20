/**
 * R13.22-S · Bündel für den Prüfstand der Scheinwiederholungen: echter App-Code
 * (src/domain), Generator und Zähler des Prüfstands (tests/motion), Negativsatz.
 */
export { aufnahme } from '../../../tests/motion/aufnahme'
export { alleRegeln, zaehle, vorverarbeitet, eingabe } from '../../../tests/motion/zaehler'
export { zaehlvergleich } from '../../../tests/motion/matrix'
export { vergleicheZaehlung } from '../../../src/domain/motionValidation'
export { negativsatz, UEBUNGEN_S, REGELN_STOERUNG } from './negativsatz'
export type { SFall } from './negativsatz'
export { zaehleVariante, V_STANDARD } from './varianten'
export type { Variante, VParameter } from './varianten'
