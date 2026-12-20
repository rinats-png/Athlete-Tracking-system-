/**
 * R13.20-K · Einmalige Endprüfung an der Testgruppe der Ermüdungs-Kniebeugen
 * (S01, S06, S08; Split referenz/split-m.json). Wie R13-B:
 *
 * 1. Die zu prüfenden Verfahren stehen VOR dem Lauf in `verfahren-k.json`
 *    (im Repository, mit Begründung aus der Entwicklung).
 * 2. Der Lauf verlangt `--freigabe`, prüft den Hash über Verfahrensdatei und
 *    Quellstand gegen den in `verfahren-k.json` eingetragenen und läuft nur,
 *    wenn es noch kein Ergebnis gibt. Ein zweiter Lauf wird verweigert.
 * 3. Das Ergebnis (Kennzahlen, kein Rohsignal) liegt unter
 *    $KYDON_DATEN/_ergebnisse/r13-20k/endpruefung-ermuedung.json.
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { AUSGABE } from './daten.mjs'
import { wilson } from './statistik.mjs'
import { FEST, ereignisse } from './verfahren.mjs'
import { ermuedung, satzErgebnis, zyklenAus } from './zyklen.mjs'

const DATEI = new URL('./verfahren-k.json', import.meta.url)
const ZIEL = path.join(AUSGABE, 'endpruefung-ermuedung.json')

/** Hash über die festgelegten Verfahren und den Quellstand des Kerns. */
export function sperrHash(k) {
  const v = JSON.parse(readFileSync(DATEI, 'utf8'))
  return createHash('sha256').update(JSON.stringify(v.verfahren)).update(k.quellHash).digest('hex').slice(0, 16)
}

export async function ermuedungTest(k, { log = console.log, freigabe = false } = {}) {
  const v = JSON.parse(readFileSync(DATEI, 'utf8'))
  const h = sperrHash(k)
  if (!freigabe) {
    log(`Endprüfung gesperrt. Hash jetzt ${h}, eingetragen ${v.hash ?? '–'}. Start nur mit --freigabe.`)
    return null
  }
  if (v.hash !== h) throw new Error(`Hash ${h} ≠ eingetragen ${v.hash}: Verfahren oder Quellen geändert — Endprüfung verweigert`)
  if (existsSync(ZIEL)) throw new Error(`Endprüfung lief bereits (${ZIEL}) — kein zweiter Lauf`)
  const einheiten = []
  for (const e of ermuedung('test', { testFreigabe: true })) einheiten.push(e)
  const out = { schema: 'kydon.r13-20k.endpruefung.v1', erstellt: new Date().toISOString(), hash: h, saetze: einheiten.length, personen: [...new Set(einheiten.map((e) => e.person))], ergebnisse: [] }
  for (const ver of v.verfahren) {
    const opt = { seite: ver.seite ?? 'fest', ...(ver.punkte === 'plausibel' ? { punkte: 'plausibel' } : {}) }
    const vv = { grenze: ver.grenze ?? FEST.grenze, schutz: ver.schutz ?? {} }
    let exakt = 0
    let korrekt = 0
    let wahr = 0
    let fp = 0
    const jePerson = {}
    for (const e of einheiten) {
      const z = zyklenAus(k, e.bilder, e.aspect, 'front_squat', opt)
      const u = { ...e, regel: 'front_squat', zyklen: z.zyklen, ersteMitPunkten: z.ersteMitPunkten }
      const r = satzErgebnis(k, e, ereignisse(k, u, vv))
      exakt += r.exakt ? 1 : 0
      korrekt += r.korrekt
      wahr += r.wahr
      fp += r.fp
      jePerson[e.person] ??= { n: 0, exakt: 0, korrekt: 0, wahr: 0 }
      const p = jePerson[e.person]
      p.n++
      p.exakt += r.exakt ? 1 : 0
      p.korrekt += r.korrekt
      p.wahr += r.wahr
    }
    out.ergebnisse.push({ name: ver.name, saetzeExakt: wilson(exakt, einheiten.length), wdhTreffer: wilson(korrekt, wahr), fehlzaehlungen: fp, jePerson })
    log(`${ver.name}: Sätze exakt ${exakt}/${einheiten.length}, Wdh. ${korrekt}/${wahr}, FP ${fp}`)
  }
  writeFileSync(ZIEL, JSON.stringify(out, null, 1))
  return out
}
