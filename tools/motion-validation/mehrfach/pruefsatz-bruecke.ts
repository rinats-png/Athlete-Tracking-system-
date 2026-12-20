/**
 * Brücke des Mehrfach-Prüfsatzes (R13.20-V) zum unabhängigen Generator
 * (`tests/motion`) und zur Ereigniszuordnung aus `src/domain/motionValidation.ts`.
 *
 * Wird mit esbuild gebündelt (`variante.mjs` → `ladeTs`). Enthält KEINEN
 * Zähler: die synthetischen Fälle werden hier nur erzeugt, gezählt wird mit
 * der jeweils geprüften Variante. Die Zuordnung Zählung ↔ Wiederholung ist
 * immer die des aktuellen Stands (`vergleicheZaehlung`), damit alle Varianten
 * mit demselben Maß gemessen werden.
 *
 * SYNTHETISCHE REZEPTE: feste Keime ab 71 000, Gruppe aus dem Index
 * (jedes fünfte Rezept Test, gesperrt; jedes fünfte ab dem zweiten Kalibrierung;
 * der Rest Entwicklung). Die Keime überschneiden sich nicht mit den
 * Abstimmungs- (100 …, 1000 …) und Prüfdaten (ab 5000) von R12.19b.
 */
import { aufnahme, type Perspektive, type Szenario } from '../../../tests/motion/aufnahme'
import { KOERPERBAUTEN } from '../../../tests/motion/koerper'
import { bewegungen } from '../../../tests/motion/matrix'
import type { StoerungId } from '../../../tests/motion/stoerungen'

export { vergleicheZaehlung } from '../../../src/domain/motionValidation'

/** Übungen des Prüfsatzes (Schwerpunkt R13.20: Kniebeuge, Hip Hinge, RDL, Ausfallschritt, KB-Schwung). */
export const UEBUNGEN = ['kniebeuge', 'frontkniebeuge', 'kreuzheben', 'rumaenisches_kreuzheben', 'ausfallschritt', 'kettlebell_swing'] as const
/** Regeln, unter denen Negativbeispiele gezählt werden. */
export const REGELN_NEGATIV = ['back_squat', 'front_squat', 'deadlift', 'hip_hinge', 'lunge', 'kettlebell_swing'] as const
export const STOERUNGEN: StoerungId[] = ['stehen', 'aufheben', 'ablegen', 'hinsetzen_aufstehen', 'gehen', 'satzvorbereitung', 'trinken', 'handy', 'handtuch', 'dehnen', 'zufall', 'kamera_verstellt', 'zweite_person']

export interface SynthRezept {
  id: string
  klasse: 'positiv' | 'negativ'
  kategorie: string
  gruppe: 'entwicklung' | 'kalibrierung' | 'test'
  bewegung: string
  regel: string
  regelArt: 'eigen' | 'verwandt' | 'fremd'
  koerper: string
  perspektive: Perspektive
  szenario: Szenario
  beschreibung: string
}

const ANSICHT: Record<Perspektive, string> = { seitlich: 'seite_links', seitlich_rechts: 'seite_rechts', frontal: 'front', schraeg: 'schraeg45', schraeg_hinten: 'schraeg_hinten' }
export const ansichtName = (p: Perspektive): string => ANSICHT[p]

function gruppeAus(i: number): SynthRezept['gruppe'] {
  return i % 5 === 0 ? 'test' : i % 5 === 1 ? 'kalibrierung' : 'entwicklung'
}

