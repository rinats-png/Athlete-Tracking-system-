/**
 * Name und Protokollhinweis der Gruppen, die aus den Zweitlesungen in
 * `docs/forschung` übernommen sind (`scripts/buildReferenceBaseForschung.mjs`).
 *
 * Eine Stelle für beides: das Übernahmeskript schreibt den deutschen Hinweis
 * in die Basis, die Bindung (`referencesBase.ts`) zeigt ihn zweisprachig. Die
 * übrigen sechs Sprachen stehen wie alle Inhalte in `src/i18n/content`.
 */

interface Zweisprachig {
  de: string
  en: string
}

export interface Gruppentext {
  name: Zweisprachig
  hinweis: Zweisprachig
}

const KDK = {
  de: 'Wettkampfeinträge aus dem Kraftdreikampf, nicht die Bevölkerung; dieselbe Person kann mehrfach vorkommen. Gilt nur für ein wirklich gehobenes Einer-Maximum.',
  en: 'Powerlifting competition entries, not the general population; the same person can appear more than once. Applies only to a one-repetition maximum actually lifted.',
}

export const GRUPPENTEXT: Record<string, Gruppentext> = {
  kdk_kniebeuge: {
    name: { de: 'Kraftdreikampf ohne unterstützende Ausrüstung, Wettkampfeinträge: Kniebeuge', en: 'Powerlifting without supportive equipment, competition entries: squat' },
    hinweis: KDK,
  },
  kdk_bankdruecken: {
    name: { de: 'Kraftdreikampf ohne unterstützende Ausrüstung, Wettkampfeinträge: Bankdrücken', en: 'Powerlifting without supportive equipment, competition entries: bench press' },
    hinweis: KDK,
  },
  kdk_kreuzheben: {
    name: { de: 'Kraftdreikampf ohne unterstützende Ausrüstung, Wettkampfeinträge: Kreuzheben', en: 'Powerlifting without supportive equipment, competition entries: deadlift' },
    hinweis: {
      de: `${KDK.de} Die Quelle trennt nicht zwischen konventionellem Stand und Sumo.`,
      en: `${KDK.en} The source does not separate conventional and sumo stance.`,
    },
  },
  vo2_laufband: {
    name: { de: 'Gesunde Erwachsene in Norwegen, Laufband (HUNT3)', en: 'Healthy adults in Norway, treadmill (HUNT3)' },
    hinweis: {
      de: 'Auf dem Laufband bis zur Ausbelastung gemessen. Die App prüft nicht, ob du ausbelastet warst; ein zu früher Abbruch ergibt einen zu niedrigen Wert.',
      en: 'Measured on a treadmill to exhaustion. The app does not check whether you reached exhaustion; stopping too early gives a value that is too low.',
    },
  },
  vo2_fahrrad: {
    name: { de: 'Erwachsene von 55 bis 75 Jahren in den Niederlanden, Fahrradergometer', en: 'Adults aged 55 to 75 in the Netherlands, cycle ergometer' },
    hinweis: {
      de: 'Modellwerte für eine Person mittlerer Grösse und Masse, auf dem Fahrrad bis zur Ausbelastung gemessen. Weichen Grösse oder Gewicht bei dir deutlich ab, passt das Perzentil weniger gut.',
      en: 'Model values for a person of median height and body mass, measured on a cycle ergometer to exhaustion. If your height or weight differs clearly, the percentile fits less well.',
    },
  },
}
