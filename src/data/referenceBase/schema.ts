import { z } from 'zod'
import { PERFORMANCE_LEVELS } from '../../types/domain.ts'
import { MEASUREMENT_METHODS } from '../protocolV1.ts'
import { REFERENZKATEGORIEN } from './kategorien.ts'

/**
 * Form der versionierten Referenzbasis (Auftrag, Abschnitt E).
 *
 * Jedes Feld ist Pflicht. Was die Quelle nicht angibt, steht ausdrücklich als
 * `null` da — ein fehlendes Feld ist ein Fehler, kein «weiss nicht».
 *
 * zod wird nur vom Prüfskript und von den Prüffällen geladen. Die App nimmt
 * aus dieser Datei höchstens Typen (`import type`); wer die Schemata zur
 * Laufzeit braucht, muss vorher `src/lib/zodOhneEval.ts` geladen haben.
 *
 * Die relativen Importe in diesem Ordner tragen die Endung `.ts`, weil
 * `scripts/checkReferenceBase.mjs` die Dateien direkt mit Node lädt.
 */

const text = z.string().trim().min(1)
const textOderNull = text.nullable()
const zahl = z.number().finite()
const ganzOderNull = z.number().int().nonnegative().nullable()

export const idSchema = z.string().regex(/^[a-z0-9][a-zA-Z0-9_+-]*$/, 'ID fehlt oder enthält unzulässige Zeichen')

/** Fünf- und siebenstufige Skalen der Quellen, von der besten zur schwächsten Stufe. */
export const STUFENSKALEN = {
  fuenf: ['excellent', 'good', 'regular', 'poor', 'very_poor'],
  sieben: ['superior', 'excellent', 'very_good', 'good', 'poor', 'very_poor', 'bad'],
} as const

export const stufeSchema = z.enum(['superior', 'excellent', 'very_good', 'good', 'regular', 'poor', 'very_poor', 'bad'])

const statistikSchema = z.discriminatedUnion('art', [
  z.strictObject({
    art: z.literal('perzentile'),
    beschreibung: text,
    /** Perzentil = Leistungsrang: bei «kleiner ist besser» fallen die Werte. */
    werte: z.array(z.strictObject({ p: zahl.gt(0).lt(100), wert: zahl })).min(1),
    /**
     * Nach der Prüfung gesperrte Stützstellen (Druckfehler der Quelle), ohne
     * Wert. Steht nur da, wo es welche gibt; darüber wird nicht interpoliert.
     */
    gesperrt: z.array(zahl.gt(0).lt(100)).min(1).optional(),
    mittelwert: zahl.nullable(),
    sd: zahl.positive().nullable(),
    /** Veröffentlichter Median; steht P50 in der Reihe, ist es derselbe Wert. */
    median: zahl.nullable(),
    /** 95-%-Intervall des Medians, wo die Quelle oder die eigene Auswertung es nennt. */
    medianKi95: z.tuple([zahl, zahl]).optional(),
  }),
  z.strictObject({
    /** Nur Kennwerte, keine veröffentlichte Verteilung. */
    art: z.literal('kennwerte'),
    beschreibung: text,
    mittelwert: zahl.nullable(),
    sd: zahl.positive().nullable(),
    median: zahl.nullable(),
  }),
  z.strictObject({
    art: z.literal('stufen'),
    beschreibung: text,
    skala: z.enum(['fuenf', 'sieben']),
    /** Raster, auf das der Messwert vor dem Vergleich gerundet wird. */
    rundung: zahl.positive(),
    /** Aufsteigend nach `bis`; `wert <= bis` gehört zur Stufe, `null` = nach oben offen. */
    stufen: z.array(z.strictObject({ bis: zahl.nullable(), stufe: stufeSchema })).min(2),
  }),
])

/**
 * Veröffentlichte Messunsicherheit des Verfahrens. Sie stammt oft aus einer
 * anderen Arbeit als die Normwerte, deshalb trägt jede Angabe ihre Quelle.
 */
const messunsicherheitSchema = z.strictObject({
  /** Standardfehler der Messung, typischer Fehler, kleinste nachweisbare Veränderung (90/95 %). */
  art: z.enum(['sem', 'typischer_fehler', 'mdc90', 'mdc95']),
  wert: zahl.positive(),
  /** Einheit der Kennzahl oder Prozent des Messwerts (Variationskoeffizient). */
  bezug: z.enum(['einheit', 'prozent']),
  quelle: text,
})

const reliabilitaetSchema = z.strictObject({
  art: z.enum(['icc', 'pearson_r', 'spearman_rho', 'kappa']),
  wert: zahl.min(-1).max(1),
  ki95: z.tuple([zahl.min(-1).max(1), zahl.min(-1).max(1)]).nullable(),
  /** Modell und Anlage der Wiederholung, etwa «ICC(2,1), Test–Retest nach 7 Tagen». */
  modell: textOderNull,
  n: z.number().int().positive().nullable(),
  quelle: text,
})

