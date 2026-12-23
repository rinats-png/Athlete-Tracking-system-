import { shownOf } from '../domain/groupSize.ts'
import { REFERENZBASIS } from './referenceBase/index.ts'
import { OPL_TEXTE } from './referenceBase/openpowerlifting.ts'
import type { ReferenzEintrag } from './referenceBase/schema'
import { GRUPPENTEXT } from './referenceBase/texte.ts'
import type { ReferenceBand, ReferenceEntry, ReferenceRequirements, WithheldReference } from './referenceModel'

/**
 * Die zweitgelesene Referenzbasis (`referenceBase/`) in der Form, mit der die
 * Auswahl rechnet.
 *
 * Die Basis selbst sagt, WAS eine Quelle angibt. Hier steht, WIE es in die
 * Einordnung eingeht — und das ist eine eigene Entscheidung je Gruppe, keine
 * Folge der Zahlen (Entscheidungen der Leitung vom 22.12.2026):
 *
 *   stufe         Vergleich mit Stufe und Perzentil.
 *   orientierung  Perzentil nur zur Orientierung, mit sichtbarem
 *                 Protokollhinweis; keine Stufe, kein Profil, kein Bericht.
 *   mittelwert    Nur der Abstand zum Gruppenmittel in Prozent: die Quelle
 *                 nennt Mittelwert und Streuung, ein daraus gerechnetes
 *                 Perzentil ist nicht freigegeben. Keine Stufe.
 *   gesperrt      Kein Fremdvergleich. Die Gruppe wird als gesperrte Norm
 *                 geführt, damit die Oberfläche den Grund nennen kann.
 *
 *   feldrang      Wie `orientierung`, dazu ab 120 Personen das Viertel innerhalb
 *                 des Wettkampffelds. Keine Stufe.
 *   mehrfach      Kein Vergleich: die Quelle zählt dieselbe Person mehrfach.
 *   datenzweifel  Kein Vergleich: an den Ausgangsdaten besteht ein begründeter
 *                 Zweifel, der sich ohne Rohdaten nicht ausräumen lässt.
 *   rechte_offen  Fachlich geprüft, aber die Nutzung der Ausgangsdaten ist nicht
 *                 geklärt. Kein Vergleich; die Oberfläche nennt diesen Grund.
 *
 * Eine Gruppe ohne Entscheidung geht NICHT ein: neue Einträge der Basis
 * bleiben draussen, bis jemand hier festlegt, wofür sie taugen.
 */

type Bindung = 'stufe' | 'orientierung' | 'mittelwert' | 'mittel_orientierung' | 'gesperrt' | 'feldrang' | 'mehrfach' | 'datenzweifel' | 'rechte_offen'

/**
 * Sportarten einer Quelle, die in der App mehrere Disziplinen sind. Die Quelle
 * misst Beckenschwimmende; Freiwasser und Triathlon sind eigene Gruppen.
 */
const SPORTDISZIPLINEN: Record<string, string[]> = {
  swimming: ['freestyle', 'backstroke', 'breaststroke', 'butterfly'],
}

