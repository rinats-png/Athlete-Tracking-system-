/** Typen zu formate.mjs (für Prüffälle in TypeScript). */
export declare function erkenneFormat(datei: string): { art: string; format: string; hinweis?: unknown }
export declare function videoMeta(datei: string, opt?: { mitZeitstempeln?: boolean }): Record<string, unknown>
export declare function leseCsv(text: string, trenner?: string | null): { kopf: string[]; zeilen: Record<string, string | number | null>[] }
