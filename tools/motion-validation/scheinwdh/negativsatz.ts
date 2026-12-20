/**
 * R13.22-S · Negativsatz «Scheinwiederholungen» (vor jeder Lösung festgelegt).
 *
 * Alle Fälle sind synthetisch bzw. aus synthetischen Aufnahmen des Prüfstands
 * (`tests/motion`) durch Eingriffe auf Punkte, Sichtbarkeit und Zeit
 * verändert — keine Dateinamen als Eingabe, keine realen Daten, nichts
 * wird an den Verfahren eingestellt (Keime ab 9000, nicht in `pruefdaten.ts`,
 * `varianten/synthetik.ts` oder `mehrfach` verwendet).
 *
 * Negativgruppen (erwartete Zählung 0, jede Zählung ist eine Scheinwiederholung):
 *   still30, still60            30 bzw. 60 s Stillstand (Atmen, Schwanken, Rauschen)
 *   seitenwechsel_ruhe          Sichtbarkeit wechselt zwischen den Körperseiten, die
 *                               verdeckte Seite ist falsch geschätzt (wie R13.20-K), 60 s
 *   seitentausch_ruhe           links/rechts-Beschriftung der Erkennung kippt (Beine bzw. ganzer Körper)
 *   fernseite_wandert           ferne Seite driftet langsam mit mittlerer Sichtbarkeit
 *   kamera_einrichten           Kamera wird in die Hand genommen, bewegt, gedreht, abgestellt
 *   hantel_aufnehmen / _ablegen Hantel vom Boden aufnehmen bzw. ablegen (Generator `aufheben`/`ablegen`)
 *   vorbeilaufend               zweite Person läuft durchs Bild (Generator), Erkennung springt auf sie
 *   personenwechsel             Erkennung springt Bild für Bild zwischen zwei Personen
 *   verdeckt_ruhe               teilweise verdeckte Gelenke: mittlere Sichtbarkeit, wandernde Lage
 *   positionswechsel            zwischen zwei Sätzen: gehen, drehen, Seite wechseln (Fehlzählungen
 *                               außerhalb der markierten Wiederholungen)
 *   verwackeln_ruhe             Kamera wackelt in der Hand (Stillstand der Person)
 *
 * Positivkontrollen (Wiederholungen müssen gezählt bleiben): Standardsatz,
 * schnelle Sätze (Tempo 0,45; Kettlebell-Schwung 0,36–0,44 s je Wiederholung),
 * Satz mit Seitenflackern, mit Verwackeln, mit teilweiser Verdeckung, mit
 * Aussetzern, mit Vorbereitung/Aufräumen (`vor_nach`) — ohne Teilwiederholungen
 * (das ist R13.22-T).
 */
import { aufnahme, type Aufnahme, type Perspektive, type Szenario } from '../../../tests/motion/aufnahme'
import { KOERPERBAUTEN } from '../../../tests/motion/koerper'
import { zufall } from '../../../tests/motion/mathe'
import { MODELLPROFILE } from '../../../tests/motion/pruefdaten'
import type { StoerungId } from '../../../tests/motion/stoerungen'

export type NegGruppe =
  | 'still30'
  | 'still60'
  | 'seitenwechsel_ruhe'
  | 'seitentausch_ruhe'
  | 'fernseite_wandert'
  | 'kamera_einrichten'
  | 'hantel_aufnehmen'
  | 'hantel_ablegen'
  | 'vorbeilaufend'
  | 'personenwechsel'
  | 'verdeckt_ruhe'
  | 'positionswechsel'
  | 'verwackeln_ruhe'

export type PosGruppe = 'standard' | 'schnell' | 'kb_schnell' | 'satz_seitenflackern' | 'satz_verwackeln' | 'satz_verdeckt' | 'satz_aussetzer' | 'satz_vor_nach' | 'satz_vorbeilaufend'

export interface SFall {
  id: string
  art: 'negativ' | 'positiv'
  gruppe: NegGruppe | PosGruppe
  /** Regeln, unter denen gezählt wird (Katalog-Id). */
  regeln: string[]
  /** Körperbau als «Person» (für Streuung und Cluster-Bootstrap). */
  person: string
  /** Baut die Aufnahme (deterministisch). */
  bauen: () => Aufnahme
}

