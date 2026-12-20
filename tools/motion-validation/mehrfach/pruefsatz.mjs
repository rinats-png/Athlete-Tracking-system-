/**
 * Gemeinsamer Prüfsatz für Mehrfachsätze und Negativbeispiele (R13.20-V).
 *
 * Quellen (nur Referenzen, die nicht aus KYDON stammen):
 *   M  Ermüdungs-Kniebeugen (Zenodo 23979972): Markersystem, Wiederholungs-
 *      marken der Autoren (Beginn, tiefster Punkt, Ende). Aufbereitung R13-B.
 *   F  UI-PRMD (Vakanski 2018): Vicon, 10 Wiederholungen je Folge, Grenzen der
 *      Autoren (Segmentierung, in der Folge wiedergefunden: f_vorbereiten.py).
 *   S  unabhängiger Generator (tests/motion), Wahrheit aus dem Generator.
 *
 * Herkunft je Fall (immer getrennt berichtet):
 *   real            zeitlich unveränderte Aufnahme (Marker projiziert)
 *   real_veraendert reale Aufnahme, abgespielt nach einem dokumentierten Plan
 *                   (Zuschnitt, Standphase, Pause, Zeitdehnung, Abbruch …)
 *   synthetisch     Generator
 * Für M und F gilt immer: Marker → 33 Punkte → Lochkamera (projektion.mjs),
 * Gaußrauschen σ = 0,4 % Bildhöhe (Annahme, kein gemessener Posenfehler).
 *
 * Personentrennung: M wie R13-B (split-m.json, Seed 20261220), F eigene
 * Trennung mit demselben Verfahren (split-f.json), S nach Rezeptindex. Fälle
 * der Testgruppen werden ohne `testFreigabe` weder erzeugt noch gezählt; für
 * M und F werden ihre Daten nicht einmal geladen.
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gauss, kamera, keim, projiziere, SEITENVERHAELTNIS } from '../referenz/projektion.mjs'
import { mulberry32 } from '../referenz/split.mjs'
import { abspielen, schrittAnfaenge, zeitImPlan } from './abspielen.mjs'
import { ladeTs, WURZEL } from './variante.mjs'

const HIER = path.dirname(fileURLToPath(import.meta.url))
export const DATEN = process.env.KYDON_DATEN || '/home/user/kydon-daten'
export const QUELLE_M = path.join(DATEN, '_ergebnisse/r13b/M/vorbereitet')
export const QUELLE_F = path.join(DATEN, '_ergebnisse/r13-20v/F/vorbereitet')
export const SPLIT_M = JSON.parse(readFileSync(path.join(HIER, '../referenz/split-m.json')))
export const SPLIT_F = JSON.parse(readFileSync(path.join(HIER, 'split-f.json')))
export const FPS = 30
export const STAND_S = 1.5
export const GRUPPEN = ['entwicklung', 'kalibrierung', 'test']

const gruppeVon = (split, person) => GRUPPEN.find((g) => split[g].includes(person)) ?? null

// --- Quellen -----------------------------------------------------------------------------------

const cache = new Map()
/** Einen vorbereiteten Satz laden (Meta + Rohreihe). Testpersonen nur mit Freigabe. */
export function ladeSatz(quelle, id, { testFreigabe = false } = {}) {
  const k = `${quelle}|${id}`
  if (cache.has(k)) return cache.get(k)
  const ordner = quelle === 'M' ? QUELLE_M : QUELLE_F
  const person = id.split('_')[0]
  const g = gruppeVon(quelle === 'M' ? SPLIT_M : SPLIT_F, person)
  if (g === 'test' && !testFreigabe) throw new Error(`${id}: Testgruppe gesperrt`)
  const meta = JSON.parse(readFileSync(path.join(ordner, `${id}.json`)))
  const buf = readFileSync(path.join(ordner, `${id}.f32`))
  const roh = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4)
  if (roh.length !== meta.bilder * 33 * 3) throw new Error(`${id}: Punktdatei passt nicht zu den Metadaten`)
  const q = { meta, roh, n: meta.bilder, fs: meta.fs, t0: meta.t0 }
  if (cache.size > 40) cache.delete(cache.keys().next().value)
  cache.set(k, q)
  return q
}

