// Auswertung und Ausgabe der Pixel-Messung (R13.22-P). Rein: kein Gerät, kein Browser, keine Uhr.
//
// Bekommt die rohen Messwerte des Ablaufs (scripts/pixel/lib/ablauf.mjs) und macht daraus
//   - die Entwicklungsziele «erreicht / nicht erreicht / nicht gemessen»,
//   - den gemeinsamen Export (JSON mit `art: 'pixel-messung'`, CSV, Markdown),
//   - eine Begleitdatei im H-Format, die das Dashboard (vergleich.js, leseH) ohne Änderung liest.
//
// Grundsatz: Nichts wird geschätzt. Fehlt eine Messung oder war das Gerät kein Pixel 10 Pro XL, steht
// «nicht gemessen». Eine Simulation (Chromium ohne Gerät) erreicht nie ein Ziel.

export const FORMAT = 'kydon.pixel-messung'
export const ART = 'pixel-messung'
export const PROTOKOLL_VERSION = 1
export const ZIEL_GERAET = /pixel\s*10\s*pro\s*xl/i

/** Festlegung der Auswertung (nicht der App): Mindestumfang und Rauschgrenze. Änderungen = neue Protokollversion. */
export const AUSWERTUNG = {
  fpsZiel: 20,
  /** Mindestens so viele Ablesungen der Bildrate im Dauerlauf, sonst «nicht gemessen». */
  fpsMinProben: 20,
  /** Speicher: Dauerlauf mindestens so lang (s), davon die ersten `speicherEinlaufS` Einlauf (Modellladen, Aufwärmen). */
  speicherMinDauerS: 300,
  speicherEinlaufS: 60,
  speicherMinProben: 12,
  /**
   * «Kein Wachstum» heißt: obere 95-%-Grenze der Steigung der Heap-Größe nach Speicherbereinigung
   * höchstens so viel MB/min. Das ist die Auflösung der Messung (Heap in 0,1 MB, Bereinigung
   * nicht deterministisch), kein Grenzwert der App. Wird die Grenze überschritten, steht
   * «nicht erreicht» – auch wenn Wachstum nur nicht ausgeschlossen ist (der Grund sagt es).
   */
  speicherToleranzMbMin: 0.25,
}

const zahl = (v) => typeof v === 'number' && Number.isFinite(v)
const runde = (v, d = 2) => (zahl(v) ? Math.round(v * 10 ** d) / 10 ** d : null)

export function median(xs) {
  const a = xs.filter(zahl).sort((p, q) => p - q)
  if (!a.length) return null
  const m = a.length >> 1
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2
}

export function perzentil(xs, p) {
  const a = xs.filter(zahl).sort((x, y) => x - y)
  if (!a.length) return null
  const i = (a.length - 1) * p
  const lo = Math.floor(i)
  const hi = Math.ceil(i)
  return a[lo] + (a[hi] - a[lo]) * (i - lo)
}

/** t-Quantil (zweiseitig 95 %), Näherung nach Cornish-Fisher; für df ≥ 3 auf etwa 1 % genau. */
export function tKrit(df) {
  const z = 1.959964
  if (!(df >= 1)) return NaN
  return z + (z ** 3 + z) / (4 * df) + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * df ** 2)
}

/**
 * Lineare Regression der Heap-Größe (MB) über die Zeit (s) nach dem Einlauf → MB/min mit 95-%-Intervall.
 * Punkte: [{ t: Sekunden seit Start, mb }]. Ohne Autokorrelationskorrektur (die Proben liegen ≥ 5 s auseinander,
 * der Heap wird vorher bereinigt) – das Intervall ist eher zu eng als zu weit; der Bericht sagt es.
 */
