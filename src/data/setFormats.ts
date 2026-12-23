import type { FormatStep } from '@/domain/setFormats'
import type { Method } from '@/domain/methodClass'

/**
 * Satzformen zum Antippen. Quellen und Grenzen: docs/training/QUELLENPRUEFUNG-METHODEN.md.
 *
 * Die Quellen tragen keine festen Schemata. Pausen innerhalb eines Blocks,
 * Zahl der Teile und der Anteil beim Reduktionssatz sind deshalb unsere Wahl
 * als Startwert; jede Zeile bleibt änderbar. Alle ungeprüft und in jedem Bau
 * wählbar; Klasse, Herkunft und Quellen stehen an der Wahl
 * (docs/training/METHODENKLASSEN.md).
 */
export type SetFormat = Method & {
  id: 'gvt_10x10' | 'volume_5x10' | 'cluster' | 'rest_pause' | 'drop_sets' | 'pyramid' | 'reverse_pyramid'
  steps: FormatStep[]
  evidence: 'LOW'
}
const times = <T,>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i))
const pubmed = (id: number) => `https://pubmed.ncbi.nlm.nih.gov/${id}/`
const doi = (id: string) => `https://doi.org/${id}`
/** Gemeinsam: in gelesenen Studien untersucht, ohne Wirkaussage. */
const studied = { klass: 'studied', evidence: 'LOW', status: 'unreviewed' } as const
const volume = { ...studied, origin: 'study', sources: [{ label: 'Amirthalingam 2017', url: pubmed(27941492) }, { label: 'Hackett 2018', url: doi('10.3390/sports6010007') }] } as const
const pyramid = { ...studied, origin: 'start', sources: [{ label: 'Cardozo 2023', url: pubmed(37330772) }] } as const

export const SET_FORMATS: readonly SetFormat[] = [
  { id: 'gvt_10x10', steps: times(10, () => ({ reps: 10, restS: 90 })), ...volume },
  { id: 'volume_5x10', steps: times(5, () => ({ reps: 10, restS: 90 })), ...volume },
  // Drei Blöcke zu 3 × 2; nach dem Block die Pause der Übung.
  { id: 'cluster', steps: times(9, (i) => (i % 3 < 2 ? { reps: 2, restS: 20 } : { reps: 2 })), ...studied, origin: 'start', sources: [{ label: 'Davies 2021', url: pubmed(33475986) }] },
  // Ein Satz, dann zweimal kurz pausieren und weiter.
  { id: 'rest_pause', steps: [{ reps: null, restS: 20 }, { reps: null, restS: 20 }, { reps: null }], ...studied, origin: 'start', sources: [{ label: 'Tsartsapakis 2026', url: pubmed(41718208) }] },
  { id: 'drop_sets', steps: [{ reps: null, restS: 0 }, { reps: null, share: 0.8, restS: 0 }, { reps: null, share: 0.6 }], ...studied, origin: 'start', sources: [{ label: 'Sødal 2023', url: pubmed(37523092) }] },
  { id: 'pyramid', steps: [12, 10, 8].map((reps) => ({ reps })), ...pyramid },
  { id: 'reverse_pyramid', steps: [8, 10, 12].map((reps) => ({ reps })), ...pyramid },
]
export const setFormat = (id: string | undefined): SetFormat | undefined => SET_FORMATS.find((f) => f.id === id)

/**
 * Die beiden Wechselformen: zwei verbundene Übungen (`domain/superset.ts`).
 * Die App unterscheidet sie im Bestand nicht; sie geben keine Zahl vor.
 */
export const PAIR_METHODS: readonly (Method & { id: 'superset' | 'contrast' })[] = [
  { id: 'superset', klass: 'studied', origin: 'none', sources: [{ label: 'Zhang 2025', url: doi('10.1007/s40279-025-02176-8') }], status: 'unreviewed' },
  { id: 'contrast', klass: 'studied', origin: 'none', sources: [{ label: 'Thapa 2024', url: doi('10.1186/s40798-024-00771-z') }], status: 'unreviewed' },
]
