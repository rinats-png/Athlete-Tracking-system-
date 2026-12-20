// Internes R13-Dashboard (R13.16), KYDON-R13-DASHBOARD-INTERN. Ohne Bibliotheken, liest nur /api/berichte.
//
// Berichtsarten (Feld "art"), tolerant gelesen:
//   uebersicht         { datensaetze, personen, videos, verarbeitet, wiederholungen_real }
//   verwechslungsmatrix{ titel, quelle: real|synthetisch, klassen: [..], zeilen: [[..]] }  Zeilen = tatsächlich, Spalten = erkannt
//                      optional spalten: [..] (Regeln), wenn Spalten ≠ Zeilen (reale Matrix R13-M: ausgeführte Übung × Regel)
//   verwechslungsuebungen{ titel, kennzeichnung, grundlage, hinweis, zeilen: [{ uebung, name, personen, videos, reifegrad, ... }], trizeps }
//                      R13-M-Übersicht je Übung mit Reifegrad A–E (Wilson-Intervalle, nur Videoebene ohne Wiederholungsmarken)
//   verfahrensvergleich{ metriken: [..], eintraege: [{ verfahren: '2D'|'3D'|'adaptiv'|…, uebung, <metrik>: wert, n }] }
//   alt-neu            { eintraege: [{ uebung, metrik, alt, neu, n }] }
//   winkelverlauf      { video, gelenk, t_ms: [], kydon: [], referenz: [], referenz_herkunft }
//   pixel-messung      R13.22-P: { titel, kennzeichnung, ziele: [{ text, wert, einheit, status, grund }], abschnitte: { name: { status } } }
//                      (scripts/pixel/pixel-messung.sh; Ziele «erreicht / nicht erreicht / nicht gemessen»)
//   videos             { eintraege: [{ video, datensatz, person, uebung, perspektive, gruppe, wdh_referenz, wdh_kydon, status }] }
//   mehrfach, kennzahlen, kennzeichnung und Verfahrensvergleiche mit Kennzeichnung: Reiter «Vergleich aller Verfahren»,
//   siehe vergleich.js (R13.20-D).
// Personen erscheinen nur pseudonymisiert (wie im Bericht geliefert); das Dashboard lädt keine Videos hoch.

'use strict'

const $ = (s) => document.querySelector(s)
const el = (tag, attrs = {}, ...kinder) => {
  const n = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined) n.setAttribute(k, v)
  for (const k of kinder) n.append(k)
  return n
}
const SVG = 'http://www.w3.org/2000/svg'
const sv = (tag, attrs = {}) => {
  const n = document.createElementNS(SVG, tag)
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v)
  return n
}
const zahl = (v, st = 2) => (typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(st)) : v ?? '–')

const tip = $('#tooltip')
function hover(knoten, text) {
  knoten.addEventListener('mousemove', (e) => {
    tip.textContent = text
    tip.style.display = 'block'
    tip.style.left = Math.min(e.clientX + 12, innerWidth - tip.offsetWidth - 8) + 'px'
    tip.style.top = e.clientY + 12 + 'px'
  })
  knoten.addEventListener('mouseleave', () => (tip.style.display = 'none'))
}

function karte(titel, unter, ...inhalt) {
  const s = el('section', {}, el('h2', {}, titel))
  if (unter) s.append(el('p', { class: 'unter' }, unter))
  s.append(...inhalt)
  $('#inhalt').append(s)
  return s
}

function tabelle(kopf, zeilen) {
  const t = el('table')
  t.append(el('thead', {}, el('tr', {}, ...kopf.map((k) => el('th', {}, k)))))
  const b = el('tbody')
  for (const z of zeilen) b.append(el('tr', {}, ...z.map((w) => el('td', {}, zahl(w)))))
  t.append(b)
  return el('div', { class: 'scroll' }, t)
}

function alsTabelle(kopf, zeilen) {
  const d = el('details', {}, el('summary', {}, 'Tabelle'))
  d.append(tabelle(kopf, zeilen))
  return d
}