export function steigung(punkte, einlaufS = AUSWERTUNG.speicherEinlaufS) {
  const p = punkte.filter((q) => zahl(q.t) && zahl(q.mb) && q.t >= einlaufS)
  const n = p.length
  if (n < 3) return { n, mbJeMin: null, ki: null, anfangMb: null, endeMb: null, dauerS: null }
  const mx = p.reduce((s, q) => s + q.t, 0) / n
  const my = p.reduce((s, q) => s + q.mb, 0) / n
  const sxx = p.reduce((s, q) => s + (q.t - mx) ** 2, 0)
  const sxy = p.reduce((s, q) => s + (q.t - mx) * (q.mb - my), 0)
  if (sxx === 0) return { n, mbJeMin: null, ki: null, anfangMb: null, endeMb: null, dauerS: null }
  const b = sxy / sxx
  const a = my - b * mx
  const sse = p.reduce((s, q) => s + (q.mb - (a + b * q.t)) ** 2, 0)
  const se = Math.sqrt(sse / (n - 2) / sxx)
  const h = tKrit(n - 2) * se
  const dauerS = p[n - 1].t - p[0].t
  return {
    n,
    mbJeMin: runde(b * 60, 3),
    ki: { unten: runde((b - h) * 60, 3), oben: runde((b + h) * 60, 3), art: 'OLS, 95 %' },
    anfangMb: runde(a + b * p[0].t, 2),
    endeMb: runde(a + b * p[n - 1].t, 2),
    dauerS: runde(dauerS, 0),
  }
}

/** Kennzahlen des Dauerlaufs aus den Proben [{ t, heapMb, fps, ms, zaehlung, druck }]. */
export function dauerlaufKennzahlen(proben, einlaufS = AUSWERTUNG.speicherEinlaufS) {
  const fps = proben.map((p) => p.fps).filter(zahl)
  const ms = proben.map((p) => p.ms).filter(zahl)
  const heap = proben.filter((p) => zahl(p.heapMb)).map((p) => ({ t: p.t, mb: p.heapMb }))
  const dauerS = proben.length ? proben[proben.length - 1].t - proben[0].t : 0
  const nachEinlauf = fps.length ? proben.filter((p) => p.t >= einlaufS && zahl(p.fps)).map((p) => p.fps) : []
  return {
    proben: proben.length,
    dauerS: runde(dauerS, 0),
    fps: {
      n: fps.length,
      median: median(fps),
      p10: perzentil(fps, 0.1),
      min: fps.length ? Math.min(...fps) : null,
      anteilAb20: fps.length ? runde(fps.filter((v) => v >= AUSWERTUNG.fpsZiel).length / fps.length, 3) : null,
      medianNachEinlauf: median(nachEinlauf),
    },
    msBild: { median: median(ms), p95: perzentil(ms, 0.95) },
    heap: steigung(heap, einlaufS),
    zaehlungMax: proben.reduce((m, p) => (zahl(p.zaehlung) ? Math.max(m, p.zaehlung) : m), 0),
  }
}

/**
 * Die zwei Entwicklungsziele für das Gerät. `lauf` = { quelle: 'geraet'|'simulation', geraet: { modell }, dauerlauf: Kennzahlen }.
 * Ergebnis je Ziel: { id, text, schwelle, richtung, wert, status, grund, ... } mit status ∈ erreicht | nicht erreicht | nicht gemessen.
 */