export const quelleSchema = z.strictObject({
  titel: text,
  tabelle: textOderNull,
  /** Zeile und Spalte der Tabelle im Wortlaut der Quelle. */
  zeile: textOderNull,
  spalte: textOderNull,
  seite: textOderNull,
  doi: textOderNull,
  pmid: textOderNull,
  pmcid: textOderNull,
  url: textOderNull,
  jahr: z.number().int().min(1950).max(2100).nullable(),
})

/** Prüfstatus einer Zeile, vom schwächsten zum stärksten; `beanstandet` steht ausserhalb der Reihe. */
export const PRUEFSTATUS = ['ungeprueft', 'einfach_gelesen', 'zweitgelesen_mit_auflage', 'zweitgelesen', 'drittgelesen', 'beanstandet'] as const

/** Mit zwei unabhängigen Lesungen (Sprintauftrag §9) — nur solche Zeilen dürfen vergleichen. */
export const FREIGABEFAEHIG: readonly (typeof PRUEFSTATUS)[number][] = ['zweitgelesen_mit_auflage', 'zweitgelesen', 'drittgelesen']

export const eintragSchema = z.strictObject({
  id: idSchema,
  version: z.number().int().positive(),
  /** Jede Fassung mit Datum und Änderung; die letzte ist `version`. */
  historie: z.array(z.strictObject({ version: z.number().int().positive(), datum: z.iso.date(), aenderung: text })).min(1),
  /** Wen die Zeile abdeckt; muss zu den Merkmalen passen (`kategorien.ts`). */
  kategorien: z.array(z.enum(REFERENZKATEGORIEN)).min(1),
  testSlug: text,
  metricKey: text,
  einheit: z.enum(['kg', 'Würfe', 'bpm/Wurf', 'kg/kg', 'ml/kg/min', 'm', 'cm', 'Stufe', 's', 'W', 'Wdh.', 'km/h', 'm/s', 'Kicks']),
  richtung: z.enum(['higher_is_better', 'lower_is_better']),
  verfahren: z.strictObject({
    /** Fassung des Protokolls, wie die Quelle sie nennt. */
    protokollversion: textOderNull,
    /** Fassungen der App-Anleitung, für die der Vergleich gilt. `null` = die Quelle verlangt keine. */
    appProtokolle: z.array(text).min(1).nullable(),
    /** Messmethoden der App, für die der Vergleich gilt. `null` = die Quelle verlangt keine. */
    appMethoden: z.array(z.enum(MEASUREMENT_METHODS)).min(1).nullable(),
    /** Eingaben der App mit festem Wert (Einzelwiederholung, Ballgewicht). Fehlt, wenn die Quelle keinen verlangt. */
    appVorgaben: z.record(text, zahl).optional(),
    /** Raster, auf das der Messwert vor dem Vergleich abgerundet wird: die Quelle zählt nur volle Stufen. */
    abrunden: zahl.positive().optional(),
    messverfahren: text,
    materialGeraet: textOderNull,
    erfassung: z.enum(['direkt', 'direkt_adjustiert', 'geschaetzt']),
    /** Abweichung oder Bedingung, ohne die der Vergleich nicht gilt. */
    protokollhinweis: textOderNull,
  }),
  anwendungsbereich: text,
  gruppe: z.strictObject({
    /** Stabiler Schlüssel: innerhalb einer Gruppe dürfen sich Einträge nicht überschneiden. */
    id: idSchema,
    bezeichnung: text,
    kohorte: z.enum(['population', 'athlete']),
  }),
  alter: z.strictObject({
    /** `stuetzstelle`: Wert gilt für ein exaktes Alter; `band`: vollendete Jahre, beide Grenzen inklusiv. */
    art: z.enum(['stuetzstelle', 'band']),
    min: ganzOderNull,
    max: ganzOderNull,
    /** Wortlaut der Quelle. */
    angabeQuelle: textOderNull,
    /** Gesetzte Grenze, die die Quelle selbst nicht nennt. */
    annahme: textOderNull,
    /** Grenze, die aus anderen Angaben der Quelle zwingend folgt: weder gedruckt noch gesetzt. */
    abgeleitet: text.optional(),
    /** Gedruckt ist nur die Spanne der ganzen Stichprobe, nicht die der Teilgruppe: Die Ränder sind für diese Gruppe nicht belegt. */
    gesamtspanne: text.optional(),
  }),
  geschlecht: z.enum(['male', 'female', 'all']),
  // Verlangte Merkmale: was hier steht, muss bei der Person bekannt sein und passen.
  // `null` = die Quelle unterscheidet danach nicht.
  sport: textOderNull,
  /** Disziplin INNERHALB der Sportart, etwa eine Strecke oder ein Stil. */
  disziplin: textOderNull,
  /** Auf die Stufen der App abgebildet, daneben der Wortlaut der Quelle. */
  niveau: z.strictObject({ stufen: z.array(z.enum(PERFORMANCE_LEVELS)).min(1), angabeQuelle: text }).nullable(),
  position: textOderNull,
  gewichtsklasse: textOderNull,
  /** Klasse nach gewogenem Körpergewicht: über `ueber` bis einschliesslich `bis`. Fehlt, wenn die Quelle nicht danach trennt. */
  koerpergewichtKg: z.strictObject({ ueber: zahl.nonnegative(), bis: zahl.positive().nullable() }).optional(),
  land: textOderNull,
  n: z.number().int().positive().nullable(),
  nBedeutung: textOderNull,
  /** Grösse der Untergruppe, aus der genau diese Zeile stammt. `null` = Quelle nennt sie nicht (eindeutig). */
  nUntergruppe: z.number().int().positive().nullable(),
  statistik: statistikSchema,
  messunsicherheit: z.array(messunsicherheitSchema).min(1).nullable(),
  reliabilitaet: z.array(reliabilitaetSchema).min(1).nullable(),
  grenzinklusion: z.enum(['bis_einschliesslich', 'nicht_anwendbar']),
  /**
   * Woher der Wert kommt (`docs/forschung/referenzdb/EINBAUPLAN.md`). Pflicht
   * bei eigener Auswertung; ohne Angabe ist der Wert so veröffentlicht.
   */
  herkunft: z.strictObject({
    entstehung: z.enum(['empirisch', 'modelliert']),
    fundweise: z.enum(['publiziert', 'eigene_auswertung']),
    altersregel: z.enum(['messtag', 'jahrgang']),
  }).optional(),
  quelle: quelleSchema,
  qualitaet: z.enum(['A', 'B', 'C', 'D']),
  nutzung: z.strictObject({
    /** Zahlen stehen nur unter freier Lizenz mit Namensnennung im Produkt; `gemeinfrei` nur für eigene Auswertungen offener Daten. */
    art: z.enum(['cc_by', 'gemeinfrei']),
    /** Nur `freigegeben` vergleicht; alles andere führt die Auswahl als gesperrte Norm. */
    status: z.enum(['freigegeben', 'gesperrt', 'zurueckgezogen']),
    lizenz: text,
    namensnennung: text,
  }),
  pruefung: z.strictObject({
    status: z.enum(PRUEFSTATUS),
    datum: z.iso.date(),
    /** Wer gelesen hat. Eine KI-Lesung heisst auch so; `null` = nicht festgehalten. */
    leser: z.enum(['ki', 'mensch']).nullable(),
    /** Punkt der Zweitlesung. */
    punkt: text,
    /** Wie weit diese Zeile selbst nachgelesen wurde. */
    umfang: z.enum(['zeile_nachgelesen', 'tabelle_in_stichproben']),
    vorlaeufig: z.boolean(),
  }),
})