type Bilder = Aufnahme['bilder']
type Punkte = NonNullable<Bilder[number]['punkte']>

const L = [11, 13, 15, 23, 25, 27, 29, 31]
const R = [12, 14, 16, 24, 26, 28, 30, 32]

const mitBildern = (a: Aufnahme, bilder: Bilder, plus: Record<string, string | number | boolean> = {}): Aufnahme => ({ ...a, bilder, bedingung: { ...a.bedingung, ...plus } })
const kopie = (p: Punkte): Punkte => p.map((q) => ({ ...q }))

/** Welche Körperseite liegt von der Kamera abgewandt (kleinere mittlere Sichtbarkeit der Knie): 0 = links. */
function fernSeite(a: Aufnahme): 0 | 1 {
  let l = 0
  let r = 0
  let n = 0
  for (const b of a.bilder) if (b.punkte) {
    l += b.punkte[25].visibility
    r += b.punkte[26].visibility
    n++
  }
  return n && l < r ? 0 : 1
}

// --- Eingriffe -------------------------------------------------------------------------------------

export interface FlackernOptionen {
  /** Sichtbarkeit der falsch geschätzten Seite (Standard 0,55: knapp über der Schwelle 0,5). */
  visFalsch?: number
  /** «fest»: gleicher Lageversatz der falschen Seite; «zufall»: je Fenster neue Richtung und Größe. */
  versatzArt?: 'fest' | 'zufall'
  /** Anteil der Fenster, in denen auch die gute Seite unter die Schwelle fällt (verdeckt): erzwingt den Rückgriff auf die falsche Seite. */
  nahAbfall?: number
}

/**
 * Sichtbarkeit wechselt zwischen den Seiten; die «verdeckte» Seite ist falsch
 * geschätzt (Knie, Hüfte, Fuß, Schulter verschoben) und mit `visFalsch` knapp
 * über der Schwelle sichtbar.
 */
export function seitenFlackern(a: Aufnahme, seed: number, dauer: [number, number], versatz: number, opt: FlackernOptionen = {}): Aufnahme {
  const z = zufall(seed)
  const visF = opt.visFalsch ?? 0.55
  let seite = 0
  let bis = 0
  let dx = versatz
  let dy = 0
  let abfall = false
  const bilder = a.bilder.map((b) => {
    if (b.t >= bis) {
      seite = 1 - seite
      bis = b.t + dauer[0] + z.next() * (dauer[1] - dauer[0])
      if (opt.versatzArt === 'zufall') {
        const w = z.range(0, 6.283)
        const r = versatz * z.range(0.5, 1.5)
        dx = r * Math.cos(w)
        dy = r * Math.sin(w)
      }
      abfall = z.next() < (opt.nahAbfall ?? 0)
    }
    if (!b.punkte) return b
    const p = kopie(b.punkte)
    const fern = seite === 0 ? R : L
    const nah = seite === 0 ? L : R
    for (const i of nah) p[i] = { ...p[i], visibility: abfall ? 0.4 : 0.9 }
    for (const i of fern) p[i] = { ...p[i], visibility: 0.3 + 0.15 * z.next() }
    for (const i of seite === 0 ? [24, 26, 28, 12] : [23, 25, 27, 11]) p[i] = { ...p[i], x: p[i].x + (i === 26 || i === 25 ? dx : dx * 0.4), y: p[i].y + (i === 26 || i === 25 ? dy : dy * 0.4), visibility: visF }
    return { ...b, punkte: p }
  })
  return mitBildern(a, bilder, { seitenFlackern: true })
}

/** Beschriftung links/rechts kippt in Fenstern (Beine oder ganzer Körper); `rate` Fenster je Sekunde. */
export function seitenTausch(a: Aufnahme, seed: number, rate: number, dauer: [number, number], ganz: boolean): Aufnahme {
  const z = zufall(seed)
  const fenster: [number, number][] = []
  const ende = a.bilder.at(-1)?.t ?? 0
  for (let t = 0.5; t < ende; t += 0.25) if (z.next() < rate * 0.25) {
    const d = dauer[0] + z.next() * (dauer[1] - dauer[0])
    fenster.push([t, t + d])
    t += d
  }
  const paare: [number, number][] = ganz ? [[11, 12], [13, 14], [15, 16], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32]] : [[23, 24], [25, 26], [27, 28], [29, 30], [31, 32]]
  const bilder = a.bilder.map((b) => {
    if (!b.punkte || !fenster.some(([v, w]) => b.t >= v && b.t < w)) return b
    const p = kopie(b.punkte)
    for (const [l, r] of paare) {
      const t = p[l]
      p[l] = p[r]
      p[r] = t
    }
    return { ...b, punkte: p }
  })
  return mitBildern(a, bilder, { seitenTausch: true })
}

