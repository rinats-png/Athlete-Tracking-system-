/**
 * R13.22-S · MyDeadlift (Entwicklungsgruppe, 131 Videos): Zählung mit und ohne Zyklus-Ruhe gegen die Sollzahl.
 *
 *   nice -n 19 node mydeadlift.mjs [--aus ergebnis.json]
 *
 * Gespeicherte Punkte (MediaPipe, RTMPose «schwelle») → `stepCounter` des Produkts über `pruefsatz-variante.ts`
 * (`KYDON_RUHE=aus` zählt die als unruhig verworfenen Zyklen wieder mit). Die Sollzahl hat keine Zeitmarken,
 * darum nur Gesamtzahlen je Video (zufällig richtige Summen sind möglich, siehe Doku). Testpersonen S04/S07
 * werden vor dem Öffnen verworfen (`entwicklungsvideos`).
 */
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { entwicklungsvideos, ladeMediapipe, ladeRtmpose } from '../varianten/daten.mjs'
import { ladeTs } from '../mehrfach/variante.mjs'

const hier = path.dirname(fileURLToPath(import.meta.url))
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d }
const { mod: m } = await ladeTs(path.join(hier, 'pruefsatz-variante.ts'))
const modul = { an: { zaehle: (...a) => { process.env.KYDON_RUHE = 'an'; return m.zaehle(...a) } }, aus: { zaehle: (...a) => { process.env.KYDON_RUHE = 'aus'; return m.zaehle(...a) } } }
const out = []
for (const v of entwicklungsvideos()) {
  for (const q of ['mediapipe', 'rtmpose']) {
    const d = q === 'mediapipe' ? ladeMediapipe(v.sha) : ladeRtmpose(v.sha, 'schwelle')
    if (!d) continue
    const e = {}
    for (const k of ['an', 'aus']) e[k] = modul[k].zaehle(d.bilder, { regel: 'deadlift', seitenverhaeltnis: d.aspect }).ereignisse.length
    out.push({ id: v.id, person: v.person, quelle: q, soll: v.wiederholungen, mit: e.an, ohne: e.aus })
  }
}
const aus = arg('aus', null)
if (aus) writeFileSync(aus, JSON.stringify(out))
const kenn = (q, f) => {
  const xs = out.filter((r) => r.quelle === q)
  const exakt = xs.filter((r) => r[f] === r.soll).length
  const mae = xs.reduce((s, r) => s + Math.abs(r[f] - r.soll), 0) / xs.length
  const ueber = xs.reduce((s, r) => s + Math.max(0, r[f] - r.soll), 0)
  const unter = xs.reduce((s, r) => s + Math.max(0, r.soll - r[f]), 0)
  return `n${xs.length} exakt ${exakt} mae ${mae.toFixed(3)} über ${ueber} unter ${unter}`
}
for (const q of ['mediapipe', 'rtmpose']) console.log(q, '\n  ohne Ruhe:', kenn(q, 'ohne'), '\n  mit Ruhe :', kenn(q, 'mit'))
