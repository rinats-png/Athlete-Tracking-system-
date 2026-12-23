import type { TFunction } from 'i18next'
import { assessmentCoverage } from '@/domain/performanceView'
import { COVERAGE_MONTHS } from '@/features/shared/basisLine'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Die Hauptangabe zur Testabdeckung: «x von y Kerntests der Sportart», ohne
 * Sportart die Zahl der gemessenen Tests. Kein Mittel über alle Katalogtests —
 * darin zählten auch die für die Sportart unwichtigen.
 */
export function coverageLine(t: TFunction, disciplineId: string | null | undefined, results: StoredResult[]): string {
  const core = assessmentCoverage(disciplineId, results)
  if (core) return t('coverage.core', { measured: core.measured, total: core.total, months: COVERAGE_MONTHS })
  return t('coverage.tests', { count: new Set(results.filter((r) => r.score != null).map((r) => r.testSlug)).size })
}
