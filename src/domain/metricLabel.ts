/** Tests, deren `peakForceN` die Kraft der schwächeren Seite ist, nicht die höchste gemessene. */
const WEAKER_SIDE = new Set(['eccentric_adductor_strength', 'isometric_adduction_single_leg'])

/** Textschlüssel für den Namen einer Kennzahl bei einem bestimmten Test. */
export const metricLabelKey = (testSlug: string, metricKey: string): string =>
  metricKey === 'peakForceN' && WEAKER_SIDE.has(testSlug) ? 'metrics.peakForceWeakerN' : `metrics.${metricKey}`