export const BINDUNG: Record<string, Bindung> = {
  // Dodds et al. 2014: nur mit genau 5, 10 und 15 Jahren, nur sitzend. Keine Stufe: innerhalb eines Lebensjahrs
  // verschiebt das Wachstum die Einordnung zu stark (mit 5 Jahren von P50 bis etwa P87).
  gb_bevoelkerung: 'orientierung',
  // Tomkinson et al. 2025: auf «sitzend», hydraulisches Gerät und beste Hand harmonisiert.
  international_bevoelkerung: 'orientierung',
  // Sterkowicz-Przybycień, Fukuda & Franchini 2019: Metaanalyse, nur Männer. Zurzeit ohne Vergleich (PERSONEN).
  judo_meta_maenner: 'stufe',
  // Marković et al. 2022: Suplex auf eine Puppe, 20 s Pause; die App lässt
  // am Partner werfen. Die Werte passen nicht zur Messung.
  ringen_rs: 'gesperrt',
  // Ab hier: Protokollabgleich und Begründung je Gruppe in docs/forschung/EINBAU.md.
  // van den Hoek et al. 2024: zählt Wettkampfeinträge, Personen mehrfach. Ersetzt durch OpenPowerlifting.
  kdk_kniebeuge: 'mehrfach',
  kdk_bankdruecken: 'mehrfach',
  kdk_kreuzheben: 'mehrfach',
  // OpenPowerlifting, eigene Auswertung, jede Person einmal: nur Wettkampffeld, nie eine Stufe.
  ...Object.fromEntries(Object.keys(OPL_TEXTE).map((id) => [id, 'feldrang' as const])),
  // HUNT3 (Loe et al. 2013), Laufband: nur Mittelwert und Streuung freigegeben.
  vo2_laufband: 'mittelwert',
  // AMCOHF (Houtkamp et al. 2026), Fahrrad: Modellwerte bei mittlerer Grösse und Masse.
  vo2_fahrrad: 'orientierung',
  // Schmitz et al. 2018, Yo-Yo IR1: gepoolte Studien, einzelne bis zu fünfmal in einer Gruppe, Personen je Studie nicht genannt (GRUPPENGROESSEN.md).
  yyir1_fussball_top: 'mehrfach',
  yyir1_fussball_elite: 'mehrfach',
  yyir1_fussball_national: 'mehrfach',
  yyir1_fussball_regional: 'mehrfach',
  yyir1_fussball_frauen: 'mehrfach',
  yyir1_basketball_maenner: 'mehrfach',
  yyir1_basketball_frauen: 'mehrfach',
  yyir1_handball_maenner: 'mehrfach',
  // Koivunen et al. 2026, Kontaktmatte: Mittelwert und Streuung, keine Perzentile.
  cmj_matte: 'mittelwert',
  // Lesinski et al. 2020, optisch, 12–15 Jahre: gemischte Sportarten, Reife nicht erfasst.
  cmj_optisch: 'orientierung',
  // Niessner et al. 2020 (MoMo): zwei statt drei Versuche, Messpunkt und Armschwung nicht genannt.
  sprung_momo: 'orientierung',
  // Krichen et al. 2026, Handball-Nachwuchs: passendes Protokoll, kleine Gruppen aus einem Land.
  sprung_handball: 'orientierung',
  // Aandstad 2021: Balken statt Stange, Musterung mit Übergewicht Fitterer; nur Obergriff.
  klimmzug_norwegen: 'orientierung',
  // Kjær et al. 2016: Gruppen unter 120 Personen, deshalb der Mittelwert statt der Quartile.
  reichhoehe_norwegen: 'mittel_orientierung',
  liege40_gestreckt: 'mittelwert',
  liege40_knie: 'mittelwert',
  // Li et al. 2023 und Yin et al. 2025: Schul- und Hochschultest in China. In zwei Dateien desselben Tests sind die
  // Sekunden beschädigt (4:10 als 4:01); die Rohzeiten dieser beiden Arbeiten sind nicht einsehbar.
  lauf1000_schueler: 'datenzweifel',
  lauf1000_studenten: 'datenzweifel',
  // Podstawski et al. 2022 (Zeit) und Suszter et al. 2026 (Leistung): zwei Gruppen, nie gemischt.
  rudern_ungarn: 'mittel_orientierung',
  rudern_regatta: 'mittel_orientierung',
  // Jiménez-Reyes et al. 2018: 2 s Haltezeit, optisch; nur Mittelwert und Streuung.
  sj2_handball: 'mittelwert',
  sj2_fussball: 'mittelwert',
  // Iglesias-Soler et al. 2021 (DAFIS): keine Zufallsauswahl.
  beep_galicien: 'orientierung',
  // Ramos et al. 2021 und Nowak et al. 2024: zwei statt drei Versuche, Messpunkt offen.
  medball_basketball: 'orientierung',
  sprung_fussball: 'orientierung',
  // Mangine et al. 2018: selbst gemeldet; die Perzentile der Quelle sind gerechnet und bleiben draussen.
  crossfit_selbst: 'mittelwert',
  // Born et al. 2022: Der Artikel ist CC BY, die Rechte an der Ergebnisdatenbank dahinter sind offen.
  // Nach der Klärung genügt hier 'orientierung' (Jahresbestzeiten; eine einzelne Wettkampfzeit ist etwas anderes).
  schwimmen_kurzbahn: 'rechte_offen',
  // Tremblay et al. 2018 (CAPL): eine Korrektur erlaubt; Jungen nicht über das Alter geglättet.
  // Ausgeblendet am 23.12.2026: Die Quelle zählt jeden Formfehler, die App nur das Absinken der Hüfte (docs/offen.md).
  plank_kanada: 'gesperrt', // vorher 'orientierung'
  // Dieselben Werte mit der Fehlerregel der Quelle: Perzentile aus einem Modell, nie eine Stufe.
  plank_formfehler: 'orientierung',
  // Rodríguez-Perea et al. 2025: nur die gedruckte Gesamtzeile; die Zahl der Frauen und Männer nennt die Tabelle nicht.
  plank_band: 'mittelwert',
  // Nikolaidis et al. 2018: 7,5 % Bremslast; Start und Haltung offen.
  wingate_fussball_jung: 'orientierung',
  wingate_fussball_erw: 'orientierung',
  // GenoFit 2021: Arm gestreckt, zwei Versuche; Mittel der Bestwerte beider Hände.
  griff_stehend_irland: 'orientierung',
  // Martín-Ruiz & Ruiz-Sanchis 2026: Körpermasse und Haltezeiten derselben Datei wirken unecht (EINBAU.md); die Sprünge
  // sind unauffällig, aber nicht belegt. Gleicher Massstab wie beim Lauf über 1000 m.
  cmj_valencia: 'datenzweifel',
  sj4_valencia: 'datenzweifel',
  // Taati et al. 2022: 33 Personen, Handzeit; Median selbst gerechnet.
  ttest_taekwondo: 'orientierung',
  // Wąsacz et al. 2026: 44 Personen, nur Mittelwert und Streuung.
  bjj_sprung: 'mittel_orientierung',
  bjj_bank: 'mittel_orientierung',
  bjj_judogi: 'gesperrt', // vorher 'mittelwert'; die Quelle zählt anders
  // Weakley et al. 2026, Autorenmanuskript: Modellwerte je Position, nie eine Stufe.
  bronco_super_rugby: 'orientierung',
  // Allisse et al. 2025: Mittelwert und Streuung je Lebensjahr; Startstellung und Zeitmessung nicht genannt.
  shuttle55_quebec: 'mittel_orientierung',
  // NCHS Data Brief 139, gemeinfrei: nur Mittelwert, die Quelle nennt den Standardfehler statt der Streuung.
  klimmzugband_usa: 'mittel_orientierung',
  // Piper et al. 2021: Studenten einer Hochschule in einem Kraftkurs, je Klasse des Körpergewichts.
  // Ausgeblendet am 23.12.2026: Die App legt nicht fest, wie man sich an das Gewicht herantastet (docs/offen.md).
  bank10rm_studenten: 'gesperrt', // vorher 'orientierung'
  // Dieselbe Quelle mit festgelegtem Herantasten, nur Klassen ab 50 Personen.
  bank10rm_gefuehrt: 'orientierung',
  front10rm_gefuehrt: 'orientierung',
  // Ausgeblendet am 23.12.2026: In der Quelle letzter von acht Tests, in der App ein einzelner Test (docs/offen.md).
  carry_feuerwehr: 'gesperrt', // vorher 'mittelwert'
  // Ausgeblendet am 23.12.2026: Bester von drei Sätzen in der Quelle, ein Satz in der App (docs/offen.md).
  sprung105_freizeit: 'gesperrt', // vorher 'mittelwert'
  sprung105_drei_durchgaenge: 'mittelwert',
  // Taati et al. 2022: 39 Personen, Mittel je Intervall selbst gerechnet.
  taaa_taekwondo: 'mittel_orientierung',
  // Lee et al. 2025: Strecke auf der Bahn, nicht die der Uhr. Nikolakaros et al. 2017: Strecken unter 1200 m fehlen.
  cooper_korea: 'mittelwert',
  cooper_finnland: 'orientierung',
  // Huttunen et al. 2023: nur drei gezählte Grenzen. Gorny et al. 2023: Grenzen der Fünftel, nur bei 2,4 km.
  cooper_finnland_anteile: 'orientierung',
  lauf24_singapur: 'orientierung',
  // Lazić et al. 2021: 84 Personen, nur Mittelwert und Streuung.
  shuttle5105_volleyball: 'mittel_orientierung',
  // Talaber et al. 2022: eine einzige Einheit, Alter nicht genannt.
  klimmzug1rm_polizei: 'mittelwert',
  // Schwesig et al. 2019: Laufband, 4 mmol/l, dritte und vierte Liga.
  laktat4_fussball: 'orientierung',
  // Ji et al. 2022: Kader vieler Sportarten in einer Gruppe, so von der Quelle gebildet; deshalb nie mehr als Orientierung.
  laktat_dmax_kader: 'mittel_orientierung',
  // Nikolaidis et al. 2018 und 2021: nur die Leistung; die Kraft misst die Quelle als Bremslast.
  fv_ergometer_fussball: 'mittelwert',
  fv_ergometer_marathon: 'mittelwert',
}

