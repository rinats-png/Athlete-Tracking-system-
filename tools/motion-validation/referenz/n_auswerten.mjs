#!/usr/bin/env node
/**
 * R13-B2: Handy-Körpererkennung (Apple ARKit, zwei iPads) gegen Markersystem
 * (Vicon Plug-in Gait) — Zenodo 6527283, 10 Personen, 8 Übungen.
 *
 *   npm run motion:referenz -- --datensatz n --gruppe entwicklung|kalibrierung
 *   npm run motion:referenz -- --datensatz n --festlegen
 *   npm run motion:referenz -- --datensatz n --gruppe test --test-freigabe   (einmalig)
 *
 * Zwei Fragen:
 *  1. POSENERKENNUNG: Wie weit liegen Gelenkpunkte und Gelenkwinkel von ARKit
 *     neben Vicon — im Raum (nach starrer Rumpfanlage) und im Bild (gleiche
 *     gedachte Kamera für beide), je Übung, Gelenk, Gerät/Perspektive?
 *  2. DURCHSCHLAG AUF KYDON: Der echte KYDON-Zähler (`bruecke.ts`) bekommt
 *     dieselbe Projektion einmal aus Vicon, einmal aus ARKit. Unterschiede in
 *     Zählung, Umkehrpunkt, Bewegungsumfang und Ansicht zeigen, wie viel
 *     Posenfehler die nachgelagerte Logik verkraftet.
 *
 * Quellen je Probe: `vicon` (Gelenkzentren, ohne Rauschen), `vicon_verrauscht`
 * (σ = 0,4 % Bildhöhe wie R13-B — zum Abgleich der Rauschannahme mit echtem
 * Posenfehler), `arkit` (ARKit-Glieder starr auf den Vicon-Rumpf gelegt),
 * `arkitpur` (ARKit allein: Wurzel fest, eigenes Körpersystem — so liegen die
 * exportierten Dateien vor; die Beckenbewegung im Raum fehlt).
 *
 * Referenzwiederholungen stammen aus Vicon nach einem festen, KYDON-fremden
 * Verfahren (`n_vorbereiten.py`): Herkunft auto_einzelmodell, NICHT
 * menschlich geprüft, nicht referenztauglich. Keine Videos im Datensatz.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ladeBruecke, WURZEL } from './bruecke.mjs'
import { gauss, keim, KAMERA, RAUSCHEN_SIGMA, SEITENVERHAELTNIS, SICHTBAR_FERN, SICHTBAR_NAH } from './projektion.mjs'
import { ECHT_N, kameraFuer, koerperSystem, imKoerper, projiziereSicher, pxAbstand, rumpfPx, Sammler, winkel2, winkel3, WINKEL } from './gemeinsam.mjs'
import { f1, median, mittel, runde } from './statistik.mjs'

const DATEN = process.env.KYDON_DATEN || '/home/user/kydon-daten'
const arg = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true] : null)).filter(Boolean))
const GRUPPE = arg.gruppe || 'entwicklung'
const QUELLE = arg.daten || path.join(DATEN, '_ergebnisse/r13b2/N/vorbereitet')
const AUS = path.join(arg.aus || path.join(DATEN, '_ergebnisse/r13b2/N'), GRUPPE)
const SPLIT = JSON.parse(readFileSync(new URL('./split-n.json', import.meta.url)))
const VERFAHREN_DATEI = new URL('./verfahren-n.json', import.meta.url)
const KALIBRIERUNG_DATEI = new URL('./kalibrierung-n.json', import.meta.url)

export const FPS = 30
export const STAND_S = 1.0
/** Jedes wievielte 60-Hz-Bild in die Posenkennzahlen eingeht (15 Hz; Nachbarbilder sind stark abhängig). */
export const POSEN_SCHRITT = 4

/**
 * Übung → Katalogregel der App und Ansicht, aus der die Regel zählt.
 * «ersatz»: keine passende Katalogregel; die nächstliegende wird geprüft,
 * das Ergebnis ist kein Urteil über eine KYDON-Funktion für diese Übung.
 */