function herunterladen(name, text, typ) {
  const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: typ })), download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

// ---------------------------------------------------------------- Ansichten

function uebersicht(d, quelle) {
  const k = el('div', { class: 'kacheln' })
  for (const [schluessel, name] of [['datensaetze', 'Datensätze'], ['personen', 'Personen'], ['videos', 'Videos verfügbar'], ['verarbeitet', 'Videos verarbeitet'], ['wiederholungen_real', 'reale Wiederholungen']])
    k.append(el('div', { class: 'kachel' }, el('b', {}, zahl(d[schluessel])), el('span', {}, name)))
  karte('Übersicht', quelle, k)
}

function matrix(d, quelle) {
  const kl = d.klassen || []
  const sp = d.spalten || kl
  const z = d.zeilen || []
  const max = Math.max(1, ...z.flat())
  const zelle = 34, links = 110, oben = 90
  const bw = links + sp.length * zelle + 60, bh = oben + kl.length * zelle + 4
  const svg = sv('svg', { viewBox: `0 0 ${bw} ${bh}`, width: bw, style: 'max-width:100%;height:auto', role: 'img', 'aria-label': d.titel || 'Verwechslungsmatrix' })
  kl.forEach((name, i) => {
    const tx = sv('text', { x: links - 6, y: oben + i * zelle + zelle / 2 + 4, 'text-anchor': 'end' }); tx.textContent = name; svg.append(tx)
  })
  sp.forEach((name, i) => {
    const ty = sv('text', { x: links + i * zelle + zelle / 2, y: oben - 6, transform: `rotate(-45 ${links + i * zelle + zelle / 2} ${oben - 6})` }); ty.textContent = name; svg.append(ty)
  })
  z.forEach((zeile, i) => zeile.forEach((w, j) => {
    const g = sv('g', { class: 'zelle' })
    // sequentiell: eine Farbe, Deckkraft nach Anteil am Maximum
    g.append(sv('rect', { x: links + j * zelle + 1, y: oben + i * zelle + 1, width: zelle - 2, height: zelle - 2, rx: 3, fill: 'var(--seq-hoch)', 'fill-opacity': w ? 0.12 + 0.88 * (w / max) : 0.04 }))
    if (w) { const t = sv('text', { x: links + j * zelle + zelle / 2, y: oben + i * zelle + zelle / 2 + 4, 'text-anchor': 'middle' }); t.textContent = w; if (w / max > 0.55) t.setAttribute('style', 'fill:var(--surface-1)'); g.append(t) }
    hover(g, `tatsächlich ${kl[i]} → erkannt ${sp[j]}: ${w}`)
    svg.append(g)
  }))
  karte(d.titel || 'Verwechslungsmatrix', `${quelle} · Zeilen: tatsächliche Bewegung, Spalten: erkannt · Quelle der Referenz: ${d.quelle || 'nicht angegeben'}`,
    svg, alsTabelle(['tatsächlich \\ erkannt', ...sp], z.map((r, i) => [kl[i], ...r])))
}

