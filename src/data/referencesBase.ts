import { REFERENZBASIS } from './referenceBase/index'
import type { ReferenzEintrag } from './referenceBase/schema'
import type { ReferenceBand, ReferenceEntry, WithheldReference } from './referenceModel'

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
 *   gesperrt      Kein Fremdvergleich. Die Gruppe wird als gesperrte Norm
 *                 geführt, damit die Oberfläche den Grund nennen kann.
 *
 * Eine Gruppe ohne Entscheidung geht NICHT ein: neue Einträge der Basis
 * bleiben draussen, bis jemand hier festlegt, wofür sie taugen.
 */

type Bindung = 'stufe' | 'orientierung' | 'gesperrt'

export const BINDUNG: Record<string, Bindung> = {
  // Dodds et al. 2014: Kinder und Jugendliche (Stützstellen, ±2,5 Jahre).
  gb_bevoelkerung: 'stufe',
  // Tomkinson et al. 2025: auf «sitzend» harmonisiert, die App misst stehend.
  international_bevoelkerung: 'orientierung',
  // Sterkowicz-Przybycień, Fukuda & Franchini 2019: Metaanalyse, nur Männer.
  judo_meta_maenner: 'stufe',
  // Marković et al. 2022: Suplex auf eine Puppe, 20 s Pause; die App lässt
  // am Partner werfen, mit 30 s Pause. Die Werte passen nicht zur Messung.
  ringen_rs_maenner: 'gesperrt',
}

/**
 * Vorrang Griffkraft: Dodds und Tomkinson überschneiden sich bei Erwachsenen.
 * Ab 20 gilt Tomkinson (jüngere, internationale Norm, Altersbänder), davor
 * Dodds — wie in der Zweitlesung empfohlen. Die Stützstelle 20 deckt damit
 * nur noch 18 und 19 Jahre.
 */
export const DODDS_BIS_ALTER = 19

/** Zuordnung zu einer Stützstelle in vollendeten Jahren: |Alter − Stützstelle| ≤ 2,5. */
const STUETZSTELLE_SPANNE = 2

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
      return { de: 'Bevölkerung Grossbritannien, Stützstelle ±2,5 Jahre', en: 'UK population, reference age ±2.5 years' }
    case 'international_bevoelkerung':
      return { de: 'Bevölkerung international (69 Länder und Regionen), nur zur Orientierung', en: 'International population (69 countries and regions), orientation only' }
    case 'judo_meta_maenner': {
      const junior = e.alter.max != null
      const index = e.metricKey === 'sjft_index'
      return {
        de: `Judo, männliche ${junior ? 'Junioren (U21)' : 'Senioren'} — Metaanalyse, ${index ? 'Index' : 'Würfe'}`,
        en: `Judo, male ${junior ? 'juniors (U21)' : 'seniors'} — meta-analysis, ${index ? 'index' : 'throws'}`,
      }
    }
    default:
      return null
  }
}

/**
 * Protokollhinweise je Gruppe, zweisprachig. Der deutsche Text muss dem der
 * Basis gleichen — ein Prüffall hält das fest, damit eine geänderte Basis
 * nicht still mit einem veralteten Hinweis angezeigt wird.
 */
export const PROTOKOLLHINWEIS: Record<string, NonNullable<ReferenceEntry['protocolNote']>> = {
  international_bevoelkerung: {
    de: 'Gilt für das Bezugsprotokoll im Messverfahren (sitzend, hydraulisches Dynamometer). Die Anleitung der App misst stehend; Werte sind nur eingeschränkt vergleichbar.',
    en: 'Applies to the reference protocol of the source (seated, hydraulic dynamometer). The app’s instructions measure standing; values are only partly comparable.',
  },
}

/** Altersgrenzen, mit denen die Auswahl rechnet. `null` = nicht anbinden. */
function alter(e: ReferenzEintrag): { ageMin: number; ageMax: number; ageAnchor?: number } | null {
  const { art, min, max } = e.alter
  if (min == null) return null
  if (art === 'stuetzstelle') {
    const ageMin = Math.max(0, min - STUETZSTELLE_SPANNE)
    let ageMax = min + STUETZSTELLE_SPANNE
    if (e.gruppe.id === 'gb_bevoelkerung') ageMax = Math.min(ageMax, DODDS_BIS_ALTER)
    return ageMin > ageMax ? null : { ageMin, ageMax, ageAnchor: min }
  }
  return { ageMin: min, ageMax: max ?? 120 }
}

function alsReferenz(e: ReferenzEintrag): ReferenceEntry | null {
  const bindung = BINDUNG[e.gruppe.id]
  const label = bezeichnung(e)
  const ages = alter(e)
  if (!bindung || bindung === 'gesperrt' || !label || !ages) return null

  const s = e.statistik
  const werte =
    s.art === 'perzentile'
      ? { method: 'percentiles' as const, values: s.werte.map((w) => w.wert), percentileAnchors: s.werte.map((w) => w.p) }
      : {
          method: 'bands' as const,
          bands: s.stufen.map((x) => ({ upTo: x.bis, label: STUFE[x.stufe] })),
          bandRounding: s.rundung,
        }
  const note = e.verfahren.protokollhinweis ? PROTOKOLLHINWEIS[e.gruppe.id] : undefined
  // Ein Protokollhinweis ohne Übersetzung bliebe unsichtbar oder deutsch — dann lieber nicht anbinden.
  if (e.verfahren.protokollhinweis && !note) return null

  return {
    id: e.id,
    testSlug: e.testSlug,
    metricKey: e.metricKey,
    cohort: e.gruppe.kohorte,
    cohortLabel: label,
    ...(e.sport ? { disciplineIds: [e.sport] } : {}),
    sex: e.geschlecht,
    ...ages,
    ...werte,
    direction: e.richtung,
    // CC BY verlangt die Namensnennung dort, wo die Zahl erscheint — sie
    // steht deshalb als Quellenangabe am Vergleich.
    source: { study: e.nutzung.namensnennung, n: e.n, license: 'cc_by' },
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

/** Gesperrte Gruppen der Basis als Norm ohne Werte. */
export function withheldFromBase(eintraege: readonly ReferenzEintrag[]): WithheldReference[] {
  return eintraege
    .filter((e) => BINDUNG[e.gruppe.id] === 'gesperrt' && e.alter.min != null)
    .map((e) => ({
      testSlug: e.testSlug,
      metricKeys: [e.metricKey],
      sex: e.geschlecht,
      ageMin: e.alter.min!,
      ageMax: e.alter.max ?? 120,
      ...(e.sport ? { disciplineIds: [e.sport] } : {}),
      reason: 'protocol' as const,
      basisId: e.id,
    }))
    .sort(nachId)
}

export const BASIS_REFERENCES: ReferenceEntry[] = referencesFromBase(REFERENZBASIS.eintraege)
export const BASIS_WITHHELD: WithheldReference[] = withheldFromBase(REFERENZBASIS.eintraege)
export const REFERENZBASIS_STAND = REFERENZBASIS.version
