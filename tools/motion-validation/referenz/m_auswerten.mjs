#!/usr/bin/env node
/**
 * R13-B: KYDONs Zähl- und Zeitlogik gegen die Ermüdungs-Kniebeugen
 * (Zenodo 23979972, Markersystem 100 Hz + Kraftmessplatten, Wiederholungs-
 * marken der Autoren).
 *
 *   npm run motion:referenz -- --gruppe entwicklung|kalibrierung
 *   npm run motion:referenz -- --gruppe test --test-freigabe   (einmalig, nach Festlegung)
 *
 * Was geprüft wird: die NACHGELAGERTE Logik (Zustandsautomat, Zählung,
 * Phasen, Tempo, Bewegungsumfang, Ansicht) — gespeist mit Bildpunkten, die
 * aus Markern berechnet und auf eine angenommene Telefonkamera projiziert
 * sind (`projektion.mjs`). Der Datensatz enthält KEINE Videos; die
 * Posenerkennung ist hier nicht geprüft (nur ihr Rauschen simuliert).
 *
 * Eingabe: Ausgabe von `m_vorbereiten.py` (außerhalb des Repositorys).
 * Ausgabe: Einzelergebnisse und Kennzahlen unter $KYDON_DATEN/_ergebnisse/r13b/M,
 * Dashboard-Berichte unter $KYDON_DATEN/_ergebnisse/berichte, die aggregierten
 * Kennzahlen (ohne Rohwerte) mit --repo nach docs/r13/referenz/.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ladeBruecke, WURZEL } from './bruecke.mjs'
import { gauss, kamera, keim, knie3d, winkel3d, KAMERA, projiziere, RAUSCHEN_SIGMA, SEITENVERHAELTNIS, SICHTBAR_FERN, SICHTBAR_NAH, zeitreihe } from './projektion.mjs'
import { bootstrapMittel, f1, median, mittel, pearson, runde, spearman } from './statistik.mjs'
import { mulberry32 } from './split.mjs'

const DATEN = process.env.KYDON_DATEN || '/home/user/kydon-daten'
const arg = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true] : null)).filter(Boolean))
const GRUPPE = arg.gruppe || 'entwicklung'
const QUELLE = arg.daten || path.join(DATEN, '_ergebnisse/r13b/M/vorbereitet')
const AUS = path.join(arg.aus || path.join(DATEN, '_ergebnisse/r13b/M'), GRUPPE)
const SPLIT = JSON.parse(readFileSync(new URL('./split-m.json', import.meta.url)))
const VERFAHREN_DATEI = new URL('./verfahren-m.json', import.meta.url)
const KALIBRIERUNG_DATEI = new URL('./kalibrierung-m.json', import.meta.url)
/** Zeitgrößen, deren systematischer Versatz (Definitionsunterschied App ↔ Marken) an der Kalibriergruppe bestimmt wird. */
const ZEITFELDER = ['zaehlT', 'beginn', 'tief', 'ende', 'exz', 'konz']

export const REGEL = 'front_squat' // Goblet-Kniebeuge (Hantel vor der Brust): Katalogregel laut libraryIds
export const STAND_S = 1.5
export const HAUPT = 'seite_rechts_30_verrauscht'
export const VARIANTEN = [
  { id: 'seite_rechts_30_unverrauscht', ansicht: 'seite_rechts', fps: 30, rauschen: false, stand: STAND_S },
  { id: 'seite_rechts_30_verrauscht', ansicht: 'seite_rechts', fps: 30, rauschen: true, stand: STAND_S },
  { id: 'seite_rechts_30_unverrauscht_hjc', ansicht: 'seite_rechts', fps: 30, rauschen: false, stand: STAND_S, huefte: 'hjc' },
  { id: 'seite_rechts_30_verrauscht_hjc', ansicht: 'seite_rechts', fps: 30, rauschen: true, stand: STAND_S, huefte: 'hjc' },
  { id: 'seite_links_30_verrauscht', ansicht: 'seite_links', fps: 30, rauschen: true, stand: STAND_S },
  { id: 'seite_rechts_30_unverrauscht_ohneStand', ansicht: 'seite_rechts', fps: 30, rauschen: false, stand: 0 },
  { id: 'seite_rechts_15_verrauscht', ansicht: 'seite_rechts', fps: 15, rauschen: true, stand: STAND_S },
  { id: 'schraeg45_30_verrauscht', ansicht: 'schraeg45', fps: 30, rauschen: true, stand: STAND_S },
  { id: 'front_30_verrauscht', ansicht: 'front', fps: 30, rauschen: true, stand: STAND_S },
]
const ERWARTET = { seite_rechts: 'side', seite_links: 'side', front: 'front', schraeg45: null }

