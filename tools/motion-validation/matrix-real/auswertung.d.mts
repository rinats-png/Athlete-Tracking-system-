// Typen zu auswertung.mjs (für die Prüffälle; bewusst grob).
/* eslint-disable @typescript-eslint/no-explicit-any */
export const FORMAT: string
export interface RegelMessung {
  n: number
  zyklen: number
  unassessable: Record<string, number>
  rejected: Record<string, number>
  fehlendAnteil: number
  [k: string]: unknown
}
export interface Probe {
  id: string
  uebung: string
  ansicht: string
  jeRegel: Record<string, RegelMessung>
  [k: string]: unknown
}
export interface RegelKennzahl {
  regel: string
  ansicht: string
  alle: Record<string, number | null>
  unterstuetzt: Record<string, number | null>
}
export interface Kennzahlen {
  regeln: RegelKennzahl[]
  fremdePaareMitZaehlung: number
  negativkontrollen: Record<string, Record<string, number>>
  fehler: { uebersehenNachArt: Record<string, number>; [k: string]: any }
  perspektive: { videoGenauigkeit: number | null; [k: string]: any }
  [k: string]: any
}
export function ursacheUebersehen(p: Pick<RegelMessung, 'n' | 'zyklen' | 'unassessable' | 'rejected' | 'fehlendAnteil'>): 'posenerkennung' | 'perspektive' | 'bewegungsregel' | 'zaehlung'
export function probeAus(eintrag: any, ergebnis: any): Probe
export function kennzahlen(proben: Probe[]): Kennzahlen
export function abgleichSynthetisch(kz: Kennzahlen, paare: { regel: string; bewegung: string; quote: number }[], schwelle?: number): { schwelle: number; paare: { uebung: string; regel: string; befund: string; [k: string]: unknown }[]; bestaetigt: number; nurSynthetisch: number; nurReal: number }
export function dashboardMatrix(kz: Kennzahlen, titel: string): Record<string, unknown>
