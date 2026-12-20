#!/usr/bin/env node
/**
 * R13-B: KYDONs Sprungauswertung (Niedersprung, `src/domain/jump.ts`) gegen
 * die Kraftmessplatte (Drop Vertical Jump, Zenodo 25172972).
 *
 *   npm run motion:referenz -- --datensatz o --gruppe entwicklung|kalibrierung
 *   npm run motion:referenz -- --datensatz o --festlegen
 *   npm run motion:referenz -- --datensatz o --gruppe test --test-freigabe
 *
 * Eingabe der App-Logik: Bildpunkte aus Markern (Vicon, 100 Hz), auf eine
 * seitliche Kamera projiziert (quer 1920 × 1080, 40° senkrecht, 4 m Abstand,
 * 1 m Höhe; Annahmen). Referenz: Kontakt, Absprung, Landung aus der
 * kombinierten senkrechten Kraft beider Platten (1000 Hz, Schwelle 20 N).
 * Geprüft wird die nachgelagerte Logik, NICHT die Posenerkennung.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ladeBruecke, WURZEL } from './bruecke.mjs'
import { gauss, kamera, keim, projiziere, RAUSCHEN_SIGMA } from './projektion.mjs'
import { median, mittel, runde } from './statistik.mjs'

const DATEN = process.env.KYDON_DATEN || '/home/user/kydon-daten'
const arg = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true] : null)).filter(Boolean))
const GRUPPE = arg.gruppe || 'entwicklung'
const QUELLE = arg.daten || path.join(DATEN, '_ergebnisse/r13b/O/vorbereitet')
const AUS = path.join(DATEN, '_ergebnisse/r13b/O', GRUPPE)
const SPLIT = JSON.parse(readFileSync(new URL('./split-o.json', import.meta.url)))
const VERFAHREN_DATEI = new URL('./verfahren-o.json', import.meta.url)
const KALIBRIERUNG_DATEI = new URL('./kalibrierung-o.json', import.meta.url)

export const KAMERA_SPRUNG = Object.freeze({ breitePx: 1920, hoehePx: 1080, vfovGrad: 40, abstandM: 4.0, hoeheM: 1.0 })
export const VARIANTEN = [
  { id: 'seite_100_unverrauscht', ansicht: 'seite_rechts', schritt: 1, rauschen: false },
  { id: 'seite_100_verrauscht', ansicht: 'seite_rechts', schritt: 1, rauschen: true },
  { id: 'seite_50_unverrauscht', ansicht: 'seite_rechts', schritt: 2, rauschen: false },
  // Handys filmen Zeitlupe mit 120 oder 240 Bildern/s. Die 100-Hz-Marker werden dafür linear
  // umgetastet; das bringt keine neue Information, prüft aber die App-Logik bei einer Bildrate,
  // die sicher über JUMP_MIN_FPS liegt (bei genau 100 Hz entscheidet die Gleitkommarundung).
  { id: 'seite_120i_unverrauscht', ansicht: 'seite_rechts', fps: 120, rauschen: false },
  { id: 'seite_120i_verrauscht', ansicht: 'seite_rechts', fps: 120, rauschen: true },
]
const HAUPT = 'seite_120i_verrauscht'
const FELDER = ['landung1', 'absprung', 'landung2', 'kontakt', 'flug']

function verfahrenHash(hashKydon) {
  const h = createHash('sha256')
  for (const f of ['o_auswerten.mjs', 'projektion.mjs', 'statistik.mjs', 'bruecke-sprung.ts', 'o_vorbereiten.py']) h.update(readFileSync(new URL(`./${f}`, import.meta.url)))
  h.update(hashKydon)
  if (existsSync(KALIBRIERUNG_DATEI)) h.update(readFileSync(KALIBRIERUNG_DATEI))
  return h.digest('hex').slice(0, 16)
}

/** Einen Versuch durch die Sprungauswertung der App schicken. */
export function werteVersuchAus(b, id, meta, roh, ok, v) {
  const cam = kamera(meta.achsen, v.ansicht, KAMERA_SPRUNG)
  const g = v.rauschen ? gauss(keim(`${id}|${v.id}`)) : null
  const t = []
  const frames = []
  const punkt = (k, i) => [roh[(k * 33 + i) * 3], roh[(k * 33 + i) * 3 + 1], roh[(k * 33 + i) * 3 + 2]]
  const bild = (p3) => projiziere(p3, cam, g).map((p) => ({ x: p.x * KAMERA_SPRUNG.breitePx, y: p.y * KAMERA_SPRUNG.hoehePx, v: p.visibility }))
  if (v.fps) {
    // Lineare Umtastung; ein Bild fehlt, wenn einer der beiden Nachbarn fehlt.
    const m = Math.floor(((meta.bilder - 1) / meta.fs) * v.fps + 1e-9)
    for (let j = 0; j <= m; j++) {
      const x = (j / v.fps) * meta.fs
      const k = Math.min(meta.bilder - 2, Math.floor(x))
      const a = x - k
      t.push(j / v.fps)
      if (!ok[k] || !ok[k + 1]) {
        frames.push(null)
        continue
      }
      frames.push(bild(Array.from({ length: 33 }, (_, i) => punkt(k, i).map((w, d) => w + (punkt(k + 1, i)[d] - w) * a))))
    }
  } else {
    for (let k = 0; k < meta.bilder; k += v.schritt) {
      t.push(k / meta.fs)
      frames.push(ok[k] ? bild(Array.from({ length: 33 }, (_, i) => punkt(k, i))) : null)
    }
  }
  const clip = b.jumpClip({ test: 'dj', t, frames, timing: 'frame', slowFactor: 1 })
  const det = b.detectJumpEvents(clip)
  const ref = meta.referenz
  const r = { versuch: id, person: meta.person, bedingung: meta.bedingung, variante: v.id, ref: { kontaktMs: runde(ref.kontaktS * 1000, 1), flugMs: runde(ref.flugS * 1000, 1), hoeheCm: runde(((9.81 * ref.flugS ** 2) / 8) * 100, 2) } }
  if (!det.ok) return { ...r, erkannt: false, grund: det.reason, signale: clip.signalsIssue }
  const rep = b.jumpReport(clip, det.events)
  const ev = det.events
  const t0 = meta.t0
  const lan = ev.filter((e) => e.kind === 'landing')
  const abs = ev.find((e) => e.kind === 'takeoff')
  const zeit = (e) => (e ? e.t + t0 : null)
  const erster = rep.reps[0]
  const wert = (x) => (x && x.shown ? x : null)
  return {
    ...r,
    erkannt: true,
    vollstaendig: rep.complete,
    zusatzFluege: det.extraFlights,
    warnungen: rep.warnings,
    zeitbasis: rep.timebase.state,
    bildrate: { real: runde(rep.timing.realFps, 6), problem: rep.timing.issue },
    fehlerMs: {
      landung1: lan[0] ? runde((zeit(lan[0]) - ref.landung1) * 1000, 1) : null,
      absprung: abs ? runde((zeit(abs) - ref.absprung) * 1000, 1) : null,
      landung2: lan[1] ? runde((zeit(lan[1]) - ref.landung2) * 1000, 1) : null,
    },
    kydon: {
      flugMs: wert(erster?.flightMs),
      kontaktMs: wert(erster?.contactMs),
      hoeheCm: wert(erster?.heightCm),
      verweigert: [erster?.flightMs, erster?.contactMs].filter((x) => x && !x.shown).map((x) => x.reason),
    },
  }
}