/** Alles, was das Verfahren festlegt — Hash wird vor dem Testlauf eingefroren. */
function verfahrenHash(bruecke) {
  const h = createHash('sha256')
  for (const f of ['m_auswerten.mjs', 'projektion.mjs', 'statistik.mjs', 'bruecke.ts', 'm_vorbereiten.py']) h.update(readFileSync(new URL(`./${f}`, import.meta.url)))
  h.update(bruecke.quellHash)
  if (existsSync(KALIBRIERUNG_DATEI)) h.update(readFileSync(KALIBRIERUNG_DATEI))
  return h.digest('hex').slice(0, 16)
}

function personenDerGruppe() {
  const p = SPLIT[GRUPPE]
  if (!p) throw new Error(`Gruppe ${GRUPPE} unbekannt`)
  return p
}

function ladeSatz(id) {
  const meta = JSON.parse(readFileSync(path.join(QUELLE, `${id}.json`)))
  const buf = readFileSync(path.join(QUELLE, `${id}.f32`))
  const roh = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4)
  if (roh.length !== meta.bilder * 33 * 3) throw new Error(`${id}: Punktdatei passt nicht zu den Metadaten`)
  const hb = readFileSync(path.join(QUELLE, `${id}.hjc.f32`))
  const hjc = new Float32Array(hb.buffer, hb.byteOffset, hb.length / 4)
  return { meta, roh, hjc }
}

/** Hüftpunkte 23/24 durch die Hüftgelenkzentren (Harrington) ersetzen — Sensitivitätsprüfung der Punktwahl. */
export function mitHjc(roh, hjc, n) {
  const out = new Float32Array(roh)
  for (let k = 0; k < n; k++)
    for (let s = 0; s < 2; s++)
      for (let a = 0; a < 3; a++) out[(k * 33 + 23 + s) * 3 + a] = hjc[(k * 2 + s) * 3 + a]
  return out
}

const modus = (xs) => {
  const z = new Map()
  for (const x of xs) if (x != null) z.set(x, (z.get(x) ?? 0) + 1)
  let best = null
  for (const [k, n] of z) if (best == null || n > z.get(best)) best = k
  return best
}

/**
 * Wiederholungen, die vollständig aufgezeichnet sind: Die Aufnahmen beginnen
 * und enden mitten in der ersten bzw. letzten Wiederholung (Kniewinkel am
 * ersten und letzten Bild rund 15° unter dem Stand, Befund in der Doku).
 * Gezählt und gemessen wird darum über die inneren Wiederholungen 2 … n−1;
 * die Randwiederholungen werden getrennt berichtet.
 */
export function innenFenster(wdh) {
  const n = wdh.length
  return { von: wdh[1].beginn, bis: (wdh[n - 1].beginn + wdh[n - 1].ende) / 2, markiert: wdh.slice(1, n - 1) }
}