/** Satzkennungen einer Quelle für die erlaubten Gruppen (nur Dateinamen; gesperrte Personen werden nicht geöffnet). */
export function saetze(quelle, gruppen) {
  const ordner = quelle === 'M' ? QUELLE_M : QUELLE_F
  if (!existsSync(ordner)) return []
  const split = quelle === 'M' ? SPLIT_M : SPLIT_F
  const personen = gruppen.flatMap((g) => split[g])
  return readdirSync(ordner).filter((f) => f.endsWith('.json') && !f.startsWith('_')).map((f) => f.slice(0, -5)).filter((id) => personen.includes(id.split('_')[0])).sort()
}

// --- Rezepte M ---------------------------------------------------------------------------------

const halten = (bei, dauer) => ({ art: 'halten', bei, dauer })
const ab = (von, bis, faktor = 1) => ({ art: 'abschnitt', von, bis, faktor })
const rueck = (von, bis, faktor = 1) => ({ art: 'rueckwaerts', von, bis, faktor })

/** Marken im Plan: vollständige Wiederholungen über Vorwärtsabschnitte, Teilwiederholungen über Schrittgrenzen. */
function markenAus(plan, wdh, teile = []) {
  const anf = schrittAnfaenge(plan)
  const m = wdh.map((w) => ({ start: zeitImPlan(plan, w.beginn, 'beginn'), tief: zeitImPlan(plan, w.tief), ende: zeitImPlan(plan, w.ende, 'ende'), vollstaendig: true, nr: w.nr }))
  for (const t of teile) m.push({ start: anf[t.von], tief: anf[t.von + 1], ende: anf[t.von + 1] + (plan[t.von + 1].bis - plan[t.von + 1].von) * (plan[t.von + 1].faktor ?? 1), vollstaendig: false, anteil: t.anteil })
  if (m.some((x) => x.start == null || x.ende == null)) throw new Error('Marke liegt nicht in einem Vorwärtsabschnitt')
  return m.sort((a, b) => a.start - b.start)
}

/** Teilwiederholung: Abstieg bis zum Zeitanteil `a` des Wegs Beginn → tief, dann derselbe Weg zurück. */
const teilWdh = (w, a) => [ab(w.beginn, w.beginn + a * (w.tief - w.beginn)), rueck(w.beginn, w.beginn + a * (w.tief - w.beginn))]

const REGEL_M = 'front_squat' // Goblet-Kniebeuge (Katalog, wie R13-B)
const FREMD_M = ['deadlift', 'hip_hinge', 'kettlebell_swing']
const VERWANDT_M = ['back_squat', 'lunge', 'squat_jump', 'thruster']

