/**
 * R13-L: Synthetische Körperpunkte für den abstrahierten Renderer.
 *
 * Baut Aufnahmen mit dem Bewegungsgenerator aus `tests/motion` und schreibt
 * sie im neutralen Punkteformat `kydon.punkte.v1` (nur Zeit, Bildpunkte,
 * Weltpunkte) – dazu getrennt die Wahrheit (Wiederholungen, Phasen, echte
 * Winkel) für Prüffälle und den VLM-Kleinversuch. Der Renderer liest nur die
 * Punktedatei; die Wahrheitsdatei sieht er nie.
 *
 * Aufruf über `pruefen.sh` (bündelt mit esbuild in einen Zeitordner, dann Node):
 *   node <gebündelt>.mjs <ausgabeordner> [vlm|pruef|population|alle]
 * Listen: `vlm` (Kniebeuge 0/1/3/5 Wdh.), `pruef` (Prüffälle), `population` (Restrisiko), `alle`.
 *
 * Herkunft aller Ausgaben: `synthetisch`.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { aufbauen, aufnahme, poseBei, type Szenario } from '../../../tests/motion/aufnahme'
import { gelenke, mediapipe33 } from '../../../tests/motion/koerper'

interface Eintrag {
  name: string
  sz: Szenario
}

const VLM: Eintrag[] = [0, 1, 3, 5].map((n) => ({
  name: `kniebeuge_${n}`,
  sz: { uebung: 'kniebeuge', wdh: n, perspektive: 'seitlich', seed: 11 + n, ruhe: 1.0 },
}))

const PRUEF: Eintrag[] = [
  { name: 'kniebeuge_mittel', sz: { uebung: 'kniebeuge', wdh: 3, koerper: 'mittel', seed: 3 } },
  { name: 'kniebeuge_langbeinig', sz: { uebung: 'kniebeuge', wdh: 3, koerper: 'langbeinig', seed: 3 } },
  { name: 'kniebeuge_klein_breit_schraeg', sz: { uebung: 'kniebeuge', wdh: 3, koerper: 'klein_breit', perspektive: 'schraeg', seed: 4 } },
  { name: 'kreuzheben_langer_rumpf', sz: { uebung: 'kreuzheben', wdh: 2, koerper: 'langer_rumpf', seed: 5 } },
  { name: 'kreuzheben_gross', sz: { uebung: 'kreuzheben', wdh: 2, koerper: 'gross_langarmig', seed: 6 } },
  { name: 'kniebeuge_teilwdh', sz: { uebung: 'kniebeuge', wdh: 3, teilwdh: [{ nach: 1, anteil: 0.5 }], seed: 7 } },
  { name: 'kniebeuge_rauschfrei', sz: { uebung: 'kniebeuge', wdh: 2, fehler: { rauschen: 0, ausreisser: 0 }, seed: 8 } },
]

/** Körperbauten × Übungen × Wiederholungen: kleine synthetische Population für das Restrisiko-Experiment. */
const POPULATION: Eintrag[] = []
for (const koerper of ['mittel', 'langbeinig', 'langer_rumpf', 'gross_langarmig', 'klein_breit']) {
  for (const uebung of ['kniebeuge', 'kreuzheben']) {
    for (let s = 0; s < 4; s++) POPULATION.push({ name: `pop_${koerper}_${uebung}_${s}`, sz: { uebung, wdh: 2, koerper, seed: 100 + s, tempoStreuung: 0.12 } })
  }
}

const LISTEN: Record<string, Eintrag[]> = { vlm: VLM, pruef: PRUEF, population: POPULATION, alle: [...VLM, ...PRUEF, ...POPULATION] }

const r = (x: number) => Math.round(x * 1e5) / 1e5

function exportiere(e: Eintrag, ordner: string): void {
  const a = aufnahme(e.sz)
  const auf = aufbauen(e.sz)
  // Weltpunkte (m, y nach oben) relativ zur Hüftmitte, ohne Erkennungsfehler.
  const bilder = a.bilder.map((b, i) => {
    const g = gelenke(poseBei(auf, b.t), auf.k)
    const w = mediapipe33(g)
    const hx = (w[23].x + w[24].x) / 2
    const hy = (w[23].y + w[24].y) / 2
    const hz = (w[23].z + w[24].z) / 2
    return {
      i,
      t: r(b.t),
      p2: b.punkte ? b.punkte.map((p) => [r(p.x), r(p.y), r(p.visibility)]) : null,
      p3: w.map((p) => [r(p.x - hx), r(p.y - hy), r(p.z - hz)]),
    }
  })
  const punkte = { format: 'kydon.punkte.v1', herkunft: 'synthetisch', schema: 'mp33', achse3d: 'y_oben', seitenverhaeltnis: a.seitenverhaeltnis, bilder }
  const voll = a.wahrheit.wiederholungen.filter((w) => w.vollstaendig).length
  const wahrheit = {
    format: 'kydon.punkte.wahrheit.v1',
    herkunft: 'synthetisch',
    szenario: e.sz,
    koerper: a.koerper,
    wiederholungenVollstaendig: voll,
    wiederholungen: a.wahrheit.wiederholungen,
    phasen: a.wahrheit.phasen,
    winkel: a.wahrheit.winkel,
  }
  writeFileSync(join(ordner, `${e.name}.punkte.json`), JSON.stringify(punkte))
  writeFileSync(join(ordner, `${e.name}.wahrheit.json`), JSON.stringify(wahrheit))
}

const [, , ordner, liste = 'alle'] = process.argv
if (!ordner || !LISTEN[liste]) {
  console.error('Aufruf: synthExport <ausgabeordner> [vlm|pruef|population|alle]')
  process.exit(2)
}
mkdirSync(ordner, { recursive: true })
for (const e of LISTEN[liste]) exportiere(e, ordner)
console.log(`${LISTEN[liste].length} synthetische Aufnahmen nach ${ordner}`)