function zusammenfassen(b, rs, versatz) {
  const ok = rs.filter((r) => r.erkannt)
  const paare = (f, rf) => ok.map((r) => ({ geschaetzt: r.kydon[f]?.value ?? null, wahr: r.ref[rf] }))
  const imBand = (f, rf) => {
    const m = ok.filter((r) => r.kydon[f])
    return { n: m.length, referenzImBand: m.filter((r) => r.ref[rf] >= r.kydon[f].lo && r.ref[rf] <= r.kydon[f].hi).length, mittlereHalbeBandbreite: runde(mittel(m.map((r) => (r.kydon[f].hi - r.kydon[f].lo) / 2)), 2) }
  }
  const nachBedingung = [...new Set(rs.map((r) => r.bedingung))].sort().map((bed) => {
    const x = ok.filter((r) => r.bedingung === bed)
    return { bedingung: bed, versuche: rs.filter((r) => r.bedingung === bed).length, flugMaeMs: runde(mittel(x.filter((r) => r.kydon.flugMs).map((r) => Math.abs(r.kydon.flugMs.value - r.ref.flugMs))), 1), kontaktMaeMs: runde(mittel(x.filter((r) => r.kydon.kontaktMs).map((r) => Math.abs(r.kydon.kontaktMs.value - r.ref.kontaktMs))), 1) }
  })
  const gruende = {}
  for (const r of rs.filter((x) => !x.erkannt)) gruende[r.grund] = (gruende[r.grund] ?? 0) + 1
  const verweigert = {}
  for (const r of ok) for (const g of r.kydon.verweigert) verweigert[g] = (verweigert[g] ?? 0) + 1
  const warn = {}
  for (const r of ok) for (const w of r.warnungen) warn[w] = (warn[w] ?? 0) + 1
  const ereignisMs = Object.fromEntries(['landung1', 'absprung', 'landung2'].map((f) => [f, b.abweichung(ok.map((r) => ({ geschaetzt: r.fehlerMs[f], wahr: 0 })))]))
  const kal = versatz
    ? {
        versatzMs: versatz,
        flugMs: b.abweichung(paare('flugMs', 'flugMs').map((p) => ({ ...p, geschaetzt: p.geschaetzt == null ? null : p.geschaetzt - versatz.flug }))),
        kontaktMs: b.abweichung(paare('kontaktMs', 'kontaktMs').map((p) => ({ ...p, geschaetzt: p.geschaetzt == null ? null : p.geschaetzt - versatz.kontakt }))),
      }
    : null
  return {
    versuche: rs.length,
    personen: new Set(rs.map((r) => r.person)).size,
    erkannt: ok.length,
    nichtErkannt: gruende,
    vollstaendig: ok.filter((r) => r.vollstaendig).length,
    zusatzFluegeVersuche: ok.filter((r) => r.zusatzFluege > 0).length,
    verweigert,
    bildratenProblem: ok.filter((r) => r.bildrate?.problem).length,
    warnungen: warn,
    flugMs: b.abweichung(paare('flugMs', 'flugMs')),
    kontaktMs: b.abweichung(paare('kontaktMs', 'kontaktMs')),
    hoeheCm: b.abweichung(paare('hoeheCm', 'hoeheCm')),
    ereignisMs,
    band: { flug: imBand('flugMs', 'flugMs'), kontakt: imBand('kontaktMs', 'kontaktMs'), hoehe: imBand('hoeheCm', 'hoeheCm') },
    nachBedingung,
    referenzVerteilung: { flugMsMedian: runde(median(rs.map((r) => r.ref.flugMs)), 1), kontaktMsMedian: runde(median(rs.map((r) => r.ref.kontaktMs)), 1) },
    ...(kal ? { kalibriert: kal } : {}),
  }
}

