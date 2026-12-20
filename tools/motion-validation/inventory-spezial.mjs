// Datensatzspezifische Bestandsaufnahme. Jede Funktion liefert
// { aggregat: {...nur Zahlen/Kategorien...}, ...Details lokal }.
// Labels stammen ausschließlich aus Dateinamen/Tabellen des Datensatzes und
// werden als «Original-Datensatzlabel» geführt – nie als geprüfte Referenz.

import { readFileSync } from 'node:fs'
import { basename, join } from 'node:path'

function zaehle(arr) {
  const m = {}
  for (const x of arr) m[x] = (m[x] ?? 0) + 1
  return m
}

// ---------------------------------------------------------------- B MyDeadlift
async function mydeadlift({ dir, videoInfos }) {
  const KLASSE = { GB: 'korrekt', PB: 'runder_ruecken', LLK: 'knie_ueber_zehen' }
  const ENTWICKLUNG = new Set(['S01', 'S02', 'S03', 'S05', 'S06'])
  const vids = videoInfos.map((v) => {
    const m = /^(GB|PB|LLK)_(S\d\d)_R(\d+)\.mp4$/i.exec(basename(v.pfad))
    return { ...v, klasse: m ? KLASSE[m[1].toUpperCase()] : null, person: m?.[2], wdh: m ? Number(m[3]) : null }
  })
  // Tabelle: Split;Label;Video;Frame;Sudut_Lutut;Sudut_Pinggul;Sudut_Punggung_Vertikal (Dezimalkomma)
  const zeilen = readFileSync(join(dir, 'raw', 'Extracted_keypoints.csv'), 'utf8').trim().split(/\r?\n/)
  const kopf = zeilen.shift().split(';')
  const proVideo = new Map()
  const splitWidersprueche = []
  for (const z of zeilen) {
    const [split, label, video, frame] = z.split(';')
    const e = proVideo.get(video) ?? { split, label, frames: 0, maxFrame: 0 }
    e.frames++
    e.maxFrame = Math.max(e.maxFrame, Number(frame))
    proVideo.set(video, e)
  }
  for (const [video, e] of proVideo) {
    const person = /_(S\d\d)_/.exec(video)?.[1]
    const erwartet = ENTWICKLUNG.has(person) ? 'training' : 'testing'
    if (e.split !== erwartet) splitWidersprueche.push({ video, split: e.split, person })
  }
  // Gesperrte Testvideos wurden nicht geöffnet → kein Bildzahlabgleich für sie.
  const bildAbgleich = vids.filter((v) => !v.gesperrt).map((v) => {
    const t = proVideo.get(basename(v.pfad))
    return { video: basename(v.pfad), bilderVideo: v.bilder, zeilenTabelle: t?.frames ?? 0 }
  })
  const ohneTabelle = bildAbgleich.filter((b) => !b.zeilenTabelle).map((b) => b.video)
  const abweichend = bildAbgleich.filter((b) => b.zeilenTabelle && b.bilderVideo !== b.zeilenTabelle)
  const gruppe = (v) => (ENTWICKLUNG.has(v.person) ? 'entwicklung' : 'test')
  return {
    aggregat: {
      videos: vids.length,
      personen: Object.keys(zaehle(vids.map((v) => v.person))).length,
      jePerson: zaehle(vids.map((v) => v.person)),
      jeKlasse: zaehle(vids.map((v) => v.klasse)),
      trennung: {
        regel: 'offiziell nach Personen: Entwicklung S01,S02,S03,S05,S06; Test S04,S07',
        entwicklung: vids.filter((v) => gruppe(v) === 'entwicklung').length,
        test: vids.filter((v) => gruppe(v) === 'test').length,
        testJeKlasse: zaehle(vids.filter((v) => gruppe(v) === 'test').map((v) => v.klasse)),
        splitSpalteWiderspruecheZurPersonenregel: splitWidersprueche.length,
      },
      wiederholungenLautDatensatz: { jeVideo: 1, gesamt: vids.length, herkunft: 'Datensatzbeschreibung (jede MP4 = eine Wiederholung); nicht unabhängig geprüft' },
      tabelle: {
        spalten: kopf,
        zeilen: zeilen.length,
        videosInTabelle: proVideo.size,
        videosOhneTabelle: ohneTabelle.length,
        bildzahlAbweichungen: abweichend.length,
        bildzahlAbgleichNur: 'Entwicklungsgruppe (Testgruppe gesperrt)',
        herkunftWinkel: 'MediaPipe Pose (laut Datensatz) – keine Goldreferenz',
      },
      labels: { art: 'Original-Datensatzlabel (Dateiname/Ordner, Klasse je Video)', klassen: Object.values(KLASSE) },
    },
    splitWidersprueche,
    ohneTabelle,
    bildzahlAbweichungen: abweichend.slice(0, 50),
  }
}

