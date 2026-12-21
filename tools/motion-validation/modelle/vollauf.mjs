#!/usr/bin/env node
/**
 * R13-H Vollauf: Auswertung über alle 131 zulässigen MyDeadlift-Entwicklungsvideos (nur Prüfstand, NICHT Produkt).
 *
 *   node tools/motion-validation/modelle/vollauf.mjs [--schreiben]
 *
 * Liest nur, was bereits auf der Platte liegt (Zählungen, Punkte, Flusssignale) und schreibt
 * `docs/r13/h-vollauf.json` (Maschinen-Datei) sowie einen Markdown-Tabellenblock auf stdout.
 *
 * Testsperre: Jedes Entwicklungsvideo, dessen Ergebnisse gelesen werden, wird über die zentrale Sperre
 * (lib/testsperre.mjs) freigegeben. Gesperrte Videos (Testgruppe) werden nur über ihre Entscheidung aus dem
 * Manifest geprüft und NICHT geöffnet oder ausgewertet.
 *
 * Zählung je Video: Anzahl Wiederholungen der Regel «deadlift» durch den Produktzähler (wie bericht.py).
 * Richtig = genau 1 Wiederholung. Die Präzision je Video ist ein Anteil mit Wilson-95-%-Intervall, keine
 * Präzision/Recall-Kennzahl über Wiederholungen.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Testsperre } from '../lib/testsperre.mjs'

const HIER = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HIER, '../../..')
const DATEN = process.env.KYDON_DATEN ?? '/home/user/kydon-daten'
const ERGEBNISSE = path.join(DATEN, '_ergebnisse')
const AUS = path.join(ERGEBNISSE, 'r13-20h')
const DS = 'mydeadlift'
const FORMAT = 'kydon.h-vollauf.v1'
const HEX = /^[0-9a-f]{64}\.json$/

// Pflichtläufe und Benchmark (Quellen in der Zählung). quelle = Name in zaehlung/ (siehe zaehlen.mjs)
const PFLICHT = [
  ['MediaPipe lite (R13-P)', 'mediapipe-lite-r13p', ['ergebnisse', DS], 'wiederverwendet (R13-P, 131)'],
  ['MediaPipe lite (Neulauf)', 'mediapipe-lite', ['aus', 'punkte/mediapipe-lite', DS], 'Neulauf dieser Pipeline, 131'],
  ['MoveNet Thunder', 'movenet-thunder', ['aus', 'punkte/movenet-thunder'], 'vollständig'],
  ['MoveNet Lightning', 'movenet-lightning', ['aus', 'punkte/movenet-lightning'], 'vollständig'],
  ['MediaPipe full', 'mediapipe-full', ['aus', 'punkte/mediapipe-full', DS], 'vollständig'],
  ['MediaPipe heavy', 'mediapipe-heavy', ['aus', 'punkte/mediapipe-heavy', DS], 'vollständig'],
]
const BENCHMARK = [
  ['RTMPose-m Halpe26', 'rtmpose-m-r13x1', ['ergebnisse', DS, 'altpose/rtmpose-m-halpe26'], 'Benchmark, wiederverwendet (131), K2-Vorbehalt'],
  ['RTMPose-s Halpe26', 'rtmpose-s-halpe26', ['aus', 'punkte/rtmpose-s-halpe26'], 'Benchmark, nur Stichprobe 30, K2-Vorbehalt'],
  ['RTMPose-t Halpe26', 'rtmpose-t-halpe26', ['aus', 'punkte/rtmpose-t-halpe26'], 'Benchmark, nur Stichprobe 30, K2-Vorbehalt'],
  ['LiteHRNet-18 COCO', 'litehrnet-18-coco', ['aus', 'punkte/litehrnet-18-coco'], 'Benchmark, nur Stichprobe 30, K2-Vorbehalt'],
]
const ART_NAMEN = { mp: 'MediaPipe-Sichtbarkeit', schwelle: 'Schwelle 0,3', skaliert: 'skaliert', roh: 'roh (Konfidenz)' }
const FLUSS_EREIGNIS_UEBERLAPP = 0.5 // vor der Auswertung festgelegt (wie bericht.py)

const sha256Datei = (p) => createHash('sha256').update(readFileSync(p)).digest('hex')
const lese = (p) => JSON.parse(readFileSync(p, 'utf8'))

/** Wilson-95-%-Intervall (wie bericht.py). */
export function wilson(k, n, z = 1.96) {
  if (n === 0) return [null, null]
  const p = k / n
  const m = (p + (z * z) / (2 * n)) / (1 + (z * z) / n)
  const r = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / (1 + (z * z) / n)
  return [Math.round((m - r) * 1000) / 1000, Math.round((m + r) * 1000) / 1000]
}

