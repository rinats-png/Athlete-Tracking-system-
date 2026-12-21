/**
 * R13-Q Phase 1 · Synthetische Fälle und Auswertung der Referenz-Varianten.
 *
 * Quelle der Fälle: die Fallgruppen aus docs/r13/r13-22-teilwiederholung.md
 * (erste Wiederholung unvollständig, Wechsel, Ermüdung, Ausreißer, bewusst
 * verkürzt, individuell eingeschränkt). Die Wahrheit (`voll`) ist festgelegt, bevor
 * ausgewertet wird. Alle Umfänge sind ERZEUGT (Keim je Fall und Lauf), es gibt
 * keine Aufnahme, keine Testgruppe und keine Entwicklungsdaten in dieser Datei.
 *
 * Wahrheit je Wiederholung:
 *   voll = true   vollständige Wiederholung (soll zählen)
 *   voll = false  verkürzte Teilwiederholung (soll verworfen werden)
 *   voll = null   Messfehler / nicht bewertbar (wird getrennt ausgewiesen)
 *
 * Kontexte, unter denen jeder Fall läuft:
 *   kalt        keine Kalibrierung, keine früheren Sätze (Start einer Person)
 *   kalib       gespeicherte Kalibrierung (Referenzwiederholungen)
 *   vorsaetze   zwei frühere Sätze derselben Übung
 *   beides      Kalibrierung und frühere Sätze
 */
import { admitSatz, type Kontext, type VarianteId } from './referenz'

export const VARIANTEN: VarianteId[] = ['A', 'B', 'C', 'D', 'E']
export const KONTEXTE = ['kalt', 'kalib', 'vorsaetze', 'beides'] as const
export type Kontextname = (typeof KONTEXTE)[number]

export const GRUPPEN = ['erste', 'wechsel', 'ermuedung', 'ausreisser', 'verkuerzt', 'eingeschraenkt'] as const
export type Gruppe = (typeof GRUPPEN)[number]
export const GRUPPE_NAME: Record<Gruppe, string> = {
  erste: 'Erste Wdh. unvollständig',
  wechsel: 'Wechsel voll/verkürzt',
  ermuedung: 'Ermüdung (schrittweise)',
  ausreisser: 'Ausreißer',
  verkuerzt: 'Bewusst verkürzt (Satz kurz)',
  eingeschraenkt: 'Individuell eingeschränkt',
}

/** Wiederholung als Wahrheit: `f` = Anteil am vollen Umfang der Person (normal). */
interface W {
  f: number
  voll: boolean | null
}

export interface Fall {
  id: string
  gruppe: Gruppe
  beschreibung: string
  /** Voller Umfang der Person in Grad (Ausgangsreferenz). */
  normal: number
  reps: W[]
  /** Kalibrierung: Umfang der Referenzwiederholungen in Grad (Standard: normal), Ausreißer zusätzlich als Vielfaches. */
  kalWert?: number
  kalAusreisserF?: number[]
  /** Frühere Sätze: Umfang in Grad (Standard: normal). */
  vorWert?: number
}

const V = (f: number): W => ({ f, voll: true })
const T = (f: number): W => ({ f, voll: false })
const M = (f: number): W => ({ f, voll: null })
const seq = (n: number, f = 1): W[] => Array.from({ length: n }, () => V(f))