/**
 * Fundstelle ohne Zahlen: abgelehnt, nicht nutzbar oder noch nicht
 * zweitgelesen. Das strikte Objekt kennt absichtlich kein Feld für Werte.
 */
export const fundstelleSchema = z.strictObject({
  id: idSchema,
  grund: z.enum(['abgelehnt', 'lizenz_nicht_kommerziell', 'lizenz_ungeklaert', 'zweitlesung_fehlt']),
  testSlugs: z.array(text),
  titel: textOderNull,
  tabelle: textOderNull,
  doi: textOderNull,
  pmid: textOderNull,
  pmcid: textOderNull,
  url: textOderNull,
  jahr: z.number().int().min(1950).max(2100).nullable(),
})

export const referenzbasisSchema = z.strictObject({
  version: text,
  eintraege: z.array(eintragSchema),
  fundstellen: z.array(fundstelleSchema),
})

/**
 * Zurückgezogener Vergleichswert (`referencesWithdrawn.ts`). Strikt, damit
 * kein Mittelwert, Perzentil oder Band unbemerkt stehen bleibt.
 */
export const zurueckgezogenSchema = z.strictObject({
  id: idSchema,
  testSlugs: z.array(z.string().min(1)).min(1),
  metricKeys: z.array(z.string().min(1)).min(1),
  disciplineIds: z.array(z.string().min(1)).min(1).optional(),
  sex: z.enum(['male', 'female', 'all']),
  ageMin: z.number().int().min(0),
  ageMax: z.number().int(),
  reason: z.enum(['protocol', 'license', 'review']),
  source: z
    .strictObject({ study: z.string().min(1), doi: z.string().min(1).nullable(), url: z.string().min(1).nullable() })
    .nullable(),
  note: z.string().min(20, 'Befund der Prüfung fehlt'),
  ruleIds: z.array(z.string().min(1)).min(1),
})

export type ReferenzEintrag = z.infer<typeof eintragSchema>
export type Fundstelle = z.infer<typeof fundstelleSchema>
export type Referenzbasis = z.infer<typeof referenzbasisSchema>