/** Einen Satz in einer Variante durch KYDON schicken und gegen die Referenz halten. */
export function werteSatzAus(b, id, meta, rohMarker, v, regel = REGEL, details = true, hjc = null) {
  const roh = v.huefte === 'hjc' ? mitHjc(rohMarker, hjc, meta.bilder) : rohMarker
  const zr = zeitreihe(roh, meta.bilder, meta.t0, meta.fs, v.fps, v.stand)
  const cam = kamera(meta.achsen, v.ansicht)
  const g = v.rauschen ? gauss(keim(`${id}|${v.id}`)) : null
  const bilder = zr.map((f) => ({ t: f.t, punkte: projiziere(f.p3, cam, g) }))
  const lauf = b.zaehleBilder(bilder, regel, SEITENVERHAELTNIS, details)
  const wdh = meta.wiederholungen
  const alle = b.vergleicheZaehlung(wdh.map((w) => ({ start: w.beginn, ende: w.ende })), lauf.ereignisse)
  const inn = innenFenster(wdh)
  const evInnen = lauf.ereignisse.map((t, k) => ({ t, k })).filter((e) => e.t >= inn.von && e.t < inn.bis)
  const innen = b.vergleicheZaehlung(inn.markiert.map((w) => ({ start: w.beginn, ende: w.ende })), evInnen.map((e) => e.t))
  const r = {
    satz: id,
    person: meta.person,
    versuch: meta.versuch,
    variante: v.id,
    regel,
    alle: { wahr: alle.wahr, erkannt: alle.erkannt, korrekt: alle.korrekt, fp: alle.falschPositiv, fn: alle.uebersehen, doppelt: alle.doppelt },
    innen: { wahr: innen.wahr, erkannt: innen.erkannt, korrekt: innen.korrekt, fp: innen.falschPositiv, fn: innen.uebersehen, doppelt: innen.doppelt },
    randErkannt: { erste: alle.zuordnung.some((z) => z.markiert === 0), letzte: alle.zuordnung.some((z) => z.markiert === wdh.length - 1) },
    verworfen: lauf.verworfen.map((c) => ({ urteil: c.urteil, grund: c.grund, innen: c.t >= inn.von && c.t < inn.bis })),
  }
  if (!details) return r
  // Ansicht laut App je Bild (nur Bilder des Satzes, ohne Standphase)
  const ans = {}
  zr.forEach((f, k) => {
    if (!f.stand) ans[lauf.ansicht[k]] = (ans[lauf.ansicht[k]] ?? 0) + 1
  })
  r.ansicht = ans
  // Winkelberechnung je Bild: 2D-Zählwinkel (ungeglättet, Seite laut App) gegen Kniewinkel im Raum derselben Seite
  const wPaare = []
  zr.forEach((f, k) => {
    if (!f.stand && lauf.winkel[k] != null && lauf.seite[k] != null) wPaare.push([lauf.winkel[k], knie3d(f.p3, lauf.seite[k])])
  })
  r.winkelBild = { n: wPaare.length, d: wPaare.map(([a, w]) => runde(a - w, 2)) }
  // Je Wiederholung: Zeitpunkte, Umfang, Phasen, Tempo
  const zeitIdx = (t) => {
    let best = 0
    for (let k = 0; k < zr.length; k++) if (Math.abs(zr[k].t - t) < Math.abs(zr[best].t - t)) best = k
    return best
  }
  r.wdh = []
  for (const z of alle.zuordnung) {
    const rep = lauf.wdh[z.ereignis]
    const ref = wdh[z.markiert]
    if (!rep) continue
    const k0 = zeitIdx(ref.beginn)
    const k1 = zeitIdx(ref.ende)
    const seite = modus(lauf.seite.slice(k0, k1 + 1)) ?? 1
    let unten = Infinity
    for (let k = k0; k <= k1; k++) unten = Math.min(unten, knie3d(zr[k].p3, seite))
    const oben = knie3d(zr[k0].p3, seite)
    r.wdh.push({
      nr: ref.nr,
      innen: z.markiert > 0 && z.markiert < wdh.length - 1,
      pos: z.markiert + 1,
      n: wdh.length,
      zaehlT: runde(lauf.ereignisse[z.ereignis] - ref.ende),
      beginn: runde(rep.startT - ref.beginn),
      tief: runde(rep.turnT - ref.tief),
      tiefBecken: runde(rep.turnT - ref.becken.tief),
      tiefPlatte: runde(rep.turnT - ref.platte.tief),
      ende: runde(rep.endT - ref.ende),
      exz: rep.eccentricS == null ? null : runde(rep.eccentricS - (ref.tief - ref.beginn)),
      konz: rep.concentricS == null ? null : runde(rep.concentricS - (ref.ende - ref.tief)),
      exzK: rep.eccentricS,
      konzK: rep.concentricS,
      exzR: runde(ref.tief - ref.beginn),
      konzR: runde(ref.ende - ref.tief),
      romK: rep.romDeg,
      romR: runde(oben - unten, 2),
      untenK: rep.bottomDeg,
      untenR: runde(unten, 2),
      obenK: rep.topDeg,
      obenR: runde(oben, 2),
      timed: rep.timed,
      tempoK: runde(rep.speed, 2),
      mcvPlatte: runde(ref.platte.mittlereKonzGeschw, 4),
      mcvBecken: runde(ref.becken.mittlereKonzGeschw, 4),
      absenkung: runde(ref.becken.absenkung, 4),
      urteil: rep.assessment?.verdict ?? null,
    })
  }
  // Referenzlauf der Tempoverluste mit derselben Formel wie die App (schnellste der ersten beiden gegen die letzte)
  const ref = (feld) => b.velocityLossPercent(wdh.map((w) => ({ speed: w[feld].mittlereKonzGeschw })))
  const innenRef = (feld) => b.velocityLossPercent(inn.markiert.map((w) => ({ speed: w[feld].mittlereKonzGeschw })))
  const innenK = b.velocityLossPercent(r.wdh.filter((w) => w.innen && w.timed).map((w) => ({ speed: w.tempoK })))
  r.tempoverlust = { kydon: lauf.tempoverlust, kydonRoh: lauf.tempoverlustRoh, platte: ref('platte'), becken: ref('becken'), innen: { kydon: innenK, platte: innenRef('platte'), becken: innenRef('becken') } }
  r.qualitaet = lauf.qualitaet
  // Pflichtmerkmale des Bewegungsmodells je Zyklus (innere Wiederholungen) und das Verhältnis
  // Knie-/Hüftbeugung im Raum am tiefsten Punkt der Referenz (dieselben Punkte, ohne Projektion)
  r.zyklen = inn.markiert.map((w) => {
    const k = zeitIdx(w.tief)
    const p = zr[k].p3
    const seite = lauf.seite[k] ?? 1
    const knie = 180 - knie3d(p, seite)
    const huefte = 180 - (seite === 0 ? winkel3d(p[11], p[23], p[25]) : winkel3d(p[12], p[24], p[26]))
    const z = lauf.zyklen.find((c) => c.turnT >= w.beginn && c.turnT <= w.ende)
    return { nr: w.nr, verhaeltnis3d: huefte > 15 ? runde(knie / huefte) : null, gezaehlt: z ? z.gezaehlt : null, kneeAndHip: z?.werte.kneeAndHip ?? null, hipDescends: z?.werte.hipDescends ?? null, hipFollowsKnee: z?.werte.hipFollowsKnee ?? null }
  })
  return r
}