function binom(n, i) {
  let c = 1
  for (let j = 1; j <= i; j++) c = (c * (n - j + 1)) / j
  return c
}

/** Exakter zweiseitiger McNemar-Test. b = nur A richtig, c = nur B richtig. */
export function mcnemar(b, c) {
  const n = b + c
  if (n === 0) return 1
  const k = Math.min(b, c)
  let s = 0
  for (let i = 0; i <= k; i++) s += binom(n, i)
  const p = s / 2 ** n
  return Math.round(Math.min(1, 2 * p) * 10000) / 10000
}

/** K1 «min» und K2 «ersatz» (fluss.py). */
export function kombiniere(pose, grund, fluss, regel) {
  if (regel === 'min') return Math.min(pose, fluss)
  if (regel === 'ersatz') {
    const poseFehlt = pose === 0 && (grund === null || grund.startsWith('Pose') || grund === 'kein Bewegungskandidat')
    return poseFehlt ? fluss : pose
  }
  throw new Error(regel)
}

/** Zählung je Quelle, Variante, Video (wie bericht.zaehlungen). Nur Dateien aus `erlaubt`. */
function zaehlungen(erlaubt) {
  const aus = {}
  const wurzel = path.join(AUS, 'zaehlung')
  if (!existsSync(wurzel)) return aus
  for (const q of readdirSync(wurzel).sort()) {
    const qd = path.join(wurzel, q)
    if (!statSync(qd).isDirectory()) continue
    for (const f of readdirSync(qd).filter((x) => HEX.test(x)).sort()) {
      const d = lese(path.join(qd, f))
      const sha = d.videohash
      if (!erlaubt.has(sha)) continue
      for (const [art, v] of Object.entries(d.varianten)) {
        const r = v.auswertung.regeln.find((x) => x.regel === 'deadlift')
        if (!r) continue
        const s = r.summary
        const n = s.reps.length
        let grund = null
        if (n === 0) {
          if (s.rejected?.length) grund = 'Regel: ' + [...s.rejected].sort().join(',')
          else if (s.unassessable?.length) grund = 'Pose: ' + [...s.unassessable].sort().join(',')
          else grund = 'kein Bewegungskandidat'
        }
        ;((aus[q] ??= {})[art] ??= {})[sha] = {
          wdh: n,
          grund,
          reps: s.reps.map((x) => [x.startT ?? null, x.endT ?? null]),
        }
      }
    }
  }
  return aus
}

/** Flusszyklen je Video (R13-X1, posenunabhängig). */
function flussDaten(erlaubt) {
  const zyklen = {}
  const zykl = {}
  for (const sha of erlaubt) {
    const p = path.join(ERGEBNISSE, DS, 'optflow', `${sha}.json`)
    if (!existsSync(p)) continue
    const d = lese(p)
    zyklen[sha] = d.zyklen
    const u = d.verfahren?.farnebackVertikal?.umkehrpunkte ?? []
    zykl[sha] = d.einig && d.zyklen === 1 && u.length >= 3 ? [Number(u[0][1]), Number(u[u.length - 1][1])] : null
  }
  return { zyklen, zykl }
}

/** erkannt | zufaellig | ungeprueft | null (Zahl ≠ 1), wie bericht.ereignis. */
function ereignis(w, sha, zykl) {
  if (w.wdh !== 1) return null
  const z = zykl[sha]
  if (!z || !w.reps.length || w.reps[0][0] === null) return 'ungeprueft'
  const [a, b] = w.reps[0]
  const ueber = Math.max(0, Math.min(b, z[1]) - Math.max(a, z[0]))
  return ueber >= FLUSS_EREIGNIS_UEBERLAPP * Math.max(b - a, 1e-6) ? 'erkannt' : 'zufaellig'
}

/** Ein Ordner mit Punktdateien: je Video die SHA-256 der Datei (Fortschritts- und Prüfsummennachweis). */
function fortschritt(ordner, ids) {
  const out = {}
  for (const sha of ids) {
    const p = path.join(ordner, `${sha}.json`)
    if (existsSync(p)) out[sha] = sha256Datei(p)
  }
  return out
}

