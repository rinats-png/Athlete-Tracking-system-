/**
 * R13.20-K · Synthetische Prüffälle für die Varianten.
 *
 * 1. Der bestehende Prüfstand `tests/motion` (R12.3/R12.19b): Abstimmungs-
 *    daten (dürfen zum Einstellen benutzt werden) und Prüfdaten (nie zum
 *    Einstellen). Die Aufnahmen werden mit denselben Szenarien erzeugt wie
 *    `pruefdaten.ts`; gezählt wird mit dem Varianten-Kern statt `zaehler.ts`.
 *    Der Fall (`Fall`) entsteht wie in `pruefdaten.ts`.
 * 2. Eigene, unabhängige Prüffälle zu Punkt 2 und 4 (Seitenwechsel ohne
 *    Bewegung, Seitenwechsel im Satz, schnelle Wiederholungen,
 *    Scheinzyklus am Start, Aussetzer, Teil- und Federwiederholungen). Sie
 *    sind vor jeder Auswertung festgelegt und werden nicht nachgestellt.
 *
 * Re-exportiert den Kern, damit Modellpatches und Zähler in EINEM Bündel
 * (eine Instanz von MOTION_MODELS) laufen.
 */
import { aufnahme, type Aufnahme, type Perspektive, type Szenario } from '../../../tests/motion/aufnahme'
import { fremdPaare, kennzahlen, type Fall } from '../../../tests/motion/kennzahlen'
import { KOERPERBAUTEN } from '../../../tests/motion/koerper'
import { zufall } from '../../../tests/motion/mathe'
import { bewegungen, standardSzenario, VARIANTEN, zaehlvergleich, type Bewegung } from '../../../tests/motion/matrix'
import { MODELLPROFILE, pruefSzenario, unterstuetzt } from '../../../tests/motion/pruefdaten'
import type { StoerungId } from '../../../tests/motion/stoerungen'
import { UEBUNG_BY_ID } from '../../../tests/motion/uebungen'
import { alleRegeln } from '../../../tests/motion/zaehler'
import type { Landmark } from '../../../src/domain/repCounter'

export * from './kern'
export { kennzahlen, fremdPaare }

export interface SynthAufnahme {
  rolle: 'abstimmung' | 'pruefung' | 'eigen'
  fallgruppe: string
  bewegung: Bewegung
  stoerung: string
  modell: string
  a: Aufnahme
}

const P_STOERUNGEN_OHNE_SATZ: StoerungId[] = ['stehen', 'aufheben', 'ablegen', 'hinsetzen_aufstehen', 'gehen', 'satzvorbereitung', 'trinken', 'handy', 'handtuch', 'dehnen', 'zufall', 'kamera_verstellt', 'zweite_person']

export const regelnAlle = (): string[] => alleRegeln().map((r) => r.id)

/**
 * Alle Aufnahmen einer Rolle, einzeln erzeugt und an `f` übergeben (nicht
 * gesammelt: der Speicher bliebe sonst bei mehreren Gigabyte). Gleiche
 * Szenarien und Keime wie `pruefdaten.ts`. `nur` beschränkt die Bewegungen.
 */
