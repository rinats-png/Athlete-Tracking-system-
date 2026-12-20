#!/usr/bin/env node
/**
 * R13-B2: Markerlose Posenmodelle (MediaPipe, RTMPose, ViTPose; FreeMoCap,
 * mehrere Kameras, TRIANGULIERT) gegen Markersystem (Qualisys) — Zenodo
 * 23041223, FreeMoCap Validation Dataset v1.0, 6 Personen, Laufband
 * (fünf Geschwindigkeiten) und Gleichgewicht (vier Bedingungen).
 *
 *   npm run motion:referenz -- --datensatz p --gruppe entwicklung|kalibrierung
 *   npm run motion:referenz -- --datensatz p --festlegen
 *   npm run motion:referenz -- --datensatz p --gruppe test --test-freigabe   (einmalig)
 *
 * WICHTIG zur Übertragbarkeit: Die Modellpunkte liegen als triangulierte
 * 3D-Bahnen aus mehreren Kameras vor (mm, vom Datensatz räumlich und zeitlich
 * auf Qualisys ausgerichtet). Ein Einzelhandy hat keine Triangulation; die
 * Fehler hier sind eine UNTERGRENZE für das Einzelbild-Modell, kein Maß
 * für KYDONs Kamera. Rohbilder liegen nicht vor.
 *
 * Drei Fragen:
 *  1. POSENERKENNUNG: Gelenkpunkte (mm) und Gelenkwinkel (Raum; Bild in der
 *     gedachten KYDON-Kamera) je Modell, Gelenk, Aufgabe/Bedingung.
 *  2. LAUFANALYSE: Der echte KYDON-Gang (`bruecke-gang.ts`: Perspektive,
 *     Kontakte, Schrittfrequenz, Fehlerband, Anzeige) bekommt dieselbe
 *     Seitenprojektion aus Qualisys und aus jedem Modell; Vergleich mit
 *     Referenzereignissen aus Qualisys (Fersen-/Fußspitzenhöhe, KYDON-fremd,
 *     auto_einzelmodell, nicht referenztauglich).
 *  3. NEGATIVKONTROLLE ZÄHLER: Laufen und Stehen sind keine Kniebeugen oder
 *     Ausfallschritte — der echte Wiederholungszähler (`bruecke.ts`) soll dort
 *     nichts zählen.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ladeBruecke, WURZEL } from './bruecke.mjs'
import { gauss, keim, KAMERA, RAUSCHEN_SIGMA, SEITENVERHAELTNIS, SICHTBAR_FERN, SICHTBAR_NAH } from './projektion.mjs'
import { kameraFuer, koerperSystem, imKoerper, projiziereSicher, pxAbstand, rumpfPx, Sammler, winkel2, winkel3, WINKEL } from './gemeinsam.mjs'
import { median, mittel, runde } from './statistik.mjs'

const DATEN = process.env.KYDON_DATEN || '/home/user/kydon-daten'
const arg = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true] : null)).filter(Boolean))
const GRUPPE = arg.gruppe || 'entwicklung'
const QUELLE = arg.daten || path.join(DATEN, '_ergebnisse/r13b2/P/vorbereitet')
const AUS = path.join(arg.aus || path.join(DATEN, '_ergebnisse/r13b2/P'), GRUPPE)
const SPLIT = JSON.parse(readFileSync(new URL('./split-p.json', import.meta.url)))
const VERFAHREN_DATEI = new URL('./verfahren-p.json', import.meta.url)
const KALIBRIERUNG_DATEI = new URL('./kalibrierung-p.json', import.meta.url)

export const FS = 30
export const MODELLE = ['mediapipe', 'rtmpose', 'vitpose']
export const SYSTEME = ['qualisys', ...MODELLE]
/** Jedes wievielte 30-Hz-Bild in die Posenkennzahlen eingeht (10 Hz). */
export const POSEN_SCHRITT = 3
/** Punkte mit eigenen Daten in allen vier Systemen (0 = Ohrmitte, kein Nasenpunkt). */
export const ECHT_P = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32]
/**
 * Für die Laufkette ohne Punkt 0: Die App nimmt die Laufrichtung aus «Nase vor
 * Schultermitte»; eine Ohrmitte liegt nicht vor der Schulter. Ohne Punkt 0
 * nimmt die App ihren eigenen Ersatz (Fußspitze vor Ferse).
 */
