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

const YYIR1_HINWEIS = {
  de: 'Mittel über viele Studien, ab 16 Jahren; deshalb nur der Abstand zum Mittel und kein Rang. Welches Niveau der Quelle zu deinem Leistungsniveau passt, hat KYDON zugeordnet.',
  en: 'Average across many studies, from age 16; therefore only the distance to the average and no rank. KYDON matched the levels in the source to your performance level.',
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
  yyir1_fussball_top: { name: { de: 'Fussball Männer, internationales Profiniveau', en: "Men's football, international professional level" }, hinweis: YYIR1_HINWEIS },
  yyir1_fussball_elite: { name: { de: 'Fussball Männer, Profiniveau', en: "Men's football, professional level" }, hinweis: YYIR1_HINWEIS },
  yyir1_fussball_national: { name: { de: 'Fussball Männer, nationales Niveau unterhalb der Profis', en: "Men's football, national level below professional" }, hinweis: YYIR1_HINWEIS },
  yyir1_fussball_regional: { name: { de: 'Fussball Männer, regionales Niveau', en: "Men's football, regional level" }, hinweis: YYIR1_HINWEIS },
  yyir1_fussball_frauen: { name: { de: 'Fussball Frauen, nationales bis Profiniveau', en: "Women's football, national to professional level" }, hinweis: YYIR1_HINWEIS },
  yyir1_basketball_maenner: { name: { de: 'Basketball Männer, Profiniveau', en: "Men's basketball, professional level" }, hinweis: YYIR1_HINWEIS },
  yyir1_basketball_frauen: { name: { de: 'Basketball Frauen, nationales bis Profiniveau', en: "Women's basketball, national to professional level" }, hinweis: YYIR1_HINWEIS },
  yyir1_handball_maenner: { name: { de: 'Handball Männer, Profiniveau', en: "Men's handball, professional level" }, hinweis: YYIR1_HINWEIS },
  cmj_matte: {
    name: { de: 'Erwachsene in Finnland, Sprung auf der Kontaktmatte', en: 'Adults in Finland, jump on a contact mat' },
    hinweis: {
      de: 'Hände an den Hüften, Höhe aus der Flugzeit. Die Gruppe stammt aus Messveranstaltungen und Studien und ist keine Zufallsauswahl; deshalb nur der Abstand zum Mittel.',
      en: 'Hands on hips, height from flight time. The group comes from testing events and studies and is not a random sample; therefore only the distance to the average.',
    },
  },
  cmj_optisch: {
    name: { de: 'Nachwuchs an Sportschulen in Deutschland, optisch gemessen', en: 'Young athletes at sports schools in Germany, measured optically' },
    hinweis: {
      de: '18 Sportarten gemischt, mindestens 10 Stunden Training pro Woche, Hände an den Hüften. Bei gleichem Alter unterscheiden sich Nachwuchssportler durch ihre körperliche Reife; das Perzentil dient deshalb nur zur Orientierung.',
      en: '18 sports combined, at least 10 hours of training per week, hands on hips. Young athletes of the same age differ in physical maturity; the percentile is therefore for orientation only.',
    },
  },
  sprung_momo: {
    name: { de: 'Kinder und Jugendliche in Deutschland (MoMo)', en: 'Children and adolescents in Germany (MoMo)' },
    hinweis: {
      de: 'Die Quelle wertet den besten von zwei Versuchen, die App den besten von drei. Armschwung und Messpunkt nennt die Quelle nicht. Das Perzentil dient deshalb nur zur Orientierung.',
      en: 'The source uses the best of two attempts, the app the best of three. The source does not state arm swing or measuring point. The percentile is therefore for orientation only.',
    },
  },
  sprung_handball: {
    name: { de: 'Nachwuchs im Handball, Vereine in Tunesien', en: 'Youth handball, clubs in Tunisia' },
    hinweis: {
      de: 'Kleine Gruppen von 40 bis 91 Personen aus einem Land, mindestens 6 Stunden Training pro Woche. Die körperliche Reife wurde nicht erfasst; das Perzentil dient deshalb nur zur Orientierung.',
      en: 'Small groups of 40 to 91 people from one country, at least 6 hours of training per week. Physical maturity was not recorded; the percentile is therefore for orientation only.',
    },
  },
}