export const REGELN = {
  squat: { regel: 'back_squat', ansicht: 'seite_links', winkel: 'knee', ersatz: false },
  front_lunge: { regel: 'lunge', ansicht: 'seite_links', winkel: 'knee', ersatz: false },
  single_leg_deadlift: { regel: 'hip_hinge', ansicht: 'seite_links', winkel: 'hip', ersatz: true },
  side_squat: { regel: 'back_squat', ansicht: 'seite_links', winkel: 'knee', ersatz: true },
  jumping_jacks: { regel: 'jumping_jack', ansicht: 'front', winkel: 'shoulder', ersatz: false },
  lateral_arm_raise: { regel: 'jumping_jack', ansicht: 'front', winkel: 'shoulder', ersatz: true },
  reverse_fly: { regel: 'butterfly', ansicht: 'front', winkel: null, ersatz: true },
  leg_extension_crunch: null,
}
/** Ansicht des Geräts, das die ARKit-Punkte geliefert hat. */
export const GERAETEANSICHT = { frontal: 'front', seite30: 'links30' }
export const QUELLEN = ['vicon', 'vicon_verrauscht', 'arkit', 'arkitpur']
const WINKEL3 = { knee: [[23, 25, 27], [24, 26, 28]], hip: [[11, 23, 25], [12, 24, 26]], shoulder: [[23, 11, 13], [24, 12, 14]] }
const ERWARTET = { seite_links: 'side', front: 'front', links30: null }

function verfahrenHash(bruecke) {
  const h = createHash('sha256')
  for (const f of ['n_auswerten.mjs', 'gemeinsam.mjs', 'projektion.mjs', 'statistik.mjs', 'bruecke.ts', 'n_vorbereiten.py']) h.update(readFileSync(new URL(`./${f}`, import.meta.url)))
  h.update(bruecke.quellHash)
  if (existsSync(KALIBRIERUNG_DATEI)) h.update(readFileSync(KALIBRIERUNG_DATEI))
  return h.digest('hex').slice(0, 16)
}

function ladeProbe(stamm) {
  const meta = JSON.parse(readFileSync(path.join(QUELLE, `${stamm}.json`)))
  const lies = (name) => {
    const buf = readFileSync(path.join(QUELLE, `${stamm}.${name}.f32`))
    const a = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4)
    if (a.length !== meta.bilder * 99) throw new Error(`${stamm}.${name}: Länge passt nicht`)
    return a
  }
  return { stamm, meta, vicon: lies('vicon'), arkit: lies('arkit'), arkitpur: lies('arkitpur') }
}

const bild3 = (roh, k) => Array.from({ length: 33 }, (_, i) => [roh[(k * 33 + i) * 3], roh[(k * 33 + i) * 3 + 1], roh[(k * 33 + i) * 3 + 2]])

/** Indizes der 30-Hz-Bilder auf der echten ARKit-Zeitachse (jedes zweite Bild, Lücken bleiben Lücken). */
export function bildIndizes(t, fps = FPS) {
  const out = []
  let naechste = -Infinity
  for (let k = 0; k < t.length; k++) {
    if (t[k] >= naechste - 0.25 / fps) {
      out.push(k)
      naechste = t[k] + 1 / fps
    }
  }
  return out
}

/** Bildfolge für KYDON aus einer Quelle: Projektion, Standphase am Anfang und Ende (erstes/letztes Bild gehalten). */
function bilderFuer(probe, quelle, ansicht, idx) {
  const roh = quelle.startsWith('vicon') ? probe.vicon : probe[quelle]
  const achsen = quelle === 'arkitpur' ? probe.meta.arkitPur.achsen : probe.meta.achsen
  const cam = kameraFuer(achsen, ansicht)
  const g = quelle === 'vicon_verrauscht' ? gauss(keim(`${probe.stamm}|${ansicht}`)) : null
  const t = probe.meta.t
  const out = idx.map((k) => ({ t: t[k], p3: bild3(roh, k) }))
  const n = Math.round(STAND_S * FPS)
  const erst = out[0]
  const letzt = out[out.length - 1]
  const vor = Array.from({ length: n }, (_, j) => ({ t: erst.t - (n - j) / FPS, p3: erst.p3, stand: true }))
  const nach = Array.from({ length: n }, (_, j) => ({ t: letzt.t + (j + 1) / FPS, p3: letzt.p3, stand: true }))
  return [...vor, ...out, ...nach].map((f) => ({ t: f.t, stand: !!f.stand, p3: f.p3, punkte: projiziereSicher(f.p3, cam, ECHT_N, g) }))
}