export const ECHT_GANG = ECHT_P.filter((i) => i !== 0)
/** Zusatzwinkel Sprunggelenk (Knie–Knöchel–Fußspitze). */
const WINKEL_P = [...WINKEL, ['sprung_l', 25, 27, 31], ['sprung_r', 26, 28, 32]]
/**
 * Zuordnungsfenster Kontakt ↔ Referenzaufsatz derselben Seite (s): knapp die
 * Hälfte der kürzesten Doppelschrittdauer im Datensatz (≈ 0,7 s bei 170
 * Schritten/min), damit ein Kontakt nie dem Nachbarschritt zufällt.
 */
export const FENSTER_S = 0.3
/** Fehlerband wie im Bildschirm (BAND_RUNS). */
export const BAND_LAEUFE = 24
/** Negativkontrolle: Regeln und Ansicht. */
const NEGATIV = [
  ['back_squat', 'seite_rechts'],
  ['lunge', 'seite_rechts'],
]

function verfahrenHash(b, g) {
  const h = createHash('sha256')
  for (const f of ['p_auswerten.mjs', 'gemeinsam.mjs', 'projektion.mjs', 'statistik.mjs', 'bruecke.ts', 'bruecke-gang.ts', 'p_vorbereiten.py']) h.update(readFileSync(new URL(`./${f}`, import.meta.url)))
  h.update(b.quellHash)
  h.update(g.quellHash)
  if (existsSync(KALIBRIERUNG_DATEI)) h.update(readFileSync(KALIBRIERUNG_DATEI))
  return h.digest('hex').slice(0, 16)
}

function ladeVersuch(stamm) {
  const meta = JSON.parse(readFileSync(path.join(QUELLE, `${stamm}.json`)))
  const out = { stamm, meta }
  for (const s of SYSTEME) {
    const buf = readFileSync(path.join(QUELLE, `${stamm}.${s}.f32`))
    const a = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4)
    if (a.length !== meta.bilder * 99) throw new Error(`${stamm}.${s}: Länge passt nicht`)
    out[s] = a
  }
  return out
}

const bild3 = (roh, k) => Array.from({ length: 33 }, (_, i) => [roh[(k * 33 + i) * 3], roh[(k * 33 + i) * 3 + 1], roh[(k * 33 + i) * 3 + 2]])

/** Projektion in Bildpixel für die Laufkette ({x, y, v}). */
export function inPixel(q, k = KAMERA) {
  return q.map((p) => ({ x: p.x * k.breitePx, y: p.y * k.hoehePx, v: p.visibility }))
}

/** Referenzschrittfrequenz (Schritte/min) aus allen Aufsätzen beider Seiten. */
export function referenzKadenz(ereignisse) {
  const t = [...(ereignisse.L?.aufsatz ?? []), ...(ereignisse.R?.aufsatz ?? [])].sort((a, b) => a - b)
  if (t.length < 3) return null
  return (60 * (t.length - 1)) / (t[t.length - 1] - t[0])
}

/** Referenzkontaktzeit je Aufsatz: nächster Abdruck derselben Seite (s), höchstens 1,5 s später. */
export function referenzKontakte(ereignisse, seite) {
  const e = ereignisse[seite]
  if (!e) return []
  return e.aufsatz.map((t) => {
    const ab = e.abdruck.find((x) => x > t && x - t < 1.5)
    return { t, abdruck: ab ?? null, kontakt: ab != null ? ab - t : null }
  })
}

