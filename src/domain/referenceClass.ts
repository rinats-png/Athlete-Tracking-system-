import type { ReferenceEntry } from '../data/referenceModel.ts'

/**
 * Wie die Marken einer Quelle entstanden sind (Entscheidungen 03 bis 05 des
 * Betreibers, 23.12.2026). Belege je Quelle: docs/BEWERTUNGSARCHITEKTUR.md.
 *
 * Gebunden an die DOI, wie `protocolDeviation.ts`: Eine andere Quelle zum
 * selben Test erbt nichts. Es ändert weder Werte noch Auswahl.
 */

/** Perzentile aus einem Modell oder aus simulierten Einzelwerten, nicht an Personen abgezählt. Nie eine Norm. */
const MODELLED = [
  '10.1016/j.jshs.2024.101014', // Tomkinson 2025: Monte-Carlo-Einzelwerte aus Mittel und Streuung, dann GAMLSS
  '10.1371/journal.pone.0113637', // Dodds 2014: Tabelle 2 «derived from the GAMLSS models»
  '10.1007/s00421-025-05978-w', // Houtkamp 2026: GAM, ausgewertet bei mittlerer Grösse und Masse
  '10.1519/jsc.0000000000005381', // Weakley 2026: gemischtes Modell je Position
  '10.3389/fpubh.2020.00458', // Niessner 2020 (MoMo): LMS
  '10.3389/fpsyg.2021.627834', // Iglesias-Soler 2021 (DAFIS): GAMLSS
  '10.1186/s12889-018-5891-x', // Tremblay 2018 (CAPL): GAMLSS
]

/** Davon mit simulierten Einzelwerten: Dort war das Modell nicht einmal an gemessene Personen angepasst. */
const SIMULATED = ['10.1016/j.jshs.2024.101014']

// Eine Liste «an Personen abgezählt» gibt es bewusst nicht mehr: Bei Pratt 2021
// (10.1007/s11357-021-00410-5) nennt die Arbeit nicht, wie Tabelle 2 entstand.
// Bis das belegt ist, bleibt sie eine Orientierung ohne Viertel in Worten.

type Sourced = Pick<ReferenceEntry, 'source'>
/** Die DOI steht am Ende oder vor einem Trennzeichen; ein blosser Anfang einer anderen zählt nicht. */
export const cites = (entry: Sourced, doi: string): boolean => {
  const study = entry.source.study.toLowerCase()
  const at = study.indexOf(doi)
  return at >= 0 && !/^[.-]?\w/.test(study.slice(at + doi.length))
}

export const isModelled = (entry: Sourced): boolean => MODELLED.some((doi) => cites(entry, doi))
export const isSimulated = (entry: Sourced): boolean => SIMULATED.some((doi) => cites(entry, doi))
