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
  /**
   * Entwicklungsstufe (R12, docs/r12/agenten-briefing.md): 0 Konzept ·
   * 1 Algorithmus vorbereitet · 2 implementiert · 3 synthetisch geprüft ·
   * 4 mit realen Aufnahmen geprüft · 5 gegen unabhängige Referenzmessungen
   * validiert · 6 auf Echtgeräten unter Zielbedingungen verifiziert.
   * Absolute Werte gibt `barPathRelease` erst ab Stufe 5 UND geprüftem
   * `review` frei; darunter nur in der Vorschau, als «nicht validiert».
   */
  stage: 0 | 1 | 2 | 3 | 4 | 5 | 6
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
  elliott_1989: {
    id: 'elliott_1989',
    citation: 'Elliott BC, Wilson GJ, Kerr GK (1989). A biomechanical analysis of the sticking region in the bench press. Medicine & Science in Sports & Exercise 21(4): 450–462.',
    url: 'https://pubmed.ncbi.nlm.nih.gov/2779404/',
    fullTextChecked: false,
  },
  van_den_tillaar_2013: {
    id: 'van_den_tillaar_2013',
    citation: 'van den Tillaar R, Saeterbakken AH (2013). Fatigue effects upon sticking region and electromyography in a six-repetition maximum bench press. Journal of Sports Sciences 31(16): 1823–1830.',
    url: 'https://doi.org/10.1080/02640414.2013.803593',
    fullTextChecked: false,
  },
  iwf_equipment: {
    id: 'iwf_equipment',
    citation: 'International Weightlifting Federation: Technical and Competition Rules & Regulations, Ausrüstung (Scheiben): größte Scheiben 450 mm Durchmesser, Toleranz ±1 mm.',
    url: 'https://iwf.sport/weightlifting_/equipment/',
    fullTextChecked: false,
  },
  hartley_zisserman_2004: {
    id: 'hartley_zisserman_2004',
    citation: 'Hartley R, Zisserman A (2004). Multiple View Geometry in Computer Vision, 2. Auflage. Cambridge University Press (affine Kamera, Abbildung von Kreisen).',
    url: null,
    fullTextChecked: false,
  },
  bland_altman_1986: {
    id: 'bland_altman_1986',
    citation: 'Bland JM, Altman DG (1986). Statistical methods for assessing agreement between two methods of clinical measurement. Lancet 1(8476): 307–310.',
    url: 'https://pubmed.ncbi.nlm.nih.gov/2868172/',
    fullTextChecked: false,
  },
  bland_altman_2007: {
    id: 'bland_altman_2007',
    citation: 'Bland JM, Altman DG (2007). Agreement between methods of measurement with multiple observations per individual. Journal of Biopharmaceutical Statistics 17(4): 571–582.',
    url: 'https://doi.org/10.1080/10543400701329422',
    fullTextChecked: false,
  },
  gonzalez_badillo_2010: {
    id: 'gonzalez_badillo_2010',
    citation: 'González-Badillo JJ, Sánchez-Medina L (2010). Movement velocity as a measure of loading intensity in resistance training. International Journal of Sports Medicine 31(5): 347–352.',
    url: 'https://doi.org/10.1055/s-0030-1248333',
    fullTextChecked: false,
  },
}

export const BAR_PATH_VALIDATION: MeasureValidation = {
  id: 'bar_path_video_plate',
  version: '1.1.0',
  title: 'Hantelgeschwindigkeit aus dem Video (Scheibe als Maßstab)',
  // Stufe 3: nur an gerenderten Scheiben geprüft (tests/barPath.spec.ts). Der
  // Prüfstand für den Vergleich mit einem Linearwegaufnehmer steht
  // (src/domain/barPathBench.ts), echte Vergleichsmessungen fehlen.
  stage: 3,
  evidence: {
    // Die Quelle belegt die Kennzahl «Tempoverlust im Satz» (mittlere konzentrische
    // Geschwindigkeit, schnellste gegen letzte Wiederholung), nicht dieses Messverfahren.
    strength: 'INSUFFICIENT',
    sourceIds: ['sanchez_medina_2011', 'iwf_equipment', 'hartley_zisserman_2004', 'elliott_1989', 'van_den_tillaar_2013', 'bland_altman_1986', 'bland_altman_2007'],
    limitations: [
      'Nur an gerenderten Scheiben geprüft, nicht gegen ein Messgerät.',
      'Maßstab gilt nur in der Ebene der Scheibe; eine schräge Hantelachse wird aus der Ovalität zurückgerechnet (schwache Perspektive, ohne Linsenverzeichnung).',
      'Bunte, teilverdeckte oder gegen das Licht stehende Scheiben können die Erkennung täuschen.',
      'Unter 50 Bildern je Sekunde wird der Beginn und das Ende der Phase ungenau.',
      'Fehlt die Scheibe in einer Phase zu lange, gibt es für diese Wiederholung keine Geschwindigkeit.',
    ],
  },
  review: { state: 'unreviewed' },
}