/** Kontakte der App den Referenzaufsätzen zuordnen (gleiche Seite, nächster innerhalb des Fensters, jeder höchstens einmal). */
export function ordneZu(steps, ref, fenster = FENSTER_S) {
  const frei = new Set(steps.map((_, i) => i))
  const paare = []
  for (const r of ref) {
    let best = -1
    for (const i of frei) if (Math.abs(steps[i].tContact - r.t) <= fenster && (best < 0 || Math.abs(steps[i].tContact - r.t) < Math.abs(steps[best].tContact - r.t))) best = i
    if (best >= 0) {
      frei.delete(best)
      paare.push({ r, s: steps[best] })
    }
  }
  return { paare, uebersehen: ref.length - paare.length, zusaetzlich: frei.size }
}

// --- 1. Posen -----------------------------------------------------------------------------------

function posen(v, sam) {
  const { meta } = v
  const person = meta.person
  const key = (...x) => x.join('|')
  const cams = { seite_rechts: kameraFuer(meta.achsen, 'seite_rechts'), front: kameraFuer(meta.achsen, 'front') }
  const g = gauss(keim(`${v.stamm}|posen`))
  const fenster = Object.entries(meta.bedingungen)
  for (const [bed, [a0, a1]] of fenster) {
    for (let k = a0; k < Math.min(a1, meta.bilder); k += POSEN_SCHRITT) {
      const q = bild3(v.qualisys, k)
      if (![11, 12, 23, 24].every((i) => Number.isFinite(q[i][0]))) continue
      const ks = koerperSystem(q, meta.achsen.oben)
      const qBild = Object.fromEntries(Object.entries(cams).map(([a, c]) => [a, projiziereSicher(q, c, ECHT_P)]))
      const qRausch = Object.fromEntries(Object.entries(cams).map(([a, c]) => [a, projiziereSicher(q, c, ECHT_P, g)]))
      for (const m of MODELLE) {
        const p = bild3(v[m], k)
        // Raum: Punktabstand (mm) wie geliefert (Ausrichtung des Datensatzes), Versatz im Körpersystem
        for (const i of ECHT_P) {
          if (!Number.isFinite(p[i][0]) || !Number.isFinite(q[i][0])) continue
          const d = [p[i][0] - q[i][0], p[i][1] - q[i][1], p[i][2] - q[i][2]]
          sam.raum.add(key(meta.aufgabe, m, i), person, 1000 * Math.hypot(...d))
          sam.raumBed.add(key(meta.aufgabe, bed, m), person, 1000 * Math.hypot(...d))
          const dk = imKoerper(d, ks)
          ;['vorn', 'links', 'oben'].forEach((ax, j) => sam.versatz.add(key(m, i, ax), person, 1000 * dk[j]))
        }
        for (const [name, i, j, l] of WINKEL_P) {
          const wm = winkel3(p[i], p[j], p[l])
          const wq = winkel3(q[i], q[j], q[l])
          if (wm != null && wq != null) {
            sam.winkel3.add(key(meta.aufgabe, m, name), person, wm - wq)
            sam.winkel3Bed.add(key(meta.aufgabe, bed, m, name), person, wm - wq)
          }
        }
        // Bild: gleiche gedachte Kamera für Modell und Qualisys
        for (const [ansicht, cam] of Object.entries(cams)) {
          const qv = qBild[ansicht]
          const qm = projiziereSicher(p, cam, ECHT_P)
          const rumpf = rumpfPx(qv)
          for (const i of ECHT_P) {
            if (!(qv[i].visibility > 0 && qm[i].visibility > 0)) continue
            sam.bildRumpf.add(key(meta.aufgabe, ansicht, m), person, (100 * pxAbstand(qm[i], qv[i])) / rumpf)
          }
          for (const [name, i, j, l] of WINKEL_P) {
            const wq = winkel2(qv[i], qv[j], qv[l])
            const wm = winkel2(qm[i], qm[j], qm[l])
            if (wq != null && wm != null) sam.winkel2.add(key(meta.aufgabe, ansicht, name, m), person, wm - wq)
          }
        }
      }
      // Rauschannahme R13-B (σ = 0,4 % Bildhöhe) zum Vergleich, und Projektionsfehler der Winkelberechnung
      for (const [ansicht] of Object.entries(cams)) {
        const qv = qBild[ansicht]
        const qr = qRausch[ansicht]
        const rumpf = rumpfPx(qv)
        for (const i of ECHT_P) if (qv[i].visibility > 0) sam.bildRumpf.add(key(meta.aufgabe, ansicht, 'qualisys_verrauscht'), person, (100 * pxAbstand(qr[i], qv[i])) / rumpf)
        for (const [name, i, j, l] of WINKEL_P) {
          const w2 = winkel2(qv[i], qv[j], qv[l])
          const wr = winkel2(qr[i], qr[j], qr[l])
          const w3 = winkel3(q[i], q[j], q[l])
          if (w2 != null && wr != null) sam.winkel2.add(key(meta.aufgabe, ansicht, name, 'qualisys_verrauscht'), person, wr - w2)
          if (w2 != null && w3 != null) sam.projektion.add(key(meta.aufgabe, ansicht, name), person, w2 - w3)
        }
      }
    }
  }
}

