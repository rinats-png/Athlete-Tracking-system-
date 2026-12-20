/**
 * Datensätze für die Kennzahlen (R12.19b): Abstimmung und Prüfung.
 *
 * ABSTIMMUNG («abstimmung»): genau die Fälle der Verwechslungsmatrix bis
 * R12.18 — Teil A (jede Bewegung, 6 Läufe, Keime 100 + Lauf, unter allen
 * Regeln) und Teil B (jede Übung unter ihrer Regel in allen Varianten,
 * Keime 1000 + Variante). Generator, Keime und Fälle sind unverändert; diese
 * Daten DÜRFEN zum Einstellen der Modelle benutzt werden.
 *
 * PRÜFUNG («pruefung»): neue, unabhängige Aufnahmen — andere Keime (ab 5000),
 * zwei zusätzliche Körperbauten, andere Tempi und Bildraten, angenommene
 * Rauschprofile, seitlich von rechts, Störungen im Satz. NIE zum Einstellen
 * benutzt: Schwellen in src/domain/motionModels wurden ausschließlich an den
 * Abstimmungsdaten (und den Bestandsprüffällen) gewählt. Wer Schwellen an
 * diesen Daten ändert, macht sie zu Abstimmungsdaten und muss neue Prüfdaten
 * anlegen.
 *
 * MODELL: der Generator kennt keine Posenmodelle. Die Profile «lite», «full»,
 * «heavy» sind ANGENOMMENE Rauschstufen (Zittern, Ausreißer), nicht an den
 * Modellen gemessen — sie zeigen nur, wie die Zählung auf mehr oder weniger
 * Rauschen reagiert.
 */
import { motionModelFor } from '../../src/domain/motionModels'
import { aufnahme, type Aufnahme, type Perspektive, type Szenario } from './aufnahme'
import type { Bildfehler } from './kamera'
import { type Fall } from './kennzahlen'
import { KOERPER_BY_ID, KOERPERBAUTEN, type Koerperbau } from './koerper'
import { bewegungen, standardSzenario, VARIANTEN, zaehlvergleich, type Bewegung } from './matrix'
import type { StoerungId } from './stoerungen'
import { UEBUNG_BY_ID } from './uebungen'
import { alleRegeln, zaehle, type Regel } from './zaehler'

// --- Zusätzliche Körperbauten (nur Prüfdaten) ------------------------------------------------

/** Einen Körperbau skalieren: Höhe, Armlänge und Breite getrennt. */
function skaliert(id: string, name: string, von: Koerperbau, hoehe: number, o: { arme?: number; breite?: number; beine?: number } = {}): Koerperbau {
  const f = hoehe / von.hoehe
  const a = f * (o.arme ?? 1)
  const b = f * (o.beine ?? 1)
  const w = f * (o.breite ?? 1)
  return {
    id,
    name,
    hoehe,
    oberarm: von.oberarm * a,
    unterarm: von.unterarm * a,
    hand: von.hand * a,
    oberschenkel: von.oberschenkel * b,
    unterschenkel: von.unterschenkel * b,
    fuss: von.fuss * f,
    knoechelHoehe: von.knoechelHoehe * f,
    rumpf: von.rumpf * f,
    hals: von.hals * f,
    schulterBreite: von.schulterBreite * w,
    hueftBreite: von.hueftBreite * w,
  }
}

const MITTEL = KOERPERBAUTEN[0]
/** Körperbauten nur der Prüfdaten (Varianten, keine Bevölkerungsdaten). */
export const PRUEF_KOERPER: readonly Koerperbau[] = [
  skaliert('p_gross_schmal', 'groß und schmal, 1,90 m (nur Prüfdaten)', MITTEL, 1.9, { breite: 0.88 }),
  skaliert('p_klein_kurzarmig', 'klein, kurze Arme, lange Beine, 1,62 m (nur Prüfdaten)', MITTEL, 1.62, { arme: 0.93, beine: 1.04 }),
]
for (const k of PRUEF_KOERPER) if (!KOERPER_BY_ID.has(k.id)) KOERPER_BY_ID.set(k.id, k)

/** Angenommene Rauschprofile (s. Kopf): Zittern und Ausreißer. */
export const MODELLPROFILE: Record<'lite' | 'full' | 'heavy', Bildfehler> = {
  lite: { rauschen: 0.008, ausreisser: 0.003 },
  full: { rauschen: 0.004, ausreisser: 0.001 },
  heavy: { rauschen: 0.0025, ausreisser: 0.0005 },
}

