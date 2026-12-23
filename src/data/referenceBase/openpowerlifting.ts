import { OPL_GRUPPEN, OPL_OHNE_ALTER, OPL_STAND } from './openpowerlifting.generated.ts'
import type { ReferenzEintrag } from './schema.ts'

/**
 * Kraftdreikampf aus dem offenen Datenbestand OpenPowerlifting: eigene
 * Auswertung, keine Veröffentlichung (`docs/forschung/referenzdb`).
 *
 * NUR WETTKAMPFFELD: verglichen wird ein gültiger Wettkampfversuch ohne
 * Stützausrüstung mit Menschen, die im selben Rahmen angetreten sind. Dafür
 * muss die Messung Wettkampfart, Ausrüstung und Dopingwertung nennen. Nie eine
 * Stufe, nur das Viertel innerhalb des Wettkampffelds. Ersetzt van den Hoek et
 * al. 2024: dort zählt dieselbe Person mit jedem Wettkampf.
 */

type Text = { de: string; en: string }

/** Codes aus `VARIANT_CODES` (`testVariants.ts`). */
const LIFT_EVENT: Record<string, number> = { dreikampf: 1, einzel: 2 }
const DOPING_TESTED: Record<string, number> = { geprueft: 1, nicht_vermerkt: 2 }
const LIFT_GEAR_RAW = 1

const SEX: Record<string, 'male' | 'female'> = { m: 'male', w: 'female' }
/** Untergrenze der leichtesten Klasse: die Klassen darunter sind Nachwuchsklassen und stehen nicht im Bestand. */
const UNTERGRENZEN: Record<string, number[]> = { w: [43, 47, 52, 57, 63, 69, 76, 84], m: [53, 59, 66, 74, 83, 93, 105, 120] }

/** «-83» → über 74 bis 83 kg; «120+» → über 120 kg. Zugeteilt nach gewogenem Gewicht, nicht nach dem Namen der Klasse. */
export function klassengrenzen(geschlecht: string, klasse: string): { ueber: number; bis: number | null } {
  const offen = klasse.endsWith('+')
  const zahl = Math.abs(Number.parseInt(klasse, 10))
  const grenzen = UNTERGRENZEN[geschlecht]
  return offen ? { ueber: zahl, bis: null } : { ueber: grenzen[grenzen.indexOf(zahl) - 1], bis: zahl }
}

function name(geschlecht: string, art: string, doping: string, klasse: string): Text {
  const { ueber, bis } = klasse ? klassengrenzen(geschlecht, klasse) : { ueber: 0, bis: null }
  const de = [
    art === 'dreikampf' ? 'Wettkampffeld Kraftdreikampf' : 'Wettkampffeld Einzelwettkampf in dieser Übung',
    'Raw',
    doping === 'geprueft' ? 'dopinggeprüft' : 'nicht als dopinggeprüft vermerkt',
    ...(klasse ? [bis == null ? `über ${ueber} kg` : `über ${ueber} bis ${bis} kg`] : []),
  ]
  const en = [
    art === 'dreikampf' ? 'Competition field powerlifting, full meet' : 'Competition field, single-lift meet in this lift',
    'raw',
    doping === 'geprueft' ? 'drug-tested' : 'not listed as drug-tested',
    ...(klasse ? [bis == null ? `over ${ueber} kg` : `over ${ueber} up to ${bis} kg`] : []),
  ]
  return { de: de.join(', '), en: en.join(', ') }
}

const DOPING_TEXT: Record<string, { de: string[]; en: string[] }> = {
  geprueft: { de: ['Dopinggeprüft meint die Kategorie, nicht die einzelne Person.'], en: ['Drug-tested refers to the category, not to each person.'] },
  nicht_vermerkt: { de: [], en: [] },
}

