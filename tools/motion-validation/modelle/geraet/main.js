// Modellmessung am Gerät (R13.20-H, Ergänzung R13.21 P1) — NUR Prüfstand, nie im Produktionsbau.
//
// Misst je Modell und Rechenweg (GPU/WebGL oder CPU/WASM): Ladezeit, Zeit je Erkennung (Median, p95),
// erreichte Bildrate, Anteil Bilder mit Person, Speicherverlauf (Chrome: performance.memory) und die
// Verschiebung der Zeiten vom ersten zum letzten Zehntel (Hinweis auf Drosselung durch Wärme).
// Bilder verlassen das Gerät nicht; an den Prüfstand geht nur das Messergebnis (POST /__ergebnis).
//
// Ausgeführt werden nur Modelle mit zulässiger Nutzung, deren Laufzeit schon im Projekt liegt
// (MediaPipe Tasks). MoveNet (TF.js) und RTMPose (ONNX Runtime Web) sind als Adapter VORBEREITET,
// brauchen aber neue Pakete — die gibt es erst nach Freigabe (CLAUDE.md: keine neuen Bibliotheken
// ohne Rückfrage). Die Umrechnung jeder Modellausgabe in App-Punkte läuft über ../schnittstelle.mjs.

import { adapter, appBild } from '../schnittstelle.mjs'

/** Laufzeiten der Seite. `bereit: false` = vorbereitet, aber nicht ausführbar (Grund in `fehlt`). */
const LAEUFE = [
  { id: 'mediapipe-lite', weg: 'tasks-vision', datei: '/models/pose_landmarker_lite.task', bereit: true },
  { id: 'mediapipe-full', weg: 'tasks-vision', datei: '/models/pose_landmarker_full.task', bereit: true },
  { id: 'mediapipe-heavy', weg: 'tasks-vision', datei: '/models/pose_landmarker_heavy.task', bereit: true, hinweis: '30,7 MB, nur Prüfstand' },
  { id: 'movenet-lightning', weg: 'tfjs', bereit: false, fehlt: '@tensorflow/tfjs, @tensorflow-models/pose-detection (Freigabe nötig)' },
  { id: 'movenet-thunder', weg: 'tfjs', bereit: false, fehlt: '@tensorflow/tfjs, @tensorflow-models/pose-detection (Freigabe nötig)' },
  { id: 'rtmpose-t-halpe26', weg: 'ort-web', bereit: false, fehlt: 'onnxruntime-web + Personendetektor (Freigabe nötig; Gewichte Rechte ungeklärt, K2)' },
]

const $ = (s) => document.querySelector(s)
const params = new URLSearchParams(location.search)

// ------------------------------------------------------------------ Oberfläche

const kasten = $('#modelle')
for (const l of LAEUFE) {
  const lab = document.createElement('label')
  const cb = document.createElement('input')
  cb.type = 'checkbox'
  cb.value = l.id
  cb.disabled = !l.bereit
  cb.checked = l.bereit && (params.get('modelle') ?? 'mediapipe-lite,mediapipe-full').split(',').includes(l.id)
  lab.append(cb, ` ${l.id}${l.bereit ? '' : ' (vorbereitet: ' + l.fehlt + ')'}${l.hinweis ? ' – ' + l.hinweis : ''}`)
  kasten.append(lab, document.createElement('br'))
}
for (const k of ['delegate', 'quelle', 'bilder', 'ziel']) if (params.has(k)) $('#' + k).value = params.get(k)

// ------------------------------------------------------------------ Quellen

async function kamera() {
  const v = $('#video')
  const strom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
  v.srcObject = strom
  await v.play()
  return { element: v, beschreibung: `Kamera ${v.videoWidth}×${v.videoHeight}`, stopp: () => strom.getTracks().forEach((t) => t.stop()), weiter: () => {} }
}

/** Künstliche Strichfigur (Hüftbeuge, 2 s je Zyklus). Hinweis: findet das Modell keine Person, entfällt
 * die Punktstufe und die Zeiten fallen zu niedrig aus — für echte Zahlen die Kamera nehmen. */