const modus = (xs) => {
  const z = new Map()
  for (const x of xs) if (x != null) z.set(x, (z.get(x) ?? 0) + 1)
  let best = null
  for (const [k, n] of z) if (best == null || n > z.get(best)) best = k
  return best
}

/** Einen KYDON-Lauf gegen die Referenzwiederholungen halten. */
function werteLaufAus(b, probe, bilder, lauf, spec) {
  const ref = probe.meta.referenz.wiederholungen
  const vgl = b.vergleicheZaehlung(ref.map((w) => ({ start: w.beginn, ende: w.ende })), lauf.ereignisse)
  const wdh = []
  for (const z of vgl.zuordnung) {
    const rep = lauf.wdh[z.ereignis]
    const r = ref[z.markiert]
    if (!rep) continue
    let romRef = null
    if (spec.winkel && WINKEL3[spec.winkel]) {
      const ks = bilder.map((f, k) => [f, k]).filter(([f]) => !f.stand && f.t >= r.beginn && f.t <= r.ende)
      const seite = modus(ks.map(([, k]) => lauf.seite[k])) ?? 1
      const [a, m, c] = WINKEL3[spec.winkel][seite]
      // Referenzwinkel aus Vicon (unverrauscht, im Raum) über dieselben Bildzeitpunkte
      const w = ks.map(([f]) => winkel3(f.vicon[a], f.vicon[m], f.vicon[c])).filter((x) => x != null)
      if (w.length) romRef = Math.max(...w) - Math.min(...w)
    }
    wdh.push({ ref: z.markiert, turn: runde(rep.turnT - r.extrem, 3), start: runde(rep.startT - r.beginn, 3), rom: rep.romDeg, romRef: runde(romRef, 2), unten: rep.bottomDeg, oben: rep.topDeg, t: lauf.ereignisse[z.ereignis] })
  }
  const ansicht = {}
  bilder.forEach((f, k) => {
    if (!f.stand) ansicht[lauf.ansicht[k]] = (ansicht[lauf.ansicht[k]] ?? 0) + 1
  })
  return {
    wahr: vgl.wahr,
    erkannt: vgl.erkannt,
    korrekt: vgl.korrekt,
    fp: vgl.falschPositiv,
    fn: vgl.uebersehen,
    doppelt: vgl.doppelt,
    wdh,
    verworfen: lauf.verworfen.map((c) => `${c.urteil}:${c.grund}`),
    ansichtBilder: ansicht,
    modell: lauf.modell,
  }
}