/** Ferne Seite driftet langsam (Ornstein-Uhlenbeck) mit mittlerer Sichtbarkeit: eine falsch geschätzte, aber «sichtbare» ferne Seite. */
export function fernseiteWandert(a: Aufnahme, seed: number, amp: number, sicht: [number, number]): Aufnahme {
  const z = zufall(seed)
  const fern = fernSeite(a)
  const idx = fern === 0 ? L : R
  let dx = 0
  let dy = 0
  let vis = 0.5 * (sicht[0] + sicht[1])
  let tAlt: number | null = null
  const bilder = a.bilder.map((b) => {
    const dt = tAlt == null ? 0.033 : Math.max(0.001, b.t - tAlt)
    tAlt = b.t
    const k = Math.exp(-dt / 2.5)
    dx = dx * k + amp * Math.sqrt(1 - k * k) * z.gauss()
    dy = dy * k + amp * Math.sqrt(1 - k * k) * z.gauss()
    vis = Math.min(sicht[1], Math.max(sicht[0], vis + 0.3 * Math.sqrt(dt) * z.gauss()))
    if (!b.punkte) return b
    const p = kopie(b.punkte)
    for (const i of idx) if (i >= 23) p[i] = { ...p[i], x: p[i].x + dx, y: p[i].y + dy, visibility: vis }
    return { ...b, punkte: p }
  })
  return mitBildern(a, bilder, { fernseiteWandert: true })
}

/** Teilweise verdeckte Gelenke: in Fenstern mittlere Sichtbarkeit und wandernde Lage («halluzinierte» Punkte). */
export function verdecktMuell(a: Aufnahme, seed: number, rate: number, dauer: [number, number], amp: number, punkte: number[]): Aufnahme {
  const z = zufall(seed)
  const fenster: { v: number; w: number; sicht: number; wx: number; wy: number; ph: number }[] = []
  const ende = a.bilder.at(-1)?.t ?? 0
  for (let t = 0.5; t < ende; t += 0.25) if (z.next() < rate * 0.25) {
    const d = dauer[0] + z.next() * (dauer[1] - dauer[0])
    fenster.push({ v: t, w: t + d, sicht: 0.42 + 0.4 * z.next(), wx: amp * (0.5 + z.next()), wy: amp * (0.5 + z.next()), ph: z.range(0, 6.28) })
    t += d
  }
  const bilder = a.bilder.map((b) => {
    const f = fenster.find((q) => b.t >= q.v && b.t < q.w)
    if (!b.punkte || !f) return b
    const p = kopie(b.punkte)
    const u = (b.t - f.v) / (f.w - f.v)
    const sh = Math.sin(Math.PI * u)
    for (const i of punkte) p[i] = { ...p[i], x: p[i].x + f.wx * sh * Math.sin(f.ph + 5 * u), y: p[i].y + f.wy * sh * Math.cos(f.ph + 4 * u), visibility: f.sicht }
    return { ...b, punkte: p }
  })
  return mitBildern(a, bilder, { verdecktMuell: true })
}

/** Alle Punkte um (dx, dy), Maßstab s und Drehwinkel (Grad) um die Bildmitte; Bildverhältnis berücksichtigt. */
function bildTransform(p: Punkte, aspect: number, dx: number, dy: number, s: number, rollGrad: number): Punkte {
  const c = Math.cos((rollGrad * Math.PI) / 180)
  const sn = Math.sin((rollGrad * Math.PI) / 180)
  return p.map((q) => {
    const x = (q.x - 0.5) * aspect
    const y = q.y - 0.5
    const xr = (c * x - sn * y) * s
    const yr = (sn * x + c * y) * s
    return { ...q, x: xr / aspect + 0.5 + dx, y: yr + 0.5 + dy }
  })
}

