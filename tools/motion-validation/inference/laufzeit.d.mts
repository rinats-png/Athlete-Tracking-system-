/** Typen zu laufzeit.mjs (für Prüffälle in TypeScript). */
export declare const FORMAT: string
export declare function lauf(arg: Record<string, string | boolean | undefined>): Promise<{ neu: number; ausgewertet: number; zwischenspeicher: number; fehler: number; ohnePunkte: number; videos: { id: string; status: string }[] }>
export declare function erkennungsDateien(): string[]
export declare function auswertungsDateien(): string[]
export declare function tasksVisionVersion(): string