/** Die Fälle. Festgelegt vor jeder Auswertung. */
export const FAELLE: Fall[] = [
  { id: 'erste-1', gruppe: 'erste', beschreibung: 'erste Wdh. 40 %, danach voll', normal: 100, reps: [T(0.4), ...seq(7)] },
  { id: 'erste-2', gruppe: 'erste', beschreibung: 'erste zwei Wdh. 40 %, danach voll', normal: 100, reps: [T(0.4), T(0.4), ...seq(6)] },
  { id: 'wechsel-1', gruppe: 'wechsel', beschreibung: 'voll/verkürzt im Wechsel (3 Teile)', normal: 100, reps: [V(1), T(0.4), V(1), T(0.4), V(1), T(0.4), V(1), V(1)] },
  { id: 'wechsel-2', gruppe: 'wechsel', beschreibung: 'voll/verkürzt, Teile an 2 und 5', normal: 100, reps: [V(1), V(1), T(0.4), V(1), V(1), T(0.4), V(1), V(1)] },
  {
    id: 'ermuedung-1',
    gruppe: 'ermuedung',
    beschreibung: 'schrittweise 100 → 45 %, alle vollständig (nicht Ermüdung bewerten)',
    normal: 100,
    reps: [1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.55, 0.5, 0.45].map((f) => V(f)),
  },
  { id: 'ermuedung-2', gruppe: 'ermuedung', beschreibung: 'schrittweise 100 → 45 %, 7 Wdh.', normal: 100, reps: [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.45].map((f) => V(f)) },
  {
    id: 'ausreisser-1',
    gruppe: 'ausreisser',
    beschreibung: 'hoher Ausreißer in der Kalibrierung (170 %)',
    normal: 100,
    reps: seq(8),
    kalAusreisserF: [1.7],
  },
  { id: 'ausreisser-2', gruppe: 'ausreisser', beschreibung: 'flacher erster Zyklus (40 %), dann 100, echte Teil-Wdh. 45 %', normal: 100, reps: [T(0.4), ...seq(3), T(0.45), ...seq(3)] },
  {
    id: 'ausreisser-3',
    gruppe: 'ausreisser',
    beschreibung: 'Messfehler am Satzanfang (190 %, nicht bewertet), danach Teile 40 %',
    normal: 100,
    reps: [M(1.9), T(0.4), T(0.4), T(0.4), ...seq(2)],
  },
  { id: 'verkuerzt-1', gruppe: 'verkuerzt', beschreibung: 'ganzer Satz bewusst kurz (60°), Kalibrierung vor der Einschränkung (100°)', normal: 60, reps: seq(8), kalWert: 100 },
  { id: 'verkuerzt-2', gruppe: 'verkuerzt', beschreibung: 'ganzer Satz bewusst kurz (45°), Kalibrierung 100°', normal: 45, reps: seq(8), kalWert: 100 },
  { id: 'eingeschraenkt-1', gruppe: 'eingeschraenkt', beschreibung: 'dauerhaft um 70° eingeschränkt, Kalibrierung auf 70°', normal: 70, reps: seq(8) },
  { id: 'eingeschraenkt-2', gruppe: 'eingeschraenkt', beschreibung: 'eingeschränkt auf 45 %; alte Kalibrierung auf 100 %', normal: 45, reps: seq(8), kalWert: 100 },
]

/** Kleiner, deterministischer Zufallsgenerator (mulberry32). */
export function zufall(keim: number): () => number {
  let s = keim >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const keimVon = (text: string): number => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261)

/** Ein erzeugter Lauf eines Falls: Umfänge, Wahrheit und Kontext. */
export interface Lauf {
  umfaenge: number[]
  wahr: (boolean | null)[]
  kontext: Record<Kontextname, Kontext>
}

/** Ein Lauf: ±3 % Streuung je Wiederholung, ±2 % je Kalibrierwert und früherem Satz. */
export function lauf(fall: Fall, nr: number): Lauf {
  const r = zufall(keimVon(fall.id) + nr * 7919)
  const j = (basis: number, prozent: number) => basis * (1 + prozent * (2 * r() - 1))
  const umfaenge = fall.reps.map((w) => j(fall.normal * w.f, 0.03))
  const wahr = fall.reps.map((w) => w.voll)
  const kalWert = fall.kalWert ?? fall.normal
  const kal = [0, 1, 2, 3].map(() => j(kalWert, 0.02)).concat((fall.kalAusreisserF ?? []).map((f) => kalWert * f))
  const vorWert = fall.vorWert ?? fall.normal
  const vorsaetze = [0, 1].map(() => [0, 1, 2, 3].map(() => j(vorWert, 0.03)))
  return {
    umfaenge,
    wahr,
    kontext: {
      kalt: {},
      kalib: { kalibrierung: kal },
      vorsaetze: { vorsaetze },
      beides: { kalibrierung: kal, vorsaetze },
    },
  }
}

