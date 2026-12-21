#!/usr/bin/env node
/**
 * R13 · Zählabweichungen: Fallvergleich je Video (nur Lesen, nur Entwicklungsgruppe, nur Node).
 *
 *   nice -n 19 node tools/motion-validation/zaehlabweichung/fallvergleich.mjs [--schreiben]
 *
 * Erzeugt docs/r13/zaehlabweichungen-fallvergleich.json und .md (mit --schreiben). Ohne Flag: Ausgabe auf stdout.
 *
 * Quellen je Video (nur wenn die Datei vorhanden ist; jede Zählung trägt Zählcode-Hash bzw. Algorithmusfassung):
 *   S0      1.0.0, Commit a1698bb: gesicherte Ergebnisse _sicherung/2026-12-20/mydeadlift (nur MediaPipe lite, Sichtbarkeit)
 *   R13.21C d88cc53b1ca12966: _ergebnisse/r13-21c/laeufe.json (Varianten «mp» und «mp-schwelle-0.30»)
 *   JETZT   4e5e00df…: _ergebnisse/r13-20h/zaehlung/<quelle>/<hash>.json (alle Varianten je Quelle)
 *
 * Testsperre: Jedes Entwicklungsvideo, dessen Ergebnisse gelesen werden, wird über lib/testsperre.mjs freigegeben.
 * Gesperrte Einträge (S04/S07 usw.) werden nicht gelesen; Dateien werden vor dem Öffnen über den Namen gefiltert.
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Testsperre } from '../lib/testsperre.mjs'

const HIER = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HIER, '../../..')
const DATEN = process.env.KYDON_DATEN ?? '/home/user/kydon-daten'
const DS = 'mydeadlift'
const REGEL = 'EX_STR_BAR_003_KREUZHEBEN'
const HEX64 = /^[0-9a-f]{64}$/
const FORMAT = 'kydon.zaehlabweichung.fallvergleich.v1'
const lese = (p) => JSON.parse(readFileSync(p, 'utf8'))
const kurz = (s) => (s ? String(s).slice(0, 12) : null)
const sha256Datei = (p) => createHash('sha256').update(readFileSync(p)).digest('hex')

// Fälle aus belege.json (Erklärung je Video). Schlüssel: Video-Präfix (12 Hex).
const belege = lese(path.join(HIER, 'belege.json'))
const FALL = {}
for (const f of belege.faelle) if (f.datei) (FALL[`${f.modell}|${f.datei}`] ??= []).push(f.id)

/**
 * Grund einer Nullzählung aus dem Zählprotokoll. `rejected` und `unassessable` sind Objekte «Grund → Anzahl»
 * (Ablehnung durch Regel bzw. Pose), `skipped` enthält die übersprungenen Kandidaten mit Urteil.
 * Ohne Eintrag in diesen Feldern steht «kein Eintrag im Zählprotokoll»: eine Verwerfung, die dort
 * nicht erscheint, ist daraus nicht zu erkennen (z. B. Segmentprüfung bei ec553, siehe belege.json F3).
 */
function nullGrund(summary) {
  const schluessel = (x) => (Array.isArray(x) ? x : Object.keys(x ?? {}))
  const teile = []
  const rej = schluessel(summary.rejected)
  if (rej.length) teile.push('Regel: ' + [...rej].sort().join(','))
  const un = schluessel(summary.unassessable)
  if (un.length) teile.push('Pose: ' + [...un].sort().join(','))
  if (!teile.length) {
    const sk = [...new Set((summary.skipped ?? []).map((s) => s.assessment?.reason).filter(Boolean))].sort()
    if (sk.length) teile.push('übersprungen: ' + sk.join(','))
  }
  return teile.length ? teile.join('; ') : 'kein Eintrag im Zählprotokoll'
}