function rezepteM(id, meta, gruppe) {
  const R = meta.wiederholungen
  const n = R.length
  const innen = R.slice(1, n - 1)
  const zz = mulberry32(keim(`m-rezept|${id}`))
  const ganz = (k) => Math.floor(zz() * k)
  const basis = { quelle: 'M', satz: id, person: meta.person, gruppe, uebung: 'goblet_kniebeuge', fps: FPS, rauschen: true }
  const out = []
  const fall = (f) => out.push({ ...basis, perspektive: 'seite_rechts', regel: REGEL_M, regelArt: 'eigen', ...f, id: `m_${id}_${f.kategorie}${f.zusatz ? '_' + f.zusatz : ''}` })
  const b0 = innen[0].beginn
  const b1 = innen[innen.length - 1].ende
  // real: unverändert, gewertet im Fenster der inneren Wiederholungen (Zuschnitt der Aufnahme, R13-B §1)
  const roh = [ab(meta.t0, meta.t1)]
  fall({ kategorie: 'satz_roh', herkunft: 'real', klasse: 'positiv', plan: roh, markiert: markenAus(roh, innen), fenster: { von: zeitImPlan(roh, b0), bis: zeitImPlan(roh, (R[n - 1].beginn + R[n - 1].ende) / 2) }, veraenderung: [], beschreibung: `Satz unverändert, gewertet über die inneren Wiederholungen 2…${n - 1}` })
  // real_veraendert: auf vollständige Wiederholungen zugeschnitten, Stand davor und danach
  const satz = [halten(b0, STAND_S), ab(b0, b1), halten(b1, STAND_S)]
  for (const p of ['seite_rechts', 'seite_links', 'front', 'schraeg45']) fall({ kategorie: 'satz', zusatz: p, perspektive: p, herkunft: 'real_veraendert', klasse: 'positiv', plan: satz, markiert: markenAus(satz, innen), veraenderung: ['Zuschnitt auf Wdh. 2…n−1', `Stand ${STAND_S} s (Randbild gehalten)`], beschreibung: `innere ${innen.length} Wiederholungen` })
  for (const p of FREMD_M) fall({ kategorie: 'fremde_regel', zusatz: p, regel: p, regelArt: 'fremd', herkunft: 'real_veraendert', klasse: 'negativ', plan: satz, markiert: [], veraenderung: ['Zuschnitt auf Wdh. 2…n−1', `Stand ${STAND_S} s`], beschreibung: `Goblet-Kniebeugen unter ${p}` })
  for (const p of VERWANDT_M) fall({ kategorie: 'verwandte_regel', zusatz: p, regel: p, regelArt: 'verwandt', herkunft: 'real_veraendert', klasse: 'verwandt', plan: satz, markiert: markenAus(satz, innen), veraenderung: ['Zuschnitt auf Wdh. 2…n−1', `Stand ${STAND_S} s`], beschreibung: `Goblet-Kniebeugen unter ${p}` })
  // wechselnde Wiederholungszahlen
  for (let v = 0; v < 2; v++) {
    const k = 1 + ganz(10)
    const j = ganz(innen.length - k + 1)
    const w = innen.slice(j, j + k)
    const plan = [halten(w[0].beginn, STAND_S), ab(w[0].beginn, w[k - 1].ende), halten(w[k - 1].ende, STAND_S)]
    fall({ kategorie: 'teilsatz', zusatz: `${v}`, herkunft: 'real_veraendert', klasse: 'positiv', plan, markiert: markenAus(plan, w), veraenderung: [`Zuschnitt auf ${k} Wdh. (ab innerer Wdh. ${j + 1})`, `Stand ${STAND_S} s`], beschreibung: `${k} Wiederholungen` })
  }
  // Pausen im Satz
  {
    const grenzen = []
    while (grenzen.length < 2) {
      const g = 1 + ganz(innen.length - 1)
      if (!grenzen.includes(g)) grenzen.push(g)
    }
    grenzen.sort((a, c) => a - c)
    const dauern = grenzen.map(() => [2, 5, 12][ganz(3)])
    const plan = [halten(b0, STAND_S)]
    let von = b0
    grenzen.forEach((g, i) => {
      const t = innen[g - 1].ende
      plan.push(ab(von, t), halten(t, dauern[i]))
      von = t
    })
    plan.push(ab(von, b1), halten(b1, STAND_S))
    fall({ kategorie: 'pause', herkunft: 'real_veraendert', klasse: 'positiv', plan, markiert: markenAus(plan, innen), veraenderung: ['Zuschnitt auf Wdh. 2…n−1', ...grenzen.map((g, i) => `Pause ${dauern[i]} s nach innerer Wdh. ${g} (Bild gehalten)`)], beschreibung: `Pausen ${dauern.join(' / ')} s` })
  }
  // Geschwindigkeiten (Zeitdehnung des ganzen Satzes; Stand unverändert)
  for (const f of [0.5, 1.6]) {
    const plan = [halten(b0, STAND_S), ab(b0, b1, f), halten(b1, STAND_S)]
    fall({ kategorie: 'tempo', zusatz: String(f).replace('.', '_'), herkunft: 'real_veraendert', klasse: 'positiv', plan, markiert: markenAus(plan, innen), veraenderung: ['Zuschnitt auf Wdh. 2…n−1', `Zeitdehnung ${f} (${f < 1 ? 'schneller' : 'langsamer'})`], beschreibung: `Zeitfaktor ${f}` })
  }
  // Abbruch nach drei Wiederholungen
  {
    const a = [0.3, 0.5][ganz(2)]
    const j = ganz(innen.length - 3)
    const w = innen.slice(j, j + 3)
    const x = innen[j + 3]
    const plan = [halten(w[0].beginn, STAND_S), ab(w[0].beginn, w[2].ende), ...teilWdh(x, a), halten(x.beginn, STAND_S)]
    fall({ kategorie: 'abbruch', herkunft: 'real_veraendert', klasse: 'positiv', plan, markiert: markenAus(plan, w, [{ von: 2, anteil: a }]), veraenderung: ['3 Wdh.', `abgebrochene Wdh.: ${Math.round(a * 100)} % der Abstiegszeit, dann rückwärts`, `Stand ${STAND_S} s`], beschreibung: `3 Wiederholungen + Abbruch bei ${Math.round(a * 100)} %` })
  }
  // Negativ: nur Stehen
  fall({ kategorie: 'stehen', herkunft: 'real_veraendert', klasse: 'negativ', plan: [halten(b0, 12)], markiert: [], veraenderung: ['Standbild am Beginn der 2. Wdh., 12 s gehalten (nur Rauschen)'], beschreibung: 'Stehen, 12 s' })
  // Negativ: nur abgebrochene Wiederholungen (Vorbereitung, Abbruch)
  {
    const j = ganz(innen.length - 1)
    const [x, y] = [innen[j], innen[j + 1]]
    const plan = [halten(x.beginn, STAND_S), ...teilWdh(x, 0.5), halten(x.beginn, 2), ...teilWdh(y, 0.3), halten(y.beginn, STAND_S)]
    fall({ kategorie: 'nur_abbruch', herkunft: 'real_veraendert', klasse: 'negativ', plan, markiert: markenAus(plan, [], [{ von: 1, anteil: 0.5 }, { von: 4, anteil: 0.3 }]), veraenderung: ['zwei abgebrochene Wdh. (50 % / 30 % der Abstiegszeit, rückwärts zurück)', 'Stand gehalten'], beschreibung: 'nur abgebrochene Wiederholungen' })
  }
  // Negativ: Federn (vier kurze Teilwiederholungen)
  {
    const x = innen[ganz(innen.length)]
    const plan = [halten(x.beginn, STAND_S)]
    for (let i = 0; i < 4; i++) plan.push(...teilWdh(x, 0.15))
    plan.push(halten(x.beginn, STAND_S))
    fall({ kategorie: 'federn', herkunft: 'real_veraendert', klasse: 'negativ', plan, markiert: markenAus(plan, [], [0, 1, 2, 3].map((i) => ({ von: 1 + 2 * i, anteil: 0.15 }))), veraenderung: ['vier Federbewegungen: je 15 % der Abstiegszeit, rückwärts zurück'], beschreibung: 'Federn' })
  }
  return out
}