/** Modell-Prüfsumme und Vorverarbeitung aus den Kopfangaben der Punktdateien (keine Bilddaten). */
function vergleichbarkeit(ordner, ids) {
  const modelle = {}
  const vorv = {}
  const plus = (o, k) => (o[k] = (o[k] ?? 0) + 1)
  for (const sha of ids) {
    const p = path.join(ordner, `${sha}.json`)
    if (!existsSync(p)) continue
    const d = lese(p)
    const um = d.umgebung ?? {}
    if (um.modell) {
      plus(modelle, um.modell.sha256 ?? '?')
      plus(vorv, JSON.stringify({ analyse: d.ergebnis.meta?.analyse, delegate: d.ergebnis.erkennung?.delegate }))
    } else if (um.pose) {
      plus(modelle, um.pose.sha256 ?? '?')
      plus(vorv, JSON.stringify({ eingang: um.pose.eingang, schema: um.schema }))
    }
  }
  return { modellSha256: modelle, vorverarbeitung: vorv }
}

/** Kennzahlen je Quelle und Variante über dieselben Videos (gleiche Auswahl `ids`). */
function auswerten(Z, ids, personen, kategorie, zykl, zyklen, liteRef) {
  const erg = {}
  // Hybride (hybride.py, simuliert aus gespeicherten Punkten); RTMPose/LiteHRNet-Hybride nur Benchmark
  const hybriden = Object.keys(Z).filter((q) => q.startsWith('hybrid-')).sort().map((q) => [
    q.slice('hybrid-'.length), q, null,
    'Hybride, simuliert aus gespeicherten Punkten (hybride.py)',
  ])
  for (const [anzeige, q, _ort, status] of [...PFLICHT, ...BENCHMARK, ...hybriden]) {
    if (!Z[q]) {
      erg[q] = { anzeige, status, fehlt: true }
      continue
    }
    const varianten = {}
    for (const [art, werte] of Object.entries(Z[q]).sort()) {
      const vorh = ids.filter((s) => s in werte)
      const n = vorh.length
      const richtig = vorh.filter((s) => werte[s].wdh === 1).length
      const null_ = vorh.filter((s) => werte[s].wdh === 0)
      const mehr = vorh.filter((s) => werte[s].wdh > 1)
      const gruende = {}
      for (const s of null_) gruende[werte[s].grund ?? 'kein Grund'] = (gruende[werte[s].grund ?? 'kein Grund'] ?? 0) + 1
      const ev = {}
      for (const s of vorh) {
        const e = ereignis(werte[s], s, zykl)
        if (e) ev[e] = (ev[e] ?? 0) + 1
      }
      const [wlo, whi] = wilson(richtig, n)
      const jePerson = {}
      for (const p of [...new Set(vorh.map((s) => personen[s]))].sort()) {
        const ps = vorh.filter((s) => personen[s] === p)
        const k = ps.filter((s) => werte[s].wdh === 1).length
        jePerson[p] = { richtig: k, n: ps.length, anteil: Math.round((k / ps.length) * 1000) / 1000 }
      }
      const jeKat = {}
      for (const c of [...new Set(vorh.map((s) => kategorie[s]))].sort()) {
        const cs = vorh.filter((s) => kategorie[s] === c)
        const k = cs.filter((s) => werte[s].wdh === 1).length
        jeKat[c] = { richtig: k, n: cs.length, anteil: Math.round((k / cs.length) * 1000) / 1000 }
      }
      const bereich = (o) => {
        const v = Object.values(o).map((x) => x.anteil)
        return [Math.min(...v), Math.max(...v)]
      }
      // gepaart gegen MediaPipe lite (R13-P), dieselbe Sichtbarkeitsvariante «mp» und «schwelle»
      const paar = {}
      if (q !== 'mediapipe-lite-r13p') {
        for (const lart of ['mp', 'schwelle']) {
          const ref = liteRef[lart]
          if (!ref) continue
          const gem = vorh.filter((s) => s in ref)
          const bb = gem.filter((s) => ref[s] === 1 && werte[s].wdh !== 1).length
          const cc = gem.filter((s) => ref[s] !== 1 && werte[s].wdh === 1).length
          paar[`lite-${lart}`] = { n: gem.length, nur_lite_richtig: bb, nur_dieses_richtig: cc, mcnemar_p: mcnemar(bb, cc) }
        }
      }
      // optischer Fluss: Posen, Fluss allein, K1, K2 über dieselben Videos
      const flZeilen = vorh.filter((s) => s in zyklen).map((s) => [werte[s].wdh, zyklen[s], werte[s].grund])
      const fluss = {}
      if (flZeilen.length) {
        const regeln = {
          posen: (w) => w[0],
          fluss: (w) => w[1],
          K1_min: (w) => kombiniere(w[0], w[2], w[1], 'min'),
          K2_ersatz: (w) => kombiniere(w[0], w[2], w[1], 'ersatz'),
        }
        for (const [name, fn] of Object.entries(regeln)) {
          const r = flZeilen.filter((w) => fn(w) === 1).length
          fluss[name] = { richtig: r, n: flZeilen.length, wilson95: wilson(r, flZeilen.length) }
        }
      }
      varianten[art] = {
        anzeige: ART_NAMEN[art] ?? art,
        n,
        richtig,
        anteil: n ? Math.round((richtig / n) * 10000) / 10000 : null,
        wilson95: [wlo, whi],
        fehlzaehlung: { gesamt: n - richtig, null: null_.length, null_gruende: gruende, mehrfach: mehr.length },
        ereignis_bei_richtig: ev,
        je_person: jePerson,
        je_ausfuehrung: jeKat,
        bereich_person: bereich(jePerson),
        bereich_ausfuehrung: bereich(jeKat),
        gegen_lite_r13p: Object.keys(paar).length ? paar : null,
        optischer_fluss: fluss,
      }
    }
    const benchmark = BENCHMARK.some((x) => x[1] === q) || (q.startsWith('hybrid-') && /rtmpose|litehrnet/.test(q))
    erg[q] = { anzeige, kategorie: benchmark ? 'benchmark' : 'pflicht', status, varianten }
  }
  return erg
}

