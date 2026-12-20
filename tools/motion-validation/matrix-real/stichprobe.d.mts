// Typen zu stichprobe.mjs (für die Prüffälle).
export interface StichprobenEintrag {
  id: string
  person: string
  gruppe?: string
  labels: { uebung: string; qualitaet: string; ansicht: string }
  [k: string]: unknown
}
export const SEED: string
export const PERSONEN_JE_GRUPPE: Record<string, number>
export function stichprobe(
  manifest: { eintraege: StichprobenEintrag[] },
  gruppe: string,
  opt?: { endtest?: boolean; personen?: number },
): { gruppe: string; seed: string; personen: string[]; auswahl: StichprobenEintrag[] }