/**
 * Dodds et al. nennen ihre Perzentile «for the exact ages shown» (Tabelle 2);
 * ±2,5 Jahre steht dort nur bei der Fallzahl. Der Wert gilt deshalb nur im
 * genannten Lebensjahr, dazwischen gibt es keinen Vergleich — auch keinen
 * gerechneten. Ab 16 Jahren mischen die Studien sitzend und stehend; ab 20
 * gilt Tomkinson. Damit bleiben 5, 10 und 15 Jahre.
 */
export const DODDS_BIS_ALTER = 15

/** Die Stufen benennen die Quellen englisch; so stehen sie auch hier. */
const STUFE: Record<string, ReferenceBand['label']> = {
  superior: { de: 'Superior', en: 'Superior' },
  excellent: { de: 'Excellent', en: 'Excellent' },
  very_good: { de: 'Very good', en: 'Very good' },
  good: { de: 'Good', en: 'Good' },
  regular: { de: 'Regular', en: 'Regular' },
  poor: { de: 'Poor', en: 'Poor' },
  very_poor: { de: 'Very poor', en: 'Very poor' },
  bad: { de: 'Bad', en: 'Bad' },
}

const NICHT_ANGEBUNDEN = new Set<Bindung>(['gesperrt', 'mehrfach', 'datenzweifel', 'rechte_offen'])

