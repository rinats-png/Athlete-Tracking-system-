/**
 * Beweglichkeit und Stabilisation: bewegt und gehalten getrennt, dazu wenige
 * belegte Sätze je Sportart (docs/training/QUELLENPRUEFUNG-METHODEN.md).
 *
 * Die Einteilung folgt der Ausführung in der Übungsdatenbank: `active` führt
 * durch den Bewegungsweg, `passive` hält eine Endposition. Sie sagt nichts
 * über die Wirkung. Die Sätze sind ungeprüft und erscheinen nur im
 * Vorschaubau (Regel 11); für andere Sportarten steht bewusst nichts da.
 */
export type RomKind = 'active' | 'passive'

export const ROM_KIND: Readonly<Record<string, RomKind>> = {
  EX_MOB_097_WORLD_S_GREATEST_STRETCH: 'active',
  EX_MOB_098_TIEFE_HOCKEN_HALTEPOSITION: 'passive',
  EX_MOB_099_90_90_HIP_SWITCH: 'active',
  EX_MOB_100_SPRUNGGELENK_DORSALFLEXIONS_: 'active',
  EX_MOB_101_OPEN_BOOK: 'active',
  EX_MOB_102_COUCH_STRETCH: 'passive',
  EX_MOB_103_PIGEON_POSE_FIGURE_4: 'passive',
  EX_MOB_104_KATZE_KUH_SEGMENTALE_WIRBELS: 'active',
  EX_MOB_105_BAND_SHOULDER_DISLOCATE: 'active',
  EX_MOB_106_AKTIVE_BEINSCHWINGEN: 'active',
  EX_MOB_130_HURDEN_SCHWUNGBEIN: 'active',
  EX_MOB_131_HURDEN_NACHZIEHBEIN: 'active',
  EX_MOB_132_AKTIVE_ARABESQUE: 'active',
}

export interface MethodNote {
  id: 'warmup' | 'wrestling' | 'handball' | 'running'
  about: 'mobility' | 'stability'
  /** Disziplinen, für die der Satz gilt; `null` = alle. */
  disciplines: readonly string[] | null
  sources: readonly { label: string; url: string }[]
  evidence: 'LOW' | 'MODERATE'
  status: 'unreviewed'
}
const pubmed = (id: number) => `https://pubmed.ncbi.nlm.nih.gov/${id}/`

export const METHOD_NOTES: readonly MethodNote[] = [
  { id: 'warmup', about: 'mobility', disciplines: null, sources: [{ label: 'Behm 2016', url: pubmed(26642915) }], evidence: 'MODERATE', status: 'unreviewed' },
  { id: 'handball', about: 'mobility', disciplines: ['handball'], sources: [{ label: 'Andersson 2017', url: pubmed(27313171) }, { label: 'Achenbach 2022', url: pubmed(35342642) }], evidence: 'MODERATE', status: 'unreviewed' },
  { id: 'wrestling', about: 'stability', disciplines: ['wrestling'], sources: [{ label: 'Dehnou 2020', url: pubmed(31524140) }], evidence: 'LOW', status: 'unreviewed' },
  { id: 'running', about: 'stability', disciplines: ['run_800m', 'run_1500m', 'run_5k_discipline', 'run_10k_discipline', 'half_marathon', 'marathon', 'trail_running', 'ultramarathon'], sources: [{ label: 'Leppänen 2024', url: pubmed(38724071) }], evidence: 'MODERATE', status: 'unreviewed' },
]

const STABILITY = new Set(['ANTI_EXTENSION_STABILITY', 'ANTI_ROTATION', 'ANTI_LATERAL_FLEXION'])

/** Sätze zum gewählten Bewegungsmuster und zur eigenen Sportart. */
export function notesFor(pattern: string | null, disciplineId: string | null): MethodNote[] {
  const about = pattern === 'MOBILITY_ROM' ? 'mobility' : pattern && STABILITY.has(pattern) ? 'stability' : null
  return METHOD_NOTES.filter((n) => n.about === about && (n.disciplines == null || (disciplineId != null && n.disciplines.includes(disciplineId))))
}

/**
 * Bewegtes Aufwärmen (Methode 37): eine feste Folge aus bewegten Übungen, je
 * ein Aufwärmsatz. Auswahl und Reihenfolge sind unsere Vorgabe, ebenso «je Seite»
 * bei einseitigen Übungen; die Zahlen stehen in der Übungsdatenbank. Belegt ist nur der Satz `warmup` oben.
 */
export const WARMUP_FLOW: { status: 'unreviewed' | 'reviewed'; steps: readonly { exerciseId: string; reps: string }[] } = {
  status: 'unreviewed',
  steps: [
    { exerciseId: 'EX_MOB_104_KATZE_KUH_SEGMENTALE_WIRBELS', reps: '8–12' },
    { exerciseId: 'EX_MOB_099_90_90_HIP_SWITCH', reps: '5–10' },
    { exerciseId: 'EX_MOB_100_SPRUNGGELENK_DORSALFLEXIONS_', reps: '10–15' },
    { exerciseId: 'EX_MOB_106_AKTIVE_BEINSCHWINGEN', reps: '10–15' },
  ],
}
