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

const H_KLIMMZUG = {
  de: 'Obergriff, aus gestreckten Armen, ohne Schwung. In der Quelle an einem gewölbten Balken statt an einer Stange. Bei der Musterung sind Fittere überrepräsentiert. 10 bis 20 % der Männer und 80 bis 90 % der Frauen schafften dort keinen Klimmzug.',
  en: 'Overhand grip, from straight arms, no swing. The source used a beam instead of a bar. Fitter people are over-represented at conscription testing. There, 10 to 20% of the men and 80 to 90% of the women managed no pull-up.',
}
const H_REICH = {
  de: 'Sprunghöhe aus Reichhöhe, aus dem Stand. Zahl der Versuche, Wertung und Armschwung nennt die Quelle nicht. Die Gruppen sind klein; deshalb nur der Abstand zum Mittel.',
  en: 'Jump height from reach height, from standing. The source does not state number of attempts, scoring or arm swing. The groups are small; therefore only the distance to the average.',
}
const H_LAUF = {
  de: 'Teil einer Testreihe in Schule oder Hochschule; Bahn, Zahl der Versuche und Pausen davor nennt die Quelle nicht. Die Werte gelten für die benannte Gruppe in China und nur für Männer und Jungen; deshalb nur der Abstand zum Mittel.',
  en: 'Part of a test battery at school or university; the source does not state track, number of attempts or rest beforehand. The values apply to the named group in China and only to men and boys; therefore only the distance to the average.',
}
const H_LAUF_STUDENTEN = {
  de: 'Teil einer Testreihe in Schule oder Hochschule; Bahn, Zahl der Versuche und Pausen davor nennt die Quelle nicht. Die Werte gelten für die benannte Gruppe in China und nur für Männer und Jungen; deshalb nur der Abstand zum Mittel. Die Studenten waren im Mittel 19,4 Jahre alt.',
  en: 'Part of a test battery at school or university; the source does not state track, number of attempts or rest beforehand. The values apply to the named group in China and only to men and boys; therefore only the distance to the average. The students were 19.4 years old on average.',
}
const H_RUDERN_ZEIT = {
  de: 'Auf dem Concept2 gemessen. Dämpfer und Zahl der Versuche nennt die Quelle nicht. Lizenzierte Ruderer aus sieben Vereinen, 36 bis 55 Personen je Gruppe; deshalb nur der Abstand zum Mittel.',
  en: 'Measured on a Concept2. The source does not state damper setting or number of attempts. Licensed rowers from seven clubs, 36 to 55 people per group; therefore only the distance to the average.',
}
const H_RUDERN_WATT = {
  de: 'Mittlere Leistung über 2000 m auf dem Concept2. Die App rechnet sie aus deiner Zeit mit der Formel des Herstellers. Teilnehmer einer internationalen Regatta aus zehn Ländern; deshalb nur der Abstand zum Mittel. Gemessen während der Regatta, Dämpfer und Vorermüdung sind nicht angegeben; die Gruppe über 18 Jahre war im Mittel 21,5 Jahre alt. Auf einem anderen Ergometer gilt der Vergleich nicht.',
  en: 'Average power over 2000 m on a Concept2. The app calculates it from your time using the manufacturer\'s formula. Participants of an international regatta from ten countries; therefore only the distance to the average. Measured during the regatta, damper setting and prior fatigue not stated; the group over 18 was 21.5 years old on average. On another ergometer the comparison does not apply.',
}
const H_SJ = {
  de: 'Etwa 2 Sekunden in der Hocke gehalten, Hände an den Hüften, optisch gemessen. Ob der beste oder der mittlere Versuch zählt, nennt die Quelle nicht. Kleine Gruppe. Das Alter (16 bis 34 Jahre) nennt die Quelle nur für alle Sportarten zusammen, verglichen wird ab 18; deshalb nur der Abstand zum Mittel. In der Quelle zwei Versuche, in der App drei.',
  en: 'Held in the squat for about 2 seconds, hands on hips, measured optically. The source does not state whether the best or the average attempt counts. Small group, the source gives the age (16 to 34 years) only for all sports together, compared from 18; therefore only the distance to the average. Two attempts in the source, three in the app.',
}
const H_BEEP = {
  de: 'Die Quelle zählt nur ganz gelaufene Stufen; die App rundet deine Stufe dafür ab. Schulkinder aus einer Region, keine Zufallsauswahl. Das Perzentil dient deshalb nur zur Orientierung.',
  en: 'The source counts only completed levels; the app rounds your level down for this. Schoolchildren from one region, not a random sample. The percentile is therefore for orientation only.',
}
const H_MEDBALL = {
  de: 'Ball 2 kg, sitzend mit dem Rücken an der Wand, bester von zwei Versuchen. Beinstellung und Messpunkt nennt die Quelle nicht. Spieler aus Regionalauswahlen; das Perzentil dient deshalb nur zur Orientierung. Die App wertet den besten von drei Versuchen.',
  en: '2 kg ball, seated with the back against the wall, best of two attempts. The source does not state leg position or measuring point. Players from regional selections; the percentile is therefore for orientation only. The app uses the best of three attempts.',
}
const H_SPRUNGFB = {
  de: 'Mit Armschwung, bester von zwei Versuchen; die App wertet den besten von drei. Den Messpunkt nennt die Quelle nicht. Spieler einer einzigen Akademie; das Perzentil dient deshalb nur zur Orientierung.',
  en: 'With arm swing, best of two attempts; the app uses the best of three. The source does not state the measuring point. Players from a single academy; the percentile is therefore for orientation only.',
}
const H_CROSSFIT = {
  de: 'Selbst eingetragene Bestzeiten aus Online-Profilen, niemand hat sie überprüft. Der Vergleich gilt nur mit der Standardlast der Anleitung. Wie viele Personen je Workout zählen, nennt die Quelle nicht; deshalb nur der Abstand zum Mittel. Bei Fran nennt die Quelle die Art der Klimmzüge nicht.',
  en: 'Self-reported best times from online profiles; nobody verified them. The comparison holds only with the standard load from the instructions. The source does not state how many people count per workout; therefore only the distance to the average. For Fran the source does not state the type of pull-up.',
}
const H_LIEGE = {
  de: 'Wiederholungen in 40 Sekunden, unten berühren die Hände die Hüfte, oben eine Hand die andere. Die Gruppen sind klein; deshalb nur der Abstand zum Mittel. Die Werte liegen laut Quelle eher zu hoch. Gewertet ist die Form mit gestrecktem Körper. Frauen, die ihn nicht schafften, sind hier nicht enthalten.',
  en: 'Repetitions in 40 seconds, the hands touch the hips at the bottom and one hand touches the other at the top. The groups are small; therefore only the distance to the average. According to the source the values are rather too high. This is the straight-body form. Women who could not do it are not included here.',
}
const H_LIEGE_KNIE = {
  de: 'Wiederholungen in 40 Sekunden, unten berühren die Hände die Hüfte, oben eine Hand die andere. Die Gruppen sind klein; deshalb nur der Abstand zum Mittel. Die Werte liegen laut Quelle eher zu hoch. Auf den Knien gewertet wurden nur Frauen, die den gestreckten Liegestütz nicht schafften.',
  en: 'Repetitions in 40 seconds, the hands touch the hips at the bottom and one hand touches the other at the top. The groups are small; therefore only the distance to the average. According to the source the values are rather too high. Only women who could not do the straight-body push-up were scored on the knees.',
}
const H_SCHWIMM = {
  de: 'Offizielle Wettkampfzeiten auf der 25-m-Bahn, bei 50, 100 und 400 m ohne Lagenangabe Freistil. Verglichen wird mit den Jahresbestzeiten 2003 bis 2019; ein einzelnes Rennen fällt dagegen meist etwas tiefer aus. Das Perzentil dient deshalb nur zur Orientierung. Ob das Alter am Renntag oder nach Jahrgang gezählt ist, nennt die Quelle nicht.',
  en: 'Official competition times in a 25 m pool; 50, 100 and 400 m without a named stroke are freestyle. The comparison is with season bests from 2003 to 2019; a single race usually ranks slightly lower. The percentile is therefore for orientation only. The source does not state whether age is counted on race day or by year of birth.',
}
const H_PLANK = {
  de: 'Eine Korrektur der Haltung ist erlaubt, beim zweiten Verlust endet der Test. Kinder aus elf Orten, keine Zufallsauswahl; bei den Jungen verlaufen die Werte nicht gleichmässig mit dem Alter. Das Perzentil dient deshalb nur zur Orientierung.',
  en: 'One correction of posture is allowed; the test ends at the second loss of form. Children from eleven sites, not a random sample; for boys the values do not change evenly with age. The percentile is therefore for orientation only.',
}
const H_WINGATE = {
  de: 'Mittlere Leistung über 30 Sekunden mit einer Bremslast von 7,5 % des Körpergewichts, auf einem mechanisch gebremsten Rad. Start und Sitzhaltung nennt die Quelle nicht. Spieler aus einer Region; das Perzentil dient deshalb nur zur Orientierung. Die App legt den Start nicht fest und fragt die Bremsart nicht ab; auf einem anders gebremsten Rad gilt der Vergleich nicht.',
  en: 'Average power over 30 seconds with a brake load of 7.5% of body weight, on a mechanically braked bike. The source does not state the start or riding position. Players from one region; the percentile is therefore for orientation only. The app does not specify the start and does not ask for the type of brake; on a bike braked differently the comparison does not apply.',
}
const H_GRIFF = {
  de: 'Stehend, Mittel aus dem besten Wert jeder Hand. In der Quelle hängt der Arm gestreckt herab und jede Hand hat zwei Versuche, in der App drei. Keine Zufallsauswahl. Das Perzentil dient deshalb nur zur Orientierung.',
  en: 'Standing, average of the best value of each hand. In the source the arm hangs straight down and each hand has two attempts, in the app three. Not a random sample. The percentile is therefore for orientation only.',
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
  vo2_laufband_70: {
    name: { de: 'Gesunde Erwachsene in Norwegen, Laufband (HUNT3)', en: 'Healthy adults in Norway, treadmill (HUNT3)' },
    hinweis: {
      de: 'Auf dem Laufband bis zur Ausbelastung gemessen. Die App prüft nicht, ob du ausbelastet warst; ein zu früher Abbruch ergibt einen zu niedrigen Wert. Wie sich das Alter oberhalb von 70 Jahren verteilt, nennt die Quelle nicht.',
      en: 'Measured on a treadmill to exhaustion. The app does not check whether you reached exhaustion; stopping too early gives a value that is too low. The source does not state how ages above 70 are distributed.',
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
  klimmzug_norwegen: {
    name: { de: 'Vorausgewählte Stellungspflichtige in Norwegen, 17 bis 21 Jahre', en: 'Preselected conscripts in Norway, 17 to 21 years' },
    hinweis: H_KLIMMZUG,
  },
  reichhoehe_norwegen: {
    name: { de: 'Erwachsene in Norwegen, Sprung mit Reichhöhe', en: 'Adults in Norway, jump and reach' },
    hinweis: H_REICH,
  },
  lauf1000_schueler: {
    name: { de: 'Schüler im ländlichen China, 2019', en: 'Male school students in rural China, 2019' },
    hinweis: H_LAUF,
  },
  lauf1000_studenten: {
    name: { de: 'Studenten in Jiangsu, China, 2021', en: 'Male university students in Jiangsu, China, 2021' },
    hinweis: H_LAUF_STUDENTEN,
  },
  rudern_ungarn: {
    name: { de: 'Rudern, Vereine in Ungarn', en: 'Rowing, clubs in Hungary' },
    hinweis: H_RUDERN_ZEIT,
  },
  rudern_regatta: {
    name: { de: 'Rudern Männer, nationale Spitze aus zehn Ländern', en: 'Men\'s rowing, national elite from ten countries' },
    hinweis: H_RUDERN_WATT,
  },
  sj2_handball: {
    name: { de: 'Handball Männer, internationales Niveau: Squat Jump (Alter: Spanne aller Sportarten)', en: 'Men\'s handball, international level: squat jump (age: range across all sports)' },
    hinweis: H_SJ,
  },
  sj2_fussball: {
    name: { de: 'Fussball Männer, halbprofessionell: Squat Jump (Alter: Spanne aller Sportarten)', en: 'Men\'s football, semi-professional: squat jump (age: range across all sports)' },
    hinweis: H_SJ,
  },
  beep_galicien: {
    name: { de: 'Schulkinder in Galicien, Spanien', en: 'Schoolchildren in Galicia, Spain' },
    hinweis: H_BEEP,
  },
  medball_basketball: {
    name: { de: 'Basketball-Nachwuchs, Regionalauswahlen in Portugal', en: 'Youth basketball, regional selections in Portugal' },
    hinweis: H_MEDBALL,
  },
  sprung_fussball: {
    name: { de: 'Fussball-Nachwuchs, eine Akademie in Polen', en: 'Youth football, one academy in Poland' },
    hinweis: H_SPRUNGFB,
  },
  crossfit_selbst: {
    name: { de: 'CrossFit-Profile, selbst gemeldete Zeiten', en: 'CrossFit profiles, self-reported times' },
    hinweis: H_CROSSFIT,
  },
  liege40_gestreckt: {
    name: { de: 'Erwachsene in Norwegen, 40 s gestreckt', en: 'Adults in Norway, 40 s with straight body' },
    hinweis: H_LIEGE,
  },
  liege40_knie: {
    name: { de: 'Frauen in Norwegen, 40 s auf den Knien', en: 'Women in Norway, 40 s on the knees' },
    hinweis: H_LIEGE_KNIE,
  },
  schwimmen_kurzbahn: {
    name: { de: 'Wettkampfschwimmen in Europa, 25-m-Bahn', en: 'Competitive swimming in Europe, 25 m pool' },
    hinweis: H_SCHWIMM,
  },
  plank_kanada: {
    name: { de: 'Kinder in Kanada, 8 bis 12 Jahre', en: 'Children in Canada, 8 to 12 years' },
    hinweis: H_PLANK,
  },
  wingate_fussball_jung: {
    name: { de: 'Fussballer in Griechenland, 12 bis 20 Jahre', en: 'Male football players in Greece, 12 to 20 years' },
    hinweis: H_WINGATE,
  },
  wingate_fussball_erw: {
    name: { de: 'Fussballer in Griechenland, 3. und 4. Liga, ab 22 Jahren', en: 'Male football players in Greece, 3rd and 4th division, from 22 years' },
    hinweis: H_WINGATE,
  },
  griff_stehend_irland: {
    name: { de: 'Erwachsene in Irland, stehend gemessen', en: 'Adults in Ireland, measured standing' },
    hinweis: H_GRIFF,
  },
  cmj_valencia: {
    name: { de: 'Sportstudierende in Spanien, Männer von 18 bis 24 Jahren', en: 'Sport science students in Spain, men aged 18 to 24' },
    hinweis: {
      de: 'Studierende einer Universität, mindestens dreimal je Woche aktiv, keine Bevölkerungsstichprobe. Auf der Kontaktmatte gemessen, zwei Versuche statt drei wie in der App. Ob die Hände an der Hüfte lagen, sagt die Quelle für diesen Sprung nicht ausdrücklich. Quartile von KYDON aus den Einzelwerten gerechnet.',
      en: 'Students of one university, active at least three times a week, not a population sample. Measured on a contact mat, two attempts instead of three as in the app. For this jump the source does not say explicitly whether the hands were on the hips. Quartiles calculated by KYDON from the individual values.',
    },
  },
  sj4_valencia: {
    name: { de: 'Sportstudierende in Spanien, Männer von 18 bis 24 Jahren', en: 'Sport science students in Spain, men aged 18 to 24' },
    hinweis: {
      de: 'Studierende einer Universität, mindestens dreimal je Woche aktiv, keine Bevölkerungsstichprobe. Vier Sekunden in der Hocke gehalten, Hände an der Hüfte, auf der Kontaktmatte gemessen. Zwei Versuche, in der App drei. Quartile von KYDON aus den Einzelwerten gerechnet.',
      en: 'Students of one university, active at least three times a week, not a population sample. Held in the squat for four seconds, hands on hips, measured on a contact mat. Two attempts, three in the app. Quartiles calculated by KYDON from the individual values.',
    },
  },
  ttest_taekwondo: {
    name: { de: 'Taekwondo, regionale Kämpfer aus dem Iran', en: 'Taekwondo, regional fighters from Iran' },
    hinweis: {
      de: 'Von Hand gestoppt, zuerst nach links gelaufen, jede Markierung mit der Hand berührt. Der schnellere von zwei Versuchen zählt; die App lässt zwei bis drei zu. Nur Männer mit Rot- oder Schwarzgurt aus einem Land. Median von KYDON aus den Einzelwerten gerechnet.',
      en: 'Timed by hand, first movement to the left, every marker touched with the hand. The faster of two attempts counts; the app allows two to three. Only men with a red or black belt from one country. Median calculated by KYDON from the individual values.',
    },
  },
  bjj_sprung: {
    name: { de: 'Brasilianisches Jiu-Jitsu, Wettkämpfer aus Polen', en: 'Brazilian jiu-jitsu, competitors from Poland' },
    hinweis: {
      de: 'Männer mit Blau- bis Schwarzgurt aus zwei Vereinen, von lokalem bis internationalem Niveau. Der weitere von zwei Sprüngen zählt, in der App von dreien. Gelandet wurde auf Turnmatten. Aus zwei gedruckten Teilgruppen von KYDON zusammengerechnet.',
      en: 'Men with a blue to black belt from two clubs, from local to international level. The longer of two jumps counts, of three in the app. Landing was on gym mats. Combined by KYDON from two published subgroups.',
    },
  },
  bjj_bank: {
    name: { de: 'Brasilianisches Jiu-Jitsu, Wettkämpfer aus Polen', en: 'Brazilian jiu-jitsu, competitors from Poland' },
    hinweis: {
      de: 'Männer mit Blau- bis Schwarzgurt aus zwei Vereinen, von lokalem bis internationalem Niveau. Ob die Stange die Brust berühren und die Arme ganz gestreckt sein mussten, beschreibt die Quelle nicht; in der App ist beides Pflicht. Das Körpergewicht ist nicht berücksichtigt. Aus zwei gedruckten Teilgruppen von KYDON zusammengerechnet.',
      en: 'Men with a blue to black belt from two clubs, from local to international level. The source does not describe whether the bar had to touch the chest and the arms had to be fully extended; the app requires both. Body weight is not taken into account. Combined by KYDON from two published subgroups.',
    },
  },
  bjj_judogi: {
    name: { de: 'Brasilianisches Jiu-Jitsu, Wettkämpfer aus Polen', en: 'Brazilian jiu-jitsu, competitors from Poland' },
    hinweis: {
      de: 'Männer mit Blau- bis Schwarzgurt aus zwei Vereinen, von lokalem bis internationalem Niveau. Die Quelle zählt eine Wiederholung bei grösster Beugung im Ellbogen, die App erst, wenn das Kinn über der Griffhöhe ist. Griffstelle, Tempo und Umgang mit Teilwiederholungen nennt die Quelle nicht. Aus zwei gedruckten Teilgruppen von KYDON zusammengerechnet.',
      en: 'Men with a blue to black belt from two clubs, from local to international level. The source counts a repetition at maximum elbow flexion, the app only when the chin is above the grip height. The source does not state the grip position, the tempo or how partial repetitions are handled. Combined by KYDON from two published subgroups.',
    },
  },
  bronco_super_rugby: {
    name: { de: 'Super Rugby, gleiche Position', en: 'Super Rugby, same position' },
    hinweis: {
      de: 'Profis im Rugby Union, 2015 bis 2025. Auf Rasen, in Rugbyschuhen, Fuss auf der Linie, nach rund 20 Minuten Aufwärmen. Die Perzentile hat die Quelle aus einem Modell gerechnet. Das Alter nennt sie nur als Mittel (22 bis 25 Jahre); 18 bis 35 ist eine Annahme von KYDON.',
      en: 'Rugby union professionals, 2015 to 2025. On grass, in rugby boots, foot on the line, after about 20 minutes of warm-up. The source calculated the percentiles from a model. It gives age only as an average (22 to 25 years); 18 to 35 is an assumption by KYDON.',
    },
  },
  shuttle55_quebec: {
    name: { de: 'Schulkinder in Québec, gleiches Lebensjahr', en: 'Schoolchildren in Quebec, same year of age' },
    hinweis: {
      de: 'In der Halle, jede Linie mit beiden Füssen überquert, der schnellere von zwei Läufen. Wie die Zeit genommen wurde und wie der Start war, nennt die Quelle nicht.',
      en: 'Indoors, each line crossed with both feet, the faster of two runs. The source does not state how the time was taken or how the run started.',
    },
  },
  klimmzugband_usa: {
    name: { de: 'Kinder und Jugendliche in den USA, gleiche Altersgruppe', en: 'Children and adolescents in the USA, same age group' },
    hinweis: {
      de: 'Landesweite Erhebung von 2012. Obergriff, Fersen am Boden, gezählt wird, wenn die Brust das Band 20 cm unter der Stange berührt. Tempo und Abbruchregel nennt die Quelle nicht.',
      en: 'Nationwide survey from 2012. Overhand grip, heels on the floor; a repetition counts when the chest touches the band 20 cm below the bar. The source does not state pace or stopping rule.',
    },
  },
  plank_formfehler: {
    name: { de: 'Kinder aus Kanada, gleiches Lebensjahr, jeder Formfehler zählt', en: 'Children in Canada, same year of age, every form fault counts' },
    hinweis: {
      de: 'Elf Standorte, keine Zufallsauswahl. Die Perzentile stammen aus einem Modell. Welche Formfehler zählen, steht im Handbuch zum Test; gelesen wurde dessen Ausgabe von 2017, gemessen wurde nach der Ausgabe davor.',
      en: 'Eleven sites, no random sample. The percentiles come from a model. Which faults count is set out in the test manual; its 2017 edition was read, while testing followed the edition before.',
    },
  },
  plank_band: {
    name: { de: 'Erwachsene in Spanien, Männer und Frauen zusammen', en: 'Adults in Spain, men and women together' },
    hinweis: {
      de: 'Geschlechter gemischt, überwiegend jung (im Mittel 28 Jahre), sehr grosse Streuung. Werte der zweiten Sitzung, eine Woche nach der ersten. Vorher dreimal 20 s Unterarmstütz, Mobilisation und zehn Beckenheber.',
      en: 'Both sexes mixed, mostly young (28 years on average), very wide spread. Values from the second session, one week after the first. Preceded by three 20 s planks, mobility work and ten hip raises.',
    },
  },
  bank10rm_gefuehrt: {
    name: { de: 'Studenten in den USA, Bankdrücken mit Herantasten, gleiche Gewichtsklasse', en: 'Students in the USA, bench press worked up in sets, same weight class' },
    hinweis: {
      de: 'Männer einer Hochschule, zu Beginn eines Kraftkurses. In der Quelle fünf Übungen in zufälliger Reihenfolge, ohne Kniebeuge; die App misst zusätzlich eine Kniebeuge und fragt die Reihenfolge nicht ab. Gilt nicht für die Summe des Tests.',
      en: 'Men at one university at the start of a strength course. The source tested five exercises in random order, without a squat; the app also measures a squat and does not ask about the order. Does not apply to the test total.',
    },
  },
  front10rm_gefuehrt: {
    name: { de: 'Studenten in den USA, Frontdrücken im Sitzen, gleiche Gewichtsklasse', en: 'Students in the USA, seated front press, same weight class' },
    hinweis: {
      de: 'Männer einer Hochschule, zu Beginn eines Kraftkurses. In der Quelle fünf Übungen in zufälliger Reihenfolge, ohne Kniebeuge; die App misst zusätzlich eine Kniebeuge und fragt die Reihenfolge nicht ab. Gilt nicht für die Summe des Tests.',
      en: 'Men at one university at the start of a strength course. The source tested five exercises in random order, without a squat; the app also measures a squat and does not ask about the order. Does not apply to the test total.',
    },
  },
  sprung105_drei_durchgaenge: {
    name: { de: 'Freizeitaktive Erwachsene, bester von drei Durchgängen, gleiches Geschlecht', en: 'Recreationally active adults, best of three rounds, same sex' },
    hinweis: {
      de: 'Mehr als vier Stunden Training je Woche, im Mittel 37 Jahre. Mit einem optischen Gitter gemessen; andere Geräte hat die Quelle nicht verglichen. Ohne obere Altersgrenze in der Quelle; 60 ist eine Annahme von KYDON.',
      en: 'More than four hours of training a week, 37 years on average. Measured with an optical grid; the source did not compare other devices. It gives no upper age limit; 60 is an assumption by KYDON.',
    },
  },
  taaa_taekwondo: {
    name: { de: 'Taekwondo, Männer mit Rot- oder Schwarzgurt aus dem Iran', en: 'Taekwondo, men with a red or black belt from Iran' },
    hinweis: {
      de: 'Mindestens drei Jahre Training. Von KYDON aus den Einzelwerten der Quelle gerechnet, ohne die 17-Jährigen. Ob ein Tritt beim Schlusssignal noch zählt, sagt die Quelle nicht.',
      en: 'At least three years of training. Calculated by KYDON from the individual values of the source, without the 17-year-olds. The source does not say whether a kick at the final signal still counts.',
    },
  },
  cooper_korea: {
    name: { de: 'Gesunde Erwachsene in Südkorea, gleiches Geschlecht', en: 'Healthy adults in South Korea, same sex' },
    hinweis: {
      de: 'Auf der 400-m-Bahn nach 10 min lockerem Einlaufen. Alter 23 bis 54 Jahre, im Mittel 35. Keine Zufallsauswahl.',
      en: 'On a 400 m track after 10 min of easy running. Ages 23 to 54, 35 on average. No random sample.',
    },
  },
  cooper_finnland: {
    name: { de: 'Junge Männer im Wehrdienst, Finnland', en: 'Young men in military service, Finland' },
    hinweis: {
      de: 'Jahrgang 1981, gemessen in den ersten Wochen des Wehrdienstes, im Mittel 19,5 Jahre. Wer unter 1200 m blieb oder einen BMI ab 35 hatte, ist nicht dabei; der Median liegt deshalb eher zu hoch. Den Ablauf beschreibt die Quelle kaum.',
      en: 'Born in 1981, measured in the first weeks of military service, 19.5 years on average. Anyone below 1200 m or with a BMI of 35 or more is excluded, so the median tends to be too high. The source says little about the procedure.',
    },
  },
  cooper_finnland_anteile: {
    name: { de: 'Männer zu Beginn des Wehrdienstes, Finnland 2011', en: 'Men at the start of military service, Finland 2011' },
    hinweis: {
      de: 'Jahrgänge 1990 bis 1992. Die Quelle zählt, wie viele unter 2200 und unter 2800 m blieben; die Prozente hat KYDON daraus gerechnet, dazwischen ist nichts bekannt. Von 13 564 Männern fehlt bei 2756 das Laufergebnis. Den Ablauf beschreibt die Quelle kaum.',
      en: 'Born 1990 to 1992. The source counts how many stayed below 2200 and below 2800 m; KYDON calculated the percentages from this, nothing is known in between. Of 13,564 men, 2,756 have no run result. The source says little about the procedure.',
    },
  },
  shuttle5105_volleyball: {
    name: { de: 'Volleyballerinnen eines Vereins, im Mittel 15 Jahre', en: 'Female volleyball players of one club, 15 years on average' },
    hinweis: {
      de: 'Mit der Lichtschranke gemessen. Deren Höhe, Ort und Auslösung nennt die Quelle nicht. Die Spielerinnen waren 12 bis 20 Jahre alt, im Mittel 15. Nur einzelne waren unter 13 oder volljährig. Zur Testreihe gehörten auch Sprünge, Sprint und T-Test; die Reihenfolge nennt die Quelle nicht.',
      en: 'Measured with a light gate. The source does not state its height, position or trigger. The players were 12 to 20 years old, 15 on average. Only a few were under 13 or adults. The test series also included jumps, sprints and a T-test; the source does not state the order.',
    },
  },
  lauf24_singapur: {
    name: { de: 'Wehrpflichtige Männer in Singapur, 2,4 km', en: 'Male conscripts in Singapore, 2.4 km' },
    hinweis: {
      de: 'Erster gespeicherter Lauf je Person, im Mittel mit 20,7 Jahren, als Teil einer Testreihe. Die Quelle nennt nur die Grenzen der fünf gleich grossen Gruppen. Rund zwei Drittel der Männer fielen heraus, meist wegen fehlender Daten.',
      en: 'First recorded run per person, aged 20.7 years on average, as part of a test series. The source only gives the limits of the five equally sized groups. About two thirds of the men were excluded, mostly because of missing data.',
    },
  },
  bank10rm_studenten: {
    name: { de: 'Studenten in den USA im Kraftkurs, gleiche Gewichtsklasse', en: 'Students in the USA on a strength course, same weight class' },
    hinweis: {
      de: 'Männer einer Hochschule, zu Beginn eines Kraftkurses, im Mittel knapp vier Jahre Erfahrung. Gilt nur für das Bankdrücken mit der Langhantel, nicht für die Summe des Tests. Die Personenzahlen weichen in zwei Tabellen der Quelle um bis zu zwei voneinander ab; hier steht die kleinere.',
      en: 'Men at one university at the start of a strength course, with almost four years of experience on average. Applies only to the barbell bench press, not to the test total. Two tables in the source differ by up to two people per group; the smaller number is shown.',
    },
  },
  carry_feuerwehr: {
    name: { de: 'Feuerwehr-Anwärter in Ausbildung, Kalifornien', en: 'Firefighter trainees in California' },
    hinweis: {
      de: 'Letzter Test einer Reihe, im Freien, Zeit von Hand. Zwei Kettlebells vom Boden aufnehmen, gehen oder laufen, Absetzen erlaubt. Alter nur als «über 18» genannt; die Grenze 40 ist eine Annahme von KYDON.',
      en: 'Last test of a series, outdoors, hand-timed. Two kettlebells picked up from the floor, walking or running, setting down allowed. Age is given only as “over 18”; the limit of 40 is an assumption by KYDON.',
    },
  },
  sprung105_freizeit: {
    name: { de: 'Freizeitaktive Erwachsene, gleiches Geschlecht', en: 'Recreationally active adults, same sex' },
    hinweis: {
      de: 'Mehr als vier Stunden Training je Woche, im Mittel 37 Jahre. Mit einem optischen Gitter gemessen, Hände an der Hüfte, bester von drei Durchgängen. Ohne obere Altersgrenze in der Quelle; 60 ist eine Annahme von KYDON.',
      en: 'More than four hours of training a week, 37 years on average. Measured with an optical grid, hands on hips, best of three rounds. The source gives no upper age limit; 60 is an assumption by KYDON.',
    },
  },
  klimmzug1rm_polizei: {
    name: { de: 'Spezialeinheit der Polizei in Australien, Männer', en: 'Special police unit in Australia, men' },
    hinweis: {
      de: 'Eine einzige Einheit mit betreutem Krafttraining. Griff weiter als schulterbreit, Gewicht am Gürtel, Kinn über die Stange. Ob aus gestreckten Armen begonnen wurde, sagt die Quelle nicht. Auch das Alter nennt sie nicht; 21 bis 50 ist eine Annahme von KYDON.',
      en: 'A single unit with supervised strength training. Grip wider than shoulder width, weight on a belt, chin over the bar. The source does not say whether the pull started from straight arms. It does not state age either; 21 to 50 is an assumption by KYDON.',
    },
  },
  laktat4_fussball: {
    name: { de: 'Berufsfussballer, 3. und 4. Liga in Deutschland', en: 'Professional footballers, German third and fourth division' },
    hinweis: {
      de: 'Laufband ohne Steigung, Schwelle fest bei 4 mmol/l, alle Positionen mit Torhütern zusammen, zu Beginn der Vorbereitung. Alle über 18, im Mittel 25 Jahre; die obere Grenze 35 ist eine Annahme von KYDON.',
      en: 'Treadmill without incline, threshold fixed at 4 mmol/l, all positions together including goalkeepers, at the start of pre-season. All over 18, 25 years on average; the upper limit of 35 is an assumption by KYDON.',
    },
  },
  laktat_dmax_kader: {
    name: { de: 'Nachwuchskader in Deutschland, verschiedene Sportarten', en: 'Youth squad athletes in Germany, various sports' },
    hinweis: {
      de: 'Laufband mit 1 % Steigung, Schwelle nach dem modifizierten Dmax-Verfahren, der erste Punkt liegt dort, wo die Kurve die Steigung 1 erreicht. Nur ausbelastete Tests, 100 von 248 Personen. Die Sportarten stehen in der Quelle nicht getrennt. Das Alter nennt sie nur als Mittel (15 bis 16 Jahre); die Grenze 13 ist eine Annahme von KYDON.',
      en: 'Treadmill at 1% incline, threshold by the modified Dmax method, with the first point where the curve reaches a slope of 1. Only tests to exhaustion, 100 of 248 people. The source does not separate the sports. It gives age only as an average (15 to 16 years); the lower limit of 13 is an assumption by KYDON.',
    },
  },
  fv_ergometer_fussball: {
    name: { de: 'Fussballer regionaler Vereine, Männer', en: 'Regional-level footballers, men' },
    hinweis: {
      de: 'Verglichen wird nur die Leistung in Watt. Die Kraft misst die Quelle als Bremslast, nicht als Kraft am Pedal. Das Alter nennt sie nur als Mittel; die Grenzen 18 bis 35 sind eine Annahme von KYDON.',
      en: 'Only the power in watts is compared. The source measures force as brake load, not as force on the pedal. It gives age only as an average; the limits 18 to 35 are an assumption by KYDON.',
    },
  },
  fv_ergometer_marathon: {
    name: { de: 'Freizeitläuferinnen, Marathon', en: 'Recreational runners, marathon, women' },
    hinweis: {
      de: 'Verglichen wird nur die Leistung in Watt. Die Kraft misst die Quelle als Bremslast, nicht als Kraft am Pedal. Das Alter nennt sie nur als Mittel; die Grenzen 22 bis 58 sind eine Annahme von KYDON.',
      en: 'Only the power in watts is compared. The source measures force as brake load, not as force on the pedal. It gives age only as an average; the limits 22 to 58 are an assumption by KYDON.',
    },
  },
}