// --- Rezepte F ---------------------------------------------------------------------------------

/** Eigene, verwandte und fremde Regeln je UI-PRMD-Bewegung. */
const F_REGELN = {
  deep_squat: { eigen: 'front_squat', verwandt: ['back_squat', 'lunge', 'squat_jump', 'thruster'] },
  inline_lunge: { eigen: 'lunge', verwandt: ['back_squat', 'front_squat', 'squat_jump', 'thruster'] },
  sit_to_stand: { eigen: null, verwandt: ['back_squat', 'front_squat', 'lunge'] },
  side_lunge: { eigen: null, verwandt: ['lunge'] },
}
export const REGELN_NEGATIV = ['back_squat', 'front_squat', 'deadlift', 'hip_hinge', 'lunge', 'kettlebell_swing']

function rezepteF(id, meta, gruppe) {
  const R = meta.wiederholungen
  const basis = { quelle: 'F', satz: id, person: meta.person, gruppe, uebung: meta.bewegung, fps: FPS, rauschen: true }
  const out = []
  const fall = (f) => out.push({ ...basis, perspektive: 'seite_rechts', ...f, id: `f_${id}_${f.kategorie}${f.zusatz ? '_' + f.zusatz : ''}` })
  const roh = [ab(meta.t0, meta.t1)]
  const def = F_REGELN[meta.bewegung] ?? { eigen: null, verwandt: [] }
  if (meta.ausfuehrung === 'inkorrekt') {
    if (def.eigen) fall({ kategorie: 'inkorrekt', regel: def.eigen, regelArt: 'eigen', herkunft: 'real', klasse: 'positiv', plan: roh, markiert: markenAus(roh, R), veraenderung: [], beschreibung: `${meta.bewegung}, absichtlich fehlerhaft ausgeführt (Autoren)` })
    return out
  }
  if (def.eigen) {
    fall({ kategorie: 'satz_roh', regel: def.eigen, regelArt: 'eigen', herkunft: 'real', klasse: 'positiv', plan: roh, markiert: markenAus(roh, R), veraenderung: [], beschreibung: `${R.length} Wiederholungen, unverändert` })
    const satz = [halten(R[0].beginn, STAND_S), ab(R[0].beginn, R[R.length - 1].ende), halten(R[R.length - 1].ende, STAND_S)]
    for (const p of ['seite_rechts', 'seite_links', 'front']) fall({ kategorie: 'satz', zusatz: p, perspektive: p, regel: def.eigen, regelArt: 'eigen', herkunft: 'real_veraendert', klasse: 'positiv', plan: satz, markiert: markenAus(satz, R), veraenderung: ['Zuschnitt auf die Episoden der Autoren', `Stand ${STAND_S} s (Randbild gehalten)`], beschreibung: `${R.length} Wiederholungen` })
  }
  for (const r of REGELN_NEGATIV) {
    if (r === def.eigen) continue
    const verwandt = def.verwandt.includes(r)
    fall({ kategorie: verwandt ? 'verwandte_regel' : 'fremde_bewegung', zusatz: r, regel: r, regelArt: verwandt ? 'verwandt' : 'fremd', herkunft: 'real', klasse: verwandt ? 'verwandt' : 'negativ', plan: roh, markiert: verwandt ? markenAus(roh, R) : [], veraenderung: [], beschreibung: `${meta.bewegung} unter ${r}` })
  }
  return out
}