function hinweis(test: string, doping: string, klasse: string, [prozent, weniger]: [number, boolean]): Text {
  return {
    de: [
      'Nur Wettkampffeld, nicht die Allgemeinheit: Personen mit gültigem Versuch seit 2020, jede mit ihrem jüngsten Wettkampf, fast die Hälfte in den USA. In kleinen Gruppen kann ein Land oder ein Verband die Mitte verschieben.',
      ...(klasse.endsWith('+') ? ['Diese Klasse ist nach oben offen; das Körpergewicht reicht darin weit auseinander.'] : []),
      ...(klasse ? [] : ['Alle Gewichtsklassen zusammen, Last geteilt durch das Körpergewicht; das begünstigt leichte Personen.']),
      ...(test === 'deadlift_1rm' ? ['Konventionell und Sumo sind nicht getrennt.'] : []),
      `Bei ${prozent} von 100 Starts fehlt das Alter, sie zählen nicht mit; ${weniger ? 'im Mittel hoben sie weniger' : 'eine klare Richtung war nicht zu sehen'}.`,
      'In den Gruppen ab 70 Jahren liegen die Werte ab 75 meist tiefer.',
      ...DOPING_TEXT[doping].de,
      'Gezählt nach dem Namen in der Quelle; einzelne Personen können doppelt vorkommen.',
      'Eigene Auswertung von KYDON, zweimal von einer KI gerechnet, noch nicht von einer Fachperson geprüft. Der Vergleich dient nur zur Orientierung.',
    ].join(' '),
    en: [
      'Competition field only, not the general public: people with a valid attempt since 2020, each with their most recent meet, almost half of them in the USA. In small groups, one country or federation can shift the middle.',
      ...(klasse.endsWith('+') ? ['This class has no upper limit; body weights in it vary widely.'] : []),
      ...(klasse ? [] : ['All weight classes together, load divided by body weight; this favours light people.']),
      ...(test === 'deadlift_1rm' ? ['Conventional and sumo stance are not separated.'] : []),
      `Age is missing for ${prozent} of 100 starts, which are not counted; ${weniger ? 'on average they lifted less' : 'no clear direction was visible'}.`,
      'In the groups from age 70, values from 75 are usually lower.',
      ...DOPING_TEXT[doping].en,
      'Counted by the name in the source; a few people may appear twice.',
      'Analysis by KYDON, calculated twice by an AI, not yet checked by a specialist. The comparison is for orientation only.',
    ].join(' '),
  }
}

const reihen = Object.entries(OPL_GRUPPEN).map(([schluessel, alter]) => {
  const [test, geschlecht, art, doping, klasse] = schluessel.split('|')
  return {
    test, geschlecht, art, doping, klasse, alter, schluessel,
    gruppe: ['opl', test, SEX[geschlecht], art, doping, ...(klasse ? [klasse] : [])].join('_'),
    name: name(geschlecht, art, doping, klasse),
    hinweis: hinweis(test, doping, klasse, OPL_OHNE_ALTER[[test, geschlecht, art, doping].join('|')]),
  }
})

/** Name und Hinweis je Gruppe, wie `GRUPPENTEXT`. */
export const OPL_TEXTE: Record<string, { name: Text; hinweis: Text }> = Object.fromEntries(
  reihen.map((r) => [r.gruppe, { name: r.name, hinweis: r.hinweis }]),
)

const STELLEN: Record<number, number[]> = { 7: [5, 10, 25, 50, 75, 90, 95], 5: [10, 25, 50, 75, 90], 3: [25, 50, 75], 1: [50] }
/** Darunter steht nur der Median da, gefolgt von seinem Intervall. */
const AB_QUARTILE = 120