export function bewerteZiele(lauf) {
  const A = AUSWERTUNG
  const dl = lauf.dauerlauf ?? null
  const ziele = [
    { id: 'fps', text: '≥ 20 ausgewertete Bilder/s auf dem Pixel 10 Pro XL', schwelle: A.fpsZiel, richtung: 'hoch', einheit: 'B/s', wert: null, status: 'nicht gemessen', grund: '' },
    { id: 'speicher', text: 'keine dauerhafte Speicherzunahme', schwelle: A.speicherToleranzMbMin, richtung: 'niedrig', einheit: 'MB/min', wert: null, status: 'nicht gemessen', grund: '' },
  ]
  const [fps, speicher] = ziele
  const sperre =
    lauf.quelle !== 'geraet'
      ? 'Simulation, kein Gerät: Werte nicht auf das Pixel übertragbar'
      : !ZIEL_GERAET.test(lauf.geraet?.modell ?? '')
        ? `anderes Gerät (${lauf.geraet?.modell || 'unbekannt'}), nicht das Pixel 10 Pro XL`
        : ''
  if (!dl) {
    for (const z of ziele) z.grund = sperre || 'Dauerlauf nicht durchgeführt'
    return ziele
  }
  fps.wert = dl.fps.median
  fps.zusatz = { p10: dl.fps.p10, min: dl.fps.min, anteilAb20: dl.fps.anteilAb20, proben: dl.fps.n }
  speicher.wert = dl.heap.mbJeMin
  speicher.ki = dl.heap.ki
  speicher.zusatz = { anfangMb: dl.heap.anfangMb, endeMb: dl.heap.endeMb, proben: dl.heap.n, dauerS: dl.dauerS }
  if (sperre) {
    fps.grund = speicher.grund = sperre
    return ziele
  }
  // Bildrate
  if (dl.fps.n < A.fpsMinProben || !zahl(dl.fps.median)) fps.grund = `zu wenig Ablesungen (${dl.fps.n} von mindestens ${A.fpsMinProben})`
  else if (dl.fps.median >= A.fpsZiel) {
    fps.status = 'erreicht'
    fps.grund = `Median ${dl.fps.median} B/s; 10-%-Perzentil ${runde(dl.fps.p10, 1)}, ${Math.round((dl.fps.anteilAb20 ?? 0) * 100)} % der Ablesungen ≥ ${A.fpsZiel}; Entwicklungsdaten eines Geräts, kein Nachweis für andere Telefone`
  } else {
    fps.status = 'nicht erreicht'
    fps.grund = `Median ${dl.fps.median} B/s unter ${A.fpsZiel}`
  }
  // Speicher
  if ((dl.dauerS ?? 0) < A.speicherMinDauerS) speicher.grund = `Dauerlauf zu kurz (${dl.dauerS ?? 0} s von mindestens ${A.speicherMinDauerS} s)`
  else if (dl.heap.n < A.speicherMinProben || dl.heap.mbJeMin == null) speicher.grund = `zu wenig Heap-Proben nach dem Einlauf (${dl.heap.n} von mindestens ${A.speicherMinProben})`
  else if (dl.heap.ki.oben <= A.speicherToleranzMbMin) {
    speicher.status = 'erreicht'
    speicher.grund = `Steigung ${dl.heap.mbJeMin} MB/min, obere 95-%-Grenze ${dl.heap.ki.oben} ≤ ${A.speicherToleranzMbMin} (Rauschgrenze der Messung). Nur JS-Heap der Seite; Speicher der Erkennungslaufzeit (WebAssembly) und der Grafik nicht enthalten`
  } else {
    speicher.status = 'nicht erreicht'
    speicher.grund =
      dl.heap.ki.unten > A.speicherToleranzMbMin
        ? `Wachstum belegt: ${dl.heap.mbJeMin} MB/min (untere Grenze ${dl.heap.ki.unten})`
        : `Wachstum nicht ausgeschlossen: ${dl.heap.mbJeMin} MB/min, obere 95-%-Grenze ${dl.heap.ki.oben} über ${A.speicherToleranzMbMin}`
  }
  return ziele
}

// ---------------------------------------------------------------------------
// Flache Messwertliste (Grundlage von CSV und Dashboard)