function main() {
  const schreiben = process.argv.includes('--schreiben')
  const manifest = lese(path.join(DATEN, '_manifeste', `${DS}.json`))
  const entw = manifest.eintraege
    .filter((e) => e.gruppe === 'entwicklung' && e.person !== 'S04' && e.person !== 'S07')
    .sort((a, b) => (a.rel < b.rel ? -1 : 1))
  const sperre = new Testsperre({ werkzeug: 'zaehlabweichung-fallvergleich' })
  for (const e of entw) sperre.freigeben(DS, e.rel, { manifestGruppe: e.gruppe, sha256Manifest: e.sha256, grund: 'R13 Zählabweichung Fallvergleich' })
  const ids = entw.map((e) => e.sha256)
  const idSet = new Set(ids)
  const info = Object.fromEntries(entw.map((e) => [e.sha256, { person: e.person, kategorie: e.labels?.kategorie ?? '?', rel: e.rel }]))

  // --- Quelle S0 (1.0.0) ---
  const S0 = {}
  const s0Dir = path.join(DATEN, '_sicherung/2026-12-20/mydeadlift')
  for (const sha of ids) {
    const p = path.join(s0Dir, `${sha}.json`)
    if (!existsSync(p)) continue
    const d = lese(p)
    const r = d.ergebnis.auswertung.regeln.find((x) => x.regel === 'deadlift')
    const n = r.summary.reps.length
    S0[sha] = {
      wdh: n,
      grund: n === 0 ? nullGrund(r.summary) : null,
      romDeg: r.summary.reps.map((x) => x.romDeg),
      modellSha: d.umgebung?.modell?.sha256 ?? null,
      algo: d.ergebnis.auswertung.algo,
    }
  }

  // --- Quelle R13.21C (d88cc53b1ca12966) ---
  const r21 = lese(path.join(DATEN, '_ergebnisse/r13-21c/laeufe.json'))
  const R21 = {}
  for (const variante of ['mp', 'mp-schwelle-0.30']) {
    const lauf = r21.laeufe[variante]
    const tab = lauf.regeln[REGEL]
    R21[variante] = {}
    for (const sha of ids) {
      const k = Object.keys(tab).find((x) => sha.startsWith(x))
      if (!k) continue
      const w = tab[k]
      R21[variante][sha] = {
        wdh: w.anzahl,
        grund: w.anzahl === 0 ? (w.verworfen?.length ? 'Regel/Pose: ' + w.verworfen.map((v) => `${v.urteil}:${v.grund}`).join(',') : 'kein Bewegungskandidat') : null,
      }
    }
  }

  // --- Quelle JETZT (4e5e00df), Quelle je Ordner ---
  const JETZT = {}
  const jetztCodes = new Set()
  const wurzel = path.join(DATEN, '_ergebnisse/r13-20h/zaehlung')
  for (const q of readdirSync(wurzel).sort()) {
    const dir = path.join(wurzel, q)
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.json') || !HEX64.test(f.slice(0, 64)) || !idSet.has(f.slice(0, 64))) continue
      const sha = f.slice(0, 64)
      const d = lese(path.join(dir, f))
      jetztCodes.add(d.codeHash)
      for (const [art, v] of Object.entries(d.varianten)) {
        const r = v.auswertung.regeln.find((x) => x.regel === 'deadlift')
        const n = r.summary.reps.length
        ;((JETZT[q] ??= {})[art] ??= {})[sha] = { wdh: n, grund: n === 0 ? nullGrund(r.summary) : null }
      }
    }
  }

  // --- Modellprüfsumme je Quelle (Kopfangabe der Punktdatei des ersten Videos) ---
  const modellSha = {}
  for (const [q, ort] of [
    ['mediapipe-lite', 'punkte/mediapipe-lite'], ['mediapipe-full', 'punkte/mediapipe-full'], ['mediapipe-heavy', 'punkte/mediapipe-heavy'],
    ['movenet-thunder', 'punkte/movenet-thunder'], ['movenet-lightning', 'punkte/movenet-lightning'],
  ]) {
    const dir = path.join(DATEN, '_ergebnisse/r13-20h', ort)
    const f = existsSync(dir) ? readdirSync(dir).find((x) => HEX64.test(x.slice(0, 64)) && idSet.has(x.slice(0, 64))) : null
    if (f) {
      const d = lese(path.join(dir, f))
      modellSha[q] = d.umgebung?.modell?.sha256 ?? d.umgebung?.pose?.sha256 ?? null
    }
  }

  // --- Zeilen: MediaPipe lite (131) ---
  const zeilenMP = []
  for (const sha of ids) {
    const runs = {
      S0: S0[sha],
      'R13.21C mp': R21.mp[sha],
      'JETZT mp (r13p)': JETZT['mediapipe-lite-r13p']?.mp?.[sha],
      'JETZT mp (Neulauf)': JETZT['mediapipe-lite']?.mp?.[sha],
    }
    const schw = {
      'R13.21C schwelle0.30': R21['mp-schwelle-0.30'][sha],
      'JETZT schwelle (r13p)': JETZT['mediapipe-lite-r13p']?.schwelle?.[sha],
      'JETZT schwelle (Neulauf)': JETZT['mediapipe-lite']?.schwelle?.[sha],
    }
    const wdhVon = (r) => (r ? r.wdh : null)
    const mpAbw = Object.values(runs).some((r) => r && wdhVon(r) !== wdhVon(runs.S0))
    const schwAbw = Object.values(schw).some((r) => r && wdhVon(r) !== wdhVon(schw['R13.21C schwelle0.30']))
    if (!mpAbw && !schwAbw) continue
    zeilenMP.push({
      video: sha,
      kurz: kurz(sha),
      person: info[sha].person,
      kategorie: info[sha].kategorie,
      faelle: FALL[`MediaPipe Pose lite|${sha.slice(0, 12)}`] ?? [],
      erwartung: { sichtbarkeit: S0[sha]?.wdh ?? null, quelle: 'S0 1.0.0 (a1698bb, gesichert)', schwelle: schw['R13.21C schwelle0.30']?.wdh ?? null, schwelleQuelle: 'R13.21C mp-schwelle-0.30 (d88cc53b1ca12966); Summe dort 106, berichtet 107' },
      vorhersage: Object.fromEntries(Object.entries({ ...runs, ...schw }).map(([k, r]) => [k, r ? { wdh: r.wdh, grund: r.grund } : null])),
    })
  }

  // --- Zeilen: MoveNet (Stichprobe 30 = Quelle rtmpose-s-halpe26) ---
  const probe = new Set(readdirSync(path.join(wurzel, 'rtmpose-s-halpe26')).map((f) => f.slice(0, 64)))
  const zeilenMN = []
  for (const sha of [...probe].filter((s) => idSet.has(s)).sort()) {
    const zeile = { video: sha, kurz: kurz(sha), person: info[sha].person, kategorie: info[sha].kategorie, faelle: [] }
    for (const [modell, label, fallKey] of [['movenet-thunder', 'Thunder', 'MoveNet Thunder v4 f16'], ['movenet-lightning', 'Lightning', 'MoveNet Lightning v4 f16']]) {
      const e = {}
      for (const art of ['roh', 'schwelle', 'skaliert']) {
        const r = JETZT[modell]?.[art]?.[sha]
        e[art] = r ? { wdh: r.wdh, grund: r.grund } : null
      }
      zeile[label] = e
      const fl = FALL[`${fallKey}|${sha.slice(0, 12)}`] ?? []
      zeile.faelle.push(...fl)
    }
    zeilenMN.push(zeile)
  }
  const summe = (zeilen, label, art) => zeilen.filter((z) => z[label][art]?.wdh === 1).length

  // Erwartung S0 je Fall (belegt, nur F1/F2 in der Stichprobe)
  const erwartungMN = {
    F1: { video: '0b3c31c39a78', modell: 'MoveNet Thunder', erwartung: 1, quelle: 'S0 1.0.0 (belege.json F1)' },
    F2: { video: '6828b5542b93', modell: 'MoveNet Lightning', erwartung: 1, quelle: 'S0 1.0.0 (belege.json F2)' },
  }

  const ausgabe = {
    format: FORMAT,
    erstellt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    datensatz: DS,
    gruppe: 'entwicklung',
    n_videos: ids.length,
    zaehlcode: {
      jetzt: [...jetztCodes].sort(),
      r13_21c: r21.codeHash,
      s0: 'algo 1.0.0, Commit a1698bb (gesichert, _sicherung/2026-12-20)',
    },
    modellSha256: modellSha,
    summen: {
      mediapipe_lite_131: {
        S0_mp: Object.values(S0).filter((r) => r.wdh === 1).length,
        R13_21C_mp: Object.values(R21.mp).filter((r) => r.wdh === 1).length,
        R13_21C_schwelle_0_30: Object.values(R21['mp-schwelle-0.30']).filter((r) => r.wdh === 1).length,
        JETZT_mp_r13p: JETZT['mediapipe-lite-r13p'].mp ? Object.values(JETZT['mediapipe-lite-r13p'].mp).filter((r) => r.wdh === 1).length : null,
        JETZT_mp_neulauf: JETZT['mediapipe-lite'].mp ? Object.values(JETZT['mediapipe-lite'].mp).filter((r) => r.wdh === 1).length : null,
        JETZT_schwelle_r13p: JETZT['mediapipe-lite-r13p'].schwelle ? Object.values(JETZT['mediapipe-lite-r13p'].schwelle).filter((r) => r.wdh === 1).length : null,
        berichtet_r13_20: { mp: 103, schwelle: 107 },
      },
      movenet_stichprobe_30: {
        thunder_schwelle_jetzt: summe(zeilenMN, 'Thunder', 'schwelle'),
        lightning_schwelle_jetzt: summe(zeilenMN, 'Lightning', 'schwelle'),
        thunder_roh_jetzt: summe(zeilenMN, 'Thunder', 'roh'),
        lightning_roh_jetzt: summe(zeilenMN, 'Lightning', 'roh'),
        thunder_skaliert_jetzt: summe(zeilenMN, 'Thunder', 'skaliert'),
        lightning_skaliert_jetzt: summe(zeilenMN, 'Lightning', 'skaliert'),
        berichtet_r13_20: { thunder_schwelle: 22, lightning_schwelle: 21, quelle: 'docs/r13/r13-20-modelle.md §3 (S0-Stand)' },
      },
    },
    erwartung_movenet_einzelfaelle: erwartungMN,
    zeilen_mediapipe_abweichend: zeilenMP,
    zeilen_movenet_stichprobe: zeilenMN,
    hinweis:
      'Erwartungswert S0 je Video nur für MediaPipe lite (gesicherte Ergebnisse) und für F1/F2 belegt. Die übrigen MoveNet-Altwerte sind nur als Summe (22/21) berichtet, nicht je Video gespeichert.',
  }

  if (schreiben) {
    const zielJ = path.join(REPO, 'docs/r13/zaehlabweichungen-fallvergleich.json')
    mkdirSync(path.dirname(zielJ), { recursive: true })
    writeFileSync(zielJ, JSON.stringify(ausgabe, null, 1) + '\n')
    console.error(`geschrieben: ${zielJ}`)
  } else {
    console.log(JSON.stringify(ausgabe.summen, null, 1))
    console.log('abweichend MediaPipe:', zeilenMP.length, ' MoveNet Stichprobe:', zeilenMN.length)
  }
}

main()
