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
 *   rechte_offen  Fachlich geprüft, aber die Nutzung der Ausgangsdaten ist nicht
 *                 geklärt. Kein Vergleich; die Oberfläche nennt diesen Grund.
 *
 * Eine Gruppe ohne Entscheidung geht NICHT ein: neue Einträge der Basis
 * bleiben draussen, bis jemand hier festlegt, wofür sie taugen.
 */

type Bindung = 'stufe' | 'orientierung' | 'mittelwert' | 'gesperrt' | 'rechte_offen'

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
  // Sterkowicz-Przybycień, Fukuda & Franchini 2019: Metaanalyse, nur Männer.
  judo_meta_maenner: 'stufe',
  // Marković et al. 2022: Suplex auf eine Puppe, 20 s Pause; die App lässt
  // am Partner werfen. Die Werte passen nicht zur Messung.
  ringen_rs: 'gesperrt',
  // Ab hier: Protokollabgleich und Begründung je Gruppe in docs/forschung/EINBAU.md.
  // van den Hoek et al. 2024: Wettkampfversuch ÷ Körpergewicht, ohne Ausrüstung.
  kdk_kniebeuge: 'stufe',
  kdk_bankdruecken: 'stufe',
  kdk_kreuzheben: 'stufe',
  // OpenPowerlifting, eigene Auswertung: nur Wettkampffeld, nie eine Stufe.
  ...Object.fromEntries(Object.keys(OPL_TEXTE).map((id) => [id, 'orientierung' as const])),
  // HUNT3 (Loe et al. 2013), Laufband: nur Mittelwert und Streuung freigegeben.
  vo2_laufband: 'mittelwert',
  // AMCOHF (Houtkamp et al. 2026), Fahrrad: Modellwerte bei mittlerer Grösse und Masse.
  vo2_fahrrad: 'orientierung',
  // Schmitz et al. 2018, Yo-Yo IR1: nur Mittelwertvergleich freigegeben.
  yyir1_fussball_top: 'mittelwert',
  yyir1_fussball_elite: 'mittelwert',
  yyir1_fussball_national: 'mittelwert',
  yyir1_fussball_regional: 'mittelwert',
  yyir1_fussball_frauen: 'mittelwert',
  yyir1_basketball_maenner: 'mittelwert',
  yyir1_basketball_frauen: 'mittelwert',
  yyir1_handball_maenner: 'mittelwert',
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
  // Kjær et al. 2016: nur Quartile veröffentlicht; Versuche, Wertung und Armschwung (Sprung) offen.
  reichhoehe_norwegen: 'orientierung',
  liege40_gestreckt: 'orientierung',
  liege40_knie: 'orientierung',
  // Li et al. 2023 und Yin et al. 2025: Mittelwert und Streuung aus Testreihen in China, nur männlich.
  lauf1000_schueler: 'mittelwert',
  lauf1000_studenten: 'mittelwert',
  // Podstawski et al. 2022 (Zeit) und Suszter et al. 2026 (Leistung): zwei Gruppen, nie gemischt.
  rudern_ungarn: 'mittelwert',
  rudern_regatta: 'mittelwert',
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
  plank_kanada: 'orientierung',
  // Nikolaidis et al. 2018: 7,5 % Bremslast; Start und Haltung offen.
  wingate_fussball_jung: 'orientierung',
  wingate_fussball_erw: 'orientierung',
  // GenoFit 2021: Arm gestreckt, zwei Versuche; Mittel der Bestwerte beider Hände.
  griff_stehend_irland: 'orientierung',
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
  if (bindung === 'mittelwert') {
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

function alsReferenz(e: ReferenzEintrag): ReferenceEntry | null {
  const dodds = e.gruppe.id === 'gb_bevoelkerung'
  const bindung = BINDUNG[e.gruppe.id]
  const label = bezeichnung(e)
  const ages = alter(e)
  const werte = bindung ? werteAus(e.statistik, bindung) : null
  if (!bindung || bindung === 'gesperrt' || bindung === 'rechte_offen' || e.nutzung.status !== 'freigegeben' || !label || !ages || !werte) return null

  const note = dodds ? (ages.ageMin === 15 ? HINWEIS_15 : HINWEIS_SITZEND) : e.verfahren.protokollhinweis ? PROTOKOLLHINWEIS[e.gruppe.id] : undefined
  // Ein Protokollhinweis ohne Übersetzung bliebe unsichtbar oder deutsch — dann lieber nicht anbinden.
  if (e.verfahren.protokollhinweis && !note) return null

  const requires = verlangt(e)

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
    ...(bindung === 'orientierung' ? { orientationOnly: true } : {}),
  }
}

const nachId = <T extends { id?: string; basisId?: string }>(a: T, b: T) => {
  const x = a.id ?? a.basisId ?? ''
  const y = b.id ?? b.basisId ?? ''
  return x < y ? -1 : x > y ? 1 : 0
}

/** Die angebundenen Einträge, unabhängig von der Reihenfolge in der Basis. */
export function referencesFromBase(eintraege: readonly ReferenzEintrag[]): ReferenceEntry[] {
  return eintraege.map(alsReferenz).filter((e): e is ReferenceEntry => e != null).sort(nachId)
}

/** Warum eine Zeile nicht vergleichen darf; `null`, wenn sie darf oder noch niemand entschieden hat. */
function sperrgrund(e: ReferenzEintrag): WithheldReference['reason'] | null {
  if (BINDUNG[e.gruppe.id] === 'gesperrt') return 'protocol'
  if (BINDUNG[e.gruppe.id] === 'rechte_offen' || e.nutzung.status === 'gesperrt') return 'license'
  return e.nutzung.status === 'zurueckgezogen' ? 'review' : null
}

/** Gesperrte Gruppen und Zeilen der Basis als Norm ohne Werte. */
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

const KI_GELESEN = new Set(REFERENZBASIS.eintraege.filter((e) => e.pruefung.leser === 'ki' && e.herkunft?.fundweise !== 'eigene_auswertung').map((e) => e.id))

/**
 * Die Werte haben zwei KI-Lesungen hinter sich, aber keine menschliche
 * Fachprüfung. Das steht am Vergleich dabei; die Güte der Studie
 * (`quality`) sagt darüber nichts. Eigene Auswertungen sind gerechnet, nicht
 * gelesen; dort steht der Prüfstand im Hinweis.
 */
export const readByAi = (entry: Pick<ReferenceEntry, 'id'>): boolean => entry.id != null && KI_GELESEN.has(entry.id)

export const BASIS_REFERENCES: ReferenceEntry[] = referencesFromBase(REFERENZBASIS.eintraege)
export const BASIS_WITHHELD: WithheldReference[] = withheldFromBase(REFERENZBASIS.eintraege)
export const REFERENZBASIS_STAND = REFERENZBASIS.version