/** Aus den Abschnitten die einzelnen Messwerte: { abschnitt, kennzahl, wert, einheit, n, hinweis }. */
export function messwerteAus(b) {
  const m = []
  const add = (abschnitt, kennzahl, wert, einheit = '', n = null, hinweis = '') => {
    if (wert == null || (typeof wert === 'number' && !Number.isFinite(wert))) return
    m.push({ abschnitt, kennzahl, wert, einheit, n, hinweis })
  }
  for (const r of b.abschnitte.leistungstest?.ergebnisse ?? []) {
    const id = `${r.model}-${r.delegate ?? '?'}-${r.resolution ?? '?'}`
    if (!r.available) { add('leistungstest', `${id}.verfuegbar`, 0, '', null, r.error ?? ''); continue }
    add('leistungstest', `${id}.inferenz_fps`, r.inferenceFps, 'B/s', null)
    add('leistungstest', `${id}.ms_median`, r.procMsMedian, 'ms')
    add('leistungstest', `${id}.ms_p95`, r.procMsP95, 'ms')
    add('leistungstest', `${id}.personenanteil`, r.poseShare, 'Anteil')
    add('leistungstest', `${id}.ladezeit`, r.loadMs, 'ms')
  }
  const dl = b.abschnitte.dauerlauf
  if (dl?.kennzahlen) {
    const k = dl.kennzahlen
    add('dauerlauf', 'dauer', k.dauerS, 's')
    add('dauerlauf', 'fps_median', k.fps.median, 'B/s', k.fps.n)
    add('dauerlauf', 'fps_p10', k.fps.p10, 'B/s', k.fps.n)
    add('dauerlauf', 'fps_min', k.fps.min, 'B/s', k.fps.n)
    add('dauerlauf', 'fps_anteil_ab_20', k.fps.anteilAb20, 'Anteil', k.fps.n)
    add('dauerlauf', 'ms_median', k.msBild.median, 'ms')
    add('dauerlauf', 'ms_p95', k.msBild.p95, 'ms')
    add('dauerlauf', 'heap_mb_je_min', k.heap.mbJeMin, 'MB/min', k.heap.n, k.heap.ki ? `95-%-KI ${k.heap.ki.unten} bis ${k.heap.ki.oben}` : '')
    add('dauerlauf', 'heap_anfang', k.heap.anfangMb, 'MB', k.heap.n)
    add('dauerlauf', 'heap_ende', k.heap.endeMb, 'MB', k.heap.n)
    add('dauerlauf', 'zaehlung_bei_stillstand_max', k.zaehlungMax, 'Wdh.', k.proben, 'Telefon unbewegt, niemand im Bild: erwartet 0')
  }
  for (const [i, c] of (b.abschnitte.zyklen?.zyklen ?? []).entries()) {
    add('zyklen', `zyklus_${i + 1}.kamera_live`, c.cameraLive ? 1 : 0)
    add('zyklen', `zyklus_${i + 1}.heap_mb`, c.heapMb, 'MB')
  }
  for (const s of b.abschnitte.bewegung?.schritte ?? []) {
    add('bewegung', `${s.id}.tatsaechlich`, s.tatsaechlich, 'Wdh.', null, s.referenzQuelle ?? '')
    add('bewegung', `${s.id}.erkannt`, s.erkannt, 'Wdh.')
    add('bewegung', `${s.id}.abweichung`, s.tatsaechlich != null && s.erkannt != null ? s.erkannt - s.tatsaechlich : null, 'Wdh.')
  }
  const en = b.abschnitte.energie
  if (en) {
    add('energie', 'akku_start', en.akkuStartPct, '%')
    add('energie', 'akku_ende', en.akkuEndePct, '%')
    add('energie', 'temperatur_start', en.tempStartC, '°C', null, 'von außen (adb), nur mit Kabel')
    add('energie', 'temperatur_ende', en.tempEndeC, '°C', null, 'von außen (adb), nur mit Kabel')
    add('energie', 'cpu_druck_max_stufe', en.druckMaxStufe, 'Stufe 0–3')
    add('energie', 'cpu_druck_meldungen', en.druckMeldungen, '')
    add('energie', 'pss_max', en.pssMaxMb, 'MB', null, 'Chrome insgesamt, adb dumpsys meminfo')
  }
  const g = b.abschnitte.gpu_ausfall
  if (g?.ergebnis) add('gpu_ausfall', 'rueckfall_auf_cpu', g.ergebnis.rueckfallAufCpu ? 1 : 0, '', null, 'WebGL gesperrt (Nachbildung), kein echter GPU-Verlust')
  return m
}

// ---------------------------------------------------------------------------
// Bericht, CSV, Markdown

/**
 * Gemeinsamer Bericht. `lauf`: { id, quelle, kennzeichnung, gestartet, beendet, geraet, build, parameter,
 * abschnitte, handlungen, protokoll, appExport }.
 */
export function baueBericht(lauf) {
  const dauerlauf = lauf.abschnitte.dauerlauf?.kennzahlen ?? null
  const ziele = bewerteZiele({ quelle: lauf.quelle, geraet: lauf.geraet, dauerlauf })
  const b = {
    art: ART,
    format: FORMAT,
    protokoll_version: PROTOKOLL_VERSION,
    titel: lauf.quelle === 'geraet' ? 'Pixel-Messung (Gerät)' : 'Pixel-Ablauf, Simulation (kein Gerät)',
    kennzeichnung: lauf.quelle === 'geraet' ? 'Gerätemessung' : 'Simulation, kein Gerät',
    hinweis:
      lauf.quelle === 'geraet'
        ? 'Entwicklungsmessung an einem Gerät. Kein Nachweis für andere Telefone, keine wissenschaftliche Validierung.'
        : 'Trockenlauf des Ablaufs mit Chromium und künstlicher Kamera. Die Werte sagen nichts über das Pixel 10 Pro XL.',
    ...lauf,
    ziele,
    auswertung: AUSWERTUNG,
  }
  b.messwerte = messwerteAus(b)
  return b
}

