/**
 * R13.20-K · Zyklus-Datensätze je Seiten-/Punktvariante bauen und
 * zwischenspeichern (unter $KYDON_DATEN/_ergebnisse/r13-20k/zyklen/, nie im
 * Repository). Teile:
 *
 *   md-mp, md-rt, md-rtroh   MyDeadlift-Entwicklung (131 Videos, Regel deadlift)
 *   erm-entwicklung, erm-kalibrierung
 *                            Ermüdungs-Kniebeugen (Regel front_squat; dazu deadlift
 *                            und back_squat als Negativ- bzw. Nachbarregel)
 *   syn-pruefung             synthetische Prüfdaten tests/motion (nie zum Einstellen):
 *                            eigene Regel + deadlift + front_squat + back_squat
 *   syn-abstimmung           synthetische Abstimmungsdaten (zum Einstellen erlaubt):
 *                            Regel deadlift (Negative für Grenzwertvarianten)
 *   eigen                    eigene Prüffälle (Punkt 2 und 4), eigene Regel
 *
 * Die Testgruppen (MyDeadlift S04/S07, Ermüdung S01/S06/S08) sind hier nicht
 * erreichbar: `entwicklungsvideos()` und `mSaetze()` werfen vorher.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { AUSGABE } from './daten.mjs'
import { ermuedung, myDeadlift, zyklenAus } from './zyklen.mjs'

export const SEITEN_VARIANTEN = {
  fest: { seite: 'fest' },
  sichtbarer: { seite: 'sichtbarer' },
  mittel: { seite: 'mittel' },
  stabil: { seite: 'stabil' },
  gewichtet: { seite: 'gewichtet' },
  plausibel: { seite: 'fest', punkte: 'plausibel' },
  stabil_plausibel: { seite: 'stabil', punkte: 'plausibel' },
}

/** Fassung der .mjs-Seite des Datensatzes (Hash deckt nur .ts ab). */
export const DATENSATZ_VERSION = 'd1'

export const TEILE = ['md-mp', 'md-rt', 'md-rtroh', 'erm-entwicklung', 'erm-kalibrierung', 'syn-pruefung', 'syn-abstimmung', 'eigen']
const NEBENREGELN = ['deadlift', 'front_squat', 'back_squat']

/** Oberschenkel/Rumpf im Bild (Median über sichere Bilder, Seite mit besserer Sichtbarkeit). */
export function proportion(bilder, aspect) {
  const r = []
  for (const b of bilder) {
    const p = b.punkte
    if (!p) continue
    let best = null
    for (const [s, h, kn] of [
      [11, 23, 25],
      [12, 24, 26],
    ]) {
      const v = Math.min(p[s]?.visibility ?? 1, p[h]?.visibility ?? 1, p[kn]?.visibility ?? 1)
      if (v < 0.7) continue
      const d = (a, c) => Math.hypot((a.x - c.x) * aspect, a.y - c.y)
      const rumpf = d(p[s], p[h])
      if (rumpf <= 0) continue
      if (!best || v > best.v) best = { v, q: d(p[h], p[kn]) / rumpf }
    }
    if (best) r.push(best.q)
  }
  if (!r.length) return null
  r.sort((a, b) => a - b)
  return r[r.length >> 1]
}

const knapp = (zs) =>
  zs.map((z) => ({ ...z, startT: +z.startT.toFixed(3), turnT: +z.turnT.toFixed(3), endT: +z.endT.toFixed(3), zaehlT: +z.zaehlT.toFixed(3), rom: +z.rom.toFixed(1), dauer: +z.dauer.toFixed(3), sprung: +z.sprung.toFixed(1), luecke: +z.luecke.toFixed(3) }))

function einheitAus(k, e, regel, opt, extra = {}) {
  const r = zyklenAus(k, e.bilder, e.aspect, regel, opt)
  return {
    datensatz: e.datensatz,
    quelle: e.quelle,
    id: e.id,
    person: e.person,
    regel,
    art: extra.art ?? 'eigen',
    wahr: e.wahr,
    intervalle: e.intervalle,
    merkmale: extra.merkmale ?? (e.kategorie ? { kategorie: e.kategorie } : {}),
    proportion: extra.proportion ?? null,
    zyklen: knapp(r.zyklen),
    ersteMitPunkten: r.ersteMitPunkten,
    ende: r.ende,
    ms: +r.ms.toFixed(1),
    bilder: r.bilder,
    seitenwechsel: r.seitenwechsel,
  }
}