// --- 2. Laufanalyse -----------------------------------------------------------------------------

/** Bildfolge eines Fensters (Seitenansicht), echte 30-Hz-Zeitpunkte des Datensatzes. */
function gangBilder(v, system, a0, a1, ansicht) {
  const cam = kameraFuer(v.meta.achsen, ansicht)
  const t = []
  const frames = []
  for (let k = a0; k < Math.min(a1, v.meta.bilder); k++) {
    t.push(k / FS)
    frames.push(inPixel(projiziereSicher(bild3(v[system], k), cam, ECHT_GANG)))
  }
  return { t, frames }
}

async function gangFenster(g, v, bed, a0, a1) {
  const ref = v.meta.referenz.ereignisse?.[bed]
  if (!ref) return null
  const refKadenz = referenzKadenz(ref)
  const refK = { L: referenzKontakte(ref, 'L'), R: referenzKontakte(ref, 'R') }
  const out = { person: v.meta.person, versuch: v.meta.versuch, bedingung: bed, referenz: { kadenz: runde(refKadenz, 2), aufsaetze: refK.L.length + refK.R.length }, systeme: {} }
  for (const system of SYSTEME) {
    const seite = gangBilder(v, system, a0, a1, 'seite_rechts')
    const front = gangBilder(v, system, a0, a1, 'front')
    const ansicht = { seite: g.gaitView(seite.frames).view, front: g.gaitView(front.frames).view }
    const a = g.analyzeGait(seite.t, seite.frames)
    if (!a.ok) {
      out.systeme[system] = { ok: false, grund: a.reason, ansicht }
      continue
    }
    const band = await g.errorBandForVideo(a.frameRate, a.noiseFootPx / a.legLengthPx, { conditions: { dropShare: 0, jitter: 0, lowVisShare: a.uncertainLegShare }, runs: BAND_LAEUFE })
    const bericht = g.gaitReport(a, band)
    const kontakte = []
    const abdruecke = []
    const kontaktzeit = []
    let uebersehen = 0
    let zusaetzlich = 0
    for (const s of ['L', 'R']) {
      const z = ordneZu(a.steps.filter((x) => x.side === s), refK[s])
      uebersehen += z.uebersehen
      zusaetzlich += z.zusaetzlich
      for (const { r, s: st } of z.paare) {
        kontakte.push(st.tContact - r.t)
        if (r.abdruck != null && Number.isFinite(st.tToeOff)) abdruecke.push(st.tToeOff - r.abdruck)
        if (r.kontakt != null && Number.isFinite(st.contactTime)) kontaktzeit.push(st.contactTime - r.kontakt)
      }
    }
    out.systeme[system] = {
      ok: true,
      ansicht,
      richtungsquelle: a.directionSource,
      schritte: a.steps.length,
      kadenz: runde(a.cadence.value, 2),
      kadenzFehler: refKadenz != null && Number.isFinite(a.cadence.value) ? runde(a.cadence.value - refKadenz, 3) : null,
      band: { kadenz95: runde(band.cadence95, 3), kontaktMs95: runde(band.contactMean95Ms, 1), rauschenPx: runde(band.noisePx, 2) },
      gezeigt: { kadenz: bericht.cadence.shown, kontaktzeit: bericht.contactTime.shown ? true : bericht.contactTime.reason, fussaufsatz: bericht.footStrike.shown ? true : bericht.footStrike.reason },
      warnungen: bericht.warnings,
      kontakte: { gefunden: kontakte.length, uebersehen, zusaetzlich },
      aufsatzMs: kontakte.map((x) => runde(1000 * x, 1)),
      abdruckMs: abdruecke.map((x) => runde(1000 * x, 1)),
      kontaktzeitMs: kontaktzeit.map((x) => runde(1000 * x, 1)),
      kontaktzeitMittelMs: kontaktzeit.length ? runde(1000 * mittel(kontaktzeit), 1) : null,
    }
  }
  return out
}

