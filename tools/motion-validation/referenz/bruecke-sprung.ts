/**
 * Brücke zur Sprungauswertung von KYDON (R13-B): dieselben Schritte wie die
 * App nach der Posenerkennung — `jumpClip` (Signale aus Fußpunkten, Boden,
 * Zeitbasis), `detectJumpEvents` (Absprung/Landung), `jumpReport` (Flugzeit,
 * Höhe, Kontaktzeit, RSI mit Messband). Kein Nachbau.
 */
export { detectJumpEvents, jumpClip, jumpReport, JUMP_ANALYSIS_VERSION } from '../../../src/domain/jump'
export { abweichung } from '../../../src/domain/motionValidation'