/** Kamera einrichten: in [von, bis] wird die Kamera in der Hand bewegt (Verschiebung, Zoom, Drehung, Aussetzer), danach fest in neuer Lage. */
export function kameraEinrichten(a: Aufnahme, seed: number, von: number, bis: number): Aufnahme {
  const z = zufall(seed)
  const ziel = { dx: z.range(-0.15, 0.15), dy: z.range(-0.1, 0.1), s: z.range(0.85, 1.2), roll: z.range(-6, 6) }
  const wf = Array.from({ length: 4 }, () => ({ f: z.range(0.4, 1.8), p: z.range(0, 6.28) }))
  const bilder = a.bilder.map((b) => {
    if (!b.punkte || b.t < von) return b
    const u = Math.min(1, (b.t - von) / Math.max(1e-6, bis - von))
    const ru = u * u * (3 - 2 * u)
    const w = (j: number) => Math.sin(2 * Math.PI * wf[j].f * b.t + wf[j].p) * (b.t < bis ? Math.sin(Math.PI * u) : 0)
    const dx = ziel.dx * ru + 0.12 * w(0)
    const dy = ziel.dy * ru + 0.08 * w(1)
    const s = 1 + (ziel.s - 1) * ru + 0.1 * w(2)
    const roll = ziel.roll * ru + 10 * w(3)
    // Während des Bewegens verliert die Erkennung gelegentlich die Person (Bewegungsunschärfe).
    if (b.t < bis && z.next() < 0.12) return { ...b, punkte: null }
    return { ...b, punkte: bildTransform(b.punkte, a.seitenverhaeltnis, dx, dy, s, roll) }
  })
  return mitBildern(a, bilder, { kameraEinrichten: true })
}

/** Verwackeln in der Hand: Schwingungen 2–7 Hz, Amplitude `amp` (Bildanteil), kleine Drehung. */
export function verwackeln(a: Aufnahme, seed: number, amp: number): Aufnahme {
  const z = zufall(seed)
  const t1 = Array.from({ length: 3 }, () => ({ f: z.range(2, 7), p: z.range(0, 6.28) }))
  const t2 = Array.from({ length: 3 }, () => ({ f: z.range(2, 7), p: z.range(0, 6.28) }))
  const bilder = a.bilder.map((b) => {
    if (!b.punkte) return b
    const dx = (amp / 3) * t1.reduce((s, q) => s + Math.sin(2 * Math.PI * q.f * b.t + q.p), 0) + 0.15 * amp * z.gauss()
    const dy = (amp / 3) * t2.reduce((s, q) => s + Math.sin(2 * Math.PI * q.f * b.t + q.p), 0) + 0.15 * amp * z.gauss()
    const roll = 40 * amp * Math.sin(2 * Math.PI * t1[0].f * 0.7 * b.t + t1[1].p)
    return { ...b, punkte: bildTransform(b.punkte, a.seitenverhaeltnis, dx, dy, 1, roll) }
  })
  return mitBildern(a, bilder, { verwackelt: amp })
}

/** Aussetzer: Bilder ohne Person in Fenstern; Rate je Sekunde. */
export function aussetzer(a: Aufnahme, seed: number, rate: number, dauer: [number, number]): Aufnahme {
  const z = zufall(seed)
  const aus: [number, number][] = []
  const ende = a.bilder.at(-1)?.t ?? 0
  for (let t = 0.5; t < ende; t += 1) if (z.next() < rate) aus.push([t, t + dauer[0] + z.next() * (dauer[1] - dauer[0])])
  return mitBildern(a, a.bilder.map((b) => (aus.some(([v, w]) => b.t >= v && b.t <= w) ? { ...b, punkte: null } : b)))
}

/**
 * Wechsel der erkannten Person: in Fenstern liefert die Erkennung Bild für Bild
 * abwechselnd die eine und die andere Person (andere Aufnahme derselben Zeitachse).
 */