/**
 * Belegte Untergrenze der Personen je Gruppe, wo die Quelle keine nennt oder
 * etwas anderes zählt. Ohne Eintrag gilt ihre Angabe; fehlt auch die, gibt es
 * keinen Fremdvergleich. Fundstellen in docs/forschung/GRUPPENGROESSEN.md.
 */
const PERSONEN: Record<string, (e: ReferenzEintrag) => number | undefined> = {
  // Dodds: Mit 5 Jahren zählt die Quelle bis zu zwei Messungen je Kind, sicher ist nur die Hälfte.
  gb_bevoelkerung: (e) => (e.alter.min === 5 && e.n != null ? Math.floor(e.n / 2) : undefined),
  // Tomkinson: Untergrenze aus einer einzigen der vereinten Studien (Landi et al. 2020). Unter 25 und ab 80 nichts belegt.
  international_bevoelkerung: (e) => (e.geschlecht === 'all' ? undefined : LANDI[e.geschlecht][e.alter.min!]),
  // SJFT: Arbeitsgruppen stehen mit mehreren Studien in der Metaanalyse, vielleicht mit denselben Personen.
  // Sicher ist nur die grösste Einzelstudie; sie trägt keine Klassen.
  judo_meta_maenner: (e) => (e.alter.max == null ? 53 : 45),
  // AMCOHF: Gruppengrösse abzüglich aller Personen desselben Geschlechts ohne VO2peak (13 Frauen, 16 Männer).
  vo2_fahrrad: (e) => (e.geschlecht === 'all' ? undefined : AMCOHF[e.geschlecht][e.alter.min!]),
}

/** Landi et al. 2020 (10.1002/jcsm.12610), Tab. 2 und 3: Personen je Geschlecht und Altersklasse, Schlüssel = Alter von. */
const LANDI: Record<'male' | 'female', Record<number, number>> = {
  male: { 25: 139, 30: 186, 35: 270, 40: 369, 45: 455, 50: 598, 55: 639, 60: 547, 65: 552, 70: 503, 75: 329 },
  female: { 25: 248, 30: 234, 35: 280, 40: 345, 45: 633, 50: 919, 55: 839, 60: 786, 65: 758, 70: 563, 75: 395 },
}
/** Houtkamp et al. 2026 (10.1007/s00421-025-05978-w), Tab. 1: 73, 98, 107, 58 Frauen und 50, 77, 103, 95 Männer. */
const AMCOHF: Record<'male' | 'female', Record<number, number>> = {
  male: { 55: 34, 60: 61, 65: 87, 70: 79 },
  female: { 55: 60, 60: 85, 65: 94, 70: 45 },
}

