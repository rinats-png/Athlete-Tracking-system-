/**
 * kydon.annotation.v1 – Annotationsformat der Prüfinfrastruktur (R13-V).
 *
 * Liegt bewusst unter tools/, nicht in src/: Annotationen sind Prüf- und
 * Entwicklungsdaten, keine Produktlogik. Schema: schema/kydon.annotation.v1.schema.json,
 * Prüfung: validator.mjs.
 *
 * Grundsatz: Jede Angabe trägt ihre HERKUNFT. Automatische oder durch KI visuell
 * geprüfte Angaben werden nie als menschlich geprüft oder professionell
 * gespeichert oder umgeschrieben; KYDON-Ausgaben sind nie Referenz.
 */

/** Herkunft einer Angabe, von belastbar nach schwach geordnet ist sie NICHT – jede Art bleibt, was sie ist. */
export type HerkunftArt =
  | 'original' // Originalannotation des Datensatzes (Labels, Aufbau, Marker der Autoren)
  | 'professionell' // professionelles Messsystem (z. B. Marker-Mocap, Kraftmessplatte)
  | 'mensch_geprueft' // von einem Menschen gesichtet und bestätigt (mit Prüfvermerk)
  | 'auto_einzelmodell' // automatisch aus einem Verfahren (z. B. KYDON, ein Posenmodell)
  | 'auto_mehrmodell' // automatisch aus mehreren unabhängigen Verfahren kombiniert
  | 'ki_visuell_geprueft' // durch ein KI-Modell anhand von Bildern beurteilt (mehrere Agenten desselben Modells = eine Quelle)
  | 'synthetisch' // erzeugte oder künstlich veränderte Daten

export interface Herkunft {
  art: HerkunftArt
  /** Woher: Datensatz-DOI, Datei, Werkzeug, Paketkennung. */
  quelle: string
  /** Wie: z. B. «Datensatzaufbau», «KYDON stepCounter Regel deadlift», «MediaPipe Pose (aus Datensatz)». */
  verfahren: string
  /** Version des Verfahrens bzw. Datensatzes. */
  version: string
  /** 'kydon' kennzeichnet Ausgaben der App; sie sind nie Referenz. */
  system?: string
  erstellt?: string
  /** Pflicht bei mensch_geprueft. */
  pruefung?: { durch: 'mensch'; kennung: string; zeitpunkt: string; basiertAuf?: string }
}

export type EreignisArt =
  | 'wiederholung'
  | 'teilwiederholung'
  | 'umkehrpunkt'
  | 'konzentrisch'
  | 'exzentrisch'
  | 'pause'
  | 'vorbereitung'
  | 'trackingverlust'
  | 'abbruch'
  | 'ungeeignete_perspektive'
  | 'unsicher'

export interface Ereignis {
  /** Stabile Kennung innerhalb der Annotation (für den Übergangsschutz). */
  id: string
  art: EreignisArt
  /** Zeitpunkt (s) für punktförmige Ereignisse, z. B. Umkehrpunkt. */
  t?: number
  /** Zeitraum (s) für Abschnitte. */
  von?: number
  bis?: number
  bildVon?: number
  bildBis?: number
  /** 0..1 oder null, wenn keine kalibrierte Konfidenz vorliegt (keine erfundenen Wahrscheinlichkeiten). */
  konfidenz: number | null
  /** Abweichende Herkunft dieses Ereignisses; sonst gilt die der Annotation. */
  herkunft?: Herkunft
  details?: Record<string, unknown>
}

export interface Messreihe {
  name: string
  einheit: string
  /** false für Modellschätzungen (z. B. «MediaPipe aus Datensatz»). */
  referenzTauglich: boolean
  herkunft: Herkunft
  werte: { bild: number; t?: number; wert: number | null }[]
}

export interface Annotation {
  format: 'kydon.annotation.v1'
  video: { datensatz: string; sha256: string; bilder?: number; fps?: number; dauer?: number }
  herkunft: Herkunft
  uebung?: { wert: string; konfidenz: number | null; herkunft?: Herkunft }
  beginn?: { t: number; konfidenz: number | null; herkunft?: Herkunft }
  ende?: { t: number; konfidenz: number | null; herkunft?: Herkunft }
  wiederholungen?: { vollstaendig: number | null; teil: number | null; konfidenz: number | null; herkunft?: Herkunft }
  ereignisse: Ereignis[]
  labels?: { schluessel: string; wert: string; herkunft?: Herkunft }[]
  messreihen?: Messreihe[]
}

/** Wer schreibt: legt fest, welche Herkunft gespeichert werden darf. */
export type Schreiber = 'import_original' | 'automatisch' | 'ki_visuell' | 'mensch'