export function jedeAufnahme(rolle: 'abstimmung' | 'pruefung', umfang: 'voll' | 'klein', f: (x: SynthAufnahme) => void, nur?: (b: Bewegung) => boolean): number {
  const klein = umfang === 'klein'
  const alle = bewegungen().filter((b) => !nur || nur(b))
  let n = 0
  if (rolle === 'abstimmung') {
    const spalten = klein ? alle.filter((b) => ['kniebeuge', 'kreuzheben', 'aufheben'].includes(b.id)) : alle
    for (const b of spalten)
      for (let lauf = 0; lauf < (klein ? 1 : 6); lauf++) {
        f({ rolle, fallgruppe: 'A', bewegung: b, stoerung: 'keine', modell: 'rauschen 0', a: aufnahme(standardSzenario(b, lauf)) })
        n++
      }
    const varB = klein ? VARIANTEN.filter((v) => ['basis', 'bildrate:15'].includes(v.id)) : VARIANTEN
    for (const b of spalten.filter((x) => x.art === 'uebung' && x.eigeneRegel)) {
      const u = UEBUNG_BY_ID.get(b.id)!
      varB.forEach((v, vi) => {
        if (v.id === 'basis') return
        const basis: Szenario = { uebung: u.id, seed: 1000 + vi }
        const st = ['stoerung', 'verdeckung', 'bildzeit', 'teilwiederholung', 'kamera'].includes(v.gruppe) ? v.id : 'keine'
        f({ rolle, fallgruppe: `B:${v.id}`, bewegung: b, stoerung: st, modell: 'rauschen 0', a: aufnahme({ ...basis, ...v.szenario(u, basis) }) })
        n++
      })
    }
    return n
  }
  const ue = alle.filter((b) => b.art === 'uebung' && b.eigeneRegel && (!klein || ['kniebeuge', 'kreuzheben'].includes(b.id)))
  const st = alle.filter((b) => b.art === 'stoerung' && P_STOERUNGEN_OHNE_SATZ.includes(b.id as StoerungId) && (!klein || b.id === 'aufheben'))
  // Ui wie pruefdaten.ts: Index unter ALLEN Übungen mit Regel (Keime hängen daran).
  const alleUe = bewegungen().filter((b) => b.art === 'uebung' && b.eigeneRegel)
  const alleSt = bewegungen().filter((b) => b.art === 'stoerung' && P_STOERUNGEN_OHNE_SATZ.includes(b.id as StoerungId))
  for (const b of ue) {
    const ui = alleUe.findIndex((x) => x.id === b.id)
    for (let i = 0; i < (klein ? 2 : 12); i++) {
      const p = pruefSzenario(b, i, ui)
      f({ rolle, fallgruppe: 'P', bewegung: b, stoerung: p.stoerung, modell: p.modell, a: aufnahme(p.sz) })
      n++
    }
  }
  for (const b of st) {
    const si = alleSt.findIndex((x) => x.id === b.id)
    for (let i = 0; i < (klein ? 1 : 2); i++) {
      const p = pruefSzenario(b, i, 100 + si)
      f({ rolle, fallgruppe: 'P', bewegung: b, stoerung: 'keine', modell: p.modell, a: aufnahme(p.sz) })
      n++
    }
  }
  return n
}

/** Unterstützte Ansicht einer Regel (wie `pruefdaten.ts`). */
export const unterstuetztFuer = (regelId: string, p: Perspektive): boolean => unterstuetzt(alleRegeln().find((r) => r.id === regelId)!, p)

export const bilderVon = (a: Aufnahme) => a.bilder.map((b) => ({ t: b.t, punkte: b.punkte as Landmark[] | null }))

/** Ein Fall wie in `pruefdaten.ts`, aber aus gegebenen Zählzeitpunkten (Variante). */
export function fallAus(x: SynthAufnahme, regelId: string, ereignisse: number[], zyklen: number, nichtBewertbar: number): Fall {
  const b = x.bewegung
  const a = x.a
  const p = a.bedingung.perspektive as Perspektive
  const r = alleRegeln().find((q) => q.id === regelId)!
  const art: Fall['art'] = b.eigeneRegel === regelId ? 'eigen' : b.verwandteRegeln.includes(regelId) ? 'verwandt' : 'fremd'
  const wahr = a.wahrheit.wiederholungen.filter((w) => w.vollstaendig).length
  const v = art === 'eigen' ? zaehlvergleich(a, { regel: regelId, ereignisse, wdh: [], nachzaehlung: 0, fehlend: [], winkel: [], seite: [], verworfen: [] }) : null
  return {
    datensatz: x.rolle === 'pruefung' ? 'synthetisch-pruefung' : x.rolle === 'eigen' ? 'synthetisch-r1320k' : 'synthetisch-abstimmung',
    rolle: x.rolle === 'pruefung' ? 'pruefung' : 'abstimmung',
    herkunft: a.herkunft,
    bewegung: b.id,
    regel: regelId,
    art,
    unterstuetzt: unterstuetzt(r, p),
    merkmale: { uebung: b.id, ansicht: p, bildrate: String(a.bedingung.fps), modell: x.modell, koerper: a.koerper, stoerung: x.stoerung, tempo: String(a.bedingung.tempo), fallgruppe: x.fallgruppe },
    wahr: v ? v.wahr : wahr,
    erkannt: ereignisse.length,
    korrekt: v ? v.korrekt : 0,
    zyklen,
    nichtBewertbar,
  }
}

