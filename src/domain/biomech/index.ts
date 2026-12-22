/**
 * Biomechanische Bewegungsanalyse (R12.6) und individuelle Kalibrierung
 * (R12.7) — öffentliche Schnittstelle.
 *
 * Doku: docs/r12/biomechanik.md, docs/r12/kalibrierung.md.
 * Rein: kein React, kein DOM, kein Netz, kein Speicher.
 */
export * from './types'
export { BIOMECH_SOURCES, type BiomechSource, type BiomechSourceId } from './sources'
export { BIOMECH_FEATURES, FEATURE_BY_ID, FEATURE_FAMILIES, featuresForRule, fppaErrorText, MAX_U, PRIORITY_EXERCISES, TIME_ONLY_RULES, type BiomechFeature, type CalibrationUse, type FeatureFamily, type FeaturePlane, type NeedsCalibration } from './catalog'
export { BUFFER_S, closeBiomechRep, collectNewReps, pushBiomechFrame, repContext, startBiomech, type BiomechState } from './collector'
export { beyond, featureValue, setObservations, START_REPS, type ObservationRef } from './observations'
export {
  BLOCKING_ISSUES,
  calibrate,
  calibrationBenefits,
  calibrationIssues,
  CALIBRATION_ALGO,
  CALIBRATION_BUFFER_S,
  CALIBRATION_LIMITS,
  CALIBRATION_WINDOW_S,
  pushCalibrationFrame,
  startCalibration,
  summarizeCalibration,
  type CalibrationIssue,
  type CalibrationReference,
  type CalibrationResult,
  type CalibrationState,
  type CalibrationSummary,
} from './calibration'
export { toBiomechView, viewFromRatio } from './frame'
export { finishFrontReps, FRONT_MIN_DROP_PERCENT, FRONT_REP_RULES, startFrontReps, stepFrontReps, type FrontRepState } from './frontReps'
export { FRONT_RATIO_HIGH, FRONT_RATIO_LOW, MIN_COVERAGE, MIN_FRAMES, SAGITTAL_TRAVEL, yawFromFront, yawFromSide } from './measure'
export { baseFeatureId, FEATURE_RELEASES, featureRelease, featureStatus, featureVisible, repFeaturesFor, type DeviationCause, type DeviationConditions, type FeatureAudience, type FeatureRelease, type FeatureStatus } from './release'