// --- 3. Negativkontrolle Zähler --------------------------------------------------------------------

function negativ(b, v, bed, a0, a1) {
  const out = []
  for (const system of SYSTEME) {
    for (const [regel, ansicht] of NEGATIV) {
      const cam = kameraFuer(v.meta.achsen, ansicht)
      const bilder = []
      for (let k = a0; k < Math.min(a1, v.meta.bilder); k++) bilder.push({ t: k / FS, punkte: projiziereSicher(bild3(v[system], k), cam, ECHT_P) })
      const lauf = b.zaehleBilder(bilder, regel, SEITENVERHAELTNIS, true)
      const ans = {}
      for (const x of lauf.ansicht) ans[x] = (ans[x] ?? 0) + 1
      out.push({ person: v.meta.person, aufgabe: v.meta.aufgabe, bedingung: bed, system, regel, gezaehlt: lauf.ereignisse.length, dauerS: runde((Math.min(a1, v.meta.bilder) - a0) / FS, 1), ansichtSeite: runde((ans.side ?? 0) / lauf.ansicht.length) })
    }
  }
  return out
}

// --- Zusammenfassung -------------------------------------------------------------------------------

function fasseGang(g, fenster) {
  const out = {}
  for (const system of SYSTEME) {
    const rs = fenster.map((f) => ({ f, r: f.systeme[system] })).filter((x) => x.r)
    const ok = rs.filter((x) => x.r.ok)
    const abw = (werte) => g.abweichung(werte.filter((x) => x != null && Number.isFinite(x)).map((x) => ({ geschaetzt: x, wahr: 0 })))
    const jeBed = {}
    for (const bed of [...new Set(fenster.map((f) => f.bedingung))].sort()) {
      const x = ok.filter((y) => y.f.bedingung === bed)
      jeBed[bed] = { fenster: x.length, kadenzFehler: abw(x.map((y) => y.r.kadenzFehler)), aufsatzMs: abw(x.flatMap((y) => y.r.aufsatzMs)), kontaktzeitMs: abw(x.flatMap((y) => y.r.kontaktzeitMs)) }
    }
    const kad = ok.map((x) => x.r.kadenzFehler).filter((x) => x != null)
    const imBand = ok.filter((x) => x.r.kadenzFehler != null && Math.abs(x.r.kadenzFehler) <= x.r.band.kadenz95).length
    const k = ok.reduce((s, x) => ({ gefunden: s.gefunden + x.r.kontakte.gefunden, uebersehen: s.uebersehen + x.r.kontakte.uebersehen, zusaetzlich: s.zusaetzlich + x.r.kontakte.zusaetzlich }), { gefunden: 0, uebersehen: 0, zusaetzlich: 0 })
    const ansicht = (w) => {
      const z = {}
      for (const x of rs) z[x.r.ansicht[w]] = (z[x.r.ansicht[w]] ?? 0) + 1
      return z
    }
    const gezeigt = (feld) => {
      const z = {}
      for (const x of ok) z[String(x.r.gezeigt[feld])] = (z[String(x.r.gezeigt[feld])] ?? 0) + 1
      return z
    }
    const warn = {}
    for (const x of ok) for (const w of x.r.warnungen) warn[w] = (warn[w] ?? 0) + 1
    const richt = {}
    for (const x of ok) richt[x.r.richtungsquelle] = (richt[x.r.richtungsquelle] ?? 0) + 1
    out[system] = {
      fenster: rs.length,
      ausgewertet: ok.length,
      fehlschlaege: Object.fromEntries([...new Set(rs.filter((x) => !x.r.ok).map((x) => x.r.grund))].map((gr) => [gr, rs.filter((x) => !x.r.ok && x.r.grund === gr).length])),
      kadenzFehler: abw(kad),
      kadenzImBand: { anteil: runde(ok.length ? imBand / ok.length : null), von: ok.length, bandMedian: runde(median(ok.map((x) => x.r.band.kadenz95)), 3) },
      kontakte: { ...k, recall: runde(k.gefunden / (k.gefunden + k.uebersehen)), precision: runde(k.gefunden / (k.gefunden + k.zusaetzlich)) },
      aufsatzMs: abw(ok.flatMap((x) => x.r.aufsatzMs)),
      abdruckMs: abw(ok.flatMap((x) => x.r.abdruckMs)),
      kontaktzeitMs: abw(ok.flatMap((x) => x.r.kontaktzeitMs)),
      gezeigt: { kadenz: gezeigt('kadenz'), kontaktzeit: gezeigt('kontaktzeit'), fussaufsatz: gezeigt('fussaufsatz') },
      warnungen: warn,
      richtungsquelle: richt,
      ansicht: { seiteErwartetSide: ansicht('seite'), frontErwartetFrontOderBack: ansicht('front') },
      jeGeschwindigkeit: jeBed,
    }
  }
  return out
}