/** Wie die Gruppe in der Oberfläche heisst. Die Basis führt nur deutsche Herkunftsangaben. */
function bezeichnung(e: ReferenzEintrag): ReferenceEntry['cohortLabel'] | null {
  switch (e.gruppe.id) {
    case 'gb_bevoelkerung':
      return { de: 'Bevölkerung Grossbritannien, gleiches Lebensjahr', en: 'UK population, same year of age' }
    case 'international_bevoelkerung':
      return { de: 'Bevölkerung international (69 Länder und Regionen), nur zur Orientierung', en: 'International population (69 countries and regions), orientation only' }
    case 'judo_meta_maenner': {
      const junior = e.alter.max != null
      const index = e.metricKey === 'sjft_index'
      return {
        de: `Judo, männliche ${junior ? 'Junioren (bis 21 Jahre)' : 'Senioren (über 21 Jahre)'} — Metaanalyse, ${index ? 'Index' : 'Würfe'}`,
        en: `Judo, male ${junior ? 'juniors (up to 21 years)' : 'seniors (over 21 years)'} — meta-analysis, ${index ? 'index' : 'throws'}`,
      }
    }
    default:
      return (GRUPPENTEXT[e.gruppe.id] ?? OPL_TEXTE[e.gruppe.id])?.name ?? null
  }
}

/**
 * Protokollhinweise je Gruppe, zweisprachig. Der deutsche Text muss dem der
 * Basis gleichen — ein Prüffall hält das fest, damit eine geänderte Basis
 * nicht still mit einem veralteten Hinweis angezeigt wird.
 */
export const PROTOKOLLHINWEIS: Record<string, NonNullable<ReferenceEntry['protocolNote']>> = {
  international_bevoelkerung: {
    de: 'Gilt für das Bezugsprotokoll der Quelle: sitzend, hydraulisches Dynamometer, bester Wert beider Hände. Im Stehen, mit einem anderen Gerät oder nur mit der rechten Hand gemessen, ist der Vergleich eingeschränkt.',
    en: 'Applies to the reference protocol of the source: seated, hydraulic dynamometer, best value of both hands. Measured standing, with another device or with the right hand only, the comparison is limited.',
  },
  ...Object.fromEntries(Object.entries({ ...GRUPPENTEXT, ...OPL_TEXTE }).map(([id, text]) => [id, text.hinweis])),
}

/** Hinweis bei Dodds et al.: unter 16 Jahren haben die Studien nur sitzend gemessen (Table 1, Dossier C03 §3). */
const HINWEIS_SITZEND: NonNullable<ReferenceEntry['protocolNote']> = {
  de: 'Die Quelle nennt Werte nur für dieses eine Alter, nicht für die Jahre dazwischen. Kurz vor dem nächsten Geburtstag fällt der Vergleich deshalb deutlich zu günstig aus, bei Kindern am stärksten; das Perzentil dient nur zur Orientierung. Gemessen wurde sitzend, gezählt der beste Wert beider Hände; hier steht die rechte Hand.',
  en: 'The source gives values only for this one age, not for the years in between. Shortly before the next birthday the comparison is therefore clearly too favourable, most of all for children; the percentile is for orientation only. Measurements were taken seated and count the best value of both hands; shown here is the right hand.',
}

/** Mit 15 Jahren hat laut Table 1 keine Studie gemessen (bis 14 sitzend, ab 16 überwiegend stehend). */
const HINWEIS_15: NonNullable<ReferenceEntry['protocolNote']> = {
  de: 'Die Quelle nennt Werte nur für dieses eine Alter, nicht für die Jahre dazwischen. Kurz vor dem nächsten Geburtstag fällt der Vergleich deshalb deutlich zu günstig aus, bei Kindern am stärksten; das Perzentil dient nur zur Orientierung. Mit 15 Jahren hat keine der Studien gemessen; dieser Wert ist aus der Kurve der Quelle geschätzt. In den Jahren davor wurde sitzend gemessen, gezählt der beste Wert beider Hände; hier steht die rechte Hand.',
  en: 'The source gives values only for this one age, not for the years in between. Shortly before the next birthday the comparison is therefore clearly too favourable, most of all for children; the percentile is for orientation only. None of the studies measured at age 15; this value is estimated from the curve of the source. In the years before, measurements were taken seated and count the best value of both hands; shown here is the right hand.',
}