export const OPL_EINTRAEGE: ReferenzEintrag[] = reihen.flatMap((r) =>
  r.alter.map(([von, n, ...zahlen]): ReferenzEintrag => {
    const werte = n < AB_QUARTILE ? zahlen.slice(0, 1) : zahlen
    return {
    id: `${r.gruppe.replace(/^opl_/, 'opl-')}-${von}`,
    version: 1,
    historie: [{ version: 1, datum: '2026-12-22', aenderung: 'Erste Fassung nach doppelter Rechnung und Gegenprüfung (docs/forschung/referenzdb/GEGENPRUEFUNG.md)' }],
    kategorien: r.klasse ? ['R4', 'R6'] : ['R4'],
    testSlug: r.test,
    metricKey: r.klasse ? 'one_rm_kg' : 'relative_strength_bw',
    einheit: r.klasse ? 'kg' : 'kg/kg',
    richtung: 'higher_is_better',
    verfahren: {
      protokollversion: null,
      appProtokolle: ['1.0'],
      appMethoden: ['direct_1rm'],
      appVorgaben: { reps: 1, liftEvent: LIFT_EVENT[r.art], liftGear: LIFT_GEAR_RAW, dopingTested: DOPING_TESTED[r.doping] },
      messverfahren: 'Bester gültiger von drei Versuchen in einem Wettkampf nach Verbandsregeln',
      materialGeraet: 'Wettkampfhantel; ohne Kniebandagen und ohne Stützanzug, Kniehülsen erlaubt',
      erfassung: 'direkt',
      protokollhinweis: r.hinweis.de,
    },
    anwendungsbereich: 'Wettkampfergebnisse ab 2020, sanktionierte Wettkämpfe',
    gruppe: { id: r.gruppe, bezeichnung: r.name.de, kohorte: 'athlete' },
    alter: { art: 'band', min: von, max: von + 9, angabeQuelle: 'Alter am Wettkampftag', annahme: null },
    geschlecht: SEX[r.geschlecht],
    sport: 'powerlifting',
    disziplin: null,
    niveau: null,
    position: null,
    gewichtsklasse: null,
    ...(r.klasse ? { koerpergewichtKg: klassengrenzen(r.geschlecht, r.klasse) } : {}),
    land: null,
    n,
    nBedeutung: 'Personen, je mit dem jüngsten gültigen Wettkampf',
    nUntergruppe: null,
    statistik: {
      art: 'perzentile',
      beschreibung: 'Ausgezählte Perzentile; wie viele, folgt aus der Personenzahl (domain/groupSize.ts)',
      werte: werte.map((wert, i) => ({ p: STELLEN[werte.length][i], wert })),
      mittelwert: null,
      sd: null,
      median: werte[STELLEN[werte.length].indexOf(50)],
      ...(n < AB_QUARTILE ? { medianKi95: [zahlen[1], zahlen[2]] as [number, number] } : {}),
    },
    messunsicherheit: null,
    reliabilitaet: null,
    grenzinklusion: 'nicht_anwendbar',
    herkunft: { entstehung: 'empirisch', fundweise: 'eigene_auswertung', altersregel: 'messtag' },
    quelle: {
      titel: `OpenPowerlifting, Datenstand ${OPL_STAND}`,
      tabelle: 'docs/forschung/referenzdb/werte/openpowerlifting.json',
      zeile: `${r.schluessel}|${von}`,
      spalte: 'nach hausvorschlag',
      seite: null, doi: null, pmid: null, pmcid: null,
      url: 'https://www.openpowerlifting.org',
      jahr: Number(OPL_STAND.slice(0, 4)),
    },
    qualitaet: 'B',
    nutzung: {
      art: 'gemeinfrei',
      status: 'freigegeben',
      lizenz: 'gemeinfrei',
      namensnennung: `OpenPowerlifting, https://www.openpowerlifting.org, ${OPL_STAND}`,
    },
    pruefung: {
      status: 'zweitgelesen',
      datum: '2026-12-22',
      leser: 'ki',
      punkt: 'docs/forschung/referenzdb/GEGENPRUEFUNG.md',
      umfang: 'zeile_nachgelesen',
      vorlaeufig: false,
    },
  }}),
)