// --- Zusammenfassung ---------------------------------------------------------------------------

const quote = (a, b) => (b ? a / b : null)

function zaehlKennzahlen(rs, feld) {
  const s = rs.reduce((acc, r) => ({ wahr: acc.wahr + r[feld].wahr, erkannt: acc.erkannt + r[feld].erkannt, korrekt: acc.korrekt + r[feld].korrekt, fp: acc.fp + r[feld].fp, fn: acc.fn + r[feld].fn, doppelt: acc.doppelt + r[feld].doppelt }), { wahr: 0, erkannt: 0, korrekt: 0, fp: 0, fn: 0, doppelt: 0 })
  const p = quote(s.korrekt, s.erkannt)
  const rc = quote(s.korrekt, s.wahr)
  const fehler = rs.map((r) => r[feld].erkannt - r[feld].wahr)
  return {
    saetze: rs.length,
    ...s,
    precision: runde(p),
    recall: runde(rc),
    f1: runde(f1(p, rc)),
    exakteSaetze: rs.filter((r) => r[feld].erkannt === r[feld].wahr && r[feld].fp === 0).length,
    anteilExakt: runde(quote(rs.filter((r) => r[feld].erkannt === r[feld].wahr && r[feld].fp === 0).length, rs.length)),
    maeZaehlung: runde(mittel(fehler.map(Math.abs))),
    biasZaehlung: runde(mittel(fehler)),
  }
}

function baseline(rs, feld, wert) {
  const fehler = rs.map((r) => wert - r[feld].wahr)
  return { vorhersage: wert, exakteSaetze: fehler.filter((x) => x === 0).length, anteilExakt: runde(quote(fehler.filter((x) => x === 0).length, rs.length)), maeZaehlung: runde(mittel(fehler.map(Math.abs))) }
}

function abw(b, werte, faktor = 1) {
  const a = b.abweichung(werte.map((x) => ({ geschaetzt: x == null ? null : x * faktor, wahr: 0 })))
  return a
}

/** Median der Zeitfehler je Feld (s) über die inneren Wiederholungen — Versatz für die Kalibrierung. */
function versatz(rs) {
  const w = rs.flatMap((r) => r.wdh ?? []).filter((x) => x.innen)
  return Object.fromEntries(ZEITFELDER.map((f) => [f, runde(median(w.map((x) => x[f]).filter((x) => x != null)), 3)]))
}

