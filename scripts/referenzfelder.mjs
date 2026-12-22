/**
 * Ergänzt eine Zeile der Erst- und Zweitlesung um die Felder, die die Abrufe
 * nicht kennen. Nichts wird geschätzt: was dort nicht steht, ist `null`; der
 * Median ist das veröffentlichte P50, nie ein neuer Wert.
 */
import { kategorienAus } from '../src/data/referenceBase/kategorien.ts'

/** So nennt die Erstlesung ein n, das je Zeile (Altersfenster) gezählt ist. */
const N_JE_ZEILE = 'Beobachtungen Alter ±2,5 J.'

/** @param e Zeile ohne die ergänzten Felder  @param stand Datum der Zweitlesung */
export function ergaenzeFelder(e, stand) {
  if (e.niveau !== null) throw new Error(`Abbruch: ${e.id}: Niveau «${e.niveau}» braucht eine Zuordnung zu den Stufen der App`)
  const { id, version, ...rest } = e
  const p50 = e.statistik.art === 'perzentile' ? e.statistik.werte.find((w) => w.p === 50) : undefined
  return {
    id,
    version,
    historie: [{ version, datum: stand, aenderung: 'Erste Fassung nach der Zweitlesung' }],
    kategorien: kategorienAus({
      kohorte: e.gruppe.kohorte,
      alter: e.alter.min !== null,
      geschlecht: e.geschlecht !== 'all',
      niveau: false,
      position: e.position !== null || e.gewichtsklasse !== null,
    }),
    ...rest,
    disziplin: null,
    verfahren: { protokollversion: null, appProtokolle: null, appMethoden: null, ...e.verfahren },
    nUntergruppe: e.nBedeutung === N_JE_ZEILE ? e.n : null,
    statistik: e.statistik.art === 'perzentile' ? { ...e.statistik, median: p50?.wert ?? null } : e.statistik,
    messunsicherheit: null,
    reliabilitaet: null,
    quelle: { ...e.quelle, zeile: null, spalte: null },
    nutzung: { ...e.nutzung, status: 'freigegeben' },
    pruefung: { ...e.pruefung, leser: null },
  }
}