function fasseNegativ(neg, mitBedingung = false) {
  const out = {}
  for (const x of neg) {
    const k = mitBedingung ? `${x.aufgabe}|${x.bedingung}|${x.regel}|${x.system}` : `${x.aufgabe}|${x.regel}|${x.system}`
    const e = (out[k] ??= { fenster: 0, mitZaehlung: 0, gezaehltSumme: 0, minutenGesamt: 0, ansichtSeiteMittel: [] })
    e.fenster++
    if (x.gezaehlt > 0) e.mitZaehlung++
    e.gezaehltSumme += x.gezaehlt
    e.minutenGesamt += x.dauerS / 60
    e.ansichtSeiteMittel.push(x.ansichtSeite)
  }
  for (const e of Object.values(out)) {
    e.minutenGesamt = runde(e.minutenGesamt, 1)
    e.falschJeMinute = runde(e.gezaehltSumme / e.minutenGesamt, 2)
    e.ansichtSeiteMittel = runde(mittel(e.ansichtSeiteMittel))
  }
  return out
}

function baselines(fenster) {
  // Konstante Schrittfrequenz (Median aller Referenzfenster der eigenen Gruppe, optimistisch) und Median je Geschwindigkeit
  const ref = fenster.map((f) => f.referenz.kadenz).filter((x) => x != null)
  const m = median(ref)
  const jeBed = {}
  for (const f of fenster) (jeBed[f.bedingung] ??= []).push(f.referenz.kadenz)
  const medBed = Object.fromEntries(Object.entries(jeBed).map(([k, xs]) => [k, median(xs.filter((x) => x != null))]))
  return {
    kadenzKonstant: { vorhersage: runde(m, 1), mae: runde(mittel(ref.map((x) => Math.abs(x - m))), 2) },
    kadenzMedianJeGeschwindigkeit: { vorhersage: Object.fromEntries(Object.entries(medBed).map(([k, x]) => [k, runde(x, 1)])), mae: runde(mittel(fenster.filter((f) => f.referenz.kadenz != null).map((f) => Math.abs(f.referenz.kadenz - medBed[f.bedingung]))), 2) },
    zaehlerNegativ: 'Vorhersage «0 Wiederholungen» ist in der Negativkontrolle immer richtig; jede Zählung ist ein Fehler',
    hinweis: 'Median im eigenen Kollektiv (optimistisch)',
  }
}

function neueSammler() {
  return { raum: new Sammler(), raumBed: new Sammler(), versatz: new Sammler(), winkel3: new Sammler(), winkel3Bed: new Sammler(), bildRumpf: new Sammler(), winkel2: new Sammler(), projektion: new Sammler() }
}