// --- Rezepte S (Generator) ---------------------------------------------------------------------

let synthModul = null
export async function synth() {
  if (!synthModul) synthModul = (await ladeTs(path.join(HIER, 'pruefsatz-bruecke.ts'), { mitTests: true })).mod
  return synthModul
}

async function rezepteS() {
  const s = await synth()
  return s.synthRezepte().map((r) => ({
    id: r.id,
    quelle: 'S',
    satz: r.id,
    person: r.koerper,
    gruppe: r.gruppe,
    uebung: r.bewegung,
    perspektive: s.ansichtName(r.perspektive),
    regel: r.regel,
    regelArt: r.regelArt,
    herkunft: 'synthetisch',
    klasse: r.klasse === 'negativ' && r.regelArt === 'verwandt' ? 'verwandt' : r.klasse,
    kategorie: r.kategorie,
    fps: r.szenario.bildzeit?.fps ?? 30,
    szenario: r.szenario,
    veraenderung: [],
    beschreibung: r.beschreibung,
  }))
}

// --- Prüfsatz ----------------------------------------------------------------------------------

/**
 * Alle Fälle der gewählten Gruppen. `quellen`: Teilmenge von M, F, S.
 * Für M und F werden nur Metadaten der erlaubten Personen gelesen.
 */