// --- Eigene Prüffälle (Punkt 2 und 4) ------------------------------------------------------------

const SEITE_L = [11, 13, 15, 23, 25, 27, 29, 31]
const SEITE_R = [12, 14, 16, 24, 26, 28, 30, 32]

/**
 * Sichtbarkeit wechselt zwischen den Seiten (Halte­dauern zufällig in
 * `dauer`), die jeweils «verdeckte» Seite hat 0,3–0,45; zusätzlich ist
 * die verdeckte Seite um `versatz` Rumpfanteile am Knie verschoben (wie
 * eine falsch geschätzte ferne Seite). Ändert nur Sichtbarkeit und Lage
 * der fernen Seite, nie die Bewegung.
 */
function seitenFlackern(a: Aufnahme, seed: number, dauer: [number, number], versatz: number): Aufnahme {
  const z = zufall(seed)
  let seite = 0
  let bis = 0
  const bilder = a.bilder.map((b) => {
    if (b.t >= bis) {
      seite = 1 - seite
      bis = b.t + dauer[0] + z.next() * (dauer[1] - dauer[0])
    }
    if (!b.punkte) return b
    const p = b.punkte.map((q) => ({ ...q }))
    const fern = seite === 0 ? SEITE_R : SEITE_L
    const nah = seite === 0 ? SEITE_L : SEITE_R
    for (const i of nah) p[i] = { ...p[i], visibility: 0.9 }
    for (const i of fern) p[i] = { ...p[i], visibility: 0.3 + 0.15 * z.next() }
    // Ferne Seite: Knie verschoben (Winkel weicht ab), Sichtbarkeit knapp unter der Bindungsschwelle.
    const knie = seite === 0 ? 26 : 25
    p[knie] = { ...p[knie], x: p[knie].x + versatz, visibility: 0.55 }
    const huefte = seite === 0 ? 24 : 23
    p[huefte] = { ...p[huefte], visibility: 0.55 }
    const fuss = seite === 0 ? 28 : 27
    p[fuss] = { ...p[fuss], visibility: 0.55 }
    const schulter = seite === 0 ? 12 : 11
    p[schulter] = { ...p[schulter], visibility: 0.55 }
    return { ...b, punkte: p }
  })
  return { ...a, bilder }
}

/** Erkennungsmüll am Anfang (wie der MyDeadlift-Scheinzyklus: Spur springt 0,3–0,6 s lang). */
function startMuell(a: Aufnahme, seed: number, dauerS: number): Aufnahme {
  const z = zufall(seed)
  const t0 = a.bilder[0]?.t ?? 0
  const bilder = a.bilder.map((b) => {
    if (!b.punkte || b.t - t0 > dauerS) return b
    const p = b.punkte.map((q) => ({ ...q }))
    for (const i of [23, 24, 25, 26, 27, 28, 11, 12]) p[i] = { ...p[i], x: p[i].x + (z.next() - 0.5) * 0.25, y: p[i].y + (z.next() - 0.5) * 0.25 }
    return { ...b, punkte: p }
  })
  return { ...a, bilder }
}

/** Kurze Aussetzer: Bilder ohne Person in Fenstern von `dauer` s, Rate je Sekunde. */
function aussetzer(a: Aufnahme, seed: number, rate: number, dauer: [number, number]): Aufnahme {
  const z = zufall(seed)
  const aus: [number, number][] = []
  const ende = a.bilder.at(-1)?.t ?? 0
  for (let t = 0.5; t < ende; t += 1) if (z.next() < rate) aus.push([t, t + dauer[0] + z.next() * (dauer[1] - dauer[0])])
  return { ...a, bilder: a.bilder.map((b) => (aus.some(([v, w]) => b.t >= v && b.t <= w) ? { ...b, punkte: null } : b)) }
}

export interface EigenerFall {
  id: string
  gruppe: 'seitenwechsel_ruhe' | 'seitenwechsel_satz' | 'schnell' | 'startmuell' | 'aussetzer' | 'teilwdh' | 'vor_nach' | 'pause'
  x: SynthAufnahme
  regel: string
}

