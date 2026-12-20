// Typen zu uebungen.mjs (für die Prüffälle und die Auswertung; bewusst grob).
import type { Probe } from './auswertung.d.mts'

export interface Wilson {
  anteil: number | null
  untergrenze: number | null
  obergrenze: number | null
  n: number
  k: number
}
export function wilson(k: number, n: number, z?: number): Wilson

export const ZIELE: {
  E: { videos: number; personen: number }
  C: { videos: number; personen: number; trefferUntergrenze: number }
  B: { videos: number; personen: number; praezisionUntergrenze: number; recallUntergrenze: number; perspektivenMin: number; perspektivenAnzahl: number }
  A: { videos: number; personen: number; praezisionUntergrenze: number; recallUntergrenze: number; perspektivenMin: number; perspektivenAnzahl: number; negativVideos: number }
}

export type Reifegrad = 'A' | 'B' | 'C' | 'D' | 'E'

export interface ReifegradEingabe {
  eigen: boolean
  videos: number
  personen: number
  trefferUG: number | null
  referenz: boolean
  praezisionUG: number | null
  recallUG: number | null
  perspektiven?: Record<string, number>
  negativVideos?: number
}
export function reifegrad(u: ReifegradEingabe): { stufe: Reifegrad; begruendung: string[] }

export function uebersichtJeUebung(proben: Probe[]): Array<Record<string, unknown> & { uebung: string; reifegrad: Reifegrad; reifegradBegruendung: string[] }>

export interface TrizepsAnalyse {
  videos: number
  fehlzaehlungVideos: number
  wilson: Wilson
  mittlererAnteilUnklar: { mitFehlzaehlung: number | null; ohneFehlzaehlung: number | null }
  regelHaeufigkeit: Record<string, number>
  je: Array<Record<string, unknown>>
}
export function trizepsAnalyse(proben: Probe[], gruppe?: string[]): TrizepsAnalyse