function balken(eintraege, gruppe, serie, wert, titel, quelle, serienNamen) {
  const gruppen = [...new Set(eintraege.map((e) => e[gruppe]))]
  const serien = serienNamen || [...new Set(eintraege.map((e) => e[serie]))]
  const farben = ['var(--series-1)', 'var(--series-2)', '#00b894', '#f2a600']
  const breite = 460, hoehe = 200, links = 36, unten = 40
  const svg = sv('svg', { viewBox: `0 0 ${breite} ${hoehe + unten}`, width: '100%', role: 'img', 'aria-label': titel })
  for (const t of [0, 0.5, 1]) {
    const y = hoehe - t * (hoehe - 10)
    svg.append(sv('line', { x1: links, x2: breite, y1: y, y2: y, stroke: 'var(--linie)' }))
    const l = sv('text', { x: links - 4, y: y + 4, 'text-anchor': 'end' }); l.textContent = t; svg.append(l)
  }
  const gb = (breite - links) / Math.max(1, gruppen.length)
  const bb = Math.min(22, (gb - 12) / serien.length - 2)
  // zu viele Gruppen × Verfahren für lesbare Balken: nur die Tabelle (darunter) zeigt die Zahlen
  if (!(bb >= 2)) return [el('p', { class: 'unter' }, `${gruppen.length} Gruppen × ${serien.length} Verfahren – zu viele für ein Balkendiagramm; Zahlen in der Tabelle.`)]
  gruppen.forEach((g, gi) => {
    serien.forEach((s, si) => {
      const e = eintraege.find((x) => x[gruppe] === g && x[serie] === s)
      const v = e ? Number(e[wert]) : NaN
      if (!Number.isFinite(v)) return
      const h = Math.max(1, v * (hoehe - 10))
      const x = links + gi * gb + 6 + si * (bb + 2)
      const r = sv('rect', { x, y: hoehe - h, width: bb, height: h, rx: 2, fill: farben[si % farben.length] })
      hover(r, `${g} · ${s}: ${zahl(v, 3)}${e.n ? ` (n = ${e.n})` : ''}`)
      svg.append(r)
    })
    const l = sv('text', { x: links + gi * gb + gb / 2, y: hoehe + 16, 'text-anchor': 'middle' }); l.textContent = g; svg.append(l)
  })
  const leg = el('div', { class: 'legende' }, ...serien.map((s, i) => el('span', {}, el('i', { style: `background:${farben[i % farben.length]};height:8px` }), s)))
  return [leg, svg]
}

function verfahren(d, quelle) {
  const metriken = d.metriken || ['f1']
  const sel = el('select', { 'aria-label': 'Kennzahl' }, ...metriken.map((m) => el('option', { value: m }, m)))
  const ziel = el('div')
  const zeichne = () => { ziel.replaceChildren(...balken(d.eintraege || [], 'uebung', 'verfahren', sel.value, 'Verfahrensvergleich', quelle)) }
  sel.addEventListener('change', zeichne)
  karte('2D / räumlich / adaptiv', `${quelle} · je Übung, Kennzahl wählbar`, el('div', { class: 'filter' }, sel), ziel,
    alsTabelle(['Übung', 'Verfahren', ...metriken, 'n'], (d.eintraege || []).map((e) => [e.uebung, e.verfahren, ...metriken.map((m) => e[m]), e.n])))
  zeichne()
}

function altNeu(d, quelle) {
  const e = (d.eintraege || []).flatMap((x) => [{ ...x, stand: 'alt', wert: x.alt }, { ...x, stand: 'neu', wert: x.neu }])
  karte('Alter gegen neuen Algorithmus', `${quelle} · ${[...new Set((d.eintraege || []).map((x) => x.metrik))].join(', ')}`,
    ...balken(e, 'uebung', 'stand', 'wert', 'alt/neu', quelle, ['alt', 'neu']),
    alsTabelle(['Übung', 'Kennzahl', 'alt', 'neu', 'n'], (d.eintraege || []).map((x) => [x.uebung, x.metrik, x.alt, x.neu, x.n])))
}