export async function pruefsatz({ gruppen = ['entwicklung', 'kalibrierung'], quellen = ['M', 'F', 'S'], testFreigabe = false } = {}) {
  if (gruppen.includes('test') && !testFreigabe) throw new Error('Testgruppe nur mit Freigabe (Endauswertung)')
  const out = []
  for (const q of ['M', 'F']) {
    if (!quellen.includes(q)) continue
    const split = q === 'M' ? SPLIT_M : SPLIT_F
    for (const id of saetze(q, gruppen)) {
      const meta = JSON.parse(readFileSync(path.join(q === 'M' ? QUELLE_M : QUELLE_F, `${id}.json`)))
      const g = gruppeVon(split, meta.person)
      out.push(...(q === 'M' ? rezepteM(id, meta, g) : rezepteF(id, meta, g)))
    }
  }
  if (quellen.includes('S')) out.push(...(await rezepteS()).filter((f) => gruppen.includes(f.gruppe)))
  for (const f of out) f.wahr = f.markiert ? f.markiert.filter((m) => m.vollstaendig).length : null
  return out
}

/** Eine Fallaufnahme erzeugen: Bilder (x, y, Sichtbarkeit — ohne Tiefe wie in der App), Marken, Abschnitte. */
export async function materialisiere(fall, { testFreigabe = false, rauschKeim = null } = {}) {
  if (fall.gruppe === 'test' && !testFreigabe) throw new Error(`${fall.id}: Testgruppe gesperrt`)
  if (fall.quelle === 'S') {
    const s = await synth()
    const r = s.synthRezepte().find((x) => x.id === fall.id)
    const a = s.erzeugeSynth(r)
    return { bilder: a.bilder, seitenverhaeltnis: a.seitenverhaeltnis, markiert: a.markiert, abschnitte: a.abschnitte, fenster: null }
  }
  const q = ladeSatz(fall.quelle, fall.satz, { testFreigabe })
  const zr = abspielen(q, fall.plan, fall.fps)
  const cam = kamera(q.meta.achsen, fall.perspektive)
  const g = fall.rauschen ? gauss(keim(`${rauschKeim ?? fall.id}|rauschen`)) : null
  const bilder = zr.map((f) => ({ t: f.t, punkte: projiziere(f.p3, cam, g).map((p) => ({ x: p.x, y: p.y, visibility: p.visibility })) }))
  return { bilder, seitenverhaeltnis: SEITENVERHAELTNIS, markiert: fall.markiert, abschnitte: [], fenster: fall.fenster ?? null, p3: zr }
}

/** Fingerabdruck einer Fallaufnahme (Bilder auf 1e-5 gerundet) — erkennt jede Änderung an Daten, Plan, Projektion oder Generator. */
export function fallHash(a) {
  const h = createHash('sha256')
  for (const b of a.bilder) {
    h.update(b.t.toFixed(4))
    if (!b.punkte) h.update('-')
    else for (const p of b.punkte) h.update(`${p.x.toFixed(5)},${p.y.toFixed(5)},${(p.visibility ?? 1).toFixed(3)};`)
  }
  h.update(JSON.stringify((a.markiert ?? []).map((m) => [m.start?.toFixed(3), m.ende?.toFixed(3), m.vollstaendig])))
  return h.digest('hex').slice(0, 16)
}

export { WURZEL }