export function personenWechsel(a: Aufnahme, andere: Aufnahme, seed: number, rate: number, dauer: [number, number], takt: number): Aufnahme {
  const z = zufall(seed)
  const fenster: [number, number][] = []
  const ende = a.bilder.at(-1)?.t ?? 0
  for (let t = 1; t < ende; t += 0.5) if (z.next() < rate * 0.5) {
    const d = dauer[0] + z.next() * (dauer[1] - dauer[0])
    fenster.push([t, t + d])
    t += d
  }
  let j = 0
  const bilder = a.bilder.map((b, i) => {
    const f = fenster.find(([v, w]) => b.t >= v && b.t < w)
    if (!f) return b
    j++
    if (Math.floor(j / takt) % 2 === 0) return b
    const o = andere.bilder[Math.min(andere.bilder.length - 1, Math.round((i * andere.bilder.length) / a.bilder.length))]
    return { ...b, punkte: o.punkte ? kopie(o.punkte) : null }
  })
  return mitBildern(a, bilder, { personenWechsel: true })
}

/** Aufnahmen hintereinander (Zeitachse fortgesetzt); Wahrheit: Wiederholungen mit Versatz, Abschnitte hintereinander. */
export function verketten(teile: Aufnahme[], pause = 0.5): Aufnahme {
  let versatz = 0
  const bilder: Bilder = []
  const wdh: Aufnahme['wahrheit']['wiederholungen'] = []
  const abschnitte: Aufnahme['wahrheit']['abschnitte'] = []
  const winkel: Aufnahme['wahrheit']['winkel'] = []
  for (const x of teile) {
    for (const b of x.bilder) bilder.push({ ...b, t: b.t + versatz })
    for (const w of x.wahrheit.wiederholungen) wdh.push({ ...w, index: wdh.length, start: w.start + versatz, umkehr: w.umkehr + versatz, rueckStart: w.rueckStart + versatz, ende: w.ende + versatz })
    for (const s of x.wahrheit.abschnitte) abschnitte.push({ ...s, von: s.von + versatz, bis: s.bis + versatz })
    winkel.push(...x.wahrheit.winkel)
    versatz += (x.bilder.at(-1)?.t ?? 0) + pause
  }
  const e = teile[0]
  return { ...e, id: teile.map((x) => x.id).join('+'), bilder, wahrheit: { wiederholungen: wdh, phasen: [], abschnitte, verdeckungen: [], personWechsel: [], winkel } }
}

// --- Aufbau des Satzes -------------------------------------------------------------------------------

/** Übungen und ihre Regel (nur seitliche Regeln des Katalogs). */
export const UEBUNGEN_S: { id: string; regel: string }[] = [
  { id: 'kniebeuge', regel: 'back_squat' },
  { id: 'frontkniebeuge', regel: 'front_squat' },
  { id: 'kreuzheben', regel: 'deadlift' },
  { id: 'ausfallschritt', regel: 'lunge' },
  { id: 'kettlebell_swing', regel: 'kettlebell_swing' },
  { id: 'bizepscurl', regel: 'biceps_curl' },
]
/** Regeln, unter denen reine Störungen (ohne Übung) gezählt werden. */
export const REGELN_STOERUNG = ['back_squat', 'deadlift', 'lunge', 'kettlebell_swing', 'biceps_curl', 'bench_press']

const LITE = MODELLPROFILE.lite

function basis(ue: { id: string }, k: number, seed: number, extra: Partial<Szenario> = {}): Szenario {
  const persp: Perspektive = k % 2 ? 'seitlich_rechts' : 'seitlich'
  return { uebung: ue.id, perspektive: persp, koerper: KOERPERBAUTEN[k % KOERPERBAUTEN.length].id, seed, fehler: LITE, ...extra }
}

/** Die Aufnahme eines Falls entsteht erst beim Aufruf (60-s-Aufnahmen sind teuer, der Speicher bleibt klein). */
const spec = (id: string, art: SFall['art'], gruppe: SFall['gruppe'], regeln: string[], person: string, bauen: () => Aufnahme): SFall => ({ id, art, gruppe, regeln, person, bauen })

const stoerungsFall = (id: string, gruppe: NegGruppe, st: StoerungId, k: number, seed: number, nachher: (a: Aufnahme) => Aufnahme = (a) => a): SFall => {
  const persp: Perspektive = k % 2 ? 'seitlich_rechts' : 'seitlich'
  const person = KOERPERBAUTEN[k % KOERPERBAUTEN.length].id
  return spec(id, 'negativ', gruppe, REGELN_STOERUNG, person, () => nachher(aufnahme({ stoerung: st, perspektive: persp, koerper: person, seed, fehler: LITE })))
}

