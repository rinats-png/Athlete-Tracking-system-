/**
 * Vergleich der Auswertungsverfahren 2D, räumlich, adaptiv und der
 * theoretischen Obergrenze (R12.19a, docs/r12/raeumlich.md).
 *
 * Gleiche Aufnahmen wie Teil A der Verwechslungsmatrix (`matrix.ts`: jede
 * Bewegung in 6 Läufen, Ansicht seitlich/frontal/schräg und Körperbau
 * wechseln je Lauf, Keime 100–105; die Matrix selbst bleibt unverändert) und
 * alle Regeln des Katalogs. Je Verfahren:
 * - eigene Regel: wahr, erkannt, richtig → Genauigkeit (Precision),
 *   Trefferquote (Recall), exakt gezählte Sätze — je Ansicht;
 * - fremde Regeln («F»): Zählungen, Zellen mit Zählung;
 * - Bildraten 10/15/24/30/60 (eigene Regel, je Ansicht ein Lauf, Keim 200+).
 * Dazu die Tiefenverlässlichkeit je Gelenk, Bewegungsphase und Ansicht
 * (Anteil der Bilder, deren Tiefe das adaptive Verfahren nimmt, und der
 * häufigste Befund).
 *
 * Synthetisch (Stufe 3). Die Tiefe ist die des Tiefenrauschmodells
 * (`tiefe.ts`), nicht die einer realen Erkennung.
 */
import { CAMERA_EXERCISES } from '../../src/data/cameraExercises'
import { LANDMARK_NAMES } from '../../src/domain/skeleton'
import type { PipelineParams } from '../../src/domain/motionPipeline'
import { summiereZaehlung, type Zaehlvergleich } from '../../src/domain/motionValidation'
import { aufnahme, type Perspektive, type Szenario } from './aufnahme'
import { KOERPERBAUTEN } from './koerper'
import { bewegungen, zaehlvergleich, type Bewegung } from './matrix'
import { TIEFENMODELLE, type Tiefenmodell } from './tiefe'
import { alleRegeln, vorverarbeitet, zaehle, type Verfahren } from './zaehler'

export const VERFAHREN: Verfahren[] = ['2d', 'raeumlich', 'adaptiv', 'obergrenze']
const ANSICHTEN: Perspektive[] = ['seitlich', 'frontal', 'schraeg']
const BILDRATEN = [10, 15, 24, 30, 60]

/** Wie `standardSzenario` in matrix.ts (dort nicht ausgeführt): gleiche Aufnahmen wie Teil A. */
function teilA(b: Bewegung, lauf: number, tiefe?: Tiefenmodell, keimBasis = 100): Szenario {
  const basis: Szenario = { perspektive: ANSICHTEN[lauf % 3], koerper: KOERPERBAUTEN[lauf % KOERPERBAUTEN.length].id, seed: keimBasis + lauf, ...(tiefe ? { tiefe } : {}) }
  return b.art === 'uebung' ? { ...basis, uebung: b.id } : { ...basis, stoerung: b.id as Szenario['stoerung'] }
}

interface Zelle {
  wahr: number
  erkannt: number
  korrekt: number
  saetze: number
  exakt: number
}
const leer = (): Zelle => ({ wahr: 0, erkannt: 0, korrekt: 0, saetze: 0, exakt: 0 })
const dazu = (z: Zelle, v: Zaehlvergleich) => {
  z.wahr += v.wahr
  z.erkannt += v.erkannt
  z.korrekt += v.korrekt
  z.saetze++
  if (v.erkannt === v.wahr && v.korrekt === v.wahr) z.exakt++
}
const r3 = (x: number) => Math.round(x * 1000) / 1000
export const kennzahlen = (z: Zelle) => ({ ...z, precision: z.erkannt ? r3(z.korrekt / z.erkannt) : null, recall: z.wahr ? r3(z.korrekt / z.wahr) : null, exaktAnteil: z.saetze ? r3(z.exakt / z.saetze) : null })

export interface VergleichOptionen {
  umfang: 'voll' | 'klein'
  verfahren?: Verfahren[]
  tiefe?: Tiefenmodell
  mitBildraten?: boolean
  fortschritt?: (s: string) => void
  /**
   * Kalibrierung der Tiefenverlässlichkeit (nur Entwicklungsläufe): eigene
   * Keime statt der Matrixkeime 100–105 und abweichende Parameter der
   * Vorverarbeitung. Für Ergebnisse immer die Vorgaben.
   */
  kalibrierung?: { keimBasis: number; laeufe?: number; pipeline?: Partial<PipelineParams> }
}