function figur() {
  const c = $('#figur')
  const g = c.getContext('2d')
  const zeichne = (ms) => {
    const w = (Math.sin((ms / 2000) * 2 * Math.PI) + 1) / 2 // 0 aufrecht … 1 gebeugt
    g.fillStyle = '#ddd'
    g.fillRect(0, 0, c.width, c.height)
    g.strokeStyle = '#222'
    g.lineWidth = 10
    g.lineCap = 'round'
    const huefte = [160, 140]
    const a = (-Math.PI / 2) + w * 1.2
    const schulter = [huefte[0] + Math.cos(a) * 70, huefte[1] + Math.sin(a) * 70]
    const knie = [165 - w * 8, 185]
    const fuss = [160, 228]
    const hand = [schulter[0] + 4, schulter[1] + 60]
    const linie = (...p) => { g.beginPath(); g.moveTo(...p[0]); for (const q of p.slice(1)) g.lineTo(...q); g.stroke() }
    linie(fuss, knie, huefte, schulter, hand)
    g.beginPath()
    g.arc(schulter[0] + Math.cos(a) * 22, schulter[1] + Math.sin(a) * 22, 16, 0, 2 * Math.PI)
    g.fillStyle = '#222'
    g.fill()
  }
  zeichne(0)
  return { element: c, beschreibung: `künstliche Figur ${c.width}×${c.height}`, stopp: () => {}, weiter: zeichne }
}

// ------------------------------------------------------------------ Laufzeit MediaPipe Tasks

async function ladeTasks(lauf, delegate) {
  const t0 = performance.now()
  const antwort = await fetch(lauf.datei, { cache: 'no-store' })
  if (!antwort.ok) throw new Error(`${lauf.datei}: ${antwort.status}`)
  const puffer = new Uint8Array(await antwort.arrayBuffer())
  const tLaden = performance.now()
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision')
  const fileset = await FilesetResolver.forVisionTasks('/mediapipe')
  const lm = await PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetBuffer: puffer, delegate },
    runningMode: 'VIDEO',
    numPoses: 1,
  })
  const tFertig = performance.now()
  return {
    mb: puffer.byteLength / 1e6,
    ladeMs: tFertig - t0,
    netzMs: tLaden - t0,
    erkenne: (quelle, ms) => lm.detectForVideo(quelle, ms).landmarks?.[0] ?? null,
    schliessen: () => lm.close(),
  }
}

// ------------------------------------------------------------------ Messung

const heap = () => performance.memory?.usedJSHeapSize ?? null
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const naechstesBild = () => new Promise((r) => requestAnimationFrame(r))

function quantil(a, q) {
  if (!a.length) return null
  const s = [...a].sort((x, y) => x - y)
  const i = (s.length - 1) * q
  const u = Math.floor(i)
  return s[u] + (s[Math.min(u + 1, s.length - 1)] - s[u]) * (i - u)
}

/** Steigung (MB je Minute) einer Folge [t_ms, bytes] — kleinste Quadrate. */
function steigung(proben) {
  if (proben.length < 3) return null
  const n = proben.length
  const mx = proben.reduce((s, p) => s + p[0], 0) / n
  const my = proben.reduce((s, p) => s + p[1], 0) / n
  let z = 0
  let nn = 0
  for (const [x, y] of proben) {
    z += (x - mx) * (y - my)
    nn += (x - mx) ** 2
  }
  return nn ? ((z / nn) * 60000) / 1e6 : null
}

async function messe(lauf, delegate, quelle, anzahl, ziel) {
  const zeile = { verfahren: `${lauf.id} ${delegate}`, modell: lauf.id, delegate, uebung: '–', perspektive: quelle.beschreibung }
  let geladen
  try {
    geladen = await ladeTasks(lauf, delegate)
  } catch (e) {
    return { ...zeile, fehler: String(e?.message ?? e) }
  }
  const a = adapter(lauf.id) // dieselbe Umrechnung wie im Prüfstand (schnittstelle.mjs)
  const zeiten = []
  const proben = []
  let mitPerson = 0
  let ueberBudget = 0
  const budget = ziel ? 1000 / ziel : null
  const heap0 = heap()
  const tStart = performance.now()
  for (let i = 0; i < anzahl; i++) {
    quelle.weiter(performance.now() - tStart)
    if (ziel) await pause(Math.max(0, tStart + i * budget - performance.now())) // fester Takt wie die Kamera
    else await naechstesBild()
    const t1 = performance.now()
    const roh = geladen.erkenne(quelle.element, t1)
    const d = performance.now() - t1
    zeiten.push(d)
    if (budget && d > budget) ueberBudget++
    if (roh) {
      mitPerson++
      const breite = quelle.element.videoWidth || quelle.element.width
      const hoehe = quelle.element.videoHeight || quelle.element.height
      // Umrechnung in App-Punkte wie im Prüfstand (außerhalb der gemessenen Erkennungszeit)
      if (appBild(lauf.id, roh, { ms: t1, breite, hoehe }).raw?.length !== 33) throw new Error('Adapter liefert keine 33 Punkte')
    }
    if (i % 30 === 0 && heap() !== null) proben.push([performance.now() - tStart, heap()])
    if (i % 20 === 0) $('#stand').textContent = `${lauf.id} ${delegate}: ${i}/${anzahl}`
  }
  const gesamt = performance.now() - tStart
  geladen.schliessen()
  const zehntel = Math.max(1, Math.floor(zeiten.length / 10))
  const erstes = quantil(zeiten.slice(0, zehntel), 0.5)
  const letztes = quantil(zeiten.slice(-zehntel), 0.5)
  return {
    ...zeile,
    schema: a.schema,
    n: zeiten.length,
    modell_mb: Number(geladen.mb.toFixed(2)),
    lade_ms: Math.round(geladen.ladeMs),
    ms_median: Number(quantil(zeiten, 0.5).toFixed(2)),
    ms_p95: Number(quantil(zeiten, 0.95).toFixed(2)),
    fps_erreicht: Number(((zeiten.length / gesamt) * 1000).toFixed(1)),
    fps_moeglich: Number((1000 / quantil(zeiten, 0.5)).toFixed(1)),
    anteil_person: Number((mitPerson / zeiten.length).toFixed(3)),
    ueber_budget: budget ? Number((ueberBudget / zeiten.length).toFixed(3)) : null,
    drift_ms: Number((letztes - erstes).toFixed(2)),
    heap_start_mb: heap0 !== null ? Number((heap0 / 1e6).toFixed(1)) : null,
    heap_ende_mb: heap() !== null ? Number((heap() / 1e6).toFixed(1)) : null,
    heap_mb_je_min: steigung(proben) !== null ? Number(steigung(proben).toFixed(2)) : null,
  }
}

