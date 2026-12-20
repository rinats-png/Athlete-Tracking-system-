/** Typen zu auswahl.mjs (für Prüffälle in TypeScript). */
export interface ManifestEintrag {
  id: string
  gruppe?: string
  [k: string]: unknown
}
export declare const GESPERRT: Set<string>
export declare function istGesperrt(eintrag: { gruppe?: string }): boolean
export declare function waehle<E extends ManifestEintrag>(manifest: { eintraege: E[] }, opt?: { endtest?: boolean; nur?: string[] | null; limit?: number | null; gruppe?: string | null }): { auswahl: E[]; gesperrt: number }
export declare function seitenAuftrag(a: { token: string; pts: number[] | null; konfig: { dekodierung: string; erkennung: object; leistung: object; regeln: string[] } }): {
  videoUrl: string
  pts: number[] | null
  dekodierung: string
  erkennung: Record<string, unknown>
  leistung: Record<string, unknown>
  auswertung: { regeln: string[] }
}