/**
 * SJFT-Metaanalyse, Altersgruppen im Wortlaut der Quelle: «junior (≤21 years
 * old)» und «senior (>21 years old)» (10.3390/sports7080194). So entschieden
 * vom Betreiber; die Basis führt noch 18–20 und ab 21 aus der Zweitlesung.
 *
 * Das sind Gruppen einer Studie, keine Wettkampfklassen: «U21» darf hier weder
 * als Name noch als Grenze stehen. Die untere Grenze 18 steht NICHT in der
 * Quelle, sie ist eine Annahme der App.
 */
const SJFT_JUNIOREN_BIS = 21

/** Altersgrenzen, mit denen die Auswahl rechnet. `null` = nicht anbinden. */
function alter(e: ReferenzEintrag): { ageMin: number; ageMax: number; ageAnchor?: number } | null {
  const { art, min, max } = e.alter
  if (min == null) return null
  if (art === 'stuetzstelle') {
    if (e.gruppe.id === 'gb_bevoelkerung' && min > DODDS_BIS_ALTER) return null
    return { ageMin: min, ageMax: min, ageAnchor: min }
  }
  if (e.gruppe.id === 'judo_meta_maenner') {
    return max == null ? { ageMin: SJFT_JUNIOREN_BIS + 1, ageMax: 120 } : { ageMin: min, ageMax: SJFT_JUNIOREN_BIS }
  }
  // Mit 18 gilt nur die Gruppe der Studierenden (Yin): Schüler dieses Alters sind die Ausnahme.
  if (e.gruppe.id === 'lauf1000_schueler' && max === 18) return { ageMin: min, ageMax: 17 }
  return { ageMin: min, ageMax: max ?? 120 }
}

/** Code «sitzend» aus `VARIANT_CODES.posture` (`testVariants.ts`). */
const POSTURE_SEATED = 1
/** Quellen, deren Griffkraft sitzend gemessen oder auf sitzend umgerechnet ist. */
const SITZEND = new Set(['gb_bevoelkerung', 'international_bevoelkerung'])

/** Was die Quelle über Sportart, Alter und Geschlecht hinaus verlangt; `undefined`, wenn nichts. */
function verlangt(e: ReferenzEintrag): ReferenceRequirements | undefined {
  const { appMethoden, appProtokolle, appVorgaben } = e.verfahren
  const requires: ReferenceRequirements = {
    ...(e.niveau ? { performanceLevels: e.niveau.stufen } : {}),
    ...(e.disziplin ? { event: e.disziplin } : {}),
    ...(e.position ? { position: e.position } : {}),
    ...(e.gewichtsklasse ? { weightClass: e.gewichtsklasse } : {}),
    ...(e.koerpergewichtKg ? { bodyWeightKg: { above: e.koerpergewichtKg.ueber, upTo: e.koerpergewichtKg.bis } } : {}),
    ...(appMethoden ? { methods: appMethoden } : {}),
    ...(appProtokolle ? { protocolVersions: appProtokolle } : {}),
    ...(appVorgaben ? { values: appVorgaben } : {}),
    ...(SITZEND.has(e.gruppe.id) ? { values: { posture: POSTURE_SEATED } } : {}),
  }
  return Object.keys(requires).length ? requires : undefined
}

/** Die Werte in der Form der Auswahl; `null`, wenn die Quelle keine vergleichbare Angabe macht. */
function werteAus(s: ReferenzEintrag['statistik'], bindung: Bindung) {
  if (bindung === 'mittelwert' || bindung === 'mittel_orientierung') {
    return s.art === 'kennwerte' && s.mittelwert !== null
      ? { method: 'mean' as const, mean: s.mittelwert, ...(s.sd !== null ? { sd: s.sd } : {}) }
      : null
  }
  switch (s.art) {
    case 'perzentile':
      return {
        method: 'percentiles' as const,
        values: s.werte.map((w) => w.wert),
        percentileAnchors: s.werte.map((w) => w.p),
        ...(s.gesperrt ? { withheldAnchors: s.gesperrt } : {}),
        ...(s.medianKi95 ? { medianCi: s.medianKi95 } : {}),
      }
    case 'stufen':
      return {
        method: 'bands' as const,
        bands: s.stufen.map((x) => ({ upTo: x.bis, label: STUFE[x.stufe] })),
        bandRounding: s.rundung,
      }
    case 'kennwerte':
      // Mittelwert und Streuung allein ergäben ein gerechnetes Perzentil, kein
      // veröffentlichtes — ohne Bindung `mittelwert` bleibt so ein Eintrag in der Basis und vergleicht nicht.
      return s.median !== null ? { method: 'median' as const, median: s.median } : null
  }
}