/** Posenkennzahlen einer Probe (ARKit gegen Vicon; Vicon verrauscht gegen Vicon nur im Bild). */
function posen(probe, sam) {
  const { meta } = probe
  const person = meta.person
  const key = (...x) => x.join('|')
  const geraeteAnsicht = GERAETEANSICHT[meta.geraet]
  const camG = kameraFuer(meta.achsen, geraeteAnsicht)
  const camS = kameraFuer(meta.achsen, 'seite_links')
  const g = gauss(keim(`${probe.stamm}|posen`))
  for (let k = 0; k < meta.bilder; k += POSEN_SCHRITT) {
    const v = bild3(probe.vicon, k)
    const a = bild3(probe.arkit, k)
    if (![11, 12, 23, 24].every((i) => Number.isFinite(v[i][0]) && Number.isFinite(a[i][0]))) continue
    const ks = koerperSystem(v)
    // 1. Raum: Punktabstand (mm) und Versatz im Körpersystem (vorn/links/oben, mm) je Gelenk nach Rumpfanlage
    for (const i of ECHT_N) {
      if (!Number.isFinite(v[i][0]) || !Number.isFinite(a[i][0])) continue
      const d = [a[i][0] - v[i][0], a[i][1] - v[i][1], a[i][2] - v[i][2]]
      sam.raum.add(key(meta.uebung, meta.geraet, i), person, 1000 * Math.hypot(...d))
      const dk = imKoerper(d, ks)
      ;['vorn', 'links', 'oben'].forEach((ax, j) => sam.versatz.add(key(meta.geraet, i, ax), person, 1000 * dk[j]))
    }
    // 2. Raum: Gelenkwinkel (lageunabhängig)
    for (const [name, i, j, l] of WINKEL) {
      const wa = winkel3(a[i], a[j], a[l])
      const wv = winkel3(v[i], v[j], v[l])
      if (wa != null && wv != null) sam.winkel3.add(key(meta.uebung, meta.geraet, name), person, wa - wv)
    }
    // 3. Bild: Punkt- und Winkelfehler in der Geräteansicht und in der Seitenansicht (gleiche Kamera für beide Systeme)
    for (const [ansicht, cam] of [[geraeteAnsicht, camG], ['seite_links', camS]]) {
      const qv = projiziereSicher(v, cam, ECHT_N)
      const qa = projiziereSicher(a, cam, ECHT_N)
      const qr = projiziereSicher(v, cam, ECHT_N, g)
      const rumpf = rumpfPx(qv)
      for (const i of ECHT_N) {
        if (!(qv[i].visibility > 0 && qa[i].visibility > 0)) continue
        const d = pxAbstand(qa[i], qv[i])
        sam.bild.add(key(meta.uebung, meta.geraet, ansicht, i), person, d)
        sam.bildRumpf.add(key(meta.geraet, ansicht, 'arkit'), person, (100 * d) / rumpf)
        sam.bildRumpf.add(key(meta.geraet, ansicht, 'vicon_verrauscht'), person, (100 * pxAbstand(qr[i], qv[i])) / rumpf)
      }
      for (const [name, i, j, l] of WINKEL) {
        const wv = winkel2(qv[i], qv[j], qv[l])
        const wa = winkel2(qa[i], qa[j], qa[l])
        const wr = winkel2(qr[i], qr[j], qr[l])
        if (wv != null && wa != null) sam.winkel2.add(key(meta.uebung, meta.geraet, ansicht, name, 'arkit'), person, wa - wv)
        if (wv != null && wr != null) sam.winkel2.add(key(meta.uebung, meta.geraet, ansicht, name, 'vicon_verrauscht'), person, wr - wv)
        // Winkelberechnung selbst: 2D-Winkel aus fehlerfreien Punkten gegen den Raumwinkel (Projektionsfehler)
        const w3 = winkel3(v[i], v[j], v[l])
        if (wv != null && w3 != null) sam.projektion.add(key(meta.uebung, ansicht, name), person, wv - w3)
      }
    }
  }
}

function neueSammler() {
  return { raum: new Sammler(), versatz: new Sammler(), winkel3: new Sammler(), bild: new Sammler(), bildRumpf: new Sammler(), winkel2: new Sammler(), projektion: new Sammler() }
}

/** Alle KYDON-Läufe einer Probe. */
function kydonLaeufe(b, probe, mitPur = true) {
  const spec = REGELN[probe.meta.uebung]
  if (!spec) return []
  const idx = bildIndizes(probe.meta.t)
  const out = []
  for (const ansicht of [...new Set([spec.ansicht, GERAETEANSICHT[probe.meta.geraet]])]) {
    // Vicon-Bilder einmal (für den Referenzwinkel) mitführen
    const vb = bilderFuer(probe, 'vicon', ansicht, idx)
    for (const quelle of QUELLEN) {
      if (quelle === 'arkitpur' && !mitPur) continue
      const bilder = quelle === 'vicon' ? vb : bilderFuer(probe, quelle, ansicht, idx)
      bilder.forEach((f, k) => (f.vicon = vb[k].p3))
      const lauf = b.zaehleBilder(bilder, spec.regel, SEITENVERHAELTNIS, true)
      out.push({ ansicht, quelle, haupt: ansicht === spec.ansicht, ...werteLaufAus(b, probe, bilder, lauf, spec) })
    }
  }
  return out
}