export async function main() {
  const b = await ladeBruecke('bruecke-sprung.ts')
  const hash = verfahrenHash(b.quellHash)
  if (arg.festlegen) {
    if (!existsSync(KALIBRIERUNG_DATEI)) throw new Error('Erst die Kalibriergruppe auswerten')
    writeFileSync(VERFAHREN_DATEI, JSON.stringify({ hash, festgelegt: new Date().toISOString(), grundlage: 'Entwicklung und Kalibrierung laut split-o.json' }, null, 1) + '\n')
    console.log(`Verfahren festgelegt: ${hash}`)
    return
  }
  if (GRUPPE === 'test') {
    if (!arg['test-freigabe']) throw new Error('Testgruppe nur mit --test-freigabe')
    const fest = existsSync(VERFAHREN_DATEI) ? JSON.parse(readFileSync(VERFAHREN_DATEI)) : null
    if (!fest || fest.hash !== hash) throw new Error(`Verfahren nicht festgelegt oder geändert (${fest?.hash} ≠ ${hash})`)
  }
  const personen = SPLIT[GRUPPE]
  const ids = readdirSync(QUELLE).filter((f) => f.endsWith('.json') && !f.startsWith('protokoll')).map((f) => f.slice(0, -5)).filter((id) => personen.includes(id.split('_')[0])).sort()
  const protokolle = readdirSync(QUELLE).filter((f) => f.startsWith('protokoll')).flatMap((f) => JSON.parse(readFileSync(path.join(QUELLE, f))))
  const ausgeschlossen = protokolle.filter((x) => x.ausgeschlossen && personen.includes(x.versuch.split('_')[0]))
  const ausGrund = {}
  for (const x of ausgeschlossen) {
    const g = x.ausgeschlossen.replace(/\s*\(.*$/, '').replace(/:.*$/, '')
    ausGrund[g] = (ausGrund[g] ?? 0) + 1
  }
  mkdirSync(AUS, { recursive: true })
  const versuche = ids.map((id) => {
    const meta = JSON.parse(readFileSync(path.join(QUELLE, `${id}.json`)))
    const buf = readFileSync(path.join(QUELLE, `${id}.f32`))
    const ok = readFileSync(path.join(QUELLE, `${id}.ok`))
    return { id, meta, roh: new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4), ok }
  })
  const kalib = GRUPPE !== 'kalibrierung' && existsSync(KALIBRIERUNG_DATEI) ? JSON.parse(readFileSync(KALIBRIERUNG_DATEI)).versatzMs : null
  const ergebnisse = {}
  for (const v of VARIANTEN) ergebnisse[v.id] = versuche.map(({ id, meta, roh, ok }) => werteVersuchAus(b, id, meta, roh, ok, v))
  if (GRUPPE === 'kalibrierung') {
    const versatz = Object.fromEntries(Object.entries(ergebnisse).map(([k, rs]) => {
      const ok = rs.filter((r) => r.erkannt)
      return [k, { flug: runde(median(ok.filter((r) => r.kydon.flugMs).map((r) => r.kydon.flugMs.value - r.ref.flugMs)), 1), kontakt: runde(median(ok.filter((r) => r.kydon.kontaktMs).map((r) => r.kydon.kontaktMs.value - r.ref.kontaktMs)), 1) }]
    }))
    writeFileSync(KALIBRIERUNG_DATEI, JSON.stringify({ gruppe: SPLIT.kalibrierung, bestimmt: new Date().toISOString(), verfahren: 'Median KYDON − Platte (ms) je Variante', versatzMs: versatz }, null, 1) + '\n')
  }
  const kennzahlen = {
    schema: 'kydon.r13b.referenz.v1',
    art: 'referenzvergleich',
    datensatz: { kennung: 'O-dvj-vr', doi: '10.5281/zenodo.25172972', lizenz: 'CC-BY-4.0' },
    gruppe: GRUPPE,
    personen,
    split: { seed: SPLIT.seed, entwicklung: SPLIT.entwicklung, kalibrierung: SPLIT.kalibrierung, test: SPLIT.test },
    verfahren: { hash, quellHashKydon: b.quellHash, sprungVersion: b.JUMP_ANALYSIS_VERSION, kamera: KAMERA_SPRUNG, rauschenSigmaBildhoehe: RAUSCHEN_SIGMA, kontaktSchwelleN: 20 },
    erstellt: new Date().toISOString(),
    herkunft: 'referenz (Kraftmessplatte 1000 Hz); Eingabe der KYDON-Logik aus Markern projiziert, KEINE Posenerkennung, KEINE Videos',
    ausgeschlosseneVersuche: { anzahl: ausgeschlossen.length, gruende: ausGrund },
    varianten: Object.fromEntries(Object.entries(ergebnisse).map(([k, rs]) => [k, zusammenfassen(b, rs, kalib?.[k] ?? null)])),
  }
  writeFileSync(path.join(AUS, 'versuche.json'), JSON.stringify(ergebnisse))
  writeFileSync(path.join(AUS, 'kennzahlen.json'), JSON.stringify(kennzahlen, null, 1))
  const ber = path.join(DATEN, '_ergebnisse/berichte')
  mkdirSync(ber, { recursive: true })
  writeFileSync(path.join(ber, `r13b-o-${GRUPPE}-verfahren.json`), JSON.stringify({ art: 'verfahrensvergleich', metriken: ['flug_mae_ms', 'kontakt_mae_ms', 'hoehe_mae_cm', 'erkannt'], eintraege: Object.entries(kennzahlen.varianten).map(([v, x]) => ({ verfahren: v, uebung: 'niedersprung', flug_mae_ms: x.flugMs.mae, kontakt_mae_ms: x.kontaktMs.mae, hoehe_mae_cm: x.hoeheCm.mae, erkannt: x.erkannt, n: x.versuche })) }, null, 1))
  if (arg.repo) {
    const ziel = path.join(WURZEL, 'docs/r13/referenz')
    mkdirSync(ziel, { recursive: true })
    writeFileSync(path.join(ziel, `o-dvj-${GRUPPE}.json`), JSON.stringify(kennzahlen, null, 1) + '\n')
  }
  const h = kennzahlen.varianten[HAUPT]
  console.log(JSON.stringify({ gruppe: GRUPPE, versuche: h.versuche, erkannt: h.erkannt, nichtErkannt: h.nichtErkannt, flugMs: h.flugMs, kontaktMs: h.kontaktMs, verweigert: h.verweigert }, null, 1))
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  main().catch((e) => {
    console.error(e.message)
    process.exit(1)
  })
}