export interface Zaehlung {
  /** Richtig gezählt: vollständig und gezählt. */
  richtig: number
  /** Verworfen, obwohl vollständig (Fehlverwerfung). */
  verwVoll: number
  /** Richtig verworfen: verkürzt und verworfen. */
  richtigVerworfen: number
  /** Verbleibender Fehler: verkürzt und gezählt. */
  verbleibend: number
  /** Messfehler (nicht bewertet): gezählt bzw. verworfen. */
  messfehlerGezaehlt: number
  messfehlerVerworfen: number
}

const leer = (): Zaehlung => ({ richtig: 0, verwVoll: 0, richtigVerworfen: 0, verbleibend: 0, messfehlerGezaehlt: 0, messfehlerVerworfen: 0 })

/** Zählt die Entscheidungen einer Variante gegen die Wahrheit eines Laufs. */
export function bewerte(l: Lauf, variante: VarianteId, kontext: Kontext): Zaehlung {
  const z = leer()
  const e = admitSatz(l.umfaenge, variante, kontext).entscheide
  l.wahr.forEach((w, i) => {
    const gezaehlt = e[i]
    if (w === true) gezaehlt ? z.richtig++ : z.verwVoll++
    else if (w === false) gezaehlt ? z.verbleibend++ : z.richtigVerworfen++
    else gezaehlt ? z.messfehlerGezaehlt++ : z.messfehlerVerworfen++
  })
  return z
}

export const addiere = (a: Zaehlung, b: Zaehlung): Zaehlung => ({
  richtig: a.richtig + b.richtig,
  verwVoll: a.verwVoll + b.verwVoll,
  richtigVerworfen: a.richtigVerworfen + b.richtigVerworfen,
  verbleibend: a.verbleibend + b.verbleibend,
  messfehlerGezaehlt: a.messfehlerGezaehlt + b.messfehlerGezaehlt,
  messfehlerVerworfen: a.messfehlerVerworfen + b.messfehlerVerworfen,
})

export const LAEUFE = 40

export type Tabelle = Record<VarianteId, Record<Kontextname, Record<Gruppe, Zaehlung>>>

/** Alle Fälle × Läufe × Kontexte × Varianten, aufsummiert je Gruppe. */
export function auswerten(laeufe = LAEUFE): Tabelle {
  const t = {} as Tabelle
  for (const v of VARIANTEN) {
    t[v] = {} as Record<Kontextname, Record<Gruppe, Zaehlung>>
    for (const k of KONTEXTE) {
      t[v][k] = {} as Record<Gruppe, Zaehlung>
      for (const g of GRUPPEN) t[v][k][g] = leer()
    }
  }
  for (const fall of FAELLE)
    for (let nr = 0; nr < laeufe; nr++) {
      const l = lauf(fall, nr)
      for (const v of VARIANTEN)
        for (const k of KONTEXTE) t[v][k][fall.gruppe] = addiere(t[v][k][fall.gruppe], bewerte(l, v, l.kontext[k]))
    }
  return t
}

/** Fehler (verworfen-vollständig + verbleibend) je Gruppe und Kontext. */
export const fehler = (z: Zaehlung): number => z.verwVoll + z.verbleibend

/**
 * Übernahme-Regel: eine Variante ist nur ein Produktvorschlag, wenn sie in einer
 * Gruppe und einem Kontext weniger Fehler hat als A UND nirgends (kein Kontext, keine
 * Gruppe) mehr. Sonst bleibt 1.3.0.
 */
export function vergleich(t: Tabelle, variante: VarianteId): { besser: string[]; schlechter: string[]; vorschlag: boolean } {
  const besser: string[] = []
  const schlechter: string[] = []
  for (const k of KONTEXTE)
    for (const g of GRUPPEN) {
      const d = fehler(t[variante][k][g]) - fehler(t.A[k][g])
      if (d < 0) besser.push(`${k}/${g}`)
      if (d > 0) schlechter.push(`${k}/${g} (+${d})`)
    }
  return { besser, schlechter, vorschlag: besser.length > 0 && schlechter.length === 0 }
}

