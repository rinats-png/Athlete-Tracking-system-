/**
 * Baut aus zwei Aufnahmeläufen (tools/galerie/aufnahme.mjs) eine Vorher/Nachher-Galerie
 * als eine einzige HTML-Datei ohne externe Abhängigkeiten.
 *
 *   node tools/galerie/bauen.mjs <vorher-ordner> <nachher-ordner> <ausgabe.html> \
 *     --vorher-commit X --nachher-commit Y --datum YYYY-MM-DD
 *
 * Bilder werden mit ImageMagick (`convert`) zu WebP. Passt das Ergebnis nicht unter
 * 14 MB, sinkt die Qualität stufenweise; reicht das nicht, entfallen Ganzseitenbilder.
 * Manche ImageMagick-Bauten übergehen `-quality` bei WebP (es gilt dann der Standard 75).
 * Gesenkt wird deshalb über `webp:target-size`, als Anteil der Standardgrösse.
 */
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
const GRENZE = 14_000_000
const BREITE = { 'phone-hell': 780, 'phone-dunkel': 780, tablet: 820, desktop: 1440 }
const GRUPPEN = [
  ['Start', ['start', 'start-leer', 'start-eine', 'sportwahl']],
  ['Messen', ['diagnostik', 'katalog', 'testdetails', 'durchfuehrung']],
  ['Ergebnis', ['ergebnis', 'ergebnis-erstes']],
  ['Profil', ['profil', 'profil-eine', 'uebersicht', 'entwicklung', 'analyse']],
  ['Training', ['training', 'training-start', 'einheit', 'timer', 'uebungen', 'tagebuch']],
  ['Trainer', ['trainer', 'athleten', 'team', 'vergleich', 'heatmap', 'testtag']],
  ['Konto', ['einstellungen']],
]

const argv = process.argv.slice(2)
const opt = {}
const frei = []
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i]
  else frei.push(argv[i])
}
const [vorher, nachher, ausgabe] = frei
if (!ausgabe || !opt['vorher-commit'] || !opt['nachher-commit'] || !/^\d{4}-\d{2}-\d{2}$/.test(opt.datum ?? '')) {
  console.error('Aufruf: node tools/galerie/bauen.mjs <vorher> <nachher> <ausgabe.html> --vorher-commit X --nachher-commit Y --datum YYYY-MM-DD')
  process.exit(2)
}

const lesen = (ordner) => JSON.parse(readFileSync(join(ordner, 'stand.json'), 'utf8')).bilder
const seiten = [{ ordner: vorher, bilder: lesen(vorher) }, { ordner: nachher, bilder: lesen(nachher) }]

// Ansichten beider Läufe zusammenführen; der Titel des Nachher-Laufs gilt.
const titel = new Map()
for (const s of seiten) for (const b of s.bilder) titel.set(b.id, b.titel ?? b.id)
const gruppen = GRUPPEN.map(([name, ids]) => [name, ids.filter((id) => titel.has(id))])
const bekannt = new Set(GRUPPEN.flatMap((g) => g[1]))
gruppen.push(['Weitere', [...titel.keys()].filter((id) => !bekannt.has(id))])

// Alle vorhandenen Dateien: Schlüssel «ansicht|fassung|seite|ganz».
const dateien = []
seiten.forEach((s, seite) => {
  for (const id of titel.keys()) for (const fassung of Object.keys(BREITE)) for (const ganz of [0, 1]) {
    const pfad = join(s.ordner, fassung, `${id}${ganz ? '-ganz' : ''}.png`)
    if (!existsSync(pfad)) continue
    const hash = createHash('sha1').update(readFileSync(pfad)).digest('hex').slice(0, 12)
    dateien.push({ schluessel: `${id}|${fassung}|${seite}|${ganz}`, pfad, ganz, breite: BREITE[fassung], hash })
  }
})
if (!dateien.length) { console.error('Keine Aufnahmen gefunden.'); process.exit(1) }

const cache = new Map()
async function webp(d, ziel) {
  // «>» verkleinert nur; Ganzseitenbilder liegen schon einfach vor und bleiben so.
  const guete = ziel ? ['-define', `webp:target-size=${ziel}`, '-define', 'webp:pass=6'] : ['-quality', '72']
  const { stdout } = await run('convert', [d.pfad, '-resize', `${d.breite}x>`, '-strip', ...guete, '-define', 'webp:method=6', 'webp:-'], { encoding: 'buffer', maxBuffer: 64 * 1024 * 1024 })
  return stdout
}

