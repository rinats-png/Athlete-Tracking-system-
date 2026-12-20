/**
 * R13.22-S · Zyklusmerkmale gezählter Wiederholungen (richtig / falsch), Ursachenanalyse.
 *   node diagnose.mjs [--umfang klein] [--gruppen a,b] [--aus datei.json]
 * Merkmale je gezählter Wiederholung aus dem GEGLÄTTETEN Zählwinkel im Zyklus [startT, endT]:
 * Umfang, Weglänge, Weg-Effizienz (2·Umfang / Weglänge), Richtungswechsel (≥ 6°), größter Sprung je Bild,
 * Quellenwechsel mit Sprung im Zyklus.
 */
import { writeFileSync } from 'node:fs'
import { ladeKern } from './bruecke.mjs'
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d }
const umfang = arg('umfang', 'klein')
const keim = Number(arg('keim', '0'))
const gruppen = arg('gruppen', '').split(',').filter(Boolean)
const k = await ladeKern()
const regeln = new Map(k.alleRegeln().map((r) => [r.id, r]))
const out = []
for (const f of k.negativsatz(umfang, keim).filter((x) => !gruppen.length || gruppen.includes(x.gruppe))) {
  const a = f.bauen()
  const mark = a.wahrheit.wiederholungen.map((w) => ({ start: w.start, ende: w.ende, vollstaendig: w.vollstaendig }))
  const frames = k.vorverarbeitet(a, '2d')
  for (const rid of f.regeln) {
    const z = k.zaehleVariante(frames, regeln.get(rid).regel, 'app', {}, true)
    const c = k.vergleicheZaehlung(mark, z.ereignisse, {})
    const richtig = new Set(c.zuordnung.map((q) => q.ereignis))
    z.wdh.forEach((r, i) => {
      const s = z.serie.filter((p) => p.v != null && p.t >= r.startT && p.t <= r.endT)
      let weg = 0, wechsel = 0, maxSprung = 0, lastDir = 0, ankerV = s[0]?.v ?? 0
      for (let j = 1; j < s.length; j++) {
        const d = s[j].v - s[j - 1].v
        weg += Math.abs(d); maxSprung = Math.max(maxSprung, Math.abs(d))
        const dir = Math.sign(s[j].v - ankerV)
        if (Math.abs(s[j].v - ankerV) >= 6) { if (lastDir && dir !== lastDir) wechsel++; lastDir = dir; ankerV = s[j].v }
      }
      const sprungQ = z.spruenge.filter((q) => q.t >= r.startT - 0.2 && q.t <= r.endT + 0.2)
      out.push({ gruppe: f.gruppe, id: f.id, regel: rid, richtig: richtig.has(i), umfang: r.romDeg, dauer: +(r.endT - r.startT).toFixed(2), weg: +weg.toFixed(0), eff: +(2 * r.romDeg / Math.max(1, weg)).toFixed(2), wechsel, maxSprung: +maxSprung.toFixed(1), quellsprung: sprungQ.length ? +Math.max(...sprungQ.map((q) => Math.abs(q.sprung))).toFixed(0) : 0 })
    })
  }
}
const aus = arg('aus', null)
if (aus) writeFileSync(aus, JSON.stringify(out))
const stat = (xs) => xs.length ? `n${xs.length} min${Math.min(...xs).toFixed(2)} med${xs.sort((a, b) => a - b)[xs.length >> 1].toFixed(2)} max${Math.max(...xs).toFixed(2)}` : '-'
for (const r of [true, false]) for (const key of ['eff', 'wechsel', 'maxSprung', 'quellsprung', 'umfang', 'dauer']) console.log(r ? 'richtig' : 'falsch ', key.padEnd(11), stat(out.filter((x) => x.richtig === r).map((x) => x[key])))
