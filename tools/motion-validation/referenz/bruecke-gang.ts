/**
 * Brücke zur Laufanalyse von KYDON (R13-B2): dieselben Schritte wie die App
 * nach der Posenerkennung (`RunAnalysisScreen`) — `gaitView` (Perspektive),
 * `analyzeGait` (Bodenkontakte, Schrittfrequenz), `errorBandForVideo`
 * (Fehlerband aus dem künstlichen Läufer) und `gaitReport` (was gezeigt wird
 * und was mit Grund ausgelassen wird). Kein Nachbau.
 */
export { analyzeGait, gaitReport, GAIT_ANALYSIS_VERSION, GAIT_MIN_FPS, GAIT_MAX_OBLIQUE } from '../../../src/domain/gait'
export { errorBandForVideo } from '../../../src/domain/gaitSynthetic'
export { gaitView } from '../../../src/domain/gaitView'
export { abweichung } from '../../../src/domain/motionValidation'
