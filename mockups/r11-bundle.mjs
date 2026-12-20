// R11.7 – Bündelgrössen zweier Produktionsbauten vergleichen (roh und gzip -9).
// Aufruf: node mockups/r11-bundle.mjs <dist-vorher> <dist-nachher> > design/redesign/r11/performance/bundle.json
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'
const out = {}
for (const [name, dir] of Object.entries({ vorher: process.argv[2], nachher: process.argv[3] })) {
  const assets = join(dir, 'assets')
  const files = readdirSync(assets)
  const size = (f) => { const b = readFileSync(join(assets, f)); return { raw: b.length, gz: gzipSync(b, { level: 9 }).length } }
  const sum = (list) => list.reduce((s, f) => { const x = size(f); return { raw: s.raw + x.raw, gz: s.gz + x.gz } }, { raw: 0, gz: 0 })
  const js = files.filter((f) => f.endsWith('.js')), css = files.filter((f) => f.endsWith('.css'))
  const html = readFileSync(join(dir, 'index.html'), 'utf8')
  const initial = [...html.matchAll(/\/assets\/([^"]+\.(?:js|css))/g)].map((m) => m[1])
  const entry = html.match(/src="\/assets\/([^"]+\.js)"/)[1]
  const big = js.map((f) => ({ f, ...size(f) })).sort((a, b) => b.raw - a.raw).slice(0, 8)
  const kb = (x) => ({ rawKb: Math.round(x.raw / 1024), gzKb: Math.round(x.gz / 1024) })
  out[name] = { jsDateien: js.length, jsGesamt: kb(sum(js)), cssGesamt: kb(sum(css)), einstieg: { datei: entry, ...kb(size(entry)) }, startpaket: { dateien: initial, ...kb(sum(initial)) }, groesste: big.map((x) => ({ datei: x.f, ...kb(x) })) }
}
console.log(JSON.stringify(out, null, 2))