function fasseZusammen(b, rs, medianSatz, offsets = null) {
  const innenWdh = rs.flatMap((r) => r.wdh ?? []).filter((w) => w.innen)
  const ms = (feld) => abw(b, innenWdh.map((w) => w[feld]), 1000)
  const winkelD = rs.flatMap((r) => r.winkelBild?.d ?? [])
  const rom = b.abweichung(innenWdh.map((w) => ({ geschaetzt: w.romK, wahr: w.romR })))
  const unten = b.abweichung(innenWdh.map((w) => ({ geschaetzt: w.untenK, wahr: w.untenR })))
  const oben = b.abweichung(innenWdh.map((w) => ({ geschaetzt: w.obenK, wahr: w.obenR })))
  // Tempo: innerhalb jedes Satzes Rangkorrelation KYDON-Winkelgeschwindigkeit gegen Schwerpunktgeschwindigkeit (Platte)
  const rhoSatz = rs.map((r) => {
    const w = (r.wdh ?? []).filter((x) => x.innen && x.timed && x.mcvPlatte != null)
    return w.length >= 5 ? spearman(w.map((x) => x.tempoK), w.map((x) => x.mcvPlatte)) : null
  }).filter((x) => x != null)
  const rSatzBecken = rs.map((r) => {
    const w = (r.wdh ?? []).filter((x) => x.innen && x.timed && x.mcvBecken != null)
    return w.length >= 5 ? pearson(w.map((x) => x.tempoK), w.map((x) => x.mcvBecken)) : null
  }).filter((x) => x != null)
  // Tempoverlust (innere Wiederholungen, gleiche Formel): KYDON gegen Platte
  const vl = rs.filter((r) => r.tempoverlust?.innen?.kydon != null && r.tempoverlust.innen.platte != null)
  const vlAbw = b.abweichung(vl.map((r) => ({ geschaetzt: r.tempoverlust.innen.kydon, wahr: r.tempoverlust.innen.platte })))
  const vlBand = rs.filter((r) => r.tempoverlust?.kydon?.bandPct != null)
  const imBand = vlBand.filter((r) => r.tempoverlust.platte != null && Math.abs(r.tempoverlust.kydon.percent - r.tempoverlust.platte) <= r.tempoverlust.kydon.bandPct).length
  // Ermüdung über die Sätze: je Person mittleres Tempo je Satz gegen mittlere Plattengeschwindigkeit
  const personen = [...new Set(rs.map((r) => r.person))].sort()
  const rPerson = personen.map((p) => {
    const saetze = rs.filter((r) => r.person === p && r.wdh?.length)
    const k = saetze.map((r) => mittel(r.wdh.filter((w) => w.innen && w.timed).map((w) => w.tempoK)))
    const ref = saetze.map((r) => mittel(r.wdh.filter((w) => w.innen).map((w) => w.mcvPlatte)))
    return pearson(k, ref)
  }).filter((x) => x != null)
  // Fehler nach Position im Satz
  const bereiche = [[1, 1], [2, 5], [6, 10], [11, 14], [15, 16]]
  const nachPosition = bereiche.map(([a, z]) => {
    const w = rs.flatMap((r) => r.wdh ?? []).filter((x) => x.pos >= a && x.pos <= z)
    const zuordnungen = rs.reduce((s, r) => s + (r.wdh ?? []).filter((x) => x.pos >= a && x.pos <= z).length, 0)
    return {
      positionen: `${a}–${z}`,
      gezaehlt: zuordnungen,
      tiefMaeMs: runde(mittel(w.map((x) => Math.abs(x.tief))) * 1000, 1),
      endeMaeMs: runde(mittel(w.map((x) => Math.abs(x.ende))) * 1000, 1),
      romFehlerMittelGrad: runde(mittel(w.map((x) => x.romK - x.romR)), 2),
      exzFehlerMittelMs: runde(mittel(w.filter((x) => x.exz != null).map((x) => x.exz)) * 1000, 1),
      konzFehlerMittelMs: runde(mittel(w.filter((x) => x.konz != null).map((x) => x.konz)) * 1000, 1),
    }
  })
  const verworfen = {}
  for (const r of rs) for (const c of r.verworfen) verworfen[`${c.urteil}:${c.grund}`] = (verworfen[`${c.urteil}:${c.grund}`] ?? 0) + 1
  const ansicht = {}
  for (const r of rs) for (const [k, n] of Object.entries(r.ansicht ?? {})) ansicht[k] = (ansicht[k] ?? 0) + n
  const zyk = rs.flatMap((r) => r.zyklen ?? [])
  // Schwellen wie im Bewegungsmodell der Regel (src/domain/motionModels/models.ts: KNEE_AND_HIP, HIP_DESCENDS, HIP_FOLLOWS_KNEE)
  const verteil = (xs, schwelle) => {
    const s = xs.filter((x) => x != null).sort((a, b) => a - b)
    const q = (p) => (s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : null)
    return { n: s.length, p05: runde(q(0.05)), p25: runde(q(0.25)), median: runde(q(0.5)), p75: runde(q(0.75)), p95: runde(q(0.95)), schwelle, unterSchwelle: s.filter((x) => x < schwelle).length }
  }
  const merkmale = { kneeAndHip: verteil(zyk.map((z) => z.kneeAndHip), 0.8), verhaeltnis3d: verteil(zyk.map((z) => z.verhaeltnis3d), 0.8), hipDescends: verteil(zyk.map((z) => z.hipDescends), 0.05), hipFollowsKnee: verteil(zyk.map((z) => z.hipFollowsKnee), 0.8), ohneZyklus: zyk.filter((z) => z.gezaehlt == null).length }
  // Ermüdung über die drei Zyklen (je drei Sätze): mittleres Tempo je Zyklus relativ zum ersten Zyklus
  const ZYKLUS = { P001: 1, P002: 1, P003: 1, P005: 2, P006: 2, P007: 2, P009: 3, P010: 3, P011: 3 }
  const zyklenTempo = personen.map((p) => {
    const je = (feld) => [1, 2, 3].map((c) => mittel(rs.filter((r) => r.person === p && ZYKLUS[r.versuch] === c).flatMap((r) => (r.wdh ?? []).filter((w) => w.innen && (feld !== 'tempoK' || w.timed)).map((w) => w[feld]))))
    const k = je('tempoK')
    const pl = je('mcvPlatte')
    return { person: p, kydonRelativ: k.map((x) => runde(x / k[0])), platteRelativ: pl.map((x) => runde(x / pl[0])) }
  })
  const aenderung = (feld) => zyklenTempo.map((z) => z[feld][2] - 1).filter(Number.isFinite)
  const ermuedung = {
    jePerson: zyklenTempo,
    zyklus3GegenZyklus1: { kydonMittel: runde(mittel(aenderung('kydonRelativ'))), platteMittel: runde(mittel(aenderung('platteRelativ'))), gleicheRichtung: zyklenTempo.filter((z) => Math.sign(z.kydonRelativ[2] - 1) === Math.sign(z.platteRelativ[2] - 1)).length, personen: zyklenTempo.length },
  }
  const refVl = rs.map((r) => r.tempoverlust?.innen?.platte).filter((x) => x != null)
  const zufall = mulberry32(7)
  const kiTief = bootstrapMittel(personen.map((p) => innenWdh.filter((w) => rs.find((r) => r.person === p && r.wdh?.includes(w))).map((w) => Math.abs(w.tief) * 1000)), zufall)
  return {
    personen: personen.length,
    saetze: rs.length,
    zaehlungInnen: zaehlKennzahlen(rs, 'innen'),
    zaehlungAlle: zaehlKennzahlen(rs, 'alle'),
    randwiederholungen: { ersteGezaehlt: rs.filter((r) => r.randErkannt.erste).length, letzteGezaehlt: rs.filter((r) => r.randErkannt.letzte).length, von: rs.length },
    baselines: { konstant1: baseline(rs, 'alle', 1), medianSatzlaenge: baseline(rs, 'alle', medianSatz) },
    zeitMs: {
      zaehlzeitpunktGegenEnde: ms('zaehlT'),
      beginn: ms('beginn'),
      tiefsterPunkt: ms('tief'),
      tiefsterPunktGegenBecken: ms('tiefBecken'),
      tiefsterPunktGegenPlatte: ms('tiefPlatte'),
      ende: ms('ende'),
      exzentrischDauer: ms('exz'),
      konzentrischDauer: ms('konz'),
      ...(offsets ? { kalibriert: Object.fromEntries(ZEITFELDER.map((f) => [f, abw(b, innenWdh.map((w) => (w[f] == null ? null : w[f] - offsets[f])), 1000)])), versatzS: offsets } : {}),
      kiTiefMaeMsPersonenBootstrap: kiTief ? { unten: runde(kiTief.unten, 1), oben: runde(kiTief.oben, 1) } : null,
    },
    winkelGrad: { jeBild2DGegen3D: b.abweichung(winkelD.map((d) => ({ geschaetzt: d, wahr: 0 }))), umfang: rom, tiefsterWinkel: unten, ausgangswinkel: oben },
    tempo: {
      spearmanImSatzMedian: runde(median(rhoSatz)),
      spearmanImSatzAnteilPositiv: runde(quote(rhoSatz.filter((x) => x > 0).length, rhoSatz.length)),
      saetzeMitTempo: rhoSatz.length,
      pearsonBeckenImSatzMedian: runde(median(rSatzBecken)),
      pearsonUeberSaetzeJePersonMedian: runde(median(rPerson)),
      pearsonUeberSaetzeJePerson: rPerson.map((x) => runde(x)),
      tempoverlustInnenProzentpunkte: vlAbw,
      tempoverlustMitBand: { saetze: vlBand.length, referenzImBand: imBand },
    },
    nachPosition,
    verworfen,
    merkmaleInnen: merkmale,
    ermuedung,
    referenzTempoverlustInnen: { mittel: runde(mittel(refVl), 1), median: runde(median(refVl), 1), min: refVl.length ? Math.min(...refVl) : null, max: refVl.length ? Math.max(...refVl) : null },
    ansichtBilder: ansicht,
  }
}

