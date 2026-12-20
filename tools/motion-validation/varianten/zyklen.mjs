/**
 * R13.20-K · Zyklus-Datensatz und Datenquellen.
 *
 * Grenzwert- und Schutzvarianten (Punkte 3 und 4) entscheiden NACH dem
 * Zählwerk über einen geometrisch erkannten Zyklus. Damit nicht jede
 * Variante den ganzen Zähler erneut laufen lassen muss, wird je Quelle,
 * Regel und Seiten-/Punktvariante EINMAL gezählt — mit allen Merkmalen der
 * Regel als Hinweis (gemessen, entscheidet nicht) und einigen zusätzlichen
 * Messgrößen. Jeder Zyklus (gezählt oder wegen Messqualität verworfen)
 * kommt mit Zeiten, Umfang, Messqualität und Merkmalswerten in den
 * Datensatz. `appEntscheid` stellt daraus die Entscheidung der App wieder
 * her (Prüffall: identisch zur echten Zählung); die Varianten ändern nur
 * diese Entscheidung.
 */
import { performance } from 'node:perf_hooks'
import { entwicklungsvideos, ladeMediapipe, ladeRtmpose, mLadeSatz, mSaetze } from './daten.mjs'
import { mitHjc, HAUPT, VARIANTEN as M_VARIANTEN } from '../referenz/m_auswerten.mjs'
import { gauss, kamera, keim, projiziere, SEITENVERHAELTNIS, zeitreihe } from '../referenz/projektion.mjs'

/** Zusätzliche Messgrößen je Regel (nur Hinweis, entscheiden nie). */
export const ZUSATZ = {
  deadlift: [
    { id: 'x_rumpfStart', signal: 'trunk', take: 'start', op: 'atMost', value: 0 },
    { id: 'x_hueftUeberKnieStart', signal: 'hipOverKnee', take: 'start', op: 'atMost', value: 0 },
    { id: 'x_verhaeltnisUmkehr', signal: 'kneeHipRatio', take: 'turn', op: 'atMost', value: 0 },
    { id: 'x_knieMin', signal: 'knee', take: 'min', op: 'atMost', value: 0 },
    { id: 'x_hueftMin', signal: 'hip', take: 'min', op: 'atMost', value: 0 },
  ],
  front_squat: [
    { id: 'x_rumpfUmkehr', signal: 'trunk', take: 'turn', op: 'atMost', value: 0 },
    { id: 'x_hueftMin', signal: 'hip', take: 'min', op: 'atMost', value: 0 },
    { id: 'x_knieMin', signal: 'knee', take: 'min', op: 'atMost', value: 0 },
  ],
  back_squat: [
    { id: 'x_rumpfUmkehr', signal: 'trunk', take: 'turn', op: 'atMost', value: 0 },
    { id: 'x_hueftMin', signal: 'hip', take: 'min', op: 'atMost', value: 0 },
    { id: 'x_knieMin', signal: 'knee', take: 'min', op: 'atMost', value: 0 },
  ],
}

/** Regeln, für die der Nachentscheid die App exakt nachbildet (kein Merkmal «nach der Zählung», kein Phasenmodell). */
export const NACHENTSCHEID_REGELN = ['deadlift', 'front_squat', 'back_squat']

/**
 * Einmal zählen, alle Merkmale als Hinweis, und die Zyklen zurückgeben.
 * `opt` wie `zaehle` (Seiten-/Punktvariante).
 */
export function zyklenAus(k, bilder, aspect, regel, opt = {}) {
  const orig = k.MOTION_MODELS[regel]
  // Regeln ohne Nachentscheid: Zyklen der App, wie gezählt (nur Schutzfilter wirken darauf).
  const nach = NACHENTSCHEID_REGELN.includes(regel)
  const patches = !nach ? [] : [...orig.requires.map((r) => ({ regel, anforderung: r.id, hinweis: true })), ...(ZUSATZ[regel] ?? []).map((e) => ({ regel, anforderung: e.id, neu: e }))]
  const t0 = performance.now()
  const lauf = k.zaehle(bilder, regel, aspect, { ...opt, modell: patches, winkel: true })
  const ms = performance.now() - t0
  // Zweiter Lauf ohne Patch: die gerundeten Merkmalswerte (2 Stellen) lassen Gleichstände an der
  // Grenze offen; dort gilt das Urteil der App für dasselbe Merkmal (gleiche Zyklusgrenzen).
  const app = nach ? k.zaehle(bilder, regel, aspect, opt) : lauf
  const appMet = new Map()
  for (const c of [...app.wdh, ...app.verworfen]) {
    const m = {}
    for (const r of c.assessment?.requirements ?? []) m[r.id] = r.met
    appMet.set(`${c.startT}|${c.endT}`, m)
  }
  const ts = bilder.map((b) => b.t)
  const sprungIn = (von, bis) => {
    // Größter Sprung des ungeglätteten Zählwinkels zwischen aufeinanderfolgenden Bildern mit Winkel,
    // dazu die längste Lücke ohne Winkel (s) — Spur «springt» oder fehlt.
    let max = 0
    let luecke = 0
    let letzt = null
    let letztT = von
    for (let i = 0; i < ts.length; i++) {
      if (ts[i] < von - 1e-6) continue
      if (ts[i] > bis + 1e-6) break
      const w = lauf.winkel[i]
      if (w == null) continue
      if (letzt != null) max = Math.max(max, Math.abs(w - letzt))
      luecke = Math.max(luecke, ts[i] - letztT)
      letzt = w
      letztT = ts[i]
    }
    return { sprung: max, luecke: Math.max(luecke, bis - letztT) }
  }
  const zyk = []
  const rec = (c, gezaehlt, zaehlT) => {
    const a = c.assessment
    const werte = {}
    const ausgelassen = {}
    for (const r of a?.requirements ?? []) {
      werte[r.id] = r.value
      if (r.skipped) ausgelassen[r.id] = true
    }
    const s = sprungIn(c.startT, c.endT)
    zyk.push({
      startT: c.startT,
      turnT: c.turnT,
      endT: c.endT,
      zaehlT,
      rom: c.romDeg,
      dauer: c.endT - c.startT,
      urteil: a?.verdict ?? 'counted',
      grund: a?.reason ?? null,
      qualitaet: a?.quality ?? null,
      werte,
      ausgelassen,
      sprung: s.sprung,
      luecke: s.luecke,
      geometrischGezaehlt: gezaehlt,
      appMet: appMet.get(`${c.startT}|${c.endT}`) ?? null,
    })
  }
  lauf.wdh.forEach((w, j) => rec(w, true, lauf.ereignisse[j] ?? w.endT))
  for (const s of lauf.verworfen) rec(s, false, s.endT)
  zyk.sort((x, y) => x.endT - y.endT)
  const ersteMitPunkten = bilder.find((b) => b.punkte)?.t ?? null
  return { zyklen: zyk, ms, bilder: bilder.length, seitenwechsel: lauf.seitenwechsel, ersteMitPunkten, ende: ts.at(-1) ?? 0 }
}

