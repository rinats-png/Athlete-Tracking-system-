/**
 * Datenformen der Benchmark-Laufzeit (R13.5). Ein Ergebnis je Video liegt
 * als JSON in `<KYDON_DATEN>/_ergebnisse/<datensatz>/<videohash>.json`
 * (nie im Repository).
 */
import type { RegelErgebnis } from './appAdapter'

export interface ErkennungsKonfig {
  model: 'lite' | 'full'
  delegate: 'GPU' | 'CPU' | 'auto'
  /** Analysegröße wie die Kamerastufe der App (480/720) oder Originalgröße. */
  aufloesung: 480 | 720 | 'original'
}

export interface LeistungsKonfig {
  /** Höchstens so viele Bilder je Sekunde erkennen (null = alle). */
  fps: number | null
  /** Anteil zufällig ausgelassener Bilder 0..1 (null = keine). */
  auslassen: number | null
  seed: number | null
  /** Simulierte Rechenzeit je Bild eines Geräts (ms) für den Ratenbegrenzer der App; null = aus. */
  geraetMs: number | null
}

/** Was die Seite für ein Video bekommt: KEIN Dateiname, KEIN Label. */
export interface Auftrag {
  videoUrl: string
  /** Echte Bildzeitstempel aus ffprobe (s, ab Spurbeginn), für das bildgenaue Suchen. */
  pts: number[] | null
  dekodierung: 'suchen' | 'abspielen'
  erkennung: ErkennungsKonfig
  leistung: LeistungsKonfig
  auswertung: { regeln: string[] }
}

/** Ein Bild: Rohpunkte [x, y, z, Sichtbarkeit, (Anwesenheit)], Weltpunkte, Helligkeit, Rechenzeit. */
export interface BildRoh {
  ms: number
  ausgelassen: boolean
  raw: number[][] | null
  welt: number[][] | null
  aspect: number
  luma: unknown
  procMs: number | null
}

export interface Ergebnis {
  meta: {
    breite: number
    hoehe: number
    analyse: { w: number; h: number } | null
    dauer: number | null
    bilder: number
    verarbeitet: number
    ohnePerson: number
    zeitabweichungMax: number | null
    fallenGelassen: number
    dekodierung: string
  }
  erkennung: { model: string; delegate: string; loadMs: number; gpuError: string | null; usageLog?: string; schluessel: string }
  leistung: { ladeMs: number; gesamtMs: number; procMs: number[]; speicherMb: number | null }
  bilder: BildRoh[]
  auswertung: { algo: string; regeln: RegelErgebnis[]; qualitaet: { t: number; warnungen: string[]; helligkeit: number | null }[] }
  fehler: string | null
}

export interface Wiederholung {
  bilder: BildRoh[]
  regeln: string[]
  modell: string | null
}
