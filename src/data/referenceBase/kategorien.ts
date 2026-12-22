import type { ReferenceCategory } from '../referenceModel.ts'

/** Alle Referenzkategorien (Sprintauftrag §9). Sie sagen, WEN eine Referenz abdeckt — nichts über ihre Güte. */
export const REFERENZKATEGORIEN = ['R0', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'T'] as const satisfies readonly ReferenceCategory[]

/** Merkmale, aus denen sich die Kategorien ergeben. */
export interface Kategoriemerkmale {
  kohorte: 'population' | 'athlete'
  /** Gilt die Zeile nur für bestimmte Alter? */
  alter: boolean
  /** Gilt sie nur für ein Geschlecht? */
  geschlecht: boolean
  niveau: boolean
  /** Position, Disziplin innerhalb der Sportart oder Gewichtsklasse. */
  position: boolean
}

/**
 * Die Kategorien einer Referenzzeile. Bevölkerung: genau eine von R1 bis R3,
 * die engste. Sport: R4, dazu R5 und R6, wenn Niveau oder Position verlangt
 * sind. R0 (eigener Verlauf) und T (Anforderung einer Organisation) sind keine
 * Normen und entstehen hier nie.
 */
export function kategorienAus(m: Kategoriemerkmale): ReferenceCategory[] {
  if (m.kohorte === 'population') return [m.alter && m.geschlecht ? 'R3' : m.alter ? 'R2' : 'R1']
  return ['R4', ...(m.niveau ? (['R5'] as const) : []), ...(m.position ? (['R6'] as const) : [])]
}