function gpuName() {
  try {
    const gl = document.createElement('canvas').getContext('webgl')
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null
  } catch {
    return null
  }
}

const SPALTEN = ['verfahren', 'lade_ms', 'ms_median', 'ms_p95', 'fps_erreicht', 'fps_moeglich', 'anteil_person', 'drift_ms', 'heap_mb_je_min', 'fehler']

function zeige(bericht) {
  const t = $('#tabelle')
  t.innerHTML = ''
  const kopf = t.insertRow()
  for (const s of SPALTEN) kopf.append(Object.assign(document.createElement('th'), { textContent: s }))
  for (const e of bericht.eintraege) {
    const r = t.insertRow()
    for (const s of SPALTEN) r.insertCell().textContent = e[s] ?? '–'
  }
  $('#json').textContent = JSON.stringify(bericht, null, 1)
}

async function lauf() {
  $('#start').disabled = true
  const ids = [...kasten.querySelectorAll('input:checked')].map((c) => c.value)
  const wege = $('#delegate').value === 'beide' ? ['GPU', 'CPU'] : [$('#delegate').value]
  const anzahl = Number($('#bilder').value)
  const ziel = Number($('#ziel').value)
  let quelle
  try {
    quelle = $('#quelle').value === 'kamera' ? await kamera() : figur()
  } catch (e) {
    $('#stand').textContent = `Kamera nicht verfügbar (${e?.message ?? e}) – künstliche Figur`
    quelle = figur()
  }
  const bericht = {
    format: 'kydon.modelle.geraet.v1',
    art: 'verfahrensvergleich',
    titel: 'Modellmessung am Gerät (Browser)',
    stand: new Date().toISOString(),
    geraet: {
      ua: navigator.userAgent,
      kerne: navigator.hardwareConcurrency ?? null,
      speicherGb: navigator.deviceMemory ?? null,
      gpu: gpuName(),
      sichererKontext: window.isSecureContext,
    },
    einstellungen: { anzahl, ziel, quelle: quelle.beschreibung },
    nichtAusgefuehrt: LAEUFE.filter((l) => !l.bereit).map((l) => ({ id: l.id, weg: l.weg, grund: l.fehlt })),
    metriken: ['lade_ms', 'ms_median', 'ms_p95', 'fps_erreicht', 'anteil_person', 'drift_ms', 'heap_mb_je_min'],
    eintraege: [],
  }
  for (const id of ids) {
    for (const d of wege) {
      bericht.eintraege.push(await messe(LAEUFE.find((l) => l.id === id), d, quelle, anzahl, ziel))
      zeige(bericht)
      await pause(1500) // kurze Ruhe zwischen den Läufen
    }
  }
  quelle.stopp()
  $('#stand').textContent = 'fertig'
  try {
    const r = await fetch('/__ergebnis', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(bericht) })
    $('#stand').textContent = r.ok ? `fertig – gespeichert (${(await r.json()).datei})` : 'fertig – nicht gespeichert'
  } catch {
    $('#stand').textContent = 'fertig – nicht gespeichert (Ergebnis unten kopieren)'
  }
  window.__kydonGeraet = bericht
  $('#start').disabled = false
}

$('#start').addEventListener('click', lauf)
if (params.get('auto') === '1') lauf()
