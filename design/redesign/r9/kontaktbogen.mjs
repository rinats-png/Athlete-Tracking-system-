// Kontaktbogen der Übungsfreisteller (R9): jedes Motiv in den drei Plätzen
// 40, 64 und 92 px, auf hellem Material und auf dunklem Glas mit dem
// Lichthof aus styles/training.css (`--cutout-glow`). Bildwahl wie in der App
// (`pictureProps`: enger Ausschnitt bei 40 px, wo vorhanden).
//
//   node design/redesign/r9/kontaktbogen.mjs <ausgabe.png> [schlüssel,schlüssel,…]
//
// Ohne Schlüsselliste: alle Einträge aus EXERCISE_CUTOUT_KEYS. Braucht das
// vorinstallierte Chromium (CHROMIUM_PATH, sonst /opt/pw-browsers/chromium).
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const root = resolve(new URL('../../..', import.meta.url).pathname)
const { chromium } = createRequire(root + '/')('playwright')
const src = readFileSync(root + '/src/data/exerciseImages.ts', 'utf8')
const block = (name) => src.slice(src.indexOf(name)).split('])')[0]
const all = [...block('EXERCISE_CUTOUT_KEYS').matchAll(/^\s+'(\w+)'/gm)].map((m) => m[1])
const small = new Set([...block('CUTOUT_SMALL_KEYS').matchAll(/'(\w+)'/g)].map((m) => m[1]))
const glow = /--cutout-glow: ([^;]+);/.exec(readFileSync(root + '/src/styles/training.css', 'utf8'))[1]
const [out, list] = process.argv.slice(2)
const keys = list ? list.split(',') : all
const file = (k, w) => `file://${root}/public/uebungen/${k}-${w}.webp`

const img = (k, px) => {
  const use = px <= 48 && small.has(k) ? (w) => file(k, `k-${w}`) : (w) => file(k, w)
  const widths = px <= 48 && small.has(k) ? [80, 128] : [80, 128, 184, 276]
  return `<img data-cutout srcset="${widths.map((w) => `${use(w)} ${w}w`).join(', ')}" sizes="${px}px" src="${use(widths.at(-1))}" style="width:${px}px;height:${px}px">`
}
const cell = (k) => `<div class="c"><div class="row">${[40, 64, 92].map((px) => img(k, px)).join('')}</div><p>${k}</p></div>`
const html = `<!doctype html><meta charset="utf-8"><style>
  body { margin: 0; font: 11px system-ui, sans-serif; }
  .t { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; padding: 10px; }
  .light { background: #F3F1EC; color: #2A2E35; }
  .dark { background: linear-gradient(160deg, #23282c, #15191b); color: #C9CDD2; }
  .c { border-radius: 16px; padding: 8px; }
  .light .c { background: rgb(255 255 255 / 0.7); box-shadow: 0 1px 0 rgb(255 255 255), 0 6px 18px -12px rgb(0 0 0 / 0.3); }
  .dark .c { background: rgb(255 255 255 / 0.05); box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.08); }
  .dark img { background: ${glow}; }
  .row { display: flex; align-items: end; gap: 10px; } img { object-fit: contain; }
  p { margin: 4px 0 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  h2 { grid-column: 1 / -1; margin: 4px 0; font-size: 13px; }
</style>
<div class="t light"><h2>Hell</h2>${keys.map(cell).join('')}</div>
<div class="t dark"><h2>Dunkel (Lichthof hinter dem Motiv)</h2>${keys.map(cell).join('')}</div>`

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium' })
const page = await browser.newPage({ viewport: { width: 1100, height: 400 }, deviceScaleFactor: 2 })
// Als Datei laden: eine Seite aus setContent darf keine file://-Bilder holen.
const tmp = mkdtempSync(tmpdir() + '/kontakt-') + '/bogen.html'
writeFileSync(tmp, html)
await page.goto('file://' + tmp, { waitUntil: 'load' })
await page.screenshot({ path: out, fullPage: true })
await browser.close()
console.log(out, keys.length, 'Motive')