export function vergleich(opt: VergleichOptionen) {
  const log = opt.fortschritt ?? (() => {})
  const klein = opt.umfang === 'klein'
  const verfahren = opt.verfahren ?? VERFAHREN
  const regeln = alleRegeln()
  const alle = bewegungen()
  const spalten = klein ? alle.filter((b) => ['kniebeuge', 'bizepscurl', 'aufheben'].includes(b.id)) : alle
  const laeufe = opt.kalibrierung?.laeufe ?? (klein ? 3 : 6)
  const pipeline = opt.kalibrierung?.pipeline
  const eigen: Record<string, Record<string, Zelle>> = {}
  const fremd: Record<string, Record<string, { zaehlungen: number; zellen: Set<string> }>> = {}
  const jeUebung: Record<string, Record<string, Zelle>> = {}
  // Fremdzählungen je Zelle «Regel|Bewegung» und Ansicht (nur JSON, für die Analyse).
  const fremdJeZelle: Record<string, Record<string, Record<string, number>>> = {}
  const gruende: Record<string, Record<string, number>> = {}
  for (const v of verfahren) {
    eigen[v] = Object.fromEntries([...ANSICHTEN, 'gesamt'].map((p) => [p, leer()]))
    fremd[v] = Object.fromEntries([...ANSICHTEN, 'gesamt'].map((p) => [p, { zaehlungen: 0, zellen: new Set<string>() }]))
    jeUebung[v] = {}
    fremdJeZelle[v] = {}
    gruende[v] = {}
  }
  const t0 = Date.now()
  const tiefe = { n: 0, an: {} as Record<string, Record<string, [number, number]>>, befund: {} as Record<string, number> }
  spalten.forEach((b, c) => {
    for (let lauf = 0; lauf < laeufe; lauf++) {
      const sz = teilA(b, lauf, opt.tiefe, opt.kalibrierung?.keimBasis)
      const a = aufnahme(sz)
      const p = sz.perspektive as Perspektive
      for (const v of verfahren) {
        for (const r of regeln) {
          const eigeneRegel = r.id === b.eigeneRegel
          const art = eigeneRegel ? 'E' : b.verwandteRegeln.includes(r.id) ? 'V' : 'F'
          if (art === 'V') continue
          const z = zaehle(a, r, false, { verfahren: v, pipeline })
          if (eigeneRegel) {
            const vg = zaehlvergleich(a, z)
            dazu(eigen[v][p], vg)
            dazu(eigen[v].gesamt, vg)
            dazu((jeUebung[v][b.id] ??= leer()), vg)
            for (const x of z.verworfen) gruende[v][`${p}:${x.urteil}:${x.grund}`] = (gruende[v][`${p}:${x.urteil}:${x.grund}`] ?? 0) + 1
          } else if (z.ereignisse.length) {
            for (const k of [p, 'gesamt']) {
              fremd[v][k].zaehlungen += z.ereignisse.length
              fremd[v][k].zellen.add(`${r.id}|${b.id}`)
            }
            const zelle = (fremdJeZelle[v][`${r.id}|${b.id}`] ??= {})
            zelle[p] = (zelle[p] ?? 0) + z.ereignisse.length
          }
        }
      }
      // Tiefenverlässlichkeit (adaptiv) je Gelenk, Phase, Ansicht.
      if (verfahren.includes('adaptiv') && b.art === 'uebung') {
        const frames = vorverarbeitet(a, 'adaptiv', pipeline)
        frames.forEach((f, i) => {
          const t = a.bilder[i].t
          const ph = a.wahrheit.phasen.find((x) => t >= x.von && t < x.bis)?.art ?? 'ruhe'
          tiefe.n++
          for (const j of [11, 13, 15, 23, 25, 27]) {
            const name = LANDMARK_NAMES[j].replace(/^left/, '').replace(/^./, (m) => m.toLowerCase())
            for (const key of [`${name}|${p}`, `${name}|${ph}`]) {
              const e = ((tiefe.an[key] ??= {})[name] ??= [0, 0])
              e[1]++
              if (f.depth.adaptive[j] != null || f.depth.adaptive[j + 1] != null) e[0]++
            }
            const why = f.depth.reason[j]
            if (why) tiefe.befund[`${p}:${why}`] = (tiefe.befund[`${p}:${why}`] ?? 0) + 1
          }
        })
      }
    }
    log(`${c + 1}/${spalten.length} ${b.id} (${Math.round((Date.now() - t0) / 1000)} s)`)
  })
  // Bildraten: eigene Regel, je Ansicht ein Lauf.
  const bildraten: Record<string, Record<string, Zelle>> = {}
  if (opt.mitBildraten !== false) {
    for (const v of verfahren) bildraten[v] = Object.fromEntries(BILDRATEN.map((f) => [String(f), leer()]))
    for (const b of spalten.filter((x) => x.eigeneRegel)) {
      const r = regeln.find((x) => x.id === b.eigeneRegel)!
      for (const fps of BILDRATEN) {
        for (let lauf = 0; lauf < (klein ? 1 : 3); lauf++) {
          const a = aufnahme({ uebung: b.id, perspektive: ANSICHTEN[lauf % 3], koerper: KOERPERBAUTEN[(lauf + 3) % KOERPERBAUTEN.length].id, seed: 200 + lauf, bildzeit: { fps, streuung: 0.1 }, ...(opt.tiefe ? { tiefe: opt.tiefe } : {}) })
          for (const v of verfahren) dazu(bildraten[v][String(fps)], zaehlvergleich(a, zaehle(a, r, false, { verfahren: v })))
        }
      }
    }
  }
  const out = (v: Verfahren) => ({
    eigen: Object.fromEntries(Object.entries(eigen[v]).map(([k, z]) => [k, kennzahlen(z)])),
    fremd: Object.fromEntries(Object.entries(fremd[v]).map(([k, f]) => [k, { zaehlungen: f.zaehlungen, zellen: f.zellen.size }])),
    bildraten: bildraten[v] ? Object.fromEntries(Object.entries(bildraten[v]).map(([k, z]) => [k, kennzahlen(z)])) : null,
    jeUebung: Object.fromEntries(Object.entries(jeUebung[v]).map(([k, z]) => [k, kennzahlen(z)])),
    gruende: gruende[v],
    fremdJeZelle: fremdJeZelle[v],
  })
  const verlaesslichkeit = Object.fromEntries(Object.entries(tiefe.an).map(([k, m]) => [k, Object.fromEntries(Object.entries(m).map(([g, [x, n]]) => [g, n ? r3(x / n) : null]))]))
  return {
    format: 'kydon.raeumlich.v1',
    herkunft: 'synthetisch' as const,
    stufe: 3,
    tiefenmodell: (opt.tiefe ?? TIEFENMODELLE.mittel).id,
    aufnahmenJeVerfahren: spalten.length * laeufe,
    regeln: CAMERA_EXERCISES.length,
    verfahren: Object.fromEntries(verfahren.map((v) => [v, out(v)])),
    verlaesslichkeit,
    befunde: tiefe.befund,
  }
}

