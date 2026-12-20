#!/usr/bin/env node
/**
 * Befehlszeile der Videowerkzeuge R13-V.
 *
 *   node tools/motion-validation/video/vw.mjs <befehl> <video> [optionen]
 *
 * <video>: Manifest-Kennung (id16), SHA-256 oder Dateiname ohne Endung
 * (nur Entwicklungsgruppe; Testgruppe gesperrt). --datensatz mydeadlift
 *
 *   meta          Metadaten, echte Bildzeitpunkte, VFR, Lücken
 *   frames        --bilder 3,10 | --zeiten 0.5,1.2  [--skelett]
 *   kontaktbogen  [--von 0 --bis 119] [--anzahl 12] [--ohne-skelett]
 *   abschnitt     --von-s 1.0 --bis-s 2.0 [--schritt 1]
 *   zoom          --bilder 10,20,30 [--ausschnitt x0,y0,x1,y1]
 *   overlay       --bilder 10,20
 *   vergleich     KYDON-Winkel gegen Datensatzwinkel (MediaPipe aus Datensatz, keine Referenz)
 *   fehlerbilder  fehlerhafte Bilder als Bögen
 *   plan          adaptiver Extraktionsplan A–D (nur JSON)
 *   stufen        Plan plus Bögen A und D
 *
 * Ausgaben: /home/user/kydon-daten/_video/<datensatz>/<id16>/
 */
import { findeEintrag } from './lib.mjs'
import * as w from './werkzeuge.mjs'
import { meta } from './meta.mjs'
import { ausfuehren, plan } from './stufen.mjs'

const [befehl, kennung, ...rest] = process.argv.slice(2)
const opt = {}
for (let i = 0; i < rest.length; i++) {
  if (!rest[i].startsWith('--')) continue
  const k = rest[i].slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase())
  const v = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true
  opt[k] = v
}
const liste = (s) => (typeof s === 'string' ? s.split(',').map(Number) : [])
const zahl = (s, d) => (s == null || s === true ? d : Number(s))

if (!befehl || !kennung) {
  console.log('Aufruf: vw.mjs <meta|frames|kontaktbogen|abschnitt|zoom|overlay|vergleich|fehlerbilder|plan|stufen> <video> [optionen]')
  process.exit(1)
}
const e = findeEintrag(kennung, opt.datensatz ?? 'mydeadlift')
let r
switch (befehl) {
  case 'meta': {
    const { pruefeFreigabe } = await import('./lib.mjs')
    pruefeFreigabe(e)
    const m = meta(e.datei)
    r = opt.zeiten ? m : { ...m, zeiten: `${m.zeiten.length} Werte (--zeiten zeigt alle)` }
    break
  }
  case 'frames': r = w.frames(e, { bilder: liste(opt.bilder), zeiten: liste(opt.zeiten), skelett: !!opt.skelett, breite: zahl(opt.breite, 480) }); break
  case 'kontaktbogen': r = w.kontaktbogen(e, { von: zahl(opt.von, 0), bis: opt.bis == null ? null : zahl(opt.bis), anzahl: zahl(opt.anzahl, 12), skelett: !opt.ohneSkelett, breite: zahl(opt.breite, 1024) }); break
  case 'abschnitt': r = w.abschnitt(e, { vonS: zahl(opt.vonS, 0), bisS: zahl(opt.bisS, 1), schritt: zahl(opt.schritt, 1) }); break
  case 'zoom': r = w.zoom(e, { bilder: liste(opt.bilder), ausschnitt: opt.ausschnitt ? liste(opt.ausschnitt) : null }); break
  case 'overlay': r = w.overlay(e, { bilder: liste(opt.bilder) }); break
  case 'vergleich': { const v = w.vergleich(e); r = { ...v, zeilen: `${v.zeilen?.length ?? 0} Zeilen in vergleich.json` }; break }
  case 'fehlerbilder': r = w.fehlerbilder(e); break
  case 'plan': { const p = plan(e); delete p._intern; r = p; break }
  case 'stufen': r = ausfuehren(e); break
  default: throw new Error(`unbekannter Befehl ${befehl}`)
}
console.log(JSON.stringify(r, null, 1))