// --- Zusammenfassung ---------------------------------------------------------------------------

const quote = (a, b) => (b ? a / b : null)

function zaehl(rs) {
  const s = rs.reduce((a, r) => ({ wahr: a.wahr + r.wahr, erkannt: a.erkannt + r.erkannt, korrekt: a.korrekt + r.korrekt, fp: a.fp + r.fp, fn: a.fn + r.fn, doppelt: a.doppelt + r.doppelt }), { wahr: 0, erkannt: 0, korrekt: 0, fp: 0, fn: 0, doppelt: 0 })
  const p = quote(s.korrekt, s.erkannt)
  const r = quote(s.korrekt, s.wahr)
  const exakt = rs.filter((x) => x.erkannt === x.wahr && x.fp === 0).length
  return { aufnahmen: rs.length, ...s, precision: runde(p), recall: runde(r), f1: runde(f1(p, r)), exakt, anteilExakt: runde(quote(exakt, rs.length)), maeZaehlung: runde(mittel(rs.map((x) => Math.abs(x.erkannt - x.wahr)))) }
}

function abwVon(b, werte, faktor = 1) {
  return b.abweichung(werte.filter((x) => x != null).map((x) => ({ geschaetzt: x * faktor, wahr: 0 })))
}

/** KYDON aus ARKit gegen KYDON aus Vicon, gepaart über dieselbe Referenzwiederholung. */
function gegenVicon(b, laeufeVicon, laeufeX) {
  const turn = []
  const rom = []
  const unten = []
  const diffZahl = []
  for (let i = 0; i < laeufeX.length; i++) {
    const v = laeufeVicon[i]
    const x = laeufeX[i]
    diffZahl.push(x.erkannt - v.erkannt)
    const mv = new Map(v.wdh.map((w) => [w.ref, w]))
    for (const w of x.wdh) {
      const u = mv.get(w.ref)
      if (!u) continue
      turn.push(w.turn - u.turn)
      rom.push(w.rom - u.rom)
      unten.push(w.unten - u.unten)
    }
  }
  return {
    zaehlDifferenz: { mittel: runde(mittel(diffZahl)), mae: runde(mittel(diffZahl.map(Math.abs))), gleich: diffZahl.filter((d) => d === 0).length, von: diffZahl.length },
    umkehrpunktMs: abwVon(b, turn, 1000),
    umfangGrad: abwVon(b, rom),
    untenGrad: abwVon(b, unten),
  }
}

function fasseKydon(b, alle) {
  const out = {}
  for (const [uebung, spec] of Object.entries(REGELN)) {
    if (!spec) {
      out[uebung] = { regel: null, hinweis: 'keine Katalogregel; nur Posenkennzahlen' }
      continue
    }
    const eintrag = { regel: spec.regel, ersatzregel: spec.ersatz, hauptansicht: spec.ansicht, ansichten: {} }
    for (const geraet of ['frontal', 'seite30']) {
      const proben = alle.filter((p) => p.meta.uebung === uebung && p.meta.geraet === geraet)
      if (!proben.length) continue
      for (const ansicht of [...new Set([spec.ansicht, GERAETEANSICHT[geraet]])]) {
        const je = (quelle) => proben.map((p) => p.laeufe.find((l) => l.ansicht === ansicht && l.quelle === quelle)).filter(Boolean)
        const v = je('vicon')
        const res = {}
        for (const quelle of QUELLEN) {
          const ls = je(quelle)
          if (!ls.length) continue
          const w = ls.flatMap((l) => l.wdh)
          const verworfen = {}
          for (const l of ls) for (const g of l.verworfen) verworfen[g] = (verworfen[g] ?? 0) + 1
          const ans = {}
          for (const l of ls) for (const [k, n] of Object.entries(l.ansichtBilder)) ans[k] = (ans[k] ?? 0) + n
          const bilder = Object.values(ans).reduce((s, n) => s + n, 0)
          res[quelle] = {
            zaehlung: zaehl(ls),
            umkehrpunktGegenReferenzMs: abwVon(b, w.map((x) => x.turn), 1000),
            umfangGegenViconRaumGrad: b.abweichung(w.filter((x) => x.romRef != null).map((x) => ({ geschaetzt: x.rom, wahr: x.romRef }))),
            gegenKydonVicon: quelle === 'vicon' ? null : gegenVicon(b, v, ls),
            verworfen,
            ansicht: { bilder, anteile: Object.fromEntries(Object.entries(ans).map(([k, n]) => [k, runde(n / bilder)])), erwartet: ERWARTET[ansicht] },
          }
        }
        eintrag.ansichten[`${ansicht}|${geraet}`] = res
      }
    }
    out[uebung] = eintrag
  }
  return out
}

