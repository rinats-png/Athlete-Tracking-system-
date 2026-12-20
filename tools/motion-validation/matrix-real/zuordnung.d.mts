// Typen zu zuordnung.mjs (für die Prüffälle).
export const REGEL_ANSICHT: Record<string, 'side' | 'front' | 'any'>
export const REGELN: string[]
export const UEBUNGEN: Record<string, { name: string; eigen: string[]; verwandt: string[]; synthetisch: string | null }>
export function paarArt(uebung: string, regel: string): 'eigen' | 'verwandt' | 'fremd'
export function ansichtUnterstuetzt(regel: string, ansicht: string): boolean
export const ERWARTETE_ANSICHT: Record<string, string>