// ---------------------------------------------------------------- A Multi-View Fitness
const A_MUSTER = /^subject_(\d+)_([a-z_]+)_(good|bad)_(front|side|diagonal)\.mp4$/i

function aZerlege(pfad) {
  const m = A_MUSTER.exec(basename(pfad))
  if (!m) return null
  return { person: `subject_${m[1]}`, uebung: m[2].toLowerCase(), qualitaet: m[3].toLowerCase(), ansicht: m[4].toLowerCase() }
}

async function multiview({ dir, videoInfos, dateien }) {
  const vids = videoInfos.map((v) => ({ ...v, ...(aZerlege(v.pfad) ?? {}) }))
  const unlesbar = vids.filter((v) => !v.person).map((v) => v.pfad)
  // Ordnerpfad muss zum Dateinamen passen (Label-Konsistenz).
  const ordnerWiderspruch = vids.filter((v) => v.person).filter((v) => {
    const t = v.pfad.split('/')
    const n = t.length
    return !(t[n - 5] === v.person && t[n - 4] === v.uebung && t[n - 3] === v.qualitaet && t[n - 2] === v.ansicht)
  }).map((v) => v.pfad)
  const personen = [...new Set(vids.map((v) => v.person).filter(Boolean))].sort()
  const uebungen = [...new Set(vids.map((v) => v.uebung).filter(Boolean))].sort()
  // Aufnahmeereignis = Person × Übung × Qualität (die drei Ansichten gehören
  // zusammen und dürfen nie auf verschiedene Gruppen verteilt werden).
  const aufnahmen = new Map()
  for (const v of vids.filter((x) => x.person)) {
    const k = `${v.person}|${v.uebung}|${v.qualitaet}`
    if (!aufnahmen.has(k)) aufnahmen.set(k, [])
    aufnahmen.get(k).push(v.ansicht)
  }
  const fehlend = []
  for (const p of personen) for (const u of uebungen) for (const q of ['good', 'bad']) for (const a of ['front', 'side', 'diagonal'])
    if (!(aufnahmen.get(`${p}|${u}|${q}`) ?? []).includes(a)) fehlend.push(`${p}|${u}|${q}|${a}`)

  // Abgleich der drei Gliederungen über SHA-256 der ZIP-Einträge.
  const gliederungen = {}
  const shaZuNamen = new Map()
  for (const name of ['Dataset Subject-wise', 'Dataset Exercise-wise', 'Dataset Exercise Quality-wise']) {
    let liste = null
    try { liste = JSON.parse(readFileSync(join(dir, 'analyse', `${name}.hashes.json`), 'utf8')) } catch { /* noch nicht berechnet */ }
    if (!liste) continue
    const mp4 = liste.filter((e) => /\.mp4$/i.test(e.pfad))
    gliederungen[name] = { eintraege: liste.length, videos: mp4.length, eindeutigeSha: new Set(mp4.map((e) => e.sha256)).size }
    for (const e of mp4) {
      if (!shaZuNamen.has(e.sha256)) shaZuNamen.set(e.sha256, [])
      shaZuNamen.get(e.sha256).push({ gliederung: name, pfad: e.pfad, name: basename(e.pfad) })
    }
  }
  const nurIn = {}
  const namensWiderspruch = []
  const mehrfachInGliederung = []
  for (const [sha, vorkommen] of shaZuNamen) {
    const gl = [...new Set(vorkommen.map((v) => v.gliederung))]
    const key = gl.length === 3 ? 'alle3' : gl.join('+')
    nurIn[key] = (nurIn[key] ?? 0) + 1
    const namen = [...new Set(vorkommen.map((v) => v.name))]
    if (namen.length > 1) namensWiderspruch.push({ sha256: sha, namen, labels: namen.map((n) => aZerlege(n)) })
    for (const g of gl) {
      const n = vorkommen.filter((v) => v.gliederung === g)
      if (n.length > 1) mehrfachInGliederung.push({ sha256: sha, gliederung: g, pfade: n.map((x) => x.pfad) })
    }
  }
  const markenDateien = dateien.filter((p) => !/\.(mp4|zip|md)$/i.test(p))
  const dauer = (filter) => vids.filter(filter).reduce((s, v) => s + (v.dauer ?? 0), 0)
  return {
    aggregat: {
      videos: vids.length,
      personen: personen.length,
      uebungen,
      jeUebung: zaehle(vids.map((v) => v.uebung)),
      jeQualitaet: zaehle(vids.map((v) => v.qualitaet)),
      jeAnsicht: zaehle(vids.map((v) => v.ansicht)),
      videosJePerson: zaehle(vids.map((v) => v.person)),
      aufnahmeereignisse: aufnahmen.size,
      aufnahmeereignisseMitAllenDreiAnsichten: [...aufnahmen.values()].filter((a) => a.length === 3).length,
      erwartetBeiVollstaendigkeit: personen.length * uebungen.length * 2 * 3,
      fehlendeKombinationen: fehlend.length,
      dateinameUnlesbar: unlesbar.length,
      ordnerDateinameWidersprueche: ordnerWiderspruch.length,
      dauerStundenGesamt: Number((dauer(() => true) / 3600).toFixed(2)),
      gliederungen,
      shaVerteilungUeberGliederungen: nurIn,
      gleicherInhaltVerschiedeneNamen: namensWiderspruch.length,
      mehrfachInnerhalbEinerGliederung: mehrfachInGliederung.length,
      wiederholungsmarken: markenDateien.length ? `${markenDateien.length} Nicht-Video-Dateien gefunden – prüfen` : 'keine vorhanden (nur MP4 und README); Wiederholungen müssen gesondert annotiert werden (Herkunft: menschlich geprüft)',
      labels: { art: 'Original-Datensatzlabel aus Dateiname/Ordner: Person, Übung, Qualität good/bad, Ansicht', herkunft: 'manuell durch die Datensatzautoren (laut Eintrag)' },
    },
    fehlend,
    unlesbar,
    ordnerWiderspruch,
    namensWiderspruch,
    mehrfachInGliederung,
  }
}