/** Alle synthetischen Rezepte (deterministisch). */
export function synthRezepte(): SynthRezept[] {
  const bew = new Map(bewegungen().map((b) => [b.id, b]))
  const art = (bewegung: string, regel: string): SynthRezept['regelArt'] => {
    const b = bew.get(bewegung)
    if (!b) return 'fremd'
    return b.eigeneRegel === regel ? 'eigen' : b.verwandteRegeln.includes(regel) ? 'verwandt' : 'fremd'
  }
  const eigen = (u: string): string => {
    const r = bew.get(u)?.eigeneRegel
    if (!r) throw new Error(`Übung ${u} ohne eigene Regel`)
    return r
  }
  const koerper = KOERPERBAUTEN.map((k) => k.id)
  const out: Omit<SynthRezept, 'gruppe'>[] = []
  let seed = 71000
  const pos = (kategorie: string, u: string, k: string, persp: Perspektive, sz: Partial<Szenario>, beschreibung: string) =>
    out.push({ id: `s_${kategorie}_${u}_${k}_${persp}_${seed}`, klasse: 'positiv', kategorie, bewegung: u, regel: eigen(u), regelArt: 'eigen', koerper: k, perspektive: persp, szenario: { uebung: u, koerper: k, perspektive: persp, seed: seed++, ...sz }, beschreibung })
  UEBUNGEN.forEach((u, ui) => {
    koerper.forEach((k, ki) => {
      const n = [1, 2, 3, 5, 8, 12][(ui + ki) % 6]
      pos('satz_variabel', u, k, 'seitlich', { wdh: n }, `${n} Wiederholungen`)
      const tempo = [0.55, 0.75, 1.4, 1.8][(ui + ki) % 4]
      pos('tempo', u, k, 'seitlich', { wdh: 6, tempo }, `Zeitfaktor ${tempo} (< 1 schneller)`)
      pos('pause', u, k, 'seitlich', { wdh: 8, mitten: [{ nach: 2, stoerung: 'stehen' }, { nach: 5, stoerung: (['trinken', 'handy', 'handtuch'] as StoerungId[])[ki % 3] }] }, 'zwei Unterbrechungen im Satz')
      const vor = (['satzvorbereitung', 'kamera_verstellt', 'aufheben', 'gehen', 'zufall'] as StoerungId[])[(ui + ki) % 5]
      const nach = (['ablegen', 'dehnen', 'gehen', 'hinsetzen_aufstehen', 'zweite_person'] as StoerungId[])[(ui + 2 * ki) % 5]
      pos('vor_nach', u, k, 'seitlich', { wdh: 6, vorher: [vor], nachher: [nach] }, `vorher ${vor}, nachher ${nach}`)
      pos('teilwdh', u, k, 'seitlich', { wdh: 6, teilwdh: [{ nach: 0, anteil: 0.3 }, { nach: 3, anteil: 0.5 }, { nach: 6, anteil: 0.2 }] }, 'Teil- und Federwiederholungen (30/50/20 %)')
      pos('aussetzer', u, k, 'seitlich', { wdh: 8, bildzeit: { fps: 30, streuung: 0.1, luecken: { rate: 0.12, dauer: [0.2, 0.7] }, keinePerson: 0.02 } }, 'kurze Erkennungsaussetzer')
      pos('verdeckung', u, k, 'seitlich', { wdh: 8, verdeckung: { art: (['arm_nah', 'bein_nah', 'handgelenke'] as const)[ki % 3], anteil: 0.2 } }, 'verdeckte Gelenke')
      pos('perspektive', u, k, (['seitlich_rechts', 'frontal', 'schraeg', 'seitlich_rechts', 'schraeg'] as Perspektive[])[ki], { wdh: 6 }, 'andere Ansicht')
    })
  })
  // Negativbeispiele: Störungen allein, unter jeder Negativregel
  STOERUNGEN.forEach((s, si) => {
    for (const k of [koerper[si % koerper.length], koerper[(si + 2) % koerper.length]]) {
      const sz: Szenario = { stoerung: s, koerper: k, perspektive: 'seitlich', seed: seed++ }
      for (const r of REGELN_NEGATIV) out.push({ id: `s_stoerung_${s}_${k}_${r}_${sz.seed}`, klasse: 'negativ', kategorie: `stoerung`, bewegung: s, regel: r, regelArt: 'fremd', koerper: k, perspektive: 'seitlich', szenario: sz, beschreibung: s })
    }
  })
  // Negativbeispiele: nur Teilwiederholungen (Abbruch, Federn, Vorbereitung ohne Satz)
  UEBUNGEN.forEach((u, ui) => {
    koerper.slice(0, 3).forEach((k, ki) => {
      const sz: Szenario = { uebung: u, koerper: k, perspektive: 'seitlich', wdh: 0, teilwdh: [{ nach: 0, anteil: 0.25 }, { nach: 0, anteil: 0.45 }, { nach: 0, anteil: 0.15 }], vorher: [(['satzvorbereitung', 'kamera_verstellt', 'aufheben'] as StoerungId[])[(ui + ki) % 3]], seed: seed++ }
      out.push({ id: `s_nurteil_${u}_${k}_${sz.seed}`, klasse: 'negativ', kategorie: 'nur_teilwdh', bewegung: u, regel: eigen(u), regelArt: 'eigen', koerper: k, perspektive: 'seitlich', szenario: sz, beschreibung: 'Vorbereitung und drei abgebrochene Wiederholungen (25/45/15 %)' })
    })
  })
  // Übungsfremde Bewegung: Übung X unter der Regel einer anderen Schwerpunktübung
  UEBUNGEN.forEach((u, ui) => {
    const k = koerper[ui % koerper.length]
    const sz: Szenario = { uebung: u, koerper: k, perspektive: 'seitlich', wdh: 6, seed: seed++ }
    for (const r of REGELN_NEGATIV) {
      if (r === eigen(u)) continue
      out.push({ id: `s_fremd_${u}_${k}_${r}_${sz.seed}`, klasse: 'negativ', kategorie: 'fremde_uebung', bewegung: u, regel: r, regelArt: art(u, r), koerper: k, perspektive: 'seitlich', szenario: sz, beschreibung: `${u} unter ${r}` })
    }
  })
  return out.map((r, i) => ({ ...r, gruppe: gruppeAus(i) }))
}

export interface SynthFall {
  bilder: { t: number; punkte: { x: number; y: number; z?: number; visibility?: number }[] | null }[]
  seitenverhaeltnis: number
  markiert: { start: number; ende: number; tief: number; vollstaendig: boolean }[]
  abschnitte: { art: string; von: number; bis: number }[]
}

/** Ein Rezept erzeugen: Bilder, Wahrheit (vollständige und Teilwiederholungen), Abschnitte. */
export function erzeugeSynth(r: SynthRezept): SynthFall {
  const a = aufnahme(r.szenario)
  // Wahre Wiederholungen nur für Übungen unter ihrer eigenen oder einer verwandten Regel (fremde Regel: keine).
  const markiert = a.art === 'uebung' && r.regelArt !== 'fremd' ? a.wahrheit.wiederholungen.map((w) => ({ start: w.start, ende: w.ende, tief: w.umkehr, vollstaendig: w.vollstaendig })) : []
  return {
    bilder: a.bilder.map((b) => ({ t: b.t, punkte: b.punkte ? b.punkte.map((p) => ({ x: p.x, y: p.y, visibility: p.visibility })) : null })),
    seitenverhaeltnis: a.seitenverhaeltnis,
    markiert,
    abschnitte: a.wahrheit.abschnitte.map((x) => ({ art: x.art, von: x.von, bis: x.bis })),
  }
}
