// Detail-Treiber (Gegenprobe, nur Node): je Bild Merkmale des Zählers (fehlende Punkte, Winkel, Seite, Ansicht).
import { readFileSync } from 'node:fs'
import { neueAuswertung } from '../inference/seite/appAdapter'
// @ts-ignore
import { sichtbarkeit } from '../modelle/schnittstelle.mjs'
const [, , art, f] = process.argv
const REGEL = 'EX_STR_BAR_003_KREUZHEBEN'
const alsLm = (r: number[][] | null) => (r ? r.map((p) => ({ x: p[0], y: p[1], z: p[2], visibility: p[3] })) : null)
const d = JSON.parse(readFileSync(f, 'utf8'))
const werte = d.ergebnis.bilder.map((b: any) => ({ ...b, raw: sichtbarkeit(b.raw, art) }))
const aw = neueAuswertung([REGEL])
let letzte = 0
const ms: number[] = []
for (const b of werte) {
  if (b.ausgelassen) continue
  aw.bild({ ms: b.ms, raw: alsLm(b.raw), world: null, aspect: b.aspect, luma: null })
  ms.push(b.ms)
  letzte = b.ms / 1000
}
const e: any = aw.ende(letzte, null)
const r = e.regeln[0]
const bilder = r.bilder.map((x: any, i: number) => ({ i, t: +(ms[i] / 1000).toFixed(3), fehlend: x.fehlend, hueft: x.hueft, knie: x.knie, rumpf: x.rumpf, seite: x.seite, ansichtPasst: x.ansichtPasst }))
const rep = (x: any) => ({ startT: x.startT, turnT: x.turnT, endT: x.endT, romDeg: x.romDeg, verdict: x.assessment?.verdict, reason: x.assessment?.reason })
process.stdout.write(JSON.stringify({ algo: e.algo, anzahl: r.summary.reps.length, reps: r.summary.reps.map(rep), skipped: r.summary.skipped.map(rep), rejected: r.summary.rejected, unassessable: r.summary.unassessable, ereignisse: r.ereignisse, bilder }))