// ---------------------------------------------------------------- C Squat 3D Keypoints
async function squat3d({ dir }) {
  const basis = join(dir, 'extracted', 'dataset', 'preprocessed_data')
  const { readdirSync, existsSync } = await import('node:fs')
  const aufn = readdirSync(basis).filter((d) => /^p\d+$/.test(d))
  let repsSumme = 0
  const repsVerteilung = {}
  const ohneTrc = []
  const labels = {}
  for (const p of aufn) {
    const reps = join(basis, p, 'reps.csv')
    const n = existsSync(reps) ? Math.max(0, readFileSync(reps, 'utf8').trim().split(/\r?\n/).length - 1) : 0
    repsSumme += n
    repsVerteilung[n] = (repsVerteilung[n] ?? 0) + 1
    if (!existsSync(join(basis, p, 'points3d.trc'))) ohneTrc.push(p)
    try {
      const meta = JSON.parse(readFileSync(join(basis, p, 'meta.json'), 'utf8'))
      const l = String(meta.error_performed ?? meta.label ?? meta.condition ?? '?').replace(/["\s]/g, '')
      labels[l] = (labels[l] ?? 0) + 1
    } catch { labels['(ohne meta)'] = (labels['(ohne meta)'] ?? 0) + 1 }
  }
  let trcKopf = null
  try {
    const t = readFileSync(join(basis, 'p1', 'points3d.trc'), 'utf8').split(/\r?\n/).slice(0, 5)
    trcKopf = t.slice(1, 4).map((z) => z.slice(0, 400))
  } catch { /* */ }
  return {
    aggregat: {
      aufnahmen: aufn.length,
      personenLautReadme: 19,
      bedingungen: labels,
      wiederholungenAutomatischErkannt: repsSumme,
      wiederholungenJeAufnahme: repsVerteilung,
      herkunftWiederholungen: 'automatisch (rep_fusion.py der Autoren auf Knieflexion) – keine unabhängige Referenz',
      herkunft3d: 'markerlos: RTMPose (HALPE_26) in 2 Kameras, Pose2Sim-Triangulation, Butterworth 6 Hz – keine Markerreferenz',
      bildrate: 29.97,
      aufloesungRohvideoLautReadme: '1920x1080 (Rohvideos NICHT enthalten)',
      aufnahmenOhne3d: ohneTrc,
      trcKopf,
    },
  }
}

// ---------------------------------------------------------------- E Running Posture
async function running({ videoInfos }) {
  const vids = videoInfos.map((v) => {
    const n = basename(v.pfad)
    const kmh = Number(/(\d+)\s*km_?h/i.exec(n)?.[1] ?? NaN)
    // Personenkennung nur grob: «RunnerN», Vorname-Präfix oder IMG-Nummer (unbekannte Person).
    const art = /^Runner\d+/i.test(n) ? 'runnerN' : /^IMG_/i.test(n) ? 'img-ohne-person' : 'vorname'
    const person = art === 'runnerN' ? /^Runner\d+/i.exec(n)[0] : art === 'vorname' ? n.split('-')[0] : null
    return { ...v, kmh, art, person }
  })
  return {
    aggregat: {
      videos: vids.length,
      geschwindigkeitKmh: zaehle(vids.map((v) => v.kmh)),
      benennung: zaehle(vids.map((v) => v.art)),
      personenErkennbarMindestens: new Set(vids.filter((v) => v.person).map((v) => v.person)).size,
      videosOhnePersonenzuordnung: vids.filter((v) => !v.person).length,
      labels: 'nur Geschwindigkeit im Dateinamen; keine Haltungs-/Multi-Label-Annotationen, keine Schritt-/Kontaktmarken im Eintrag',
      referenz: 'keine (keine Sensor- oder Laufbanddaten, keine manuellen Ereignisse)',
      datenschutz: 'Dateinamen enthalten teils Vornamen → im Repository nur pseudonymisiert',
    },
  }
}

// ---------------------------------------------------------------- D Dual-System Mocap
async function dualMocap({ dateien, rel }) {
  const trc = dateien.filter((p) => /\.trc$/i.test(p))
  const csv = dateien.filter((p) => /03_markerless.*\.csv$/i.test(p))
  const pers = (p) => /\/(\d+)\/(front|side\/)?/.exec(rel(p))?.[1]
  const aktion = (p) => basename(p).replace(/\.(trc|csv)$/i, '')
  let trcKopf = null
  // Erste Kopfzeile enthält den Originaldateinamen (mit Personenkürzel) → weglassen.
  if (trc[0]) trcKopf = readFileSync(trc[0], 'utf8').split(/\r?\n/).slice(1, 3).map((z) => z.split('\t').filter(Boolean).slice(0, 10).join(' | '))
  let csvKopf = null
  if (csv[0]) csvKopf = readFileSync(csv[0], 'utf8').split(/\r?\n/, 1)[0]
  return {
    aggregat: {
      personen: new Set([...trc, ...csv].map(pers).filter(Boolean)).size,
      markerTrc: trc.length,
      markerlosCsv: csv.length,
      aktionenMarker: zaehle(trc.map(aktion)),
      aktionenMarkerlos: zaehle(csv.map(aktion)),
      ansichtenMarkerlos: zaehle(csv.map((p) => (/\/(front|side)\//.exec(p)?.[1] ?? '?'))),
      videos: 0,
      c3d: dateien.filter((p) => /\.c3d$/i.test(p)).length,
      trcKopf,
      csvKopf,
      herkunftReferenz: 'OptiTrack-Marker (7 Kameras, 120 Hz laut Eintrag; TRC) – unabhängige Markerreferenz',
      herkunftMarkerlos: 'YOLOv8-Pose 2D-Schlüsselpunkte aus 2 Smartphones (30 Hz) – fremdes Posenmodell, nicht MediaPipe',
      hinweis: 'Eintrag nennt C3D und synchronisierte Videos; tatsächlich enthalten: TRC (Marker) und CSV (2D-Punkte), keine Videos, keine C3D.',
    },
  }
}

// ---------------------------------------------------------------- F UI-PRMD
async function uiprmd({ dateien, rel }) {
  const txt = dateien.filter((p) => /\.txt$/i.test(p))
  const teil = (p) => rel(p).split('/').slice(1, 4).join('/')
  const bewegung = (p) => /m(\d\d)_/i.exec(basename(p))?.[1]
  return {
    aggregat: {
      dateien: dateien.length,
      textdateien: txt.length,
      bereiche: zaehle(txt.map((p) => teil(p).split('/').slice(0, 2).join('/'))),
      bewegungen: Object.keys(zaehle(txt.map(bewegung).filter(Boolean))).length,
      personen: new Set(txt.map((p) => /_s(\d\d)/i.exec(basename(p))?.[1]).filter(Boolean)).size,
      segmentierteEpisoden: txt.filter((p) => /_e\d\d_/i.test(basename(p))).length,
      herkunftReferenz: 'Vicon (8 Kameras, 100 Hz) Positionen/Winkel; Kinect v2 Skelett 30 Hz; Segmentierung in Episoden durch die Autoren',
      videos: 0,
    },
  }
}

// ---------------------------------------------------------------- G Georgia Tech
async function gatech({ dateien, rel }) {
  const mat = dateien.filter((p) => /\.mat$/i.test(p))
  const csv = dateien.filter((p) => /ProcessedData-auswahl\/.*\.csv$/i.test(p))
  const task = (p) => basename(p).replace(/^AB\d+_/, '').replace(/(_\d+.*)?_(parsing|segmentation).*$/, '').replace(/\.mat$/, '')
  const ptask = (p) => rel(p).split('/')[3]?.replace(/_\d+(_.*)?$/, '')
  return {
    aggregat: {
      personen: new Set(dateien.map((p) => /\/(AB\d+)\//.exec(p)?.[1]).filter(Boolean)).size,
      segmentationMat: mat.length,
      segmentationAufgaben: zaehle(mat.map(task)),
      processedAuswahlCsv: csv.length,
      processedAufgaben: zaehle(csv.map(ptask)),
      videosNurErklaerung: dateien.filter((p) => /\.mp4$/i.test(p)).length,
      herkunftReferenz: 'Vicon-Marker 200 Hz, OpenSim-Kinematik/Kinetik, Kraftmessplatten (GRF 1000 Hz, verarbeitet 200 Hz), Aktivitätsmarken',
      hinweis: 'Die beiden MP4 sind Erklärvideos (nicht während der Messung aufgenommen). Nicht geladen: C3Ds (36 GB), RawData (29 GB), Rest von ProcessedData.',
    },
  }
}

// ---------------------------------------------------------------- K FootNet
async function footnet({ dateien }) {
  const npy = dateien.filter((p) => /\.npy$/i.test(p))
  const kopf = (p) => {
    const b = readFileSync(p).subarray(0, 256)
    const n = b[6] === 1 ? b.readUInt16LE(8) : b.readUInt32LE(8)
    return b.subarray(b[6] === 1 ? 10 : 12, (b[6] === 1 ? 10 : 12) + n).toString('latin1').trim()
  }
  const objekt = npy.filter((p) => /'descr': '\|O'/.test(kopf(p)))
  return {
    aggregat: {
      npy: npy.length,
      npyObjektPickle: objekt.length,
      tensorflowModelle: dateien.filter((p) => /saved_model\.pb$/.test(p)).length,
      notebooks: dateien.filter((p) => /\.ipynb$/.test(p)).length,
      matlab: dateien.filter((p) => /\.mat$/.test(p)).length,
      nutzbarkeit: objekt.length === npy.length
        ? 'Alle Datendateien sind NumPy-Objektarrays (Pickle) – nach R13-Regel nicht geladen (keine unsichere Deserialisierung). Nur y_and_yhat.mat (MATLAB v5) wäre sicher lesbar.'
        : 'teilweise lesbar',
    },
  }
}

async function fatigueSquat({ dateien }) {
  // Unabhängige Wiederholungsreferenz: Start-, Tiefpunkt- und Endzeit je Wiederholung (OptiTrack/Kraftplatte).
  const wdh = dateien.filter((p) => /squat_repetitions\.csv$/.test(p))
  let n = 0
  const proSatz = {}
  const personen = new Set()
  const saetze = new Set()
  const dauern = []
  let unplausibel = 0
  for (const p of wdh) {
    const person = p.match(/participants\/(S\d+)\//)?.[1]
    personen.add(person)
    const zeilen = readFileSync(p, 'utf8').trim().split(/\r?\n/).slice(1)
    const jeSatz = {}
    for (const z of zeilen) {
      const [satz, , a, b, e] = z.split(',')
      const [ta, tb, te] = [a, b, e].map(Number)
      if (!(ta < tb && tb < te)) unplausibel++
      dauern.push(te - ta)
      jeSatz[satz] = (jeSatz[satz] ?? 0) + 1
      saetze.add(`${person}/${satz}`)
      n++
    }
    for (const k of Object.values(jeSatz)) proSatz[k] = (proSatz[k] ?? 0) + 1
  }
  dauern.sort((x, y) => x - y)
  const q = (f) => Number(dauern[Math.floor(f * (dauern.length - 1))]?.toFixed(2))
  return {
    aggregat: {
      personen: personen.size,
      saetze: saetze.size,
      wiederholungen: n,
      wiederholungenJeSatz: proSatz,
      dauerWdhSekunden: { p10: q(0.1), median: q(0.5), p90: q(0.9) },
      zeitmarkenUnplausibel: unplausibel,
      markerDateien: dateien.filter((p) => /P\d+_markers\.csv\.gz$/.test(p)).length,
      kraftplattenDateien: dateien.filter((p) => /P\d+_force_plates\.csv\.gz$/.test(p)).length,
      abtastrate: '100 Hz (README)',
      marker: 37,
    },
  }
}

async function sana({ dateien }) {
  const csv = dateien.filter((p) => /\.csv$/i.test(p))
  const klassen = {}
  let zeilen = 0
  for (const p of csv) {
    const teile = p.split('/')
    const k = teile[teile.indexOf('sana-csv') + 1] ?? teile[teile.length - 2]
    klassen[k] = (klassen[k] ?? 0) + 1
    zeilen += Math.max(0, readFileSync(p, 'utf8').trim().split(/\r?\n/).length - 1)
  }
  return { aggregat: { csv: csv.length, zeilen, dateienJeOrdner: klassen, referenz: 'keine (MediaPipe-Ausgabe)' } }
}

async function arkitVicon({ dateien }) {
  // ARKit (iPad, frontal + 30°) gegen Vicon (Plug-in-Gait-Modellausgaben).
  const arkit = dateien.filter((p) => /\/ARKit\/[^/]+\.csv$/.test(p))
  const vicon = dateien.filter((p) => /\/Vicon\/[^/]+\.csv$/.test(p))
  const personen = new Set(dateien.map((p) => p.match(/\/(Sub\d+)\//)?.[1]).filter(Boolean))
  const uebungen = {}
  let zeilen = 0
  let checkpoints = 0
  let dt = []
  for (const p of arkit) {
    const z = readFileSync(p, 'utf8').trim().split(/\r?\n/)
    const kopf = z[0].split(',')
    const iU = kopf.indexOf('exerciseName'), iC = kopf.indexOf('checkpointID'), iT = kopf.indexOf('timestamp')
    let tAlt
    for (const zeile of z.slice(1)) {
      const f = zeile.split(',')
      uebungen[f[iU]] = (uebungen[f[iU]] ?? 0) + 1
      if (f[iC] && f[iC] !== 'nil') checkpoints++
      const t = Number(f[iT])
      if (tAlt != null && dt.length < 5000 && t > tAlt) dt.push(t - tAlt)
      tAlt = t
      zeilen++
    }
  }
  dt.sort((a, b) => a - b)
  const viconUebungen = {}
  for (const p of vicon) {
    const u = basename(p).replace(/\.csv$/i, '').replace(/^Sub\d+\s*/, '').toLowerCase()
    viconUebungen[u] = (viconUebungen[u] ?? 0) + 1
  }
  return {
    aggregat: {
      personen: personen.size,
      arkitDateien: arkit.length,
      arkitZeilen: zeilen,
      arkitZeilenJeUebung: uebungen,
      arkitAbtastrateHz: dt.length ? Math.round(1 / dt[Math.floor(dt.length / 2)]) : null,
      arkitCheckpointZeilen: checkpoints,
      viconDateien: vicon.length,
      viconDateienJeUebung: viconUebungen,
      viconXcp: dateien.filter((p) => /\.xcp$/i.test(p)).length,
      viconFormat: 'Vicon Nexus «Model Outputs» (Plug-in Gait: Gelenkzentren, Winkel, Kräfte, Momente), 250 Zeilen/s laut Kopf',
    },
  }
}

async function dvjVr({ dateien }) {
  // Drop Vertical Jump unter VR-Höhenreizen: C3D/TRC/MOT/ASCII je Versuch, Kraftplatten, EMG.
  const echt = dateien.filter((p) => !p.includes('/__MACOSX/') && !/\.DS_Store$/.test(p))
  const kin = echt.filter((p) => /Kinematic Data\/Subject\d+\/ASCII\/[^/]+\/\d+\.csv$/.test(p))
  const jeBedingung = {}
  const personen = new Set()
  for (const p of kin) {
    const m = p.match(/Subject(\d+)\/ASCII\/([^/]+)\//)
    personen.add(m[1])
    jeBedingung[m[2]] = (jeBedingung[m[2]] ?? 0) + 1
  }
  let kopf = null
  if (kin[0]) {
    const z = readFileSync(kin[0], 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)
    kopf = { abschnitt: z[0].trim(), rateHz: Number(z[1]), geraete: z[2].split(',').filter(Boolean) }
  }
  return {
    aggregat: {
      personen: personen.size,
      versucheAscii: kin.length,
      versucheJeBedingung: jeBedingung,
      c3d: echt.filter((p) => /\.c3d$/i.test(p)).length,
      trc: echt.filter((p) => /\.trc$/i.test(p)).length,
      mot: echt.filter((p) => /\.mot$/i.test(p)).length,
      emgCsv: echt.filter((p) => /EMG Data\/.+\.csv$/.test(p)).length,
      kalibrierversuche: echt.filter((p) => / Cal \d+\./.test(p)).length,
      asciiKopf: kopf,
      macosxBallast: dateien.length - echt.length,
      teilnehmerliste: 'participant log.xlsx: numerische IDs, Geschlecht, Alter, Körpermaße, Körperzusammensetzung, Instabilitätsseite (Gesundheitsdatum, pseudonym)',
      fremdcode: 'calculate angles.m (nicht ausgeführt)',
    },
  }
}

export const SPEZIAL = {
  'O-dvj-vr': dvjVr,
  'N-arkit-vicon': arkitVicon,
  'M-fatigue-squat': fatigueSquat,
  'Q-sana-landmarks': sana,
  'E-running-posture': running,
  'D-dual-mocap': dualMocap,
  'F-ui-prmd': uiprmd,
  'G-gatech-lowerlimb': gatech,
  'K-footnet': footnet,
  'B-mydeadlift': mydeadlift,
  'A-multiview-fitness': multiview,
  'C-squat-3d-keypoints': squat3d,
}