function alsReferenz(e: ReferenzEintrag, bindung = BINDUNG[e.gruppe.id]): ReferenceEntry | null {
  const dodds = e.gruppe.id === 'gb_bevoelkerung'
  const label = bezeichnung(e)
  const ages = alter(e)
  const werte = bindung ? werteAus(e.statistik, bindung) : null
  if (!bindung || NICHT_ANGEBUNDEN.has(bindung) || e.nutzung.status !== 'freigegeben' || !label || !ages || !werte) return null

  const note = dodds ? (ages.ageMin === 15 ? HINWEIS_15 : HINWEIS_SITZEND) : e.verfahren.protokollhinweis ? PROTOKOLLHINWEIS[e.gruppe.id] : undefined
  // Ein Protokollhinweis ohne Übersetzung bliebe unsichtbar oder deutsch — dann lieber nicht anbinden.
  if (e.verfahren.protokollhinweis && !note) return null

  const requires = verlangt(e)
  const persons = PERSONEN[e.gruppe.id]?.(e)

  return {
    id: e.id,
    testSlug: e.testSlug,
    metricKey: e.metricKey,
    cohort: e.gruppe.kohorte,
    cohortLabel: label,
    categories: e.kategorien,
    ...(e.sport ? { disciplineIds: SPORTDISZIPLINEN[e.sport] ?? [e.sport] } : {}),
    ...(requires ? { requires } : {}),
    sex: e.geschlecht,
    ...ages,
    ...werte,
    ...(e.verfahren.abrunden ? { valueFloor: e.verfahren.abrunden } : {}),
    direction: e.richtung,
    // CC BY verlangt die Namensnennung dort, wo die Zahl erscheint — sie
    // steht deshalb als Quellenangabe am Vergleich.
    source: { study: e.nutzung.namensnennung, n: e.n, license: e.nutzung.art === 'cc_by' ? 'cc_by' : 'public_domain' },
    quality: e.qualitaet,
    ...(note ? { protocolNote: note } : {}),
    ...(bindung === 'orientierung' || bindung === 'mittel_orientierung' || bindung === 'feldrang' ? { orientationOnly: true } : {}),
    ...(bindung === 'feldrang' ? { fieldRanking: true } : {}),
    ...(persons != null ? { persons } : {}),
  }
}

const nachId = <T extends { id?: string; basisId?: string }>(a: T, b: T) => {
  const x = a.id ?? a.basisId ?? ''
  const y = b.id ?? b.basisId ?? ''
  return x < y ? -1 : x > y ? 1 : 0
}

/**
 * Dodds mit 5 Jahren: Die Quelle druckt ganze Kilogramm, P25, P50 und P75 liegen nur je 1 kg auseinander.
 * Die Rundung ist so grob wie der Abstand der Bereiche; belegt bleibt der Median.
 */
function nurMedianMitFuenf(e: ReferenceEntry | null): ReferenceEntry | null {
  if (!e?.id?.startsWith('grip-dodds-') || e.ageMin !== 5 || !('values' in e) || !e.values) return e
  const { values, percentileAnchors, ...rest } = e
  return { ...rest, method: 'median', median: values[percentileAnchors!.indexOf(50)] } as ReferenceEntry
}

/**
 * Gruppen, deren Vermerk zum Alter keine gesetzte Grenze ist, sondern sagt, wie eine gedruckte zu lesen ist:
 * Altersklassen U11 bis U15 einer Arbeit über 9- bis 15-Jährige; «70+» bei einer Stichprobe von 20 bis 90 Jahren.
 */
const ALTER_GELESEN = new Set(['sprung_handball', 'vo2_laufband'])

