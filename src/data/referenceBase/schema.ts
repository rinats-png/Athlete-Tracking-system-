import { z } from 'zod'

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
    mittelwert: zahl.nullable(),
    sd: zahl.positive().nullable(),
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

export const quelleSchema = z.strictObject({
  titel: text,
  tabelle: textOderNull,
  seite: textOderNull,
  doi: textOderNull,
  pmid: textOderNull,
  pmcid: textOderNull,
  url: textOderNull,
  jahr: z.number().int().min(1950).max(2100).nullable(),
})

export const eintragSchema = z.strictObject({
  id: idSchema,
  version: z.number().int().positive(),
  testSlug: text,
  metricKey: text,
  einheit: z.enum(['kg', 'Würfe', 'bpm/Wurf']),
  richtung: z.enum(['higher_is_better', 'lower_is_better']),
  verfahren: z.strictObject({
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
  }),
  geschlecht: z.enum(['male', 'female', 'all']),
  sport: textOderNull,
  niveau: textOderNull,
  position: textOderNull,
  gewichtsklasse: textOderNull,
  land: textOderNull,
  n: z.number().int().positive().nullable(),
  nBedeutung: textOderNull,
  statistik: statistikSchema,
  grenzinklusion: z.enum(['bis_einschliesslich', 'nicht_anwendbar']),
  quelle: quelleSchema,
  qualitaet: z.enum(['A', 'B', 'C', 'D']),
  nutzung: z.strictObject({
    /** Zahlen stehen nur unter freier Lizenz mit Namensnennung im Produkt. */
    art: z.literal('cc_by'),
    lizenz: text,
    namensnennung: text,
  }),
  pruefung: z.strictObject({
    status: z.literal('zweitgelesen_mit_auflage'),
    datum: z.iso.date(),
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