export type Vergleich = ReturnType<typeof vergleich>
void summiereZaehlung

const pct = (x: number | null | undefined) => (x == null ? '–' : `${(x * 100).toFixed(1)} %`)

/** Tabellen für docs/r12/raeumlich.md. */
export function alsMarkdown(v: Vergleich): string {
  const L: string[] = []
  const vs = Object.keys(v.verfahren)
  L.push(`Tiefenmodell «${v.tiefenmodell}», ${v.aufnahmenJeVerfahren} Aufnahmen je Verfahren, ${v.regeln} Regeln. Synthetisch (Stufe 3).`, '')
  L.push('**Eigene Regel je Ansicht** (Precision = richtig/erkannt, Recall = richtig/wahr, exakt = Sätze mit genau der wahren Zahl):', '')
  L.push('| Verfahren | Ansicht | wahr | erkannt | richtig | Precision | Recall | Sätze exakt |', '|---|---|---:|---:|---:|---:|---:|---:|')
  for (const k of vs) for (const [p, z] of Object.entries(v.verfahren[k].eigen)) L.push(`| ${k} | ${p} | ${z.wahr} | ${z.erkannt} | ${z.korrekt} | ${pct(z.precision)} | ${pct(z.recall)} | ${z.exakt}/${z.saetze} |`)
  L.push('', '**Fremde Regeln** (jede Zählung ist eine Verwechslung):', '')
  L.push('| Verfahren | Ansicht | Zählungen | Zellen mit Zählung |', '|---|---|---:|---:|')
  for (const k of vs) for (const [p, f] of Object.entries(v.verfahren[k].fremd)) L.push(`| ${k} | ${p} | ${f.zaehlungen} | ${f.zellen} |`)
  if (v.verfahren[vs[0]].bildraten) {
    L.push('', '**Bildraten** (eigene Regel, je Ansicht ein Lauf):', '')
    L.push(`| Verfahren | ${BILDRATEN.map((f) => `${f} B/s P / R`).join(' | ')} |`, `|---|${BILDRATEN.map(() => '---:').join('|')}|`)
    for (const k of vs) L.push(`| ${k} | ${BILDRATEN.map((f) => { const z = v.verfahren[k].bildraten![String(f)]; return `${pct(z.precision)} / ${pct(z.recall)}` }).join(' | ')} |`)
  }
  return L.join('\n')
}
