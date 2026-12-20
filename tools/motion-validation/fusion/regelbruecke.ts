/**
 * Brücke zum produktiven Regelzähler (Verfahren A) und zum Bewegungsgenerator
 * für R13-X2. Läuft in Node (gebündelt mit esbuild, siehe `fusion/README.md`).
 *
 * Produktcode wird NUR gelesen: Der Zähler läuft über `tests/motion/zaehler.ts`
 * (dieselbe öffentliche Schnittstelle wie `CameraCounter.tsx`:
 * `cameraRuleFor` → `appLandmarks` → `stepCounter` → `finishCounter`).
 *
 * Befehle:
 *   synth  <spez.json> <aus.json>   künstliche Aufnahmen (Herkunft «synthetisch») bauen,
 *                                   Punkte + Wahrheit + Zählung der Regel ausgeben
 *   werte  <ein.json>  <aus.json> [übung]  Anforderungswerte des Bewegungsmodells je Zyklus
 *   zaehle <ein.json>  <aus.json> [übung]  Punktfolgen (z. B. zusammengesetzte reale Sequenzen)
 *                                   durch die Regel schicken
 *
 * Die Regel kommt aus der Bibliotheksübung (wie in der App), nie aus Labels.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { aufnahme, type Aufnahme, type Szenario } from '../../../tests/motion/aufnahme'
import { UEBUNG_BY_ID } from '../../../tests/motion/uebungen'
import { regelFuer, zaehle, type Regel } from '../../../tests/motion/zaehler'
import { appLandmarks, finishCounter, startCounter, stepCounter, type Landmark } from '../../../src/domain/repCounter'

/** Die Regel, die die App für eine Generator-Übung wählt (Standard Kreuzheben, EX_STR_BAR_003_KREUZHEBEN). */
function kreuzhebenRegel(uebung = process.argv[5] ?? 'kreuzheben'): Regel {
  const u = UEBUNG_BY_ID.get(uebung)
  const r = u ? regelFuer(u.bibliothek) : null
  if (!r) throw new Error(`Keine Regel für ${uebung}`)
  return r
}

const r4 = (v: number) => Math.round(v * 1e4) / 1e4

interface Folge {
  id: string
  aspect: number
  /** t in s; lm = 33 × [x, y, z, sichtbarkeit] oder null (keine Person). */
  bilder: { t: number; lm: number[][] | null }[]
}

function alsAufnahme(f: Folge): Aufnahme {
  return {
    id: f.id,
    herkunft: 'synthetisch',
    bewegung: '-',
    art: 'uebung',
    koerper: '-',
    kamera: {} as Aufnahme['kamera'],
    bedingung: {},
    seitenverhaeltnis: f.aspect,
    bilder: f.bilder.map((b) => ({
      t: b.t,
      punkte: b.lm ? b.lm.map((p) => ({ x: p[0], y: p[1], z: p[2] ?? 0, visibility: p[3] ?? 1 })) : null,
    })),
    wahrheit: { wiederholungen: [], phasen: [], abschnitte: [], verdeckungen: [], personWechsel: [], winkel: [] },
  }
}

function lauf(a: Aufnahme, r: Regel) {
  const z = zaehle(a, r)
  return {
    regel: z.regel,
    anzahl: z.wdh.length,
    ereignisse: z.ereignisse.map(r4),
    wdh: z.wdh.map((w) => ({ startT: r4(w.startT ?? 0), endT: r4(w.endT ?? 0) })),
    verworfen: z.verworfen,
  }
}

function synth(spezDatei: string, ausDatei: string) {
  const spez = JSON.parse(readFileSync(spezDatei, 'utf8')) as { name: string; szenario: Szenario }[]
  const regel = kreuzhebenRegel()
  const aus = spez.map(({ name, szenario }) => {
    const a = aufnahme(szenario)
    return {
      name,
      herkunft: 'synthetisch',
      szenario,
      aspect: a.seitenverhaeltnis,
      bilder: a.bilder.map((b) => ({ t: r4(b.t), lm: b.punkte ? b.punkte.map((p) => [r4(p.x), r4(p.y), r4(p.z), r4(p.visibility)]) : null })),
      wahrheit: {
        wdh: a.wahrheit.wiederholungen.map((w) => ({ start: r4(w.start), umkehr: r4(w.umkehr), ende: r4(w.ende), vollstaendig: w.vollstaendig, anteil: w.anteil })),
        abschnitte: a.wahrheit.abschnitte.map((s) => ({ art: s.art, name: s.name, von: r4(s.von), bis: r4(s.bis) })),
      },
      A: lauf(a, regel),
    }
  })
  writeFileSync(ausDatei, JSON.stringify(aus))
}

function zaehleDatei(einDatei: string, ausDatei: string) {
  const folgen = JSON.parse(readFileSync(einDatei, 'utf8')) as Folge[]
  const regel = kreuzhebenRegel()
  const aus = folgen.map((f) => {
    const t0 = performance.now()
    const e = lauf(alsAufnahme(f), regel)
    return { id: f.id, ...e, ms: r4(performance.now() - t0) }
  })
  writeFileSync(ausDatei, JSON.stringify(aus))
}

/**
 * Anforderungswerte des Bewegungsmodells je Zyklus (gezählt und verworfen), z. B. kneeHipRatio – für die
 * Prüfung von Grenzwerten an realen Daten. Gleiche öffentliche Schnittstelle wie `zaehle`.
 */
function werteDatei(einDatei: string, ausDatei: string) {
  const folgen = JSON.parse(readFileSync(einDatei, 'utf8')) as Folge[]
  const regel = kreuzhebenRegel()
  const aus = folgen.map((f) => {
    let st = startCounter(regel.regel)
    for (const b of f.bilder) {
      const lm = appLandmarks(b.lm ? (b.lm.map((p) => ({ x: p[0], y: p[1], z: p[2] ?? 0, visibility: p[3] ?? 1 })) as Landmark[]) : null)
      st = stepCounter(st, b.t, lm, f.aspect)
    }
    st = finishCounter(st)
    const zyklus = (c: { startT?: number; endT?: number; assessment?: { verdict?: string; reason?: string | null; requirements?: { id: string; value: number | null; bound: number; met: boolean | null }[] } }, gezaehlt: boolean) => ({
      gezaehlt,
      urteil: c.assessment?.verdict ?? null,
      grund: c.assessment?.reason ?? null,
      anforderungen: (c.assessment?.requirements ?? []).map((q) => ({ id: q.id, wert: q.value, grenze: q.bound, erfuellt: q.met })),
    })
    return { id: f.id, zyklen: [...st.reps.reps.map((r) => zyklus(r as never, true)), ...st.reps.skipped.map((c) => zyklus(c as never, false))] }
  })
  writeFileSync(ausDatei, JSON.stringify(aus))
}

const [befehl, ein, aus] = process.argv.slice(2)
if (befehl === 'synth') synth(ein, aus)
else if (befehl === 'zaehle') zaehleDatei(ein, aus)
else if (befehl === 'werte') werteDatei(ein, aus)
else {
  console.error('Aufruf: regelbruecke.mjs synth|zaehle <ein.json> <aus.json> [übung]')
  process.exit(2)
}