/** Einen Teil für eine Seitenvariante bauen (oder aus dem Zwischenspeicher lesen). */
export function teil(k, sv, name, { neu = false, log = () => {} } = {}) {
  const ordner = path.join(AUSGABE, 'zyklen', sv)
  const datei = path.join(ordner, `${name}.json`)
  const quellHash = k.quellHash ? `${k.quellHash}-${DATENSATZ_VERSION}` : null
  if (!neu && existsSync(datei)) {
    const d = JSON.parse(readFileSync(datei, 'utf8'))
    if (!quellHash || d.quellHash === quellHash) return d.einheiten
  }
  const opt = SEITEN_VARIANTEN[sv]
  const out = []
  const t0 = Date.now()
  if (name.startsWith('md-')) {
    for (const e of myDeadlift(name.slice(3))) out.push(einheitAus(k, e, 'deadlift', opt, { proportion: proportion(e.bilder, e.aspect) }))
  } else if (name.startsWith('erm-')) {
    for (const e of ermuedung(name.slice(4))) {
      const prop = proportion(e.bilder, e.aspect)
      out.push(einheitAus(k, e, 'front_squat', opt, { proportion: prop }))
      out.push(einheitAus(k, { ...e, wahr: 0, intervalle: null }, 'deadlift', opt, { art: 'fremd', proportion: prop }))
      out.push(einheitAus(k, e, 'back_squat', opt, { art: 'verwandt', proportion: prop }))
    }
  } else if (name === 'syn-pruefung' || name === 'syn-abstimmung' || name === 'eigen') {
    const liste = name === 'eigen' ? k.eigeneFaelle('voll').map((f) => f.x) : null
    const jede = (f) => (liste ? liste.forEach(f) : k.jedeAufnahme(name === 'syn-pruefung' ? 'pruefung' : 'abstimmung', 'voll', f))
    jede((x) => {
      const b = x.bewegung
      const bilder = k.bilderVon(x.a)
      const aspect = x.a.seitenverhaeltnis
      const persp = x.a.bedingung.perspektive
      const intervalle = x.a.wahrheit.wiederholungen.map((w) => ({ start: w.start, ende: w.ende, vollstaendig: w.vollstaendig }))
      const wahr = intervalle.filter((w) => w.vollstaendig).length
      const regeln = name === 'syn-abstimmung' ? ['deadlift'] : name === 'eigen' ? [b.eigeneRegel] : [...new Set([b.eigeneRegel, ...NEBENREGELN].filter(Boolean))]
      const prop = proportion(bilder, aspect)
      for (const regel of regeln) {
        const art = b.eigeneRegel === regel ? 'eigen' : b.verwandteRegeln.includes(regel) ? 'verwandt' : 'fremd'
        const r = k.regelVon(regel)
        const merkmale = { bewegung: b.id, ansicht: persp, stoerung: x.stoerung, tempo: String(x.a.bedingung.tempo), modell: x.modell, koerper: x.a.koerper, fallgruppe: x.fallgruppe, unterstuetzt: k.unterstuetztFuer ? k.unterstuetztFuer(regel, persp) : null, rumpfInRegel: r.count }
        const e = { datensatz: `syn-${x.rolle}`, quelle: 'synthetisch', id: `${x.fallgruppe}:${b.id}:${x.stoerung}:${x.a.herkunft ?? ''}:${out.length}`, person: x.a.koerper, bilder, aspect, wahr: art === 'eigen' ? wahr : 0, intervalle: art === 'eigen' ? intervalle : null }
        out.push(einheitAus(k, e, regel, opt, { art, merkmale, proportion: prop }))
      }
    })
  } else throw new Error(`Teil ${name} unbekannt`)
  mkdirSync(ordner, { recursive: true })
  writeFileSync(datei, JSON.stringify({ seitenvariante: sv, teil: name, quellHash, erstellt: new Date().toISOString(), sekunden: (Date.now() - t0) / 1000, einheiten: out }))
  log(`${sv}/${name}: ${out.length} Einheiten in ${((Date.now() - t0) / 1000).toFixed(0)} s`)
  return out
}