function jePerson(b, rs) {
  return [...new Set(rs.map((r) => r.person))].sort().map((p) => {
    const x = rs.filter((r) => r.person === p)
    const z = zaehlKennzahlen(x, 'innen')
    const w = x.flatMap((r) => r.wdh ?? []).filter((y) => y.innen)
    return { person: p, saetze: x.length, f1Innen: z.f1, exakteSaetzeInnen: z.exakteSaetze, exakteSaetzeAlle: zaehlKennzahlen(x, 'alle').exakteSaetze, tiefMaeMs: runde(mittel(w.map((y) => Math.abs(y.tief))) * 1000, 1), romBiasGrad: runde(mittel(w.map((y) => y.romK - y.romR)), 2), romMaeGrad: runde(mittel(w.map((y) => Math.abs(y.romK - y.romR))), 2), absenkungMittelM: runde(mittel(w.map((y) => y.absenkung)), 3) }
  })
}

/** Referenzqualität: Marken der Autoren gegen Becken (Marker) und Platte (Schwerpunkt). */
function referenzQualitaet(b, saetze) {
  const tB = []
  const tP = []
  const masse = []
  const ecc = []
  for (const { meta } of saetze) {
    masse.push({ geschaetzt: meta.masse.ausPlatte, wahr: meta.masse.koerperPlusHantel })
    meta.wiederholungen.slice(1, -1).forEach((w) => {
      tB.push({ geschaetzt: w.becken.tief, wahr: w.tief })
      tP.push({ geschaetzt: w.platte.tief, wahr: w.tief })
      ecc.push({ geschaetzt: w.platte.exzS, wahr: w.tief - w.beginn })
    })
  }
  const ms = (p) => {
    const a = b.abweichung(p.map((x) => ({ geschaetzt: (x.geschaetzt - x.wahr) * 1000, wahr: 0 })))
    return a
  }
  return { tiefBeckenGegenMarkeMs: ms(tB), tiefPlatteGegenMarkeMs: ms(tP), exzDauerPlatteGegenMarkeMs: ms(ecc), masseKg: b.abweichung(masse) }
}