// --- Gemeinsame Auswertung -------------------------------------------------------------------

const SICHT: Record<Perspektive, 'side' | 'front' | 'oblique'> = { seitlich: 'side', seitlich_rechts: 'side', frontal: 'front', schraeg: 'oblique', schraeg_hinten: 'oblique' }

/** Bewertet die Regel diese Ansicht? Regelansicht; schräg nur, wenn das Modell schräg trägt. */
export function unterstuetzt(r: Regel, p: Perspektive): boolean {
  const v = r.regel.view
  if (v === 'any') return true
  const s = SICHT[p]
  if (s === 'oblique') return motionModelFor(r.id)?.oblique.assessable === true
  return s === v
}

function modellName(f: number): string {
  const p = Object.entries(MODELLPROFILE).find(([, x]) => x.rauschen === f)
  return p ? p[0] : `rauschen ${f}`
}

function fall(datensatz: string, rolle: Fall['rolle'], b: Bewegung, r: Regel, a: Aufnahme, stoerung: string, modell?: string): Fall {
  const z = zaehle(a, r)
  const p = a.bedingung.perspektive as Perspektive
  const art: Fall['art'] = b.eigeneRegel === r.id ? 'eigen' : b.verwandteRegeln.includes(r.id) ? 'verwandt' : 'fremd'
  const wahr = a.wahrheit.wiederholungen.filter((w) => w.vollstaendig).length
  const v = art === 'eigen' ? zaehlvergleich(a, z) : null
  return {
    datensatz,
    rolle,
    herkunft: a.herkunft,
    bewegung: b.id,
    regel: r.id,
    art,
    unterstuetzt: unterstuetzt(r, p),
    merkmale: {
      uebung: b.id,
      ansicht: p,
      bildrate: String(a.bedingung.fps),
      modell: modell ?? modellName(a.bedingung.rauschen as number),
      koerper: a.koerper,
      stoerung,
      tempo: String(a.bedingung.tempo),
    },
    wahr: v ? v.wahr : wahr,
    erkannt: z.ereignisse.length,
    korrekt: v ? v.korrekt : 0,
    zyklen: z.ereignisse.length + z.verworfen.length,
    nichtBewertbar: z.verworfen.filter((x) => x.urteil === 'nichtBewertbar').length,
  }
}

export interface DatenOptionen {
  umfang: 'voll' | 'klein'
  fortschritt?: (text: string) => void
}

// --- Abstimmung ------------------------------------------------------------------------------

/** Die Fälle der Matrix bis R12.18 (Teil A unter allen Regeln, Teil B unter der eigenen Regel). */
export function abstimmung(o: DatenOptionen): Fall[] {
  const log = o.fortschritt ?? (() => {})
  const klein = o.umfang === 'klein'
  const regeln = alleRegeln()
  const alle = bewegungen()
  const spalten = klein ? alle.filter((b) => ['kniebeuge', 'kabelrudern', 'aufheben'].includes(b.id)) : alle
  const out: Fall[] = []
  // Teil A: Keime 100 + Lauf (matrix.ts standardSzenario), Standardbedingungen.
  spalten.forEach((b, c) => {
    for (let lauf = 0; lauf < (klein ? 1 : 6); lauf++) {
      const a = aufnahme(standardSzenario(b, lauf))
      for (const r of regeln) out.push(fall('abstimmung', 'abstimmung', b, r, a, 'keine'))
    }
    log(`Abstimmung A ${c + 1}/${spalten.length} ${b.id}`)
  })
  // Teil B: Keime 1000 + Variante, nur die eigene Regel.
  const varB = klein ? VARIANTEN.filter((v) => ['basis', 'bildrate:15'].includes(v.id)) : VARIANTEN
  const mitRegel = spalten.filter((b) => b.art === 'uebung' && b.eigeneRegel)
  mitRegel.forEach((b, c) => {
    const u = UEBUNG_BY_ID.get(b.id)!
    const r = regeln.find((x) => x.id === b.eigeneRegel)!
    varB.forEach((v, vi) => {
      if (v.id === 'basis') return // Teil A enthält die Grundbedingung schon
      const basis: Szenario = { uebung: u.id, seed: 1000 + vi }
      const a = aufnahme({ ...basis, ...v.szenario(u, basis) })
      const st = ['stoerung', 'verdeckung', 'bildzeit', 'teilwiederholung', 'kamera'].includes(v.gruppe) ? v.id : 'keine'
      out.push(fall('abstimmung', 'abstimmung', b, r, a, st))
    })
    log(`Abstimmung B ${c + 1}/${mitRegel.length} ${b.id}`)
  })
  return out
}

