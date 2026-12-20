import { RIEGEL_EXPONENTS, type RiegelGroup } from '@/data/paceRules'

/**
 * Riegels Zeitvorhersage über eine andere Strecke: t2 = t1 · (d2/d1)^k, mit
 * dem Exponenten k der Gruppe aus Riegels Tabelle (1981; `data/paceRules.ts`).
 *
 * GRUPPE: Männer ab 40 haben einen eigenen Wert; für Frauen ab 40 nennt die
 * Tabelle keinen, es gilt der Wert der Frauen. Ohne Geschlecht (oder
 * «divers») bleibt die gebräuchliche Näherung 1,06 — kein Raten.
 *
 * Rein: kein React, kein Speicher, keine Uhr (Alter wird übergeben).
 */

export function riegelGroup(sex: string | null | undefined, ageYears: number | null | undefined): RiegelGroup {
  if (sex === 'female') return 'women'
  if (sex === 'male') return ageYears != null && ageYears >= 40 ? 'men_over_40' : 'men'
  return 'unknown'
}

export const riegelExponent = (group: RiegelGroup): number => RIEGEL_EXPONENTS[group]

/** Vorhergesagte Zeit (s) über d2 aus t1 über d1, gerundet. */
export const riegelTime = (t1: number, d1: number, d2: number, exponent: number): number => Math.round(t1 * Math.pow(d2 / d1, exponent))