/** Gleiche Aufnahmen (Hash und Breite) werden nur einmal gewandelt und gespeichert. */
async function wandeln(liste, anteil) {
  const offen = new Map()
  for (const d of liste) {
    const key = `${d.hash}-${d.breite}`
    // Kommt ein Bild als Sichtfenster und als Ganzseite vor, gilt die bessere Stufe.
    const a = anteil[d.ganz]
    if (!offen.has(key) || offen.get(key).a < a) offen.set(key, { d, a })
  }
  const schlange = [...offen]
  const bilder = Object.fromEntries(schlange.map(([key]) => [key, null]))
  let i = 0
  await Promise.all(Array.from({ length: availableParallelism() }, async () => {
    while (i < schlange.length) {
      const [key, { d, a }] = schlange[i++]
      const merk = `${key}-${a}`
      if (!cache.has(merk)) {
        if (!cache.has(`${key}-1`)) cache.set(`${key}-1`, await webp(d))
        if (a < 1) cache.set(merk, await webp(d, Math.round(cache.get(`${key}-1`).length * a)))
      }
      bilder[key] = `data:image/webp;base64,${cache.get(merk).toString('base64')}`
    }
  }))
  return bilder
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const datum = opt.datum.split('-').reverse().join('.')

function seite(daten) {
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>KYDON – Vorher und Nachher</title>
<style>
:root{--grund:#F4F4EF;--flaeche:#fff;--schrift:#202924;--leise:#5b665f;--dunkel:#153D30;--akzent:#176A45;--rand:#dcded5;--aktivschrift:#fff}
@media (prefers-color-scheme:dark){:root{--grund:#101512;--flaeche:#19201c;--schrift:#e9ebe4;--leise:#a0aca4;--dunkel:#cfe5da;--akzent:#4cb98a;--rand:#2c3731;--aktivschrift:#08150f}}
*{box-sizing:border-box}
body{margin:0;background:var(--grund);color:var(--schrift);font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
:focus-visible{outline:3px solid var(--akzent);outline-offset:2px}
header{padding:20px 16px 8px;max-width:1500px;margin:auto}
h1{margin:0;font-size:1.5rem;color:var(--dunkel)}h2{margin:0;font-size:1.2rem;color:var(--dunkel)}
header p,.klein{margin:4px 0 0;color:var(--leise);font-size:.875rem;overflow-wrap:anywhere}
code{background:var(--flaeche);border:1px solid var(--rand);border-radius:8px;padding:0 6px}
.rahmen{display:grid;grid-template-columns:250px minmax(0,1fr);gap:16px;padding:8px 16px 32px;max-width:1500px;margin:auto;align-items:start}
nav,main{background:var(--flaeche);border:1px solid var(--rand);border-radius:20px}
nav{padding:8px;position:sticky;top:8px;max-height:calc(100vh - 16px);overflow:auto}
main{padding:16px}
summary{cursor:pointer;font-weight:600;padding:8px 10px;display:none}
h3{margin:12px 10px 4px;font-size:.75rem;text-transform:uppercase;letter-spacing:.08em;color:var(--leise)}
button{font:inherit;color:inherit;background:none;border:1px solid var(--rand);border-radius:999px;padding:8px 14px;min-height:40px;cursor:pointer}
button:disabled{opacity:.4;cursor:not-allowed}
button[aria-pressed=true],button[aria-current=page]{background:var(--akzent);border-color:var(--akzent);color:var(--aktivschrift)}
nav button{display:block;width:100%;text-align:left;border:0;border-radius:12px}
.leiste{display:flex;flex-wrap:wrap;gap:8px 16px;margin:12px 0}
.wahl{display:flex;flex-wrap:wrap;gap:4px}
.buehne{display:flex;gap:16px;justify-content:center;align-items:flex-start}
figure{margin:0;flex:1;min-width:0;max-width:390px;text-align:center}
.tablet figure{max-width:560px}.desktop figure{max-width:1100px}
figcaption{font-size:.875rem;color:var(--leise);margin-bottom:6px}
.bild{display:block;width:100%;padding:0;border:1px solid var(--rand);border-radius:18px;overflow:hidden;background:var(--grund);min-height:0;position:relative}
.bild img{display:block;width:100%;height:auto}
.bild .oben{position:absolute;inset:0}
.fehlt{border:2px dashed var(--rand);border-radius:18px;padding:48px 16px;color:var(--leise)}
input[type=range]{width:100%;accent-color:var(--akzent);min-height:40px}
.blaettern{display:flex;justify-content:space-between;gap:8px;margin-top:16px}
dialog{padding:0;border:1px solid var(--rand);border-radius:20px;background:var(--flaeche);color:var(--schrift);width:min(96vw,1480px);max-height:94vh}
dialog::backdrop{background:#000b}
.kopf{position:sticky;top:0;background:var(--flaeche);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding:10px 12px;border-bottom:1px solid var(--rand)}
#gross{display:block;margin:12px auto;max-width:calc(100% - 24px);height:auto;border-radius:12px}
#leer{margin:12px}
@media (max-width:800px){.rahmen{grid-template-columns:minmax(0,1fr);padding-inline:8px}nav{position:static;max-height:60vh}summary{display:list-item}main{padding:12px}.buehne{gap:8px}}
</style>
</head>
<body>
<header>
<h1>KYDON – Vorher und Nachher</h1>
<p>Vorher <code>${esc(opt['vorher-commit'])}</code> · Nachher <code>${esc(opt['nachher-commit'])}</code> · Aufgenommen am ${esc(datum)}</p>
<p>Echte Aufnahmen der App mit erfundenen Daten. Pfeiltasten wechseln die Ansicht, Klick auf ein Bild vergrössert.</p>
</header>
<div class="rahmen">
<nav aria-label="Ansichten"><details id="liste" open><summary>Ansichten</summary><div id="ansichten"></div></details></nav>
<main>
<h2 id="titel" aria-live="polite"></h2>
<div class="klein" id="info"></div>
<div class="leiste">
<div class="wahl" role="group" aria-label="Vergleich" data-feld="modus"><button data-w="vorher">Vorher</button><button data-w="nachher">Nachher</button><button data-w="neben">Nebeneinander</button><button data-w="schieber">Schieberegler</button></div>
<div class="wahl" role="group" aria-label="Gerät" data-feld="geraet"><button data-w="phone">Telefon</button><button data-w="tablet">Tablet</button><button data-w="desktop">Desktop</button></div>
<div class="wahl" role="group" aria-label="Fassung" data-feld="thema"><button data-w="hell">Hell</button><button data-w="dunkel">Dunkel</button></div>
</div>
<div class="buehne" id="buehne"></div>
<div class="blaettern"><button id="zurueck">← Vorige Ansicht</button><button id="weiter">Nächste Ansicht →</button></div>
</main>
</div>
<dialog id="dialog" aria-labelledby="dtitel">
<div class="kopf"><strong id="dtitel"></strong><div class="wahl"><button id="d0">Vorher</button><button id="d1">Nachher</button><button id="zu" autofocus>Schliessen (Esc)</button></div></div>
<p class="klein" id="leer"></p><img id="gross" alt="">
</dialog>
<script type="application/json" id="daten">${JSON.stringify(daten).replace(/</g, '\\u003c')}</script>
<script>
const D = JSON.parse(document.getElementById('daten').textContent)
const $ = (id) => document.getElementById(id)
const el = (tag, attr = {}, ...kinder) => { const e = Object.assign(document.createElement(tag), attr); e.append(...kinder); return e }
const ids = D.gruppen.flatMap((g) => g[1])
const NAMEN = ['Vorher', 'Nachher']
const ERLAUBT = { modus: ['vorher', 'nachher', 'neben', 'schieber'], geraet: ['phone', 'tablet', 'desktop'], thema: ['hell', 'dunkel'] }
const z = { ansicht: ids[0], modus: 'neben', geraet: 'phone', thema: 'hell', pos: 50 }
let gross = 0

const fassung = () => z.geraet === 'phone' ? 'phone-' + z.thema : z.geraet
const quelle = (seite, ganz = 0) => D.bilder[D.index[[z.ansicht, fassung(), seite, ganz].join('|')]]

function ausAdresse() {
  const p = new URLSearchParams(location.hash.slice(1))
  if (ids.includes(p.get('ansicht'))) z.ansicht = p.get('ansicht')
  for (const [k, werte] of Object.entries(ERLAUBT)) if (werte.includes(p.get(k))) z[k] = p.get(k)
  const pos = Number(p.get('pos') ?? z.pos)
  if (pos >= 0 && pos <= 100) z.pos = pos
  if (z.geraet !== 'phone') z.thema = 'hell'
}
const inAdresse = () => history.replaceState(null, '', '#' + new URLSearchParams(z))

function bild(seite) {
  const src = quelle(seite)
  if (!src) return el('div', { className: 'fehlt' }, NAMEN[seite] + ': keine Aufnahme für diese Ansicht und Fassung.')
  const b = el('button', { className: 'bild', type: 'button', onclick: () => oeffnen(seite) }, el('img', { src, alt: NAMEN[seite] + ': ' + D.titel[z.ansicht] }))
  b.setAttribute('aria-label', NAMEN[seite] + ' vergrössern')
  return b
}
const figur = (text, ...inhalt) => el('figure', {}, el('figcaption', {}, text), ...inhalt)

function schieber() {
  const a = quelle(0), b = quelle(1)
  if (!a || !b) return [figur('Kein Vergleich möglich: Eine Seite des Paares fehlt.', bild(0)), figur('', bild(1))]
  const oben = el('img', { src: a, alt: '', className: 'oben' })
  const rahmen = el('button', { className: 'bild', type: 'button' }, el('img', { src: b, alt: 'Vergleich: ' + D.titel[z.ansicht] }), oben)
  rahmen.setAttribute('aria-label', 'Vergrössern')
  rahmen.onclick = () => oeffnen(1)
  const regler = el('input', { type: 'range', min: 0, max: 100, value: z.pos })
  regler.setAttribute('aria-label', 'Trennlinie zwischen Vorher (links) und Nachher (rechts)')
  const setzen = () => { oben.style.clipPath = 'inset(0 ' + (100 - z.pos) + '% 0 0)' }
  regler.oninput = () => { z.pos = Number(regler.value); setzen(); inAdresse() }
  setzen()
  return [figur('Links Vorher · rechts Nachher', rahmen, regler)]
}

function zeigen() {
  inAdresse()
  $('titel').textContent = D.titel[z.ansicht]
  const fehlt = [0, 1].filter((s) => !quelle(s)).map((s) => NAMEN[s])
  $('info').textContent = (ids.indexOf(z.ansicht) + 1) + ' von ' + ids.length + (fehlt.length ? ' · Es fehlt: ' + fehlt.join(' und ') : '') + (z.geraet !== 'phone' ? ' · Dunkel wurde nur am Telefon aufgenommen' : '')
  for (const gruppe of document.querySelectorAll('[data-feld]')) for (const k of gruppe.children) {
    k.setAttribute('aria-pressed', String(z[gruppe.dataset.feld] === k.dataset.w))
    if (gruppe.dataset.feld === 'thema') k.disabled = k.dataset.w === 'dunkel' && z.geraet !== 'phone'
  }
  for (const k of document.querySelectorAll('nav button')) {
    if (k.dataset.id === z.ansicht) k.setAttribute('aria-current', 'page')
    else k.removeAttribute('aria-current')
  }
  const inhalt = z.modus === 'schieber' ? schieber()
    : (z.modus === 'neben' ? [0, 1] : [z.modus === 'vorher' ? 0 : 1]).map((s) => figur(NAMEN[s], bild(s)))
  $('buehne').className = 'buehne ' + z.geraet
  $('buehne').replaceChildren(...inhalt)
}

function oeffnen(seite) {
  gross = seite
  const src = quelle(seite, 1) || quelle(seite)
  $('dtitel').textContent = D.titel[z.ansicht] + ' – ' + NAMEN[seite] + (quelle(seite, 1) ? ' (ganze Seite)' : '')
  $('leer').textContent = src ? '' : 'Keine Aufnahme auf dieser Seite.'
  $('gross').hidden = !src
  if (src) { $('gross').src = src; $('gross').alt = $('dtitel').textContent }
  // Ganzseitenbilder liegen in einfacher Auflösung vor; breiter als die Aufnahme wird nichts gezogen.
  $('gross').style.width = z.geraet === 'phone' ? '390px' : z.geraet === 'tablet' ? '820px' : '1440px'
  for (const s of [0, 1]) $('d' + s).setAttribute('aria-pressed', String(s === seite))
  if (!$('dialog').open) $('dialog').showModal()
  $('dialog').scrollTop = 0
}

function blaettern(n) {
  z.ansicht = ids[(ids.indexOf(z.ansicht) + n + ids.length) % ids.length]
  zeigen()
  if ($('dialog').open) oeffnen(gross)
}

for (const [name, liste] of D.gruppen) {
  if (!liste.length) continue
  $('ansichten').append(el('h3', {}, name))
  for (const id of liste) {
    const k = el('button', { type: 'button', onclick: () => { z.ansicht = id; if (schmal.matches) $('liste').open = false; zeigen() } }, D.titel[id])
    k.dataset.id = id
    $('ansichten').append(k)
  }
}
const schmal = matchMedia('(max-width:800px)')
const liste = () => { $('liste').open = !schmal.matches }
schmal.addEventListener('change', liste)
liste()
for (const gruppe of document.querySelectorAll('[data-feld]')) for (const k of gruppe.children) k.onclick = () => {
  z[gruppe.dataset.feld] = k.dataset.w
  if (z.geraet !== 'phone') z.thema = 'hell'
  zeigen()
}
$('zurueck').onclick = () => blaettern(-1)
$('weiter').onclick = () => blaettern(1)
$('zu').onclick = () => $('dialog').close()
for (const s of [0, 1]) $('d' + s).onclick = () => oeffnen(s)
addEventListener('keydown', (e) => {
  // Der Schieberegler behält seine eigenen Pfeiltasten.
  if (e.altKey || e.ctrlKey || e.metaKey || e.target.tagName === 'INPUT') return
  if (e.key === 'ArrowLeft') { e.preventDefault(); blaettern(-1) }
  if (e.key === 'ArrowRight') { e.preventDefault(); blaettern(1) }
})
addEventListener('hashchange', () => { ausAdresse(); zeigen() })
ausAdresse()
zeigen()
</script>
</body>
</html>
`
}

// Stufen: [Anteil Sichtfenster, Anteil Ganzseite, Fassungen mit Ganzseite, Beschreibung].
const ALLE = Object.keys(BREITE)
const TELEFON = ['phone-hell', 'phone-dunkel']
const stufen = [
  [1, 1, ALLE, 'Qualität 72'],
  [1, 0.7, ALLE, 'Ganzseiten auf 70 %'],
  [1, 0.5, ALLE, 'Ganzseiten auf 50 %'],
  [0.8, 0.45, ALLE, 'Bilder auf 80 %, Ganzseiten auf 45 %'],
  [1, 0.6, TELEFON, 'Ganzseiten nur Telefon, auf 60 %'],
  [0.8, 0.45, TELEFON, 'Bilder auf 80 %, Ganzseiten nur Telefon'],
  [1, 0, [], 'ohne Ganzseitenbilder'],
  [0.8, 0, [], 'Bilder auf 80 %, ohne Ganzseitenbilder'],
  [0.65, 0, [], 'Bilder auf 65 %, ohne Ganzseitenbilder'],
  [0.5, 0, [], 'Bilder auf 50 %, ohne Ganzseitenbilder'],
]
let ergebnis
for (const [sicht, ganz, fassungen, stufe] of stufen) {
  const liste = dateien.filter((d) => !d.ganz || fassungen.includes(d.schluessel.split('|')[1]))
  const bilder = await wandeln(liste, [sicht, ganz])
  const nummer = new Map(Object.keys(bilder).map((k, i) => [k, i]))
  const html = seite({
    gruppen, titel: Object.fromEntries(titel),
    bilder: Object.values(bilder),
    index: Object.fromEntries(liste.map((d) => [d.schluessel, nummer.get(`${d.hash}-${d.breite}`)])),
  })
  const bytes = Buffer.byteLength(html)
  console.log(`${stufe}: ${(bytes / 1e6).toFixed(2)} MB`)
  if (bytes < GRENZE) { ergebnis = { html, bytes, stufe, anzahl: nummer.size }; break }
}
if (!ergebnis) { console.error('Auch die kleinste Stufe passt nicht unter 14 MB.'); process.exit(1) }
mkdirSync(dirname(ausgabe), { recursive: true })
writeFileSync(ausgabe, ergebnis.html)
console.log(`${ausgabe}: ${(ergebnis.bytes / 1e6).toFixed(2)} MB, ${titel.size} Ansichten, ${ergebnis.anzahl} Bilder, Stufe «${ergebnis.stufe}»`)
