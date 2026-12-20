#!/usr/bin/env node
// npm run motion:sources [-- --json]
// Prüft jede Quelle des Registers live am Originaleintrag (offizielle API):
// Erreichbarkeit, Version, Lizenz, Zugang, Dateizahl, Volumen – und vergleicht
// mit der erwarteten Lage im Register. Mit --json wird das Ergebnis nach
// sources/live-pruefung.json geschrieben (nur Metadaten, keine Personendaten).

import { join } from 'node:path'
import { auflisten } from './download/adapters.mjs'
import { args, gb, ladeQuellen, OFFENE_LIZENZEN, schreibeJson, WERKZEUG_DIR, zeit } from './lib/common.mjs'

const A = args()
const reg = ladeQuellen()
const zeilen = []
for (const q of reg.quellen.sort((a, b) => a.prioritaet - b.prioritaet)) {
  const z = { kurz: q.kurz, kennung: q.kennung, status: q.status, geprueft: zeit() }
  try {
    const live = await auflisten(q)
    const offen = live.dateien.filter((f) => f.zugang === 'offen')
    Object.assign(z, {
      erreichbar: true,
      version: live.version,
      lizenzLive: live.lizenz.roh ?? '(leer)',
      lizenzNorm: live.lizenz.norm ?? null,
      lizenzOffen: OFFENE_LIZENZEN.has(live.lizenz.norm),
      lizenzWieRegister: q.lizenzErwartet ? live.lizenz.norm === q.lizenzErwartet : null,
      dateien: live.dateien.length,
      dateienOeffentlich: offen.length,
      volumenGB: Number((live.dateien.reduce((s, f) => s + (f.groesse || 0), 0) / 1e9).toFixed(3)),
      volumenOeffentlichGB: Number((offen.reduce((s, f) => s + (f.groesse || 0), 0) / 1e9).toFixed(3)),
    })
  } catch (e) {
    Object.assign(z, { erreichbar: false, fehler: e.message.slice(0, 200) })
  }
  zeilen.push(z)
}
console.table(zeilen.map(({ kurz, status, erreichbar, version, lizenzNorm, lizenzWieRegister, dateien, dateienOeffentlich, volumenGB }) =>
  ({ kurz, status, erreichbar, version, lizenzNorm, lizenzWieRegister, dateien, dateienOeffentlich, volumenGB })))
for (const z of zeilen.filter((z) => !z.erreichbar)) console.log(`${z.kurz}: nicht erreichbar – ${z.fehler}`)
for (const z of zeilen.filter((z) => z.erreichbar && z.lizenzWieRegister === false)) console.log(`${z.kurz}: Lizenz weicht vom Register ab (${z.lizenzLive})`)
console.log(`Gesamtvolumen öffentlich: ${gb(zeilen.reduce((s, z) => s + (z.volumenOeffentlichGB ?? 0) * 1e9, 0))}`)
if (A.json) schreibeJson(join(WERKZEUG_DIR, 'sources', 'live-pruefung.json'), { stand: zeit(), quellen: zeilen })