function zyklenVerteilung(zyklen) {
  const out = {}
  for (const v of Object.values(zyklen)) out[String(v)] = (out[String(v)] ?? 0) + 1
  return out
}

function punktordner(ort) {
  // ort = [Wurzel, Unterpfad?]; Wurzel 'ergebnisse' = _ergebnisse, 'aus' = r13-20h, sonst Unterpfade
  const [wurzel, ...rest] = ort
  const basis = wurzel === 'ergebnisse' ? ERGEBNISSE : AUS
  return rest.length ? path.join(basis, ...rest) : basis
}

function main() {
  const schreiben = process.argv.includes('--schreiben')
  const manifest = lese(path.join(DATEN, '_manifeste', `${DS}.json`))
  const eintraege = manifest.eintraege
  const entw = eintraege.filter((e) => e.gruppe === 'entwicklung' && e.person !== 'S04' && e.person !== 'S07').sort((a, b) => (a.rel < b.rel ? -1 : 1))

  // Testsperre: Entwicklungsvideos freigeben (Protokoll), gesperrte nur entscheiden, nie öffnen
  const sperre = new Testsperre({ werkzeug: 'modelle-vollauf' })
  for (const e of entw) sperre.freigeben(DS, e.rel, { manifestGruppe: e.gruppe, sha256Manifest: e.sha256, grund: 'R13-H Vollauf' })
  const gesperrteEntscheidungen = eintraege.filter((e) => e.gruppe !== 'entwicklung').map((e) => sperre.entscheide(DS, e.rel, { manifestGruppe: e.gruppe }))
  const gesperrtOhneZugriff = gesperrteEntscheidungen.every((x) => !x.erlaubt)

  const ids = entw.map((e) => e.sha256)
  const idSet = new Set(ids)
  const personen = Object.fromEntries(entw.map((e) => [e.sha256, e.person]))
  const kategorie = Object.fromEntries(entw.map((e) => [e.sha256, e.labels?.kategorie ?? '?']))
  // Testeinträge: das Manifest führt für sie keine Prüfsummen (nur Pfade). Gezählt wird je Eintrag.
  const gesperrt = eintraege.filter((e) => e.gruppe !== 'entwicklung')
  const gesperrtMitHash = gesperrt.filter((e) => typeof e.sha256 === 'string' && /^[0-9a-f]{64}$/.test(e.sha256)).length

  const Z = zaehlungen(idSet)
  const { zyklen, zykl } = flussDaten(idSet)
  // Trefferprüfung gesperrter Videos nur möglich, wenn Prüfsummen vorliegen. Ohne Prüfsummen wird nichts behauptet.
  let gesperrtTreffer = null
  if (gesperrtMitHash === gesperrt.length) {
    const hashes = new Set(gesperrt.map((e) => e.sha256))
    gesperrtTreffer = 0
    for (const qd of readdirSync(path.join(AUS, 'zaehlung')).filter((q) => existsSync(path.join(AUS, 'zaehlung', q)))) {
      for (const f of readdirSync(path.join(AUS, 'zaehlung', qd)).filter((x) => HEX.test(x))) {
        if (hashes.has(f.slice(0, 64))) gesperrtTreffer++
      }
    }
  }
  const liteRef = {
    mp: Object.fromEntries(Object.entries(Z['mediapipe-lite-r13p']?.mp ?? {}).map(([s, w]) => [s, w.wdh])),
    schwelle: Object.fromEntries(Object.entries(Z['mediapipe-lite-r13p']?.schwelle ?? {}).map(([s, w]) => [s, w.wdh])),
  }
  const erg = auswerten(Z, ids, personen, kategorie, zykl, zyklen, liteRef)

  // Vergleichbarkeit, Prüfsummen, Zählcode
  const vergl = {}
  const fort = {}
  const zaehlFort = {}
  const codes = new Set()
  for (const [, q, ort] of [...PFLICHT, ...BENCHMARK]) {
    const ord = punktordner(ort)
    if (existsSync(ord)) {
      vergl[q] = vergleichbarkeit(ord, ids)
      fort[q] = fortschritt(ord, ids)
    }
    const zd = path.join(AUS, 'zaehlung', q)
    if (existsSync(zd)) {
      zaehlFort[q] = {}
      for (const sha of ids) {
        const p = path.join(zd, `${sha}.json`)
        if (existsSync(p)) {
          zaehlFort[q][sha] = sha256Datei(p)
          codes.add(lese(p).codeHash)
        }
      }
    }
  }

  // Abgleich Neulauf lite gegen R13-P: Zahl je Video
  const liteVergleich = {}
  for (const art of ['mp', 'schwelle']) {
    const alt = Z['mediapipe-lite-r13p']?.[art] ?? {}
    const neu = Z['mediapipe-lite']?.[art] ?? {}
    const gem = ids.filter((s) => s in alt && s in neu)
    liteVergleich[art] = { gemeinsam: gem.length, gleiche_zaehlung: gem.filter((s) => alt[s].wdh === neu[s].wdh).length }
  }

  const ausgabe = {
    format: FORMAT,
    erstellt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    datensatz: DS,
    gruppe: 'entwicklung',
    n_videos: ids.length,
    testgruppe: {
      eintraege: gesperrt.length,
      mit_pruefsumme: gesperrtMitHash,
      nur_entschieden_nicht_geoeffnet: gesperrtOhneZugriff,
      treffer_in_zaehlquellen: gesperrtTreffer ?? 'nicht pruefbar (keine Pruefsummen im Manifest)',
    },
    zaehlcode_hashes: [...codes].filter(Boolean).sort(),
    flusszyklen: zyklenVerteilung(zyklen),
    hinweis_wiederholungen:
      'Je Video eine Wiederholung laut Datensatzangabe (nicht unabhängig geprüft). Unabhängiger Abgleich: Flusszyklen je Video (zyklen == 1).',
    lite_neulauf_gegen_r13p: liteVergleich,
    modelle: erg,
    vergleichbarkeit: vergl,
    pruefsummen_punkte: fort,
    pruefsummen_zaehlung: zaehlFort,
  }

  // Markdown-Tabellenblock
  console.log('| Quelle | Variante | richtig von 131 | Wilson 95 % | Fehlzählungen (Null / mehrfach) | Bereich je Person | Bereich je Ausführung | McNemar p gegen lite (gleiche Variante) |')
  console.log('|---|---|---|---|---|---|---|---|')
  for (const [q, m] of Object.entries(erg)) {
    if (m.fehlt) {
      console.log(`| ${m.anzeige} | – | fehlt | – | – | – | – | – |`)
      continue
    }
    for (const [art, v] of Object.entries(m.varianten)) {
      const p = v.gegen_lite_r13p?.['lite-schwelle']
      console.log(
        `| ${m.anzeige} | ${v.anzeige} | ${v.richtig} (n=${v.n}) | ${v.wilson95[0].toFixed(2)}–${v.wilson95[1].toFixed(2)} | ${v.fehlzaehlung.null} / ${v.fehlzaehlung.mehrfach} | ` +
          `${v.bereich_person[0].toFixed(2)}–${v.bereich_person[1].toFixed(2)} | ${v.bereich_ausfuehrung[0].toFixed(2)}–${v.bereich_ausfuehrung[1].toFixed(2)} | ${p ? p.mcnemar_p.toFixed(3) : '–'} |`,
      )
    }
  }
  console.error('Lite Neulauf gegen R13-P (gleiche Zählung je Video):', JSON.stringify(liteVergleich))
  if (schreiben) {
    const ziel = path.join(REPO, 'docs', 'r13', 'h-vollauf.json')
    mkdirSync(path.dirname(ziel), { recursive: true })
    writeFileSync(ziel, JSON.stringify(ausgabe, null, 1) + '\n')
    console.error(`geschrieben: ${ziel}`)
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main()