function winkel(d, quelle) {
  const t = d.t_ms || [], a = d.kydon || [], r = d.referenz || []
  const werte = [...a, ...r].filter(Number.isFinite)
  const lo = Math.min(...werte), hi = Math.max(...werte)
  const breite = 460, hoehe = 200, links = 36
  const x = (i) => links + (i / Math.max(1, t.length - 1)) * (breite - links - 4)
  const y = (v) => hoehe - 6 - ((v - lo) / Math.max(1e-9, hi - lo)) * (hoehe - 16)
  const pfad = (arr) => arr.map((v, i) => (Number.isFinite(v) ? `${i && Number.isFinite(arr[i - 1]) ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}` : '')).join('')
  const svg = sv('svg', { viewBox: `0 0 ${breite} ${hoehe + 20}`, width: '100%', role: 'img', 'aria-label': `Winkelverlauf ${d.gelenk}` })
  for (const v of [lo, (lo + hi) / 2, hi]) { svg.append(sv('line', { x1: links, x2: breite, y1: y(v), y2: y(v), stroke: 'var(--linie)' })); const l = sv('text', { x: links - 4, y: y(v) + 4, 'text-anchor': 'end' }); l.textContent = Math.round(v); svg.append(l) }
  svg.append(sv('path', { d: pfad(r), fill: 'none', stroke: 'var(--series-2)', 'stroke-width': 2 }))
  svg.append(sv('path', { d: pfad(a), fill: 'none', stroke: 'var(--series-1)', 'stroke-width': 2 }))
  const kreuz = sv('line', { y1: 0, y2: hoehe, stroke: 'var(--text-secondary)', 'stroke-dasharray': '3 3', visibility: 'hidden' })
  svg.append(kreuz)
  const flaeche = sv('rect', { x: links, y: 0, width: breite - links, height: hoehe, fill: 'transparent' })
  flaeche.addEventListener('mousemove', (e) => {
    const box = svg.getBoundingClientRect()
    const px = ((e.clientX - box.left) / box.width) * breite
    const i = Math.max(0, Math.min(t.length - 1, Math.round(((px - links) / (breite - links - 4)) * (t.length - 1))))
    kreuz.setAttribute('x1', x(i)); kreuz.setAttribute('x2', x(i)); kreuz.setAttribute('visibility', 'visible')
    tip.textContent = `t = ${zahl(t[i] / 1000, 2)} s · KYDON ${zahl(a[i], 1)}° · Referenz ${zahl(r[i], 1)}°`
    tip.style.display = 'block'; tip.style.left = e.clientX + 12 + 'px'; tip.style.top = e.clientY + 12 + 'px'
  })
  flaeche.addEventListener('mouseleave', () => { kreuz.setAttribute('visibility', 'hidden'); tip.style.display = 'none' })
  svg.append(flaeche)
  const leg = el('div', { class: 'legende' }, el('span', {}, el('i', { style: 'background:var(--series-1)' }), 'KYDON'), el('span', {}, el('i', { style: 'background:var(--series-2)' }), `Referenz (${d.referenz_herkunft || 'Herkunft nicht angegeben'})`))
  karte(`Winkelverlauf ${d.gelenk || ''}`, `${quelle} · ${d.video || ''}`, leg, svg,
    alsTabelle(['t (ms)', 'KYDON (°)', 'Referenz (°)'], t.map((v, i) => [v, a[i], r[i]])))
}

