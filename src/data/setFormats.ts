import type { FormatStep } from '@/domain/setFormats'

/**
 * Satzformen zum Antippen. Quellen und Grenzen: docs/training/QUELLENPRUEFUNG-METHODEN.md.
 *
 * Die Quellen tragen keine festen Schemata. Pausen innerhalb eines Blocks,
 * Zahl der Teile und der Anteil beim Reduktionssatz sind deshalb unsere Wahl
 * als Startwert; jede Zeile bleibt änderbar. Alle ungeprüft: die Quellenzeile
 * erscheint nur im Vorschaubau (Regel 11).
 */
export interface SetFormat {
  id: 'gvt_10x10' | 'volume_5x10' | 'cluster' | 'rest_pause' | 'drop_sets' | 'pyramid' | 'reverse_pyramid'
  steps: FormatStep[]
  source: { label: string; url: string }
  evidence: 'LOW'
  status: 'unreviewed'
}
const times = <T,>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i))
const pubmed = (id: number) => `https://pubmed.ncbi.nlm.nih.gov/${id}/`
const volume = { source: { label: 'Amirthalingam 2017', url: pubmed(27941492) }, evidence: 'LOW', status: 'unreviewed' } as const
const pyramid = { source: { label: 'Cardozo 2023', url: pubmed(37330772) }, evidence: 'LOW', status: 'unreviewed' } as const

export const SET_FORMATS: readonly SetFormat[] = [
  { id: 'gvt_10x10', steps: times(10, () => ({ reps: 10, restS: 90 })), ...volume },
  { id: 'volume_5x10', steps: times(5, () => ({ reps: 10, restS: 90 })), ...volume },
  // Drei Blöcke zu 3 × 2; nach dem Block die Pause der Übung.
  { id: 'cluster', steps: times(9, (i) => (i % 3 < 2 ? { reps: 2, restS: 20 } : { reps: 2 })), source: { label: 'Davies 2021', url: pubmed(33475986) }, evidence: 'LOW', status: 'unreviewed' },
  // Ein Satz, dann zweimal kurz pausieren und weiter.
  { id: 'rest_pause', steps: [{ reps: null, restS: 20 }, { reps: null, restS: 20 }, { reps: null }], source: { label: 'Tsartsapakis 2026', url: pubmed(41718208) }, evidence: 'LOW', status: 'unreviewed' },
  { id: 'drop_sets', steps: [{ reps: null, restS: 0 }, { reps: null, share: 0.8, restS: 0 }, { reps: null, share: 0.6 }], source: { label: 'Sødal 2023', url: pubmed(37523092) }, evidence: 'LOW', status: 'unreviewed' },
  { id: 'pyramid', steps: [12, 10, 8].map((reps) => ({ reps })), ...pyramid },
  { id: 'reverse_pyramid', steps: [8, 10, 12].map((reps) => ({ reps })), ...pyramid },
]
export const setFormat = (id: string | undefined): SetFormat | undefined => SET_FORMATS.find((f) => f.id === id)
