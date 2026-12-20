/**
 * R13-M: geschichtete Stichprobe aus dem Manifest von Datensatz A.
 *
 * Rechenbudget: die Erkennung kostet auf dem geteilten Rechner rund 1 min je
 * Video (Dekodierung «abspielen»). Deshalb je Gruppe nur einige Personen und
 * je Person × Übung EIN Aufnahmeereignis (Qualität good oder bad, mit festem
 * Startwert gewählt) mit ALLEN vorhandenen Ansichten. So liegen je
 * Person × Übung × Ansicht höchstens 1 Video vor, und dieselbe Ausführung ist
 * aus drei Richtungen vergleichbar (Perspektiverkennung real).
 *
 * Alles hängt nur am Startwert und am Manifest (Pfad-Labels), nie an
 * Ergebnissen. Die Testgruppe wird hier nur ausgewählt, wenn ausdrücklich
 * `endtest` gesetzt ist; geöffnet wird dabei keine Datei.
 */
import { createHash } from 'node:crypto'
import { istGesperrt } from '../lib/auswahl.mjs'

export const SEED = 'R13-M/stichprobe/2026-12-20'
/**
 * Personen je Gruppe in der Stichprobe. Zuerst 6/2/3; nach den ersten 16 Videos
 * wegen der gemessenen Rechenzeit (≈ 67 s je Video, geteilte Rechensperre) auf
 * 4/1/3 verkleinert — nur nach Rechenzeit, nicht nach Ergebnissen; die Personen
 * sind ein Anfang derselben festen Reihenfolge.
 */
export const PERSONEN_JE_GRUPPE = { entwicklung: 4, kalibrierung: 1, test: 3 }

const h = (t) => createHash('sha256').update(SEED + t).digest('hex')

/**
 * @param {{ eintraege: object[] }} manifest
 * @param {'entwicklung'|'kalibrierung'|'test'} gruppe
 * @param {{ endtest?: boolean, personen?: number }} opt
 */
export function stichprobe(manifest, gruppe, opt = {}) {
  let liste = (manifest.eintraege ?? []).filter((e) => (e.gruppe ?? 'unbekannt') === gruppe)
  if (!opt.endtest) liste = liste.filter((e) => !istGesperrt(e))
  const personen = [...new Set(liste.map((e) => e.person))].sort((a, b) => h(a).localeCompare(h(b)))
  const n = opt.personen ?? PERSONEN_JE_GRUPPE[gruppe] ?? 0
  const gewaehlt = new Set(personen.slice(0, n))
  const auswahl = []
  const jeEreignis = new Map()
  for (const e of liste) {
    if (!gewaehlt.has(e.person)) continue
    const k = `${e.person}|${e.labels.uebung}`
    jeEreignis.set(k, [...(jeEreignis.get(k) ?? []), e])
  }
  for (const [k, es] of [...jeEreignis].sort(([a], [b]) => a.localeCompare(b))) {
    // Qualität mit festem Startwert; fehlt sie ganz (Duplikatausschluss), die andere.
    const bevorzugt = parseInt(h(k).slice(0, 8), 16) % 2 === 0 ? 'good' : 'bad'
    const qualitaet = es.some((e) => e.labels.qualitaet === bevorzugt) ? bevorzugt : bevorzugt === 'good' ? 'bad' : 'good'
    auswahl.push(...es.filter((e) => e.labels.qualitaet === qualitaet).sort((a, b) => a.labels.ansicht.localeCompare(b.labels.ansicht)))
  }
  return { gruppe, seed: SEED, personen: [...gewaehlt].sort(), auswahl }
}