export async function main() {
  const b = await ladeBruecke()
  const hash = verfahrenHash(b)
  if (arg.festlegen) {
    if (!existsSync(KALIBRIERUNG_DATEI)) throw new Error('Erst die Kalibriergruppe auswerten (--gruppe kalibrierung)')
    writeFileSync(VERFAHREN_DATEI, JSON.stringify({ hash, festgelegt: new Date().toISOString(), grundlage: `Entwicklung (${SPLIT.entwicklung.join(', ')}) und Kalibrierung (${SPLIT.kalibrierung.join(', ')})`, hinweis: 'Testlauf nur mit genau diesem Verfahrens-Hash (Code, KYDON-Quellen, Kalibrierung)' }, null, 1) + '\n')
    console.log(`Verfahren festgelegt: ${hash}`)
    return
  }
  if (GRUPPE === 'test') {
    if (!arg['test-freigabe']) throw new Error('Testgruppe nur mit --test-freigabe (einmalig, nach Festlegung des Verfahrens)')
    if (!existsSync(VERFAHREN_DATEI)) throw new Error('verfahren-m.json fehlt: Verfahren erst mit --festlegen einfrieren')
    const fest = JSON.parse(readFileSync(VERFAHREN_DATEI))
    if (fest.hash !== hash) throw new Error(`Verfahren seit Festlegung geändert (${fest.hash} ≠ ${hash}) — Testlauf verweigert`)
  }
  const personen = personenDerGruppe()
  const ids = readdirSync(QUELLE).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((id) => personen.includes(id.split('_')[0])).sort()
  const fehlend = personen.filter((p) => !ids.some((id) => id.startsWith(p)))
  if (fehlend.length) throw new Error(`Vorbereitete Daten fehlen für ${fehlend.join(', ')} (m_vorbereiten.py)`)
  mkdirSync(AUS, { recursive: true })
  const saetze = ids.map((id) => ({ id, ...ladeSatz(id) }))
  // Median-Satzlänge als triviale Vergleichsgröße: aus der Entwicklungsgruppe (Protokoll 15), nie aus der Testgruppe
  const medianSatz = 15
  const varianten = arg.schnell ? VARIANTEN.filter((v) => v.id === HAUPT) : VARIANTEN
  const ergebnisse = {}
  const start = Date.now()
  for (const v of varianten) {
    ergebnisse[v.id] = saetze.map(({ id, meta, roh, hjc }) => werteSatzAus(b, id, meta, roh, v, REGEL, true, hjc))
    process.stdout.write(`${v.id}: ${ergebnisse[v.id].length} Sätze (${((Date.now() - start) / 1000).toFixed(0)} s)\n`)
  }
  // Verwechslung: die Goblet-Kniebeuge unter jeder Katalogregel (Hauptvariante)
  const matrix = []
  if (!arg['ohne-matrix']) {
    const v = VARIANTEN.find((x) => x.id === HAUPT)
    for (const regel of b.regelIds()) {
      const rs = saetze.map(({ id, meta, roh, hjc }) => werteSatzAus(b, id, meta, roh, v, regel, false, hjc))
      const erkannt = rs.reduce((s, r) => s + r.alle.erkannt, 0)
      const wahr = rs.reduce((s, r) => s + r.alle.wahr, 0)
      matrix.push({ regel, stufe: b.modellStufe(regel), gezaehlt: erkannt, wahr, verworfen: rs.reduce((s, r) => s + r.verworfen.length, 0) })
    }
    process.stdout.write(`Matrix: ${matrix.length} Regeln (${((Date.now() - start) / 1000).toFixed(0)} s)\n`)
  }
  // Kalibrierung: Versatz an der Kalibriergruppe bestimmen; angewandt nur auf andere Gruppen
  const kalib = GRUPPE !== 'kalibrierung' && existsSync(KALIBRIERUNG_DATEI) ? JSON.parse(readFileSync(KALIBRIERUNG_DATEI)).versatzS : null
  if (GRUPPE === 'kalibrierung') {
    writeFileSync(KALIBRIERUNG_DATEI, JSON.stringify({ gruppe: SPLIT.kalibrierung, bestimmt: new Date().toISOString(), verfahren: 'Median der Zeitfehler (KYDON − Marke, s) über die inneren Wiederholungen je Variante', versatzS: Object.fromEntries(Object.entries(ergebnisse).map(([k, rs]) => [k, versatz(rs)])) }, null, 1) + '\n')
  }
  const kennzahlen = {
    schema: 'kydon.r13b.referenz.v1',
    art: 'referenzvergleich',
    datensatz: { kennung: 'M-fatigue-squat', doi: '10.5281/zenodo.23979972', version: 4, lizenz: 'CC-BY-4.0' },
    gruppe: GRUPPE,
    personen: personen,
    split: { seed: SPLIT.seed, entwicklung: SPLIT.entwicklung, kalibrierung: SPLIT.kalibrierung, test: SPLIT.test },
    verfahren: { hash, quellHashKydon: b.quellHash, regel: REGEL, kamera: KAMERA, seitenverhaeltnis: SEITENVERHAELTNIS, rauschenSigmaBildhoehe: RAUSCHEN_SIGMA, sichtbarkeit: { nah: SICHTBAR_NAH, fern: SICHTBAR_FERN }, standphaseS: STAND_S },
    erstellt: new Date().toISOString(),
    herkunft: 'referenz (Markersystem, Kraftmessplatte); Eingabe der KYDON-Logik aus Markern projiziert, KEINE Posenerkennung, KEINE Videos',
    referenzqualitaet: referenzQualitaet(b, saetze),
    varianten: Object.fromEntries(Object.entries(ergebnisse).map(([k, rs]) => [k, fasseZusammen(b, rs, medianSatz, kalib?.[k] ?? null)])),
    jePerson: jePerson(b, ergebnisse[HAUPT] ?? []),
    ansichtErwartet: ERWARTET,
    matrix,
  }
  writeFileSync(path.join(AUS, 'saetze.json'), JSON.stringify(ergebnisse))
  writeFileSync(path.join(AUS, 'kennzahlen.json'), JSON.stringify(kennzahlen, null, 1))
  schreibeBerichte(kennzahlen, ergebnisse)
  if (arg.repo) {
    const ziel = path.join(WURZEL, 'docs/r13/referenz')
    mkdirSync(ziel, { recursive: true })
    writeFileSync(path.join(ziel, `m-fatigue-squat-${GRUPPE}.json`), JSON.stringify(kennzahlen, null, 1) + '\n')
  }
  const h = kennzahlen.varianten[HAUPT]
  if (h) console.log(JSON.stringify({ gruppe: GRUPPE, zaehlungInnen: h.zaehlungInnen, tiefMs: h.zeitMs.tiefsterPunkt, rom: h.winkelGrad.umfang }, null, 1))
}