export async function main() {
  const b = await ladeBruecke('bruecke.ts')
  const g = await ladeBruecke('bruecke-gang.ts')
  const hash = verfahrenHash(b, g)
  if (arg.festlegen) {
    if (!existsSync(KALIBRIERUNG_DATEI)) throw new Error('Erst die Kalibriergruppe auswerten (--gruppe kalibrierung)')
    writeFileSync(VERFAHREN_DATEI, JSON.stringify({ hash, festgelegt: new Date().toISOString(), grundlage: `Entwicklung (${SPLIT.entwicklung.join(', ')}) und Kalibrierung (${SPLIT.kalibrierung.join(', ')})`, hinweis: 'Testlauf nur mit genau diesem Verfahrens-Hash (Code, Vorbereitung, KYDON-Quellen, Kalibrierung)' }, null, 1) + '\n')
    console.log(`Verfahren festgelegt: ${hash}`)
    return
  }
  if (GRUPPE === 'test') {
    if (!arg['test-freigabe']) throw new Error('Testgruppe nur mit --test-freigabe (einmalig, nach Festlegung des Verfahrens)')
    if (!existsSync(VERFAHREN_DATEI)) throw new Error('verfahren-p.json fehlt: Verfahren erst mit --festlegen einfrieren')
    const fest = JSON.parse(readFileSync(VERFAHREN_DATEI))
    if (fest.hash !== hash) throw new Error(`Verfahren seit Festlegung geändert (${fest.hash} ≠ ${hash}) — Testlauf verweigert`)
  }
  const personen = SPLIT[GRUPPE]
  if (!personen) throw new Error(`Gruppe ${GRUPPE} unbekannt`)
  const staemme = readdirSync(QUELLE).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((s) => personen.includes(s.split('_')[0])).sort()
  const fehlend = personen.filter((p) => !staemme.some((s) => s.startsWith(p + '_')))
  if (fehlend.length) throw new Error(`Vorbereitete Daten fehlen für ${fehlend.join(', ')} (p_vorbereiten.py)`)
  mkdirSync(AUS, { recursive: true })
  const sam = neueSammler()
  const fenster = []
  const neg = []
  const metas = []
  const start = Date.now()
  for (const s of staemme) {
    const v = ladeVersuch(s)
    metas.push(v.meta)
    posen(v, sam)
    for (const [bed, [a0, a1]] of Object.entries(v.meta.bedingungen)) {
      if (v.meta.aufgabe === 'laufband') {
        const f = await gangFenster(g, v, bed, a0, a1)
        if (f) fenster.push(f)
      }
      neg.push(...negativ(b, v, bed, a0, a1))
    }
    process.stdout.write(`${s} (${((Date.now() - start) / 1000).toFixed(0)} s)\n`)
  }
  const versatz = sam.versatz.zusammen((x) => runde(x, 1))
  if (GRUPPE === 'kalibrierung') {
    writeFileSync(KALIBRIERUNG_DATEI, JSON.stringify({ gruppe: SPLIT.kalibrierung, bestimmt: new Date().toISOString(), verfahren: 'Mittel des Versatzes Modell − Qualisys (mm) je Modell, Gelenk und Achse des Körpersystems; nur berichtet, in keine KYDON-Rechnung eingesetzt', versatzMm: Object.fromEntries(Object.entries(versatz).map(([k, x]) => [k, x.bias])) }, null, 1) + '\n')
  }
  const kalib = GRUPPE !== 'kalibrierung' && existsSync(KALIBRIERUNG_DATEI) ? JSON.parse(readFileSync(KALIBRIERUNG_DATEI)).versatzMm : null
  const r1 = (x) => runde(x, 1)
  const kennzahlen = {
    schema: 'kydon.r13b2.referenz.v1',
    art: 'referenzvergleich',
    datensatz: { kennung: 'P-freemocap', doi: '10.5281/zenodo.23041223', titel: 'FreeMoCap Validation Dataset v1.0', lizenz: 'CC-BY-4.0' },
    gruppe: GRUPPE,
    personen,
    split: { seed: SPLIT.seed, entwicklung: SPLIT.entwicklung, kalibrierung: SPLIT.kalibrierung, test: SPLIT.test },
    verfahren: { hash, quellHashKydon: b.quellHash, quellHashGang: g.quellHash, gangFassung: g.GAIT_ANALYSIS_VERSION, kamera: KAMERA, seitenverhaeltnis: SEITENVERHAELTNIS, fs: FS, posenSchritt: POSEN_SCHRITT, rauschenSigmaBildhoehe: RAUSCHEN_SIGMA, sichtbarkeit: { nah: SICHTBAR_NAH, fern: SICHTBAR_FERN }, zuordnungsfensterS: FENSTER_S, bandLaeufe: BAND_LAEUFE, negativkontrolle: NEGATIV, punkte: ECHT_P, punkteGang: ECHT_GANG },
    erstellt: new Date().toISOString(),
    herkunft: 'FreeMoCap (MediaPipe, RTMPose, ViTPose; mehrere Kameras, trianguliert, vom Datensatz auf Qualisys ausgerichtet) gegen Qualisys (Marker, gemittelt auf Kamerabilder); KEINE Videos; Referenzereignisse auto_einzelmodell aus Qualisys, nicht menschlich geprüft',
    uebertragbarkeit: 'Triangulierte 3D-Punkte aus mehreren Kameras: Fehler sind eine Untergrenze für ein Einzelbild-Modell; nicht auf ein Einzelhandy übertragbar',
    umfang: {
      personen: new Set(metas.map((m) => m.person)).size,
      versuche: metas.length,
      jeAufgabe: Object.fromEntries(['laufband', 'gleichgewicht'].map((a) => [a, metas.filter((m) => m.aufgabe === a).length])),
      bilder30Hz: metas.reduce((s, m) => s + m.bilder, 0),
      bilderInBedingungen: metas.reduce((s, m) => s + Object.values(m.bedingungen).reduce((t, [a0, a1]) => t + (Math.min(a1, m.bilder) - a0), 0), 0),
      gangfenster: fenster.length,
      referenzaufsaetze: fenster.reduce((s, f) => s + f.referenz.aufsaetze, 0),
    },
    posen: {
      raumPunktMm: sam.raum.zusammen(r1),
      raumPunktJeBedingungMm: sam.raumBed.zusammen(r1),
      raumVersatzKoerperMm: versatz,
      raumVersatzKalibrierungMm: kalib,
      raumWinkelGrad: sam.winkel3.zusammen(r1),
      raumWinkelJeBedingungGrad: sam.winkel3Bed.zusammen(r1),
      bildPunktProzentRumpf: sam.bildRumpf.zusammen(r1),
      bildWinkelGrad: sam.winkel2.zusammen(r1),
      projektionWinkelGrad: sam.projektion.zusammen(r1),
      hinweis: 'Schlüssel: aufgabe|modell|gelenkIndex (MediaPipe-Nummern; 0 = Ohrmitte) bzw. aufgabe|bedingung|modell(|winkel); Bild: aufgabe|ansicht|(winkel|)quelle. Raum wie vom Datensatz ausgerichtet (keine eigene Anlage).',
    },
    gang: fasseGang(g, fenster),
    zaehlerNegativkontrolle: fasseNegativ(neg),
    zaehlerNegativkontrolleJeBedingung: fasseNegativ(neg, true),
    baselines: baselines(fenster),
  }
  writeFileSync(path.join(AUS, 'fenster.json'), JSON.stringify({ fenster, negativ: neg }))
  writeFileSync(path.join(AUS, 'kennzahlen.json'), JSON.stringify(kennzahlen, null, 1))
  if (arg.repo) {
    const ziel = path.join(WURZEL, 'docs/r13/referenz')
    mkdirSync(ziel, { recursive: true })
    writeFileSync(path.join(ziel, `p-freemocap-${GRUPPE}.json`), JSON.stringify(kennzahlen, null, 1) + '\n')
  }
  console.log(JSON.stringify({ gruppe: GRUPPE, umfang: kennzahlen.umfang }, null, 1))
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  main().catch((e) => {
    console.error(e.message)
    process.exit(1)
  })
}
