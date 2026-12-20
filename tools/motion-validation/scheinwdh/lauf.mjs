/**
 * R13.22-S · Lauf der Varianten über den Negativsatz.
 *
 *   flock /home/user/kydon-daten/_rechenlauf.lock nice -n 19 node lauf.mjs --umfang voll --varianten app,versatz \
 *       [--gruppen a,b] [--teil 0/2] --aus /pfad/ergebnis.json
 *
 * Je Fall: Aufnahme bauen, EINMAL vorverarbeiten (echter App-Weg), dann je Regel und Variante zählen.
 * Ergebnis: je Fall und Variante die Zählzeitpunkte und die Zuordnung zu den markierten Wiederholungen
 * (nach Zeit, nicht nach Anzahl). Das Dateiformat ist die Eingabe von `bericht.mjs`.
 */
import { writeFileSync } from 'node:fs'
import { ladeKern } from './bruecke.mjs'

const arg = (n, d) => {
  const i = process.argv.indexOf(`--${n}`)
  return i >= 0 ? process.argv[i + 1] : d
}
const umfang = arg('umfang', 'klein')
const varianten = arg('varianten', 'app').split(',')
const gruppen = arg('gruppen', '')?.split(',').filter(Boolean)
const [teil, von] = arg('teil', '0/1').split('/').map(Number)
const aus = arg('aus', null)
const keim = Number(arg('keim', '0'))
const par = JSON.parse(arg('par', '{}'))

const k = await ladeKern()
const regeln = new Map(k.alleRegeln().map((r) => [r.id, r]))
const faelle = k.negativsatz(umfang, keim).filter((f, i) => i % von === teil && (!gruppen.length || gruppen.includes(f.gruppe)))
const ergebnis = []
const t0 = Date.now()
for (const f of faelle) {
  const a = f.bauen()
  const mark = a.wahrheit.wiederholungen.map((w) => ({ start: w.start, ende: w.ende, vollstaendig: w.vollstaendig }))
  const abschnitte = a.wahrheit.abschnitte.map((s) => ({ art: s.art, von: s.von, bis: s.bis }))
  const frames = k.vorverarbeitet(a, '2d')
  const dauerS = a.bilder.at(-1)?.t ?? 0
  for (const rid of f.regeln) {
    const rule = regeln.get(rid).regel
    for (const v of varianten) {
      const z = k.zaehleVariante(frames, rule, v, par)
      const c = k.vergleicheZaehlung(mark, z.ereignisse, { abschnitte })
      ergebnis.push({
        id: f.id, art: f.art, gruppe: f.gruppe, person: f.person, regel: rid, variante: v, dauerS,
        wahr: c.wahr, korrekt: c.korrekt, falschPositiv: c.falschPositiv, uebersehen: c.uebersehen, doppelt: c.doppelt,
        orte: c.fehlzaehlungen.map((x) => `${x.ort}@${x.t.toFixed(1)}`), verworfen: z.verworfen.length, wechsel: z.wechsel, ereignisse: z.ereignisse.map((t) => +t.toFixed(2)),
      })
    }
  }
  process.stderr.write(`\r${ergebnis.length} ${((Date.now() - t0) / 1000).toFixed(0)}s ${f.id}      `)
}
process.stderr.write('\n')
if (aus) writeFileSync(aus, JSON.stringify({ umfang, varianten, par, stand: k.quellHash, ergebnis }))
else console.log(JSON.stringify(ergebnis.length))