/**
 * Entscheidung der App aus einem Zyklus des Datensatzes (wie `assessCycle`).
 * `grenzen`: andere Grenze je Merkmal (Grenzwertvarianten). Gibt
 * `{ zaehlt, grund }`.
 */
export function appEntscheid(k, regel, z, grenzen = {}) {
  if (z.urteil !== 'counted') return { zaehlt: false, grund: z.grund }
  if (!NACHENTSCHEID_REGELN.includes(regel)) return { zaehlt: z.geometrischGezaehlt, grund: null }
  const req = k.MOTION_MODELS[regel].requires.filter((r) => !r.advisory && !z.ausgelassen[r.id])
  const q = z.qualitaet
  for (const r of req) {
    const v = z.werte[r.id]
    if (v == null) continue
    const bound = grenzen[r.id] ?? r.value
    // Gleichstand nach Rundung an der App-Grenze: Urteil der App.
    const met = Math.abs(v - bound) < 0.006 && bound === r.value && z.appMet?.[r.id] != null ? z.appMet[r.id] : r.op === 'atLeast' ? v >= bound : v <= bound
    if (met) continue
    if (q?.visibility != null && q.visibility < k.UNCERTAIN_VISIBILITY && Math.abs(v - bound) <= k.uncertainBand({ signal: r.signal, value: bound })) return { zaehlt: false, grund: 'lowVisibility' }
    return { zaehlt: false, grund: r.id }
  }
  if (req.some((r) => z.werte[r.id] == null && r.take !== 'afterMax' && !r.optional)) return { zaehlt: false, grund: 'occluded' }
  return { zaehlt: true, grund: null }
}

// --- Datenquellen ---------------------------------------------------------------------------------

/** MyDeadlift-Entwicklungsvideos einer Punktquelle ('mp' | 'rt' | 'rtroh'). Wahrheit: genau 1 Wiederholung. */
export function* myDeadlift(quelle) {
  for (const v of entwicklungsvideos()) {
    const d = quelle === 'mp' ? ladeMediapipe(v.sha) : ladeRtmpose(v.sha, quelle === 'rt' ? 'schwelle' : 'roh')
    if (!d) continue
    yield { datensatz: 'mydeadlift', quelle, id: v.sha, person: v.person, kategorie: v.kategorie, bilder: d.bilder, aspect: d.aspect, wahr: 1, intervalle: null, procMs: d.procMs }
  }
}

/** Ermüdungs-Kniebeugen einer Gruppe in der Hauptvariante (seitlich rechts, 30 Bilder/s, verrauscht) wie R13-B. */
export function* ermuedung(gruppe, { testFreigabe = false, variante = HAUPT } = {}) {
  const v = M_VARIANTEN.find((x) => x.id === variante)
  for (const id of mSaetze(gruppe, { testFreigabe })) {
    const { meta, roh: rohMarker, hjc } = mLadeSatz(id)
    const roh = v.huefte === 'hjc' ? mitHjc(rohMarker, hjc, meta.bilder) : rohMarker
    const zr = zeitreihe(roh, meta.bilder, meta.t0, meta.fs, v.fps, v.stand)
    const cam = kamera(meta.achsen, v.ansicht)
    const g = v.rauschen ? gauss(keim(`${id}|${v.id}`)) : null
    const bilder = zr.map((f) => ({ t: f.t, punkte: projiziere(f.p3, cam, g) }))
    yield { datensatz: 'ermuedung', quelle: v.id, id, person: meta.person, bilder, aspect: SEITENVERHAELTNIS, wahr: meta.wiederholungen.length, intervalle: meta.wiederholungen.map((w) => ({ start: w.beginn, ende: w.ende })) }
  }
}

/** Ergebnis eines Satzes aus Zählzeitpunkten: exakt, Abweichung, Falsch-positiv, Übersehen. */
export function satzErgebnis(k, einheit, ereignisse) {
  if (!einheit.intervalle) {
    const n = ereignisse.length
    return { wahr: einheit.wahr, erkannt: n, exakt: n === einheit.wahr, fp: Math.max(0, n - einheit.wahr), fn: Math.max(0, einheit.wahr - n), korrekt: Math.min(n, einheit.wahr) }
  }
  const v = k.vergleicheZaehlung(einheit.intervalle, ereignisse)
  return { wahr: v.wahr, erkannt: v.erkannt, exakt: v.erkannt === v.wahr, fp: v.falschPositiv, fn: v.uebersehen, korrekt: v.korrekt }
}