// --- Prüfung ---------------------------------------------------------------------------------

const P_ANSICHT: Perspektive[] = ['seitlich', 'frontal', 'seitlich_rechts', 'schraeg', 'seitlich', 'frontal']
const P_KOERPER = [...KOERPERBAUTEN.map((k) => k.id), ...PRUEF_KOERPER.map((k) => k.id)]
const P_FPS = [12, 20, 30, 50]
const P_MODELL = ['lite', 'full', 'heavy'] as const
const P_TEMPO = [0.8, 1, 1.3, 1.15, 0.9]
const P_STOERUNG: { id: string; sz: Partial<Szenario> }[] = [
  { id: 'keine', sz: {} },
  { id: 'mitten:handtuch', sz: { mitten: [{ nach: 3, stoerung: 'handtuch' as StoerungId }] } },
  { id: 'keine', sz: {} },
  { id: 'verdeckung:arm_fern', sz: { verdeckung: { art: 'arm_fern', anteil: 0.2 } } },
  { id: 'vorNach:stehen/gehen', sz: { vorher: ['stehen'] as StoerungId[], nachher: ['gehen'] as StoerungId[] } },
  { id: 'keine', sz: {} },
  { id: 'teilwdh:0.4', sz: { teilwdh: [{ nach: 4, anteil: 0.4 }] } },
]
const P_STOERUNGEN_OHNE_SATZ: StoerungId[] = ['stehen', 'aufheben', 'ablegen', 'hinsetzen_aufstehen', 'gehen', 'satzvorbereitung', 'trinken', 'handy', 'handtuch', 'dehnen', 'zufall', 'kamera_verstellt', 'zweite_person']

/** Ein Prüfszenario: jede Bedingung läuft mit eigener Periodenlänge, so mischen sich die Kombinationen. */
export function pruefSzenario(b: Bewegung, i: number, ui: number): { sz: Szenario; stoerung: string; modell: string } {
  const st = P_STOERUNG[(i + ui) % P_STOERUNG.length]
  const modell = P_MODELL[(i + ui) % P_MODELL.length]
  const sz: Szenario = {
    perspektive: P_ANSICHT[(i + ui) % P_ANSICHT.length],
    koerper: P_KOERPER[(i * 3 + ui) % P_KOERPER.length],
    tempo: P_TEMPO[(i + 2 * ui) % P_TEMPO.length],
    bildzeit: { fps: P_FPS[(i + ui) % P_FPS.length], streuung: 0.1 },
    fehler: MODELLPROFILE[modell],
    wdh: [8, 6, 10][(i + ui) % 3],
    seed: 5000 + 97 * i + ui,
  }
  return { sz: b.art === 'uebung' ? { ...sz, uebung: b.id, ...(b.art === 'uebung' ? st.sz : {}) } : { ...sz, stoerung: b.id as StoerungId }, stoerung: b.art === 'uebung' ? st.id : 'keine', modell }
}

/** Unabhängige Prüfdaten (s. Kopf), jede Aufnahme unter allen Regeln. */
export function pruefung(o: DatenOptionen): Fall[] {
  const log = o.fortschritt ?? (() => {})
  const klein = o.umfang === 'klein'
  const regeln = alleRegeln()
  const alle = bewegungen()
  const ue = alle.filter((b) => b.art === 'uebung' && b.eigeneRegel && (!klein || ['kniebeuge', 'bizepscurl'].includes(b.id)))
  const st = alle.filter((b) => b.art === 'stoerung' && P_STOERUNGEN_OHNE_SATZ.includes(b.id as StoerungId) && (!klein || b.id === 'aufheben'))
  const out: Fall[] = []
  ue.forEach((b, ui) => {
    for (let i = 0; i < (klein ? 2 : 12); i++) {
      const p = pruefSzenario(b, i, ui)
      const a = aufnahme(p.sz)
      for (const r of regeln) out.push(fall('pruefung', 'pruefung', b, r, a, p.stoerung, p.modell))
    }
    log(`Prüfung ${ui + 1}/${ue.length} ${b.id}`)
  })
  st.forEach((b, si) => {
    for (let i = 0; i < (klein ? 1 : 2); i++) {
      const p = pruefSzenario(b, i, 100 + si)
      const a = aufnahme(p.sz)
      for (const r of regeln) out.push(fall('pruefung', 'pruefung', b, r, a, 'keine', p.modell))
    }
  })
  log(`Prüfung Störungen ${st.length}`)
  return out
}