/** Berichte für das interne Dashboard (Feld `art`, siehe dashboard/app.js). */
function schreibeBerichte(k, ergebnisse) {
  const ziel = path.join(DATEN, '_ergebnisse/berichte')
  mkdirSync(ziel, { recursive: true })
  const pre = `r13b-m-${k.gruppe}`
  const h = k.varianten[HAUPT]
  if (!h) return
  writeFileSync(path.join(ziel, `${pre}-uebersicht.json`), JSON.stringify({ art: 'uebersicht', titel: `Ermüdungs-Kniebeugen (${k.gruppe})`, datensaetze: 1, personen: h.personen, videos: 0, verarbeitet: h.saetze, wiederholungen_real: h.zaehlungAlle.wahr, hinweis: 'Punktdaten aus Markern, keine Videos' }, null, 1))
  writeFileSync(path.join(ziel, `${pre}-verfahren.json`), JSON.stringify({
    art: 'verfahrensvergleich',
    metriken: ['f1', 'exakt', 'tief_mae_ms', 'rom_mae_grad'],
    eintraege: Object.entries(k.varianten).map(([v, x]) => ({ verfahren: v, uebung: 'goblet_kniebeuge', f1: x.zaehlungInnen.f1, exakt: x.zaehlungInnen.anteilExakt, tief_mae_ms: x.zeitMs.tiefsterPunkt.mae, rom_mae_grad: x.winkelGrad.umfang.mae, n: x.zaehlungInnen.wahr })),
  }, null, 1))
  writeFileSync(path.join(ziel, `${pre}-saetze.json`), JSON.stringify({
    art: 'videos',
    eintraege: ergebnisse[HAUPT].map((r) => ({ video: `${r.satz} (Punktdaten)`, datensatz: 'M-fatigue-squat', person: r.person, uebung: 'goblet_kniebeuge', perspektive: 'seite_rechts (projiziert)', gruppe: k.gruppe, wdh_referenz: r.alle.wahr, wdh_kydon: r.alle.erkannt, status: r.innen.fp === 0 && r.innen.fn === 0 ? 'innen exakt' : `innen FN ${r.innen.fn} / FP ${r.innen.fp}` })),
  }, null, 1))
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  main().catch((e) => {
    console.error(e.message)
    process.exit(1)
  })
}