function videos(d, quelle) {
  const alle = d.eintraege || []
  const felder = ['datensatz', 'uebung', 'perspektive', 'gruppe', 'status']
  const filter = el('div', { class: 'filter' })
  const auswahl = {}
  for (const f of felder) {
    const s = el('select', { 'aria-label': f }, el('option', { value: '' }, `${f}: alle`), ...[...new Set(alle.map((e) => e[f]).filter(Boolean))].map((v) => el('option', { value: v }, v)))
    s.addEventListener('change', zeichne)
    auswahl[f] = s
    filter.append(s)
  }
  const nurFehler = el('select', { 'aria-label': 'Zählung' }, el('option', { value: '' }, 'Zählung: alle'), el('option', { value: 'fehler' }, 'nur Fehlzählungen'))
  nurFehler.addEventListener('change', zeichne)
  const csv = el('button', { type: 'button' }, 'CSV')
  const json = el('button', { type: 'button' }, 'JSON')
  filter.append(nurFehler, csv, json)
  const ziel = el('div')
  let sicht = alle
  function zeichne() {
    sicht = alle.filter((e) => felder.every((f) => !auswahl[f].value || e[f] === auswahl[f].value) && (!nurFehler.value || (e.wdh_kydon != null && e.wdh_referenz != null && e.wdh_kydon !== e.wdh_referenz)))
    ziel.replaceChildren(el('p', { class: 'unter' }, `${sicht.length} von ${alle.length} Videos`),
      tabelle(['Video', 'Datensatz', 'Person', 'Übung', 'Perspektive', 'Gruppe', 'Wdh. Referenz', 'Wdh. KYDON', 'Status'],
        sicht.map((e) => [e.video, e.datensatz, e.person, e.uebung, e.perspektive, e.gruppe, e.wdh_referenz, e.wdh_kydon, e.status])))
  }
  csv.addEventListener('click', () => {
    const kopf = ['video', 'datensatz', 'person', 'uebung', 'perspektive', 'gruppe', 'wdh_referenz', 'wdh_kydon', 'status']
    const q = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`
    herunterladen('r13-videos.csv', [kopf.join(','), ...sicht.map((e) => kopf.map((k) => q(e[k])).join(','))].join('\n'), 'text/csv')
  })
  json.addEventListener('click', () => herunterladen('r13-videos.json', JSON.stringify(sicht, null, 1), 'application/json'))
  karte('Einzelaufnahmen', `${quelle} · Filter, Fehlzählungen, Export. Einzelvideo mit Skelett: FiftyOne (siehe docs/r13/fiftyone.md)`, filter, ziel)
  zeichne()
}

// R13.22-P: Pixel-Messung. Ziele wörtlich wie im Bericht (nichts wird hier neu bewertet).
function pixelMessung(d, quelle) {
  karte(d.titel || 'Pixel-Messung', `${quelle} · ${d.kennzeichnung || ''}${d.hinweis ? ' · ' + d.hinweis : ''}`,
    tabelle(['Ziel', 'Wert', 'Status', 'Begründung'], (d.ziele || []).map((z) => [z.text, typeof z.wert === 'number' ? `${zahl(z.wert)} ${z.einheit || ''}` : '–', z.status, z.grund])),
    alsTabelle(['Abschnitt', 'Stand', 'Anmerkung'], Object.entries(d.abschnitte || {}).map(([n, a]) => [n, a.status, a.anmerkung])))
}

// R13-M (Aufträge B und C): Übersicht je Übung mit Reifegrad A–E. Ohne Wiederholungsmarken steht bei
// Präzision, Recall, F1 und Satztrefferquote «nicht bestimmbar»; angegeben wird nur die Videoebene.
const wilsonText = (w) => (w && w.anteil != null ? `${(w.anteil * 100).toFixed(0)} % (${(w.untergrenze * 100).toFixed(0)}–${(w.obergrenze * 100).toFixed(0)} %, ${w.k}/${w.n})` : '–')
const STUFE_TEXT = { A: 'A · automatisch gezählt', B: 'B · mit Bestätigung', C: 'C · nur Vorschlag', D: 'D · nur manuell', E: 'E · nicht ausreichend untersucht' }
function uebungen(d, quelle) {
  const kz = el('p', { class: 'unter' }, `${d.kennzeichnung || ''} · ${d.grundlage || ''}`)
  const hinweis = el('p', { class: 'hinweis' }, d.hinweis || '')
  const zeilen = (d.zeilen || []).map((z) => [
    `${z.name} (${z.uebung})`,
    z.personen,
    z.videos,
    `${z.qualitaet?.good ?? 0} / ${z.qualitaet?.bad ?? 0}`,
    z.wiederholungenReferenz,
    wilsonText(z.videoEigenZaehlt),
    z.eigeneRegeln?.length ? z.eigeneRegeln.join(', ') : 'keine KYDON-Regel',
    wilsonText(z.videoFremdZaehlt),
    (z.topVerwechslungen || []).map((t) => `${t.regel} (${t.videos} V.)`).join(', ') || '–',
    Object.entries(z.fehlerursachenUebersehen || {}).map(([k, v]) => `${k} ${v}`).join(', ') || '–',
    `${STUFE_TEXT[z.reifegrad] || z.reifegrad}: ${(z.reifegradBegruendung || []).join('; ')}`,
  ])
  const t = tabelle(['Übung', 'Personen', 'Videos', 'gut / schlecht', 'Wdh. Referenz', 'eigene Zählung je Video (Wilson)', 'eigene Regel', 'fremde Zählung je Video (Wilson)', 'häufigste Verwechslungen', 'Fehlerarten übersehen', 'Reifegrad und Begründung'], zeilen)
  karte(d.titel || 'Übungen', `${quelle}`, kz, hinweis, t)
  if (d.trizeps) {
    const tz = d.trizeps
    const je = (tz.je || []).map((v) => [v.nr, v.gruppe, v.qualitaet, v.ansichtLabel, v.ansichtSchaetzung, zahl(v.anteilUnklar), v.regeln.map((r) => `${r.regel} ${r.wiederholungen}`).join(', ') || '–'])
    karte('Trizepsstrecken: Fehlzählungen', `${d.kennzeichnung || ''} · Negativkontrolle, keine KYDON-Regel`,
      tabelle(['Videos', 'mit fremder Zählung', 'Wilson'], [[tz.videos, tz.fehlzaehlungVideos, wilsonText(tz.wilson)]]),
      tabelle(['Merkmal', 'Wert'], [['Ø Anteil «Ansicht unklar», mit Fehlzählung', tz.mittlererAnteilUnklar?.mitFehlzaehlung], ['Ø Anteil «Ansicht unklar», ohne Fehlzählung', tz.mittlererAnteilUnklar?.ohneFehlzaehlung]]),
      el('details', {}, el('summary', {}, 'Videos (anonym nummeriert)'), tabelle(['Nr.', 'Gruppe', 'Qualität', 'Ansicht (Label)', 'Ansicht (Schätzung)', 'Anteil unklar', 'gezählte Regeln (Wdh.)'], je)))
  }
}

const ANSICHTEN = { uebersicht, verwechslungsmatrix: matrix, verwechslungsuebungen: uebungen, verfahrensvergleich: verfahren, 'alt-neu': altNeu, winkelverlauf: winkel, videos, 'pixel-messung': pixelMessung }
const REIHENFOLGE = Object.keys(ANSICHTEN)

// Reiter (R13.20-D): «Vergleich aller Verfahren» (vergleich.js) und «Einzelberichte» (Ansichten oben)
function reiter() {
  const tabs = [...document.querySelectorAll('[role="tab"]')]
  const waehle = (t) => {
    for (const x of tabs) {
      const an = x === t
      x.setAttribute('aria-selected', String(an))
      x.tabIndex = an ? 0 : -1
      document.getElementById(x.getAttribute('aria-controls')).hidden = !an
    }
    t.focus()
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => waehle(t))
    t.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') waehle(tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length])
    })
  })
  const thema = $('#thema')
  try { thema.value = localStorage.getItem('r13-thema') || '' } catch { /* ohne Speicher */ }
  const setze = () => {
    if (thema.value) document.documentElement.dataset.theme = thema.value
    else delete document.documentElement.dataset.theme
    try { localStorage.setItem('r13-thema', thema.value) } catch { /* ohne Speicher */ }
  }
  thema.addEventListener('change', setze)
  setze()
}
reiter()

fetch('/api/berichte').then((r) => r.json()).then(({ ordner, berichte }) => {
  const beispiel = berichte.some((b) => b.beispiel)
  $('#beispielhinweis').hidden = !beispiel
  $('#quelle').textContent = beispiel ? 'Beispieldaten (synthetisch)' : `${berichte.length} Berichte aus ${ordner.join(', ')}`
  if (window.R13Vergleich) window.R13Vergleich.zeichne(berichte, $('#vergleich'))
  berichte.sort((a, b) => REIHENFOLGE.indexOf(a.daten.art) - REIHENFOLGE.indexOf(b.daten.art))
  for (const b of berichte) {
    const f = ANSICHTEN[b.daten.art]
    if (f) f(b.daten, `${b.beispiel ? 'BEISPIEL · ' : ''}${b.datei}`)
  }
}).catch((e) => { $('#quelle').textContent = `Berichte nicht lesbar: ${e.message}`; console.error(e) })