function baselines(alle) {
  const out = {}
  for (const uebung of Object.keys(REGELN)) {
    const n = alle.filter((p) => p.meta.uebung === uebung && p.meta.geraet === 'frontal').map((p) => p.meta.referenz.wiederholungen.length)
    if (!n.length) continue
    const m = Math.round(median(n))
    out[uebung] = { aufnahmen: n.length, referenzMittel: runde(mittel(n), 2), konstantMedian: { vorhersage: m, exakt: n.filter((x) => x === m).length, mae: runde(mittel(n.map((x) => Math.abs(x - m)))) }, hinweis: 'Median im eigenen Kollektiv (optimistisch)' }
  }
  return out
}

function referenzQualitaet(alle) {
  // Dieselbe Vicon-Aufnahme liegt in beiden Geräteproben (unterschiedliche Fenster): stimmen die abgeleiteten Wiederholungen überein?
  const paare = []
  const sync = { r: [], restS: [], art: {} }
  for (const p of alle) {
    if (p.meta.sync.einzel?.r != null) sync.r.push(p.meta.sync.einzel.r)
    if (p.meta.geraet === 'frontal' && p.meta.sync.geraeteRestS != null) sync.restS.push(Math.abs(p.meta.sync.geraeteRestS))
    sync.art[p.meta.sync.art] = (sync.art[p.meta.sync.art] ?? 0) + 1
    if (p.meta.geraet !== 'frontal') continue
    const q = alle.find((x) => x.meta.person === p.meta.person && x.meta.uebung === p.meta.uebung && x.meta.geraet === 'seite30')
    if (!q) continue
    const ta = p.meta.referenz.wiederholungen.map((w) => w.extrem + p.meta.tUnix0 - p.meta.sync.verwendet)
    const tb = q.meta.referenz.wiederholungen.map((w) => w.extrem + q.meta.tUnix0 - q.meta.sync.verwendet)
    const gemeinsam = ta.filter((t) => tb.some((u) => Math.abs(u - t) < 0.3)).length
    paare.push({ a: ta.length, b: tb.length, gemeinsam })
  }
  const sr = [...sync.r].sort((a, b) => a - b)
  return {
    wiederholungenJeAufnahme: { median: median(alle.map((p) => p.meta.referenz.wiederholungen.length)), min: Math.min(...alle.map((p) => p.meta.referenz.wiederholungen.length)), max: Math.max(...alle.map((p) => p.meta.referenz.wiederholungen.length)) },
    geraetefensterGleicheVicon: { paare: paare.length, gleicheAnzahl: paare.filter((x) => x.a === x.b).length, anteilGemeinsamExtrema: runde(quote(paare.reduce((s, x) => s + x.gemeinsam, 0), paare.reduce((s, x) => s + Math.max(x.a, x.b), 0))) },
    zeitabgleich: { kreuzkorrelationRMedian: runde(median(sr)), rMin: runde(sr[0]), rUnter05: sr.filter((x) => x < 0.5).length, proben: sr.length, ohneEinzelversatz: alle.length - sr.length, kopplungsrestBeiderGeraeteMs: { median: runde(1000 * median(sync.restS), 1), p95: runde(1000 * [...sync.restS].sort((a, b) => a - b)[Math.floor(0.95 * sync.restS.length)] ?? NaN, 1), n: sync.restS.length }, versatzArt: sync.art },
  }
}