const q = (v) => {
  const s = v == null ? '' : String(v)
  return /[",\n\r;]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}

export const CSV_SPALTEN = ['lauf_id', 'quelle', 'geraet', 'abschnitt', 'kennzahl', 'wert', 'einheit', 'n', 'hinweis']

export function alsCsv(b) {
  const zeilen = [CSV_SPALTEN.join(',')]
  const geraet = b.geraet?.modell ?? ''
  for (const m of b.messwerte) zeilen.push([b.id, b.quelle, geraet, m.abschnitt, m.kennzahl, m.wert, m.einheit, m.n, m.hinweis].map(q).join(','))
  for (const z of b.ziele) zeilen.push([b.id, b.quelle, geraet, 'ziel', z.id, z.status, z.einheit, z.zusatz?.proben ?? '', `${z.wert ?? ''} gegen ${z.richtung === 'hoch' ? '≥' : '≤'} ${z.schwelle}: ${z.grund}`].map(q).join(','))
  return zeilen.join('\r\n') + '\r\n'
}

const fmt = (v, d = 1) => (zahl(v) ? String(runde(v, d)) : '–')

export function alsMarkdown(b) {
  const L = []
  L.push(`# ${b.titel}`, '')
  L.push(`**${b.kennzeichnung}.** ${b.hinweis}`, '')
  L.push(`- Lauf: \`${b.id}\` · Protokollversion ${b.protokoll_version}`)
  L.push(`- Zeit: ${b.gestartet} bis ${b.beendet ?? 'unvollständig'}`)
  const g = b.geraet ?? {}
  L.push(`- Gerät: ${g.modell ?? 'unbekannt'} · Android ${g.android ?? '?'} · Chrome ${g.chrome ?? '?'} · GPU ${g.gpu ?? '?'}`)
  L.push(`- App: ${b.build?.app_version ?? '?'} · Commit ${b.build?.git ?? '?'}${b.build?.git_unsauber ? ' (mit lokalen Änderungen)' : ''} · Bau-Hash ${b.build?.dist_hash ?? '?'}`, '')
  L.push('## Entwicklungsziele', '', '| Ziel | Wert | Status | Begründung |', '|---|---|---|---|')
  for (const z of b.ziele) L.push(`| ${z.text} | ${z.wert == null ? '–' : `${z.wert} ${z.einheit}`} | **${z.status}** | ${z.grund || ''} |`)
  L.push('', '## Abschnitte', '', '| Abschnitt | Stand | Anmerkung |', '|---|---|---|')
  for (const [name, a] of Object.entries(b.abschnitte)) L.push(`| ${name} | ${a.status} | ${(a.anmerkung ?? '').replaceAll('|', '/')} |`)
  const lt = b.abschnitte.leistungstest?.ergebnisse ?? []
  if (lt.length) {
    L.push('', '## Leistungstest (Modell × Rechenweg)', '', '| Modell | Weg | Auflösung | B/s | ms (Median) | ms (P95) | Person erkannt |', '|---|---|---|---|---|---|---|')
    for (const r of lt) L.push(`| ${r.model} | ${r.delegate ?? '–'} | ${r.resolution ?? '–'} | ${r.available ? fmt(r.inferenceFps, 0) : 'nicht verfügbar'} | ${fmt(r.procMsMedian)} | ${fmt(r.procMsP95)} | ${r.poseShare == null ? '–' : `${Math.round(r.poseShare * 100)} %`} |`)
  }
  const k = b.abschnitte.dauerlauf?.kennzahlen
  if (k) {
    L.push('', '## Dauerlauf', '', `- Dauer ${k.dauerS} s, ${k.proben} Proben. Bildrate: Median ${fmt(k.fps.median, 0)}, 10-%-Perzentil ${fmt(k.fps.p10, 0)}, Minimum ${fmt(k.fps.min, 0)}, ${k.fps.anteilAb20 == null ? '–' : Math.round(k.fps.anteilAb20 * 100)} % der Ablesungen ≥ 20.`)
    L.push(`- Rechenzeit je Bild: Median ${fmt(k.msBild.median)} ms, P95 ${fmt(k.msBild.p95)} ms.`)
    L.push(`- JS-Heap nach Bereinigung: ${fmt(k.heap.anfangMb)} → ${fmt(k.heap.endeMb)} MB, Steigung ${fmt(k.heap.mbJeMin, 3)} MB/min${k.heap.ki ? ` (95-%-KI ${k.heap.ki.unten} … ${k.heap.ki.oben}, ${k.heap.n} Proben nach Einlauf)` : ''}.`)
    L.push(`- Zählung bei Stillstand (Telefon unbewegt, niemand im Bild): höchster Zählerstand ${k.zaehlungMax}.`)
  }
  const bw = b.abschnitte.bewegung?.schritte ?? []
  if (bw.length) {
    L.push('', '## Bewegung vor der Kamera', '', '| Übung | tatsächlich | erkannt | Abweichung | Referenz |', '|---|---|---|---|---|')
    for (const s of bw) L.push(`| ${s.id} | ${s.tatsaechlich ?? '–'} | ${s.erkannt ?? '–'} | ${s.tatsaechlich != null && s.erkannt != null ? s.erkannt - s.tatsaechlich : '–'} | ${s.referenzQuelle ?? '–'} |`)
  }
  if ((b.handlungen ?? []).length) {
    L.push('', '## Aufforderungen an den Betreiber (Zeitmarken)', '')
    for (const h of b.handlungen) L.push(`${h.nr}. ${h.zeit} – ${h.text}`)
  }
  L.push('', '## Grenzen dieser Messung', '', '- Bildrate und Speicher gelten für dieses eine Gerät, diese Chrome-Fassung, diese Umgebung (Kabel, Raum, Akkustand).', '- Der JS-Heap enthält nicht den Speicher der Erkennungslaufzeit (WebAssembly) und der Grafik; der Chrome-Gesamtwert (PSS) kommt nur mit adb, ungeprüft auf dem Gerät.', '- Temperatur liefert der Browser nicht; die Werte von adb gibt es nur bei Kabel, und das lädt das Gerät.', '- Die Zählung bei Bewegung beruht auf der Zahl, die der Betreiber nennt; ohne Antwort gilt die Vorgabe (so gekennzeichnet).', '- Keine wissenschaftliche Validierung; kein Nachweis für andere Personen, Telefone oder Perspektiven.', '')
  return L.join('\n')
}

/** Begleitdatei im H-Format: das Dashboard liest sie als Gerätemessung (Bilder/s, Speicher) ohne eigene Anpassung. */
export function alsModelleBericht(b) {
  const g = b.geraet ?? {}
  const eintraege = []
  for (const r of b.abschnitte.leistungstest?.ergebnisse ?? []) {
    if (!r.available || r.error) continue
    eintraege.push({
      verfahren: `mediapipe-${r.model}-${r.delegate ?? 'cpu'}`,
      variante: `${r.resolution ?? 480}p`,
      perspektive: `Leistungstest ${r.model} ${r.delegate ?? ''} ${r.resolution ?? ''}`.trim(),
      fps_erreicht: r.inferenceFps ?? undefined,
      ms_bild: r.procMsMedian ?? undefined,
      ms_bild_p95: r.procMsP95 ?? undefined,
      n: undefined,
    })
  }
  const k = b.abschnitte.dauerlauf?.kennzahlen
  if (k) {
    eintraege.push({
      verfahren: 'mediapipe-lite-gpu (Zählung, Dauerlauf)',
      perspektive: 'Dauerlauf Kamerazählung',
      fps_erreicht: k.fps.median ?? undefined,
      ms_bild: k.msBild.median ?? undefined,
      ms_bild_p95: k.msBild.p95 ?? undefined,
      heap_mb_je_min: k.heap.mbJeMin ?? undefined,
      n: k.fps.n,
    })
  }
  return {
    art: 'verfahrensvergleich',
    format: 'kydon.modelle.pixel',
    titel: `R13.20-H Gerätemessung ${b.quelle === 'geraet' ? 'Pixel 10 Pro XL' : 'Simulation, kein Gerät'} (Pixel-Ablauf ${b.id})`,
    quelle: b.quelle === 'geraet' ? 'real' : 'synthetisch',
    hinweis: b.hinweis,
    geraet: { name: b.quelle === 'geraet' ? g.modell : 'Simulation (kein Gerät)', modell: g.modell ?? '', ua: g.user_agent ?? '', gpu: g.gpu ?? '' },
    eintraege,
  }
}