const UEB_EIGEN = ['kniebeuge', 'frontkniebeuge', 'kreuzheben', 'rumaenisches_kreuzheben', 'ausfallschritt', 'kettlebell_swing']

/**
 * Die eigenen Prüffälle. Keime 7000 ff. (nicht in pruefdaten.ts verwendet);
 * Körperbauten und Ansichten seitlich (links/rechts) wechselnd.
 */
export function eigeneFaelle(umfang: 'voll' | 'klein' = 'voll'): EigenerFall[] {
  const out: EigenerFall[] = []
  const alle = bewegungen()
  const bw = (id: string) => alle.find((b) => b.id === id)!
  const n = umfang === 'klein' ? 1 : 3
  const mk = (gruppe: EigenerFall['gruppe'], b: Bewegung, a: Aufnahme, k: number, stoerung = gruppe): EigenerFall => ({ id: `${gruppe}:${b.id}:${k}`, gruppe, regel: b.eigeneRegel!, x: { rolle: 'eigen', fallgruppe: gruppe, bewegung: b, stoerung, modell: 'lite', a } })
  UEB_EIGEN.forEach((id, ui) => {
    const b = bw(id)
    for (let k = 0; k < n; k++) {
      const seed = 7000 + 100 * ui + k
      const persp: Perspektive = k % 2 ? 'seitlich_rechts' : 'seitlich'
      const koerper = KOERPERBAUTEN[(ui + k) % KOERPERBAUTEN.length].id
      const basis: Szenario = { uebung: id, perspektive: persp, koerper, seed, wdh: 8, fehler: MODELLPROFILE.lite }
      // Seitenwechsel im Satz: Wiederholungen müssen exakt bleiben.
      out.push(mk('seitenwechsel_satz', b, seitenFlackern(aufnahme(basis), seed, [0.5, 1.2], 0.04 + 0.02 * k), k))
      // Seitenwechsel in Ruhe: Person steht vor und nach dem Satz lange still (6 s), Wechsel in der Ruhe dürfen nicht zählen.
      out.push(mk('seitenwechsel_ruhe', b, seitenFlackern(aufnahme({ ...basis, wdh: 2, ruhe: 6 }), seed + 1, [0.55, 0.9], 0.06), k))
      // Hohes Tempo (Zeitfaktor 0,45): alle Wiederholungen müssen zählen.
      out.push(mk('schnell', b, aufnahme({ ...basis, tempo: 0.45, tempoStreuung: 0.05, seed: seed + 2 }), k))
      // Erkennungsmüll in den ersten 0,5 s: kein Scheinzyklus.
      out.push(mk('startmuell', b, startMuell(aufnahme({ ...basis, ruhe: 0.2, seed: seed + 3 }), seed + 3, 0.5), k))
      // Aussetzer 0,1–0,4 s, im Mittel einer je 2 s.
      out.push(mk('aussetzer', b, aussetzer(aufnahme({ ...basis, seed: seed + 4 }), seed + 4, 0.5, [0.1, 0.4]), k))
      // Teilwiederholungen (35 % und 55 % Weg) und Ein-/Ausstieg mit Vorbereitung.
      out.push(mk('teilwdh', b, aufnahme({ ...basis, teilwdh: [{ nach: 2, anteil: 0.35 }, { nach: 5, anteil: 0.55 }], seed: seed + 5 }), k))
      out.push(mk('vor_nach', b, aufnahme({ ...basis, vorher: ['satzvorbereitung', 'aufheben'], nachher: ['ablegen', 'gehen'], seed: seed + 6 }), k))
      out.push(mk('pause', b, aufnahme({ ...basis, mitten: [{ nach: 4, stoerung: 'stehen' }], seed: seed + 7 }), k))
    }
  })
  return out
}

/** Kennzahlen einer Fallmenge (eigene Regel) und fremde Paare (alle Regeln außer der eigenen). */
export function auswertung(faelle: Fall[]) {
  const eigen = faelle.filter((f) => f.art === 'eigen')
  const unterstuetzt = eigen.filter((f) => f.unterstuetzt)
  return { eigen: kennzahlen(eigen), unterstuetzt: kennzahlen(unterstuetzt), fremd: fremdPaare(faelle) }
}