export async function main() {
  const b = await ladeBruecke()
  const hash = verfahrenHash(b)
  if (arg.festlegen) {
    if (!existsSync(KALIBRIERUNG_DATEI)) throw new Error('Erst die Kalibriergruppe auswerten (--gruppe kalibrierung)')
    writeFileSync(VERFAHREN_DATEI, JSON.stringify({ hash, festgelegt: new Date().toISOString(), grundlage: `Entwicklung (${SPLIT.entwicklung.join(', ')}) und Kalibrierung (${SPLIT.kalibrierung.join(', ')})`, hinweis: 'Testlauf nur mit genau diesem Verfahrens-Hash (Code, Vorbereitung, KYDON-Quellen, Kalibrierung)' }, null, 1) + '\n')
    console.log(`Verfahren festgelegt: ${hash}`)
    return
  }
  if (GRUPPE === 'test') {
    if (!arg['test-freigabe']) throw new Error('Testgruppe nur mit --test-freigabe (einmalig, nach Festlegung des Verfahrens)')
    if (!existsSync(VERFAHREN_DATEI)) throw new Error('verfahren-n.json fehlt: Verfahren erst mit --festlegen einfrieren')
    const fest = JSON.parse(readFileSync(VERFAHREN_DATEI))
    if (fest.hash !== hash) throw new Error(`Verfahren seit Festlegung geändert (${fest.hash} ≠ ${hash}) — Testlauf verweigert`)
  }
  const personen = SPLIT[GRUPPE]
  if (!personen) throw new Error(`Gruppe ${GRUPPE} unbekannt`)
  const staemme = readdirSync(QUELLE).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((s) => personen.includes(s.split('_')[0])).sort()
  const fehlend = personen.filter((p) => !staemme.some((s) => s.startsWith(p + '_')))
  if (fehlend.length) throw new Error(`Vorbereitete Daten fehlen für ${fehlend.join(', ')} (n_vorbereiten.py)`)
  mkdirSync(AUS, { recursive: true })
  const sam = neueSammler()
  const alle = []
  const start = Date.now()
  for (const s of staemme) {
    const probe = ladeProbe(s)
    posen(probe, sam)
    const laeufe = kydonLaeufe(b, probe)
    alle.push({ meta: probe.meta, laeufe })
    process.stdout.write(`${s}: ${laeufe.length} Läufe (${((Date.now() - start) / 1000).toFixed(0)} s)\n`)
  }
  // Kalibrierung: mittlerer Versatz je Gelenk im Körpersystem (Definitionsunterschied ARKit ↔ Plug-in Gait)
  const versatz = sam.versatz.zusammen((x) => runde(x, 1))
  if (GRUPPE === 'kalibrierung') {
    writeFileSync(KALIBRIERUNG_DATEI, JSON.stringify({ gruppe: SPLIT.kalibrierung, bestimmt: new Date().toISOString(), verfahren: 'Mittel des Versatzes ARKit − Vicon (mm) je Gerät, Gelenk und Achse des waagerechten Körpersystems nach Rumpfanlage; nur berichtet, in keine KYDON-Rechnung eingesetzt', versatzMm: Object.fromEntries(Object.entries(versatz).map(([k, v]) => [k, v.bias])) }, null, 1) + '\n')
  }
  const kalib = GRUPPE !== 'kalibrierung' && existsSync(KALIBRIERUNG_DATEI) ? JSON.parse(readFileSync(KALIBRIERUNG_DATEI)).versatzMm : null
  // Anteil des Raumfehlers, der ein fester Definitionsversatz ist: Fehler nach Abzug des Kalibrierversatzes
  const r1 = (x) => runde(x, 1)
  const kennzahlen = {
    schema: 'kydon.r13b2.referenz.v1',
    art: 'referenzvergleich',
    datensatz: { kennung: 'N-arkit-vicon', doi: '10.5281/zenodo.6527283', version: '1.0.0', lizenz: 'CC-BY-4.0', artikel: 'Reimer, Kapsecker, Fukushima, Jonas (2022), Appl. Sci. 12(10):4806' },
    gruppe: GRUPPE,
    personen,
    split: { seed: SPLIT.seed, entwicklung: SPLIT.entwicklung, kalibrierung: SPLIT.kalibrierung, test: SPLIT.test },
    verfahren: { hash, quellHashKydon: b.quellHash, kamera: KAMERA, seitenverhaeltnis: SEITENVERHAELTNIS, fps: FPS, standphaseS: STAND_S, posenSchritt60Hz: POSEN_SCHRITT, rauschenSigmaBildhoehe: RAUSCHEN_SIGMA, sichtbarkeit: { nah: SICHTBAR_NAH, fern: SICHTBAR_FERN }, regeln: REGELN, geraeteansicht: GERAETEANSICHT },
    erstellt: new Date().toISOString(),
    herkunft: 'ARKit (2 iPads, 60 Hz, 3D-Gelenke relativ zur Wurzel) gegen Vicon Plug-in Gait (250 Hz, Gelenkzentren); KEINE Videos; Referenzwiederholungen auto_einzelmodell aus Vicon, nicht menschlich geprüft',
    umfang: { personen: new Set(alle.map((p) => p.meta.person)).size, proben: alle.length, jeGeraet: { frontal: alle.filter((p) => p.meta.geraet === 'frontal').length, seite30: alle.filter((p) => p.meta.geraet === 'seite30').length }, aufnahmenVicon: new Set(alle.map((p) => `${p.meta.person}|${p.meta.uebung}`)).size, referenzwiederholungenFrontal: alle.filter((p) => p.meta.geraet === 'frontal').reduce((s, p) => s + p.meta.referenz.wiederholungen.length, 0), bilder60Hz: alle.reduce((s, p) => s + p.meta.bilder, 0) },
    referenzqualitaet: referenzQualitaet(alle),
    posen: {
      raumPunktMm: sam.raum.zusammen(r1),
      raumVersatzKoerperMm: versatz,
      raumVersatzKalibrierungMm: kalib,
      raumWinkelGrad: sam.winkel3.zusammen(r1),
      bildPunktPx: sam.bild.zusammen(r1),
      bildPunktProzentRumpf: sam.bildRumpf.zusammen(r1),
      bildWinkelGrad: sam.winkel2.zusammen(r1),
      projektionWinkelGrad: sam.projektion.zusammen(r1),
      hinweis: 'Schlüssel raum/bild: uebung|geraet|(ansicht|)gelenkIndex (MediaPipe); Winkel: …|name(|quelle). Raum nach starrer Rumpfanlage (Kabsch über Schultern und Hüften): die vier Rumpfpunkte sind dadurch geschönt.',
    },
    kydon: fasseKydon(b, alle),
    baselines: baselines(alle),
  }
  const saetze = alle.map((p) => ({ probe: `${p.meta.person}_${p.meta.uebung}_${p.meta.geraet}`, sync: p.meta.sync, referenz: p.meta.referenz.wiederholungen.length, laeufe: p.laeufe }))
  writeFileSync(path.join(AUS, 'proben.json'), JSON.stringify(saetze))
  writeFileSync(path.join(AUS, 'kennzahlen.json'), JSON.stringify(kennzahlen, null, 1))
  if (arg.repo) {
    const ziel = path.join(WURZEL, 'docs/r13/referenz')
    mkdirSync(ziel, { recursive: true })
    writeFileSync(path.join(ziel, `n-arkit-vicon-${GRUPPE}.json`), JSON.stringify(kennzahlen, null, 1) + '\n')
  }
  console.log(JSON.stringify({ gruppe: GRUPPE, umfang: kennzahlen.umfang, sync: kennzahlen.referenzqualitaet.zeitabgleich }, null, 1))
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  main().catch((e) => {
    console.error(e.stack || e.message)
    process.exit(1)
  })
}