/**
 * Der Satz. `umfang`: «klein» (schnelle Läufe, Prüffälle), «voll» (Auswertung).
 * Keime: 9000 + 100·Übung + 10·Gruppe + Wiederholung (Störungen ab 9900). `keimVersatz` (z. B. 5000) gibt einen
 * unabhängigen Wiederholungssatz mit neuen Keimen (Gegenprüfung, nach dem Einstellen der Schwellen am Satz mit 0).
 */
export function negativsatz(umfang: 'klein' | 'voll' = 'voll', keimVersatz = 0): SFall[] {
  const out: SFall[] = []
  const nK = umfang === 'klein' ? 2 : 4
  const ues = umfang === 'klein' ? UEBUNGEN_S.slice(0, 3) : UEBUNGEN_S
  ues.forEach((ue, ui) => {
    for (let k = 0; k < nK; k++) {
      const person = KOERPERBAUTEN[(ui + k) % KOERPERBAUTEN.length].id
      const sd = (g: number) => 9000 + keimVersatz + 100 * ui + 10 * g + k
      const bs = (g: number, extra: Partial<Szenario> = {}) => basis(ue, ui + k, sd(g), extra)
      const neg = (gruppe: NegGruppe, bauen: () => Aufnahme) => out.push(spec(`${gruppe}:${ue.id}:${k}`, 'negativ', gruppe, [ue.regel], person, bauen))
      const pos = (gruppe: PosGruppe, bauen: () => Aufnahme) => out.push(spec(`${gruppe}:${ue.id}:${k}`, 'positiv', gruppe, [ue.regel], person, bauen))
      // Stillstand 30 s / 60 s (Ruhe: Atmen, Schwanken, Erkennungsrauschen des «lite»-Profils).
      neg('still30', () => aufnahme(bs(1, { wdh: 0, ruhe: 30 })))
      neg('still60', () => aufnahme(bs(2, { wdh: 0, ruhe: 60 })))
      // Wiederholte Seitenwechsel ohne Bewegung (30 s): Haltedauern, Versatz, Sichtbarkeit und Fehlerart wechseln je Lauf.
      const dauer: [number, number] = k % 2 ? [0.3, 0.6] : [0.55, 1.2]
      const flackern: FlackernOptionen[] = [{}, { versatzArt: 'zufall' }, { visFalsch: 0.75 }, { versatzArt: 'zufall', nahAbfall: 0.4 }]
      const fo = flackern[k % 4]
      neg('seitenwechsel_ruhe', () => seitenFlackern(aufnahme(bs(3, { wdh: 0, ruhe: 30 })), sd(3) + 1, dauer, 0.04 + 0.02 * (k % 3), fo))
      neg('seitentausch_ruhe', () => seitenTausch(aufnahme(bs(4, { wdh: 0, ruhe: 30 })), sd(4) + 1, 0.6, [0.15, 0.8], k % 2 === 1))
      neg('fernseite_wandert', () => fernseiteWandert(aufnahme(bs(5, { wdh: 0, ruhe: 30 })), sd(5) + 1, 0.05 + 0.02 * (k % 3), [0.45, 0.8]))
      neg('kamera_einrichten', () => kameraEinrichten(aufnahme(bs(6, { wdh: 0, ruhe: 20 })), sd(6) + 1, 3, 11))
      neg('hantel_aufnehmen', () => aufnahme(bs(7, { wdh: 0, ruhe: 3, nachher: ['aufheben'] })))
      neg('hantel_ablegen', () => aufnahme(bs(8, { wdh: 0, ruhe: 3, vorher: ['ablegen'] })))
      neg('vorbeilaufend', () => aufnahme(bs(9, { wdh: 0, ruhe: 10, zweitePerson: { bei: 0, dauer: 3 } })))
      neg('personenwechsel', () => personenWechsel(aufnahme(bs(10, { wdh: 0, ruhe: 30 })), aufnahme(basis(ue, ui + k + 2, sd(10) + 5, { wdh: 0, ruhe: 30 })), sd(10) + 1, 0.4, [0.5, 2], 1 + (k % 2)))
      neg('verdeckt_ruhe', () => verdecktMuell(aufnahme(bs(11, { wdh: 0, ruhe: 30 })), sd(11) + 1, 0.5, [0.4, 1.5], 0.06, k % 2 ? [25, 27, 23] : [26, 28, 24, 12]))
      neg('verwackeln_ruhe', () => verwackeln(aufnahme(bs(12, { wdh: 0, ruhe: 30 })), sd(12) + 1, [0.006, 0.012, 0.02, 0.035][k % 4]))
      // Positionswechsel zwischen zwei Sätzen: Satz, Gehen/Vorbereiten, Satz auf der anderen Seite (Wahrheit: beide Sätze).
      neg('positionswechsel', () => {
        const s1 = aufnahme(bs(13, { wdh: 4, nachher: ['gehen', 'satzvorbereitung'] }))
        const s2 = aufnahme(basis(ue, ui + k + 1, sd(13) + 5, { wdh: 4, vorher: ['satzvorbereitung'], perspektive: k % 2 ? 'seitlich' : 'seitlich_rechts' }))
        return verketten([s1, s2], 1.5)
      })

      // Positivkontrollen (Wiederholungen müssen gezählt bleiben).
      pos('standard', () => aufnahme(bs(20, { wdh: 8 })))
      pos('schnell', () => aufnahme(bs(21, { wdh: 8, tempo: 0.45, tempoStreuung: 0.05 })))
      if (ue.id === 'kettlebell_swing') pos('kb_schnell', () => aufnahme(bs(22, { wdh: 12, tempo: 0.4, tempoStreuung: 0.04 })))
      pos('satz_seitenflackern', () => seitenFlackern(aufnahme(bs(23, { wdh: 8 })), sd(23) + 1, [0.5, 1.2], 0.04 + 0.02 * (k % 3), fo))
      pos('satz_verwackeln', () => verwackeln(aufnahme(bs(24, { wdh: 8 })), sd(24) + 1, [0.006, 0.012, 0.02, 0.03][k % 4]))
      pos('satz_verdeckt', () => aufnahme(bs(25, { wdh: 8, verdeckung: { art: k % 2 ? 'bein_nah' : 'arm_nah', anteil: 0.25 } })))
      pos('satz_aussetzer', () => aussetzer(aufnahme(bs(26, { wdh: 8 })), sd(26) + 1, 0.5, [0.1, 0.4]))
      pos('satz_vor_nach', () => aufnahme(bs(27, { wdh: 8, vorher: ['satzvorbereitung', 'aufheben'], nachher: ['ablegen', 'gehen'] })))
      pos('satz_vorbeilaufend', () => aufnahme(bs(28, { wdh: 8, zweitePerson: { bei: 0.4, dauer: 2.5 } })))
    }
  })
  // Reine Störungen (Person ohne Übung), unter mehreren Regeln.
  const nS = umfang === 'klein' ? 1 : 3
  for (let k = 0; k < nS; k++) {
    out.push(stoerungsFall(`hantel_aufnehmen:stoerung:${k}`, 'hantel_aufnehmen', 'aufheben', k, 9900 + keimVersatz + k))
    out.push(stoerungsFall(`hantel_ablegen:stoerung:${k}`, 'hantel_ablegen', 'ablegen', k, 9910 + keimVersatz + k))
    out.push(stoerungsFall(`vorbeilaufend:stoerung:${k}`, 'vorbeilaufend', 'zweite_person', k, 9920 + keimVersatz + k))
    out.push(stoerungsFall(`kamera_einrichten:stoerung:${k}`, 'kamera_einrichten', 'kamera_verstellt', k, 9930 + keimVersatz + k))
    out.push(stoerungsFall(`positionswechsel:stoerung:${k}`, 'positionswechsel', 'satzvorbereitung', k, 9940 + keimVersatz + k))
    out.push(stoerungsFall(`positionswechsel:gehen:${k}`, 'positionswechsel', 'gehen', k, 9950 + keimVersatz + k))
    out.push(stoerungsFall(`seitenwechsel_ruhe:stoerung:${k}`, 'seitenwechsel_ruhe', 'zufall', k, 9960 + keimVersatz + k, (a) => seitenFlackern(a, 9960 + keimVersatz + k, [0.4, 0.9], 0.05)))
  }
  return out
}
