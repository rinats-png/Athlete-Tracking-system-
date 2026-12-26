import type { EvidenceStrength, ReviewState, TrainingSource } from '@/domain/trainingTypes'

/**
 * Freigabe der Hantelweg-Messung (E3, docs/hantelweg-app.md) — dasselbe
 * Prüf-Gate wie das Regelregister (CLAUDE.md Regel 7 und 11, Doktrin
 * Nachtrag 1 Punkt 4): Quelle, Evidenzangabe, Grenzen, Prüfstatus.
 *
 * Was ungeprüft bleibt: die ABSOLUTEN Werte (m/s, cm, m). Sie hängen am
 * Maßstab aus dem Scheibendurchmesser und an der Erkennung im echten Video;
 * beides ist nur an gerenderten Scheiben geprüft (tests/barPath.spec.ts),
 * nicht gegen ein Messgerät (Linearwegaufnehmer, Kraftmessplatte). Bis zu
 * dieser Prüfung zeigt die App nur Bahn, Wiederholungen und das RELATIVE
 * Tempo (Tempoverlust im Satz, skalenfrei); m/s nur im Vorschaubau
 * (`VITE_TRAINING_PLAN=preview`), gekennzeichnet «ungeprüft», mit Fehlerband.
 *
 * Geprüft wird mit Namen und Datum (`review`), nicht durch Ändern des Codes.
 */
export interface MeasureValidation {
  id: string
  version: string
  title: string
  evidence: { strength: EvidenceStrength; sourceIds: string[]; limitations: string[] }
  review: ReviewState
}

export const BAR_PATH_SOURCES: Record<string, TrainingSource> = {
  sanchez_medina_2011: {
    id: 'sanchez_medina_2011',
    citation: 'Sánchez-Medina L, González-Badillo JJ (2011). Velocity loss as an indicator of neuromuscular fatigue during resistance training. Medicine & Science in Sports & Exercise 43(9): 1725–1734.',
    url: null,
    fullTextChecked: false,
  },
}

export const BAR_PATH_VALIDATION: MeasureValidation = {
  id: 'bar_path_video_plate',
  version: '1.0.0',
  title: 'Hantelgeschwindigkeit aus dem Video (Scheibe als Maßstab)',
  evidence: {
    // Die Quelle belegt die Kennzahl «Tempoverlust im Satz» (mittlere konzentrische
    // Geschwindigkeit, schnellste gegen letzte Wiederholung), nicht dieses Messverfahren.
    strength: 'INSUFFICIENT',
    sourceIds: ['sanchez_medina_2011'],
    limitations: [
      'Nur an gerenderten Scheiben geprüft, nicht gegen ein Messgerät.',
      'Maßstab gilt nur in der Ebene der Scheibe; die Hantelachse muss zur Kamera zeigen.',
      'Bunte, teilverdeckte oder gegen das Licht stehende Scheiben können die Erkennung täuschen.',
      'Unter 50 Bildern je Sekunde wird der Beginn und das Ende der Phase ungenau.',
    ],
  },
  review: { state: 'unreviewed' },
}