/**
 * Nennt die Quelle eine Altersgrenze nicht (`alter.annahme`), gibt es keinen Fremdvergleich: Eine angenommene Spanne
 * vergliche Menschen, die sie vielleicht nie untersucht hat. Neue Vermerke sperren von selbst.
 */
export const alterAngenommen = (e: Pick<ReferenzEintrag, 'alter' | 'gruppe'>): boolean => e.alter.annahme != null && !ALTER_GELESEN.has(e.gruppe.id)

/** Die angebundenen Einträge, unabhängig von der Reihenfolge in der Basis. */
export function referencesFromBase(eintraege: readonly ReferenzEintrag[]): ReferenceEntry[] {
  return eintraege.filter((e) => !alterAngenommen(e)).map((e) => nurMedianMitFuenf(alsReferenz(e))).filter((e): e is ReferenceEntry => e != null && shownOf(e) != null).sort(nachId)
}

/** Dieselben Einträge mit einer früheren Bindung und ohne Prüfung der Gruppengrösse; nur für das Archiv. */
export function frueherAngebunden(gruppen: readonly string[], bindung?: Bindung, eintraege: readonly ReferenzEintrag[] = REFERENZBASIS.eintraege): ReferenceEntry[] {
  return eintraege
    .filter((e) => gruppen.includes(e.gruppe.id))
    .map((e) => alsReferenz(e, bindung))
    .filter((e): e is ReferenceEntry => e != null)
    .map(({ persons: _p, ...e }) => e)
    .sort(nachId)
}

/** Warum eine Zeile nicht vergleichen darf; `null`, wenn sie darf oder noch niemand entschieden hat. */
function sperrgrund(e: ReferenzEintrag): WithheldReference['reason'] | null {
  // Dieselbe Quelle wie die Variante mit ihrem Ablauf: das offene Alter gilt für jede Ausführung, der Ablauf nicht.
  if (e.gruppe.id === 'sprung105_freizeit') return 'age'
  if (BINDUNG[e.gruppe.id] === 'gesperrt') return 'protocol'
  if (BINDUNG[e.gruppe.id] === 'rechte_offen' || e.nutzung.status === 'gesperrt') return 'license'
  if (e.nutzung.status === 'zurueckgezogen') return 'review'
  if (BINDUNG[e.gruppe.id] === 'mehrfach') return 'sample'
  if (BINDUNG[e.gruppe.id] === 'datenzweifel') return 'data_doubt'
  const eintrag = alsReferenz(e)
  if (eintrag && !shownOf(eintrag)) return 'sample'
  return eintrag && alterAngenommen(e) ? 'age' : null
}

/** Gesperrte und zu kleine Gruppen der Basis als Norm ohne Werte. */
export function withheldFromBase(eintraege: readonly ReferenzEintrag[]): WithheldReference[] {
  return eintraege
    .filter((e) => e.alter.min != null && sperrgrund(e) != null)
    .map((e) => ({
      testSlug: e.testSlug,
      metricKeys: [e.metricKey],
      sex: e.geschlecht,
      ageMin: e.alter.min!,
      ageMax: e.alter.max ?? 120,
      ...(e.sport ? { disciplineIds: SPORTDISZIPLINEN[e.sport] ?? [e.sport] } : {}),
      reason: sperrgrund(e)!,
      basisId: e.id,
    }))
    .sort(nachId)
}

const KI_GELESEN = new Set(REFERENZBASIS.eintraege.filter((e) => e.pruefung.leser === 'ki' && !e.id.startsWith('opl-')).map((e) => e.id))

/**
 * Die Werte haben zwei KI-Lesungen hinter sich, aber keine menschliche
 * Fachprüfung. Das steht am Vergleich dabei; die Güte der Studie
 * (`quality`) sagt darüber nichts. Beim Wettkampffeld aus OpenPowerlifting
 * steht der Prüfstand im Hinweis.
 */
export const readByAi = (entry: Pick<ReferenceEntry, 'id'>): boolean => entry.id != null && KI_GELESEN.has(entry.id)

export const BASIS_REFERENCES: ReferenceEntry[] = referencesFromBase(REFERENZBASIS.eintraege)
export const BASIS_WITHHELD: WithheldReference[] = withheldFromBase(REFERENZBASIS.eintraege)
export const REFERENZBASIS_STAND = REFERENZBASIS.version
