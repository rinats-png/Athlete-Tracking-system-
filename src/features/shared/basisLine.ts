import type { TFunction } from 'i18next'
import { COVERAGE_WINDOW_DAYS, type BasisSummary } from '@/domain/performanceView'

/** Zeitfenster der Zählung, wie es der Satz nennt. */
export const COVERAGE_MONTHS = Math.round(COVERAGE_WINDOW_DAYS / 30.44)

const KINDS = ['unusable', 'otherProcedure', 'noRepeat', 'stale', 'noScatter', 'noGroup'] as const

/** Nur die Zählungen: «2 ohne Wiederholung, 1 zu alt.»; leer, wenn nichts fehlt. */
export function basisGaps(t: TFunction, counts: Record<string, number>): string {
  const parts = KINDS.filter((k) => Number(counts[k]) > 0).map((k) => t(`basis.${k}`, { n: Number(counts[k]) }))
  return parts.length ? `${parts.join(', ')}.` : ''
}

/** Textschlüssel des Trainerhinweises; ohne Sportart gibt es keine «Kerntests». */
export function thinKey(gap: string, sport: boolean): string {
  return !sport && gap === 'noRepeat' ? `coachDash.reason.thinNoSport.${gap}` : `coachDash.reason.thin.${gap}`
}

export function basisMeasured(t: TFunction, b: { sport: boolean | number; measured: number; total: number }): string {
  return b.sport ? t('basis.core', { measured: b.measured, total: b.total, months: COVERAGE_MONTHS }) : t('basis.tests', { count: b.measured })
}

/** Die Datenlage in einem Satz, überall gleich (Analyse, Bericht, Einseiter, Trainerliste, Brief, Ask). */
export function basisLine(t: TFunction, b: BasisSummary): string {
  return [basisMeasured(t, b), basisGaps(t, b.counts)].filter(Boolean).join(' ')
}

/** Dieselbe Zeile aus den flachen Fakten von Brief und Ask KYDON. */
export function basisLineOfFacts(t: TFunction, p: Record<string, unknown>): string {
  return [basisMeasured(t, { sport: Number(p.sport), measured: Number(p.measured), total: Number(p.total) }), basisGaps(t, p as Record<string, number>)].filter(Boolean).join(' ')
}
