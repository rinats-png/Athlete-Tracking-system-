// R12.16 – Bündel- und Vorab-Cache-Grössen zweier Produktionsbauten (roh, gzip -9, brotli 11).
// Erweitert mockups/r11-bundle.mjs um brotli, den Vorab-Zwischenspeicher des Service Workers
// und die Teilpakete der neuen Bewegungsbildschirme.
// Aufruf: node mockups/r12-bundle.mjs <dist-r11> <dist-r12> > design/redesign/r12/performance/buendel.json
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'
import { join } from 'node:path'

const size = (file) => {
  const b = readFileSync(file)
  return {
    raw: b.length,
    gz: gzipSync(b, { level: 9 }).length,
    br: brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: b.length } }).length,
  }
}
const add = (a, b) => ({ raw: a.raw + b.raw, gz: a.gz + b.gz, br: a.br + b.br })
const zero = { raw: 0, gz: 0, br: 0 }
const kb = (x) => ({ rawKb: Math.round(x.raw / 1024), gzKb: Math.round(x.gz / 1024), brKb: Math.round(x.br / 1024) })
// Teilpakete ohne Kennung vergleichen: «RunAnalysisScreen-DHr-ahmY.js» → «RunAnalysisScreen»
const stem = (f) => f.replace(/-[A-Za-z0-9_-]{8}\.(js|css)$/, '')
const MOTION = /^(RunAnalysisScreen|BarPathScreen|JumpAnalysisScreen|MotionEntryList|barPath|gait|videoPose|videoFrames|jumpValidation|pose|vision_bundle|repCounter|CameraCounter|CameraStartScreen|camera)$/

const out = {}
for (const [name, dir] of Object.entries({ r11: process.argv[2], r12: process.argv[3] })) {
  const assets = join(dir, 'assets')
  const files = readdirSync(assets)
  const js = files.filter((f) => f.endsWith('.js'))
  const css = files.filter((f) => f.endsWith('.css'))
  const sum = (list, base = assets) => list.reduce((s, f) => add(s, size(join(base, f))), zero)
  const html = readFileSync(join(dir, 'index.html'), 'utf8')
  // Was index.html beim Start lädt: Skripte, Stile und Modulvorladen (eigene Herkunft).
  const initial = [...html.matchAll(/(?:src|href)="\/([^"]+\.(?:js|css))"/g)].map((m) => m[1])
  const entry = html.match(/src="\/assets\/([^"]+\.js)"/)[1]
  // Vorab-Zwischenspeicher: Liste aus sw.js (workbox precacheAndRoute)
  const sw = readFileSync(join(dir, 'sw.js'), 'utf8')
  const precache = [...sw.matchAll(/url:"([^"]+)"/g)].map((m) => m[1]).filter((u) => existsSync(join(dir, u)))
  const pre = sum(precache, dir)
  const motion = js.filter((f) => MOTION.test(stem(f))).map((f) => ({ datei: stem(f), ...kb(size(join(assets, f))) }))
  out[name] = {
    jsDateien: js.length,
    jsGesamt: kb(sum(js)),
    cssGesamt: kb(sum(css)),
    einstieg: { datei: entry, ...kb(size(join(assets, entry))) },
    startpaket: { dateien: initial, ...kb(sum(initial, dir)) },
    vorabCache: { eintraege: precache.length, ...kb(pre), bewegungsTeilpakete: precache.filter((u) => MOTION.test(stem(u.replace(/^assets\//, '')))).map((u) => stem(u.replace(/^assets\//, ''))) },
    bewegung: motion.sort((a, b) => a.datei.localeCompare(b.datei)),
  }
}
// Neue und gewachsene Teilpakete (nach Namen ohne Kennung)
const sizes = (dir) => {
  const m = new Map()
  for (const f of readdirSync(join(dir, 'assets')).filter((x) => x.endsWith('.js'))) {
    const k = stem(f)
    m.set(k, add(m.get(k) ?? zero, size(join(dir, 'assets', f))))
  }
  return m
}
const a = sizes(process.argv[2])
const b = sizes(process.argv[3])
out.neu = [...b].filter(([k]) => !a.has(k)).map(([k, v]) => ({ datei: k, ...kb(v) })).sort((x, y) => y.rawKb - x.rawKb)
out.weg = [...a].filter(([k]) => !b.has(k)).map(([k, v]) => ({ datei: k, ...kb(v) }))
out.gewachsen = [...b]
  .filter(([k, v]) => a.has(k) && Math.abs(v.raw - a.get(k).raw) >= 1024)
  .map(([k, v]) => ({ datei: k, r11Kb: Math.round(a.get(k).raw / 1024), r12Kb: Math.round(v.raw / 1024), diffGzKb: Math.round((v.gz - a.get(k).gz) / 1024) }))
  .sort((x, y) => y.r12Kb - y.r11Kb - (x.r12Kb - x.r11Kb))
console.log(JSON.stringify(out, null, 2))
