// Typen zu multiview.mjs (für die Prüffälle).
export const id: string
export const beschreibung: string
export const SEED: string
export const AUFTEILUNG: { test: number; kalibrierung: number }
export const UEBUNGEN: string[]
export const ANSICHTEN: string[]
export interface MultiviewLabels {
  person: string
  uebung: string
  qualitaet: 'good' | 'bad'
  ansicht: 'front' | 'side' | 'diagonal'
  ordnerWiderspruch: { ordner: string; dateiname: string } | null
}
export function labelsAus(rel: string): MultiviewLabels | null
export function personenGruppen(personen: string[]): Map<string, 'test' | 'kalibrierung' | 'entwicklung'>
export function widerspruchsGruppen(videos: { rel: string; sha256: string; labels: MultiviewLabels }[]): { sha256: string; mitglieder: string[]; widerspruechlich: boolean }[]
export function erkenne(wurzel: string): boolean
export function manifest(wurzel: string): Promise<Record<string, unknown>>
