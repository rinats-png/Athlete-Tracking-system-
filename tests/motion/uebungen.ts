/**
 * Synthetische Bewegungsbibliothek (R12.3): 28 Übungen als Gelenkkinematik.
 *
 * GEBAUT NACH DER BEWEGUNG, NICHT NACH DEM ZÄHLER. Jede Übung beschreibt,
 * wie sich Segmente und Gelenke eines Menschen bewegen (Ausgangsstellung,
 * Weg, Umkehrpunkt, Rückweg; Füße bleiben am Boden, Hände an der Stange,
 * Schwerpunkt über dem Mittelfuß). Zählregeln, Schwellen und Zählwinkel aus
 * `src/data/cameraExercises.ts` werden hier weder gelesen noch nachgebildet.
 * Die Bibliotheks-Kennung je Übung dient nur der Auswertung: Mit ihr fragt
 * der Prüfstand die App, welche Regel sie für diese Übung wählen würde.
 *
 * WINKELBEREICHE sind Annahmen des Generators für eine typische, saubere
 * Ausführung nach der Übungsbeschreibung (Bibliothekstexte und gängige
 * Trainingslehre), KEINE Normwerte und keine Technikvorgaben. Sie werden mit
 * realen Aufnahmen (Echtgeräte-Prüfmodus, R12.17) kalibriert. Wo eine Zahl
 * physikalisch begründet ist, steht es dabei (Flugzeit → Höhe).
 *
 * Eine Wiederholung: Ausgangsstellung → `hin(s)` mit s 0 → 1 (Umkehrpunkt)
 * → Halten → `zurueck(r)` mit r 0 → 1 (wieder Ausgangsstellung). Ohne eigenes
 * `zurueck` läuft der Rückweg den Hinweg rückwärts.
 */
import { BEIN_GERADE, gelenke, rumpfMatrix, type Koerperbau, type Pose, type WahreWinkel } from './koerper'
import { aufstellen, armAusRichtung, armFront, armSag, armZiel, balanciere, beinZiel, mischeSag, mitte, mittelfussZ, sagittal, stuetz, type Paar, type Sagittal } from './haltung'
import { add, apply, clamp, lerp, minRuck, mul, norm, sub, transpose, v3, type V3 } from './mathe'

export interface Kontext {
  k: Koerperbau
  /** Arbeitsseite bei einseitigen Übungen (0 links, 1 rechts). */
  seite: 0 | 1
  /** Tatsächliche Dauer von Hin- und Rückweg dieser Wiederholung (s) — für Flugphasen. */
  dauer: { hin: number; zurueck: number }
}

export type Perspektive = 'seitlich' | 'frontal'

export interface Bibliotheksbezug {
  /** Übung der Bibliothek (`exerciseRegistry.json`), mit der die App die Regel wählt. */
  id: string | null
  muster: string[]
  /** Nur im Kamerakatalog (freies Training): Kennung der Kamera-Übung. */
  kamera?: string
  hinweis?: string
}

export interface Uebung {
  id: string
  name: string
  /** Übungen mit demselben Bewegungsmuster (Zählen dort ist keine Verwechslung im engeren Sinn). */
  verwandt: string[]
  bibliothek: Bibliotheksbezug
  /** Übliche Kameraansicht für diese Übung. */
  ansicht: Perspektive
  /** Liegt oder stützt waagerecht: Querformat. */
  quer?: boolean
  /** Dauer bei Tempo 1 in s: Hinweg, Halten am Umkehrpunkt, Rückweg, Halten in der Ausgangsstellung. */
  zeiten: { hin: number; umkehr: number; zurueck: number; start: number }
  /** Welcher Weg ist nachgebend? null = keiner eindeutig (Wurf, Sprung-Ausholen, Gewichtheben). */
  exzentrisch: 'hin' | 'zurueck' | null
  /** Zeitverlauf: «glatt» (minimaler Ruck je Weg) oder «linear» (Stützstellen tragen den Verlauf selbst). */
  profil?: 'glatt' | 'linear'
  /** Seiten wechseln je Wiederholung. */
  wechselseitig?: boolean
  /** Gelenk, das die Wiederholung biomechanisch trägt (Wahrheit für Winkel- und Tempovergleich). */
  hauptgelenk: keyof Omit<WahreWinkel, 'rumpf'> | 'rumpf'
  hin: (s: number, c: Kontext) => Pose
  zurueck?: (r: number, c: Kontext) => Pose
  /** Haltung vor und nach dem Satz (Stehen, Sitzen, Liegen). */
  ruhe: (c: Kontext) => Pose
}

// --- Bausteine ------------------------------------------------------------------------------

const vorn = v3(0, 0, 1)
const oben = v3(0, 1, 0)
const H = (k: Koerperbau) => k.hoehe / 1.75

/** Stehen auf beiden Füßen (Knöchelmitte im Ursprung). */
const steh = (k: Koerperbau, s: Sagittal, fuss: V3 = v3(0, 0, 0)): Pose => aufstellen(sagittal(k, s), k, 'beide', fuss)

/** Locker stehen, Arme hängen. */
const STAND: Sagittal = { schienbeinVor: 2, oberschenkel: 0, rumpfVor: 2, abd: 4, arme: armSag(4, 10) }

/** Sitzen: Wurzel fest über der Sitzfläche. */
function sitz(k: Koerperbau, s: Sagittal, sitzHoehe: number, z = 0): Pose {
  const p = sagittal(k, s)
  const q = { ...p, wurzel: v3(0, sitzHoehe + 0.055 * k.hoehe, z) }
  // Lange Unterschenkel: Sitz so weit höher, dass die Füße auf dem Boden stehen (verstellbare Geräte).
  const g = gelenke(q, k)
  const tief = Math.min(g.fersen[0].y, g.fersen[1].y, g.zehen[0].y, g.zehen[1].y)
  return tief < 0 ? { ...q, wurzel: add(q.wurzel, v3(0, -tief, 0)) } : q
}

/** Fußgelenk-Dorsalextension direkt setzen (Fuß an Fußplatte). */
const fuesse = (p: Pose, sprung: number): Pose => ({ ...p, beine: [{ ...p.beine[0], sprung }, { ...p.beine[1], sprung }] })

/** Rückenlage/Bauchlage: Becken um die Querachse geneigt, Wurzel gesetzt. */
function lage(k: Koerperbau, becken: number, wurzel: V3, ws = 0): Pose {
  const p = sagittal(k, { rumpfVor: becken + ws, wirbelsaeule: ws })
  // Beine in Verlängerung des Beckens (gestreckt), Füße rechtwinklig.
  return { ...p, wurzel, beine: [{ ...BEIN_GERADE }, { ...BEIN_GERADE }] }
}

/** Beide Füße per Bein-IK an Bodenpunkte führen (Abstand der Füße = Hüftbreite). */
function fuesseAuf(p: Pose, k: Koerperbau, z: number, y = k.knoechelHoehe, spur = 1.1): Pose {
  let q = p
  for (const i of [0, 1] as const) q = beinZiel(q, k, i, v3((i === 0 ? 1 : -1) * k.hueftBreite * 0.5 * spur, y, z), 0)
  return q
}

/** Beide Handgelenke an Ziele führen. */
function haendeAn(p: Pose, k: Koerperbau, ziele: Paar<V3>, pol: V3): Pose {
  return armZiel(armZiel(p, k, 0, ziele[0], pol), k, 1, ziele[1], pol)
}

/** Hände flach aufgelegt: Fingerrichtung in Weltkoordinaten, ins Rumpfsystem umgerechnet (seitengleich). */
function handFlach(p: Pose, welt: V3): Pose {
  const hand = apply(transpose(rumpfMatrix(p)), norm(welt))
  return { ...p, arme: [{ ...p.arme[0], hand }, { ...p.arme[1], hand }] }
}

/** Langhantel hinten auf dem Rücken: Hände weit, Ellbogen hinten unten. */
const ARME_NACKEN = armAusRichtung(v3(0.75, -0.32, -0.55), 112, v3(-0.25, 1, -0.35))
/** Frontablage (Gewichtheben): Oberarm vorn waagerecht, Hand an der Schulter. */
const ARME_FRONT = armSag(82, 148, oben, 14)
/** Hantel hängt vor den Oberschenkeln. */
const ARME_HANTEL = armSag(10, 6)

/** Gestreckte Arme senkrecht über dem Mittelfuß (Zug vom Boden). */
function stangeUeberMittelfuss(p: Pose, k: Koerperbau, griff = 0.55): Pose {
  const g = gelenke(p, k)
  const mz = mittelfussZ(p, k)
  const L = (k.oberarm + k.unterarm) * 0.9992
  const ziele = [0, 1].map((i) => {
    const sch = g.schultern[i]
    const dz = clamp(mz - sch.z, -L * 0.95, L * 0.95)
    const seitlich = (i === 0 ? 1 : -1) * k.schulterBreite * griff
    const dx = seitlich - sch.x
    const dy = Math.sqrt(Math.max(0.01, L * L - dz * dz - dx * dx))
    return v3(seitlich, sch.y - dy, mz)
  }) as Paar<V3>
  return haendeAn(p, k, ziele, v3(0.3, 0, -1))
}

/** Hände an den Hüften (Sprünge mit Händen in der Hüfte). */
function haendeHuefte(p: Pose, k: Koerperbau): Pose {
  const g = gelenke(p, k)
  const ziele = [0, 1].map((i) => add(g.hueften[i], add(mul(g.beckenAchsen.x, (i === 0 ? 1 : -1) * 0.09 * k.hoehe), mul(g.beckenAchsen.y, 0.04 * k.hoehe)))) as Paar<V3>
  return haendeAn(p, k, ziele, v3(1, 0, -0.6))
}

const sagStuetz = (s: number, pts: { s: number; v: Sagittal }[]) => stuetz(s, pts, mischeSag)

// --- Übungen --------------------------------------------------------------------------------

const bizepscurl: Uebung = {
  id: 'bizepscurl',
  name: 'Bizepscurl (Kurzhanteln, stehend)',
  verwandt: [],
  bibliothek: { id: 'EX_STR_ACC_030_BIZEPSCURL_MIT_KURZHANTELN', muster: ['ACCESSORY_ISOLATION'] },
  ansicht: 'seitlich',
  zeiten: { hin: 1.0, umkehr: 0.3, zurueck: 1.6, start: 0.4 },
  exzentrisch: 'zurueck',
  hauptgelenk: 'ellbogen',
  hin: (s, { k }) => steh(k, { ...STAND, rumpfVor: lerp(2, 0, s), arme: armSag(lerp(4, 18, s), lerp(10, 138, s), vorn, 4) }),
  ruhe: ({ k }) => steh(k, { ...STAND, arme: ARME_HANTEL }),
}

const SITZ_KABEL = 0.4
const kabelrudern: Uebung = {
  id: 'kabelrudern',
  name: 'Kabelrudern sitzend',
  verwandt: ['rudern_vorgebeugt'],
  bibliothek: { id: 'EX_STR_ACC_026_KABEL_RUDERN_SITZEND', muster: ['HORIZONTAL_PULL'] },
  ansicht: 'seitlich',
  zeiten: { hin: 1.0, umkehr: 0.3, zurueck: 1.6, start: 0.3 },
  exzentrisch: 'zurueck',
  hauptgelenk: 'ellbogen',
  hin: (s, { k }) => {
    const rumpf = lerp(16, -6, s)
    // Arme: vorn waagerecht (gegen den Rumpf 90° − Vorlage) → Ellbogen hinter dem Rumpf.
    const arm = armSag(lerp(90 - 16, -42, s), lerp(4, 104, s), vorn, 10)
    return fuesse(sitz(k, { oberschenkel: 80, schienbeinVor: -50, rumpfVor: rumpf, arme: arm }, SITZ_KABEL), 0)
  },
  ruhe: ({ k }) => fuesse(sitz(k, { oberschenkel: 80, schienbeinVor: -50, rumpfVor: 4, arme: armSag(35, 45) }, SITZ_KABEL), 0),
}

const rudernVorgebeugt: Uebung = {
  id: 'rudern_vorgebeugt',
  name: 'Rudern vorgebeugt (Langhantel)',
  verwandt: ['kabelrudern'],
  bibliothek: { id: 'EX_STR_BAR_006_VORGEBEUGTES_RUDERN', muster: ['HORIZONTAL_PULL'] },
  ansicht: 'seitlich',
  zeiten: { hin: 0.8, umkehr: 0.25, zurueck: 1.2, start: 0.5 },
  exzentrisch: 'zurueck',
  hauptgelenk: 'ellbogen',
  hin: (s, { k }) => steh(k, { schienbeinVor: 10, oberschenkel: 18, rumpfVor: 55, abd: 6, kopf: -20, arme: armSag(lerp(55, -28, s), lerp(5, 100, s), vorn, lerp(8, 35, s)) }),
  ruhe: ({ k }) => steh(k, { ...STAND, arme: ARME_HANTEL }),
}

const SITZ_MASCHINE = 0.45
const butterfly: Uebung = {
  id: 'butterfly',
  name: 'Butterfly (Maschine, sitzend)',
  verwandt: [],
  bibliothek: { id: 'EX_STR_ACC_029_BUTTERFLY_CABLE_FLY', muster: ['HORIZONTAL_PUSH'] },
  ansicht: 'frontal',
  zeiten: { hin: 1.0, umkehr: 0.4, zurueck: 1.6, start: 0.3 },
  exzentrisch: 'zurueck',
  hauptgelenk: 'schulter',
  hin: (s, { k }) => sitz(k, { oberschenkel: 88, schienbeinVor: 0, rumpfVor: -3, arme: { ebene: lerp(-15, 102, s), elevation: 84, ellbogen: 24, beuge: v3(-0.5, 0, 1) } }, SITZ_MASCHINE),
  ruhe: ({ k }) => sitz(k, { oberschenkel: 88, schienbeinVor: 0, rumpfVor: 2, arme: armSag(30, 50) }, SITZ_MASCHINE),
}

// Umsetzen und Stoßen (Stoßen als Schwungstoßen ohne Ausfallschritt).
const CJ_START: Sagittal = { schienbeinVor: 22, oberschenkel: 72, rumpfVor: 48, abd: 8, kopf: -10, arme: armSag(50, 3, vorn, 8) }
const CJ_HIN: { s: number; v: Sagittal }[] = [
  { s: 0, v: CJ_START },
  { s: 0.12, v: { schienbeinVor: 2, oberschenkel: 45, rumpfVor: 50, abd: 8, arme: armSag(50, 3, vorn, 8) } },
  { s: 0.2, v: { schienbeinVor: 12, oberschenkel: 22, rumpfVor: 25, abd: 8, arme: armSag(26, 3, vorn, 8) } },
  { s: 0.27, v: { schienbeinVor: -2, oberschenkel: -6, rumpfVor: -8, abd: 8, fersenhub: 22, arme: armSag(-4, 12, vorn, 8) } },
  { s: 0.36, v: { schienbeinVor: 32, oberschenkel: 100, rumpfVor: 22, abd: 12, arme: ARME_FRONT } },
  { s: 0.5, v: { schienbeinVor: 4, oberschenkel: 0, rumpfVor: 2, abd: 8, arme: ARME_FRONT } },
  { s: 0.58, v: { schienbeinVor: 14, oberschenkel: 14, rumpfVor: 2, abd: 8, arme: ARME_FRONT } },
  { s: 0.63, v: { schienbeinVor: -2, oberschenkel: -3, rumpfVor: -2, abd: 8, fersenhub: 18, arme: armSag(120, 75, oben, 14) } },
  { s: 0.71, v: { schienbeinVor: 14, oberschenkel: 22, rumpfVor: 4, abd: 10, arme: armSag(172, 3, oben, 10) } },
  { s: 0.86, v: { schienbeinVor: 3, oberschenkel: 0, rumpfVor: 0, abd: 8, arme: armSag(172, 2, oben, 10) } },
  { s: 1, v: { schienbeinVor: 3, oberschenkel: 0, rumpfVor: 0, abd: 8, arme: armSag(172, 2, oben, 10) } },
]
const CJ_ZURUECK: { s: number; v: Sagittal }[] = [
  CJ_HIN[CJ_HIN.length - 1],
  { s: 0.25, v: { schienbeinVor: 10, oberschenkel: 10, rumpfVor: 2, abd: 8, arme: ARME_FRONT } },
  { s: 0.45, v: { schienbeinVor: 6, oberschenkel: 8, rumpfVor: 12, abd: 8, arme: armSag(14, 5, vorn, 8) } },
  { s: 0.7, v: { schienbeinVor: 2, oberschenkel: 40, rumpfVor: 48, abd: 8, arme: armSag(48, 3, vorn, 8) } },
  { s: 1, v: CJ_START },
].map((p, j) => (j === 0 ? { s: 0, v: p.v } : p))
const cleanJerk: Uebung = {
  id: 'clean_and_jerk',
  name: 'Umsetzen und Stoßen (Clean & Jerk)',
  verwandt: [],
  bibliothek: { id: 'EX_OLY_069_UMSETZEN_UND_STOEN', muster: ['VERTICAL_PUSH', 'WEIGHTLIFTING_TECHNIQUE'], hinweis: 'Stoßen als Schwungstoßen ohne Ausfallschritt modelliert' },
  ansicht: 'seitlich',
  zeiten: { hin: 3.2, umkehr: 1.0, zurueck: 2.6, start: 1.2 },
  exzentrisch: null,
  profil: 'linear',
  hauptgelenk: 'huefte',
  hin: (s, { k }) => steh(k, sagStuetz(s, CJ_HIN)),
  zurueck: (r, { k }) => steh(k, sagStuetz(r, CJ_ZURUECK)),
  ruhe: ({ k }) => steh(k, STAND),
}

// Kettlebell Umsetzen und Drücken, einarmig (Arbeitsarm = Kontextseite).
function kbArme(seite: 0 | 1, arbeit: ReturnType<typeof armSag>) {
  const frei = armFront(16, 12, oben, 10)
  return (seite === 0 ? [arbeit, frei] : [frei, arbeit]) as Paar<ReturnType<typeof armSag>>
}
const KB_RACK = armAusRichtung(v3(0.12, -0.95, 0.28), 140, v3(-0.35, 1, 0.45))
const KB_OBEN = armFront(170, 3, oben, 35)
const kbSag = (seite: 0 | 1, b: Omit<Sagittal, 'arme'>, arm: ReturnType<typeof armSag>): Sagittal => ({ abd: 6, ...b, arme: kbArme(seite, arm) })
const kbHin = (seite: 0 | 1): { s: number; v: Sagittal }[] => [
  { s: 0, v: kbSag(seite, { schienbeinVor: 3, oberschenkel: 0, rumpfVor: 2 }, armSag(8, 8, vorn, 3)) },
  { s: 0.2, v: kbSag(seite, { schienbeinVor: 10, oberschenkel: 18, rumpfVor: 45 }, armSag(15, 5, vorn, 3)) },
  { s: 0.42, v: kbSag(seite, { schienbeinVor: 3, oberschenkel: 0, rumpfVor: -3 }, KB_RACK) },
  { s: 0.5, v: kbSag(seite, { schienbeinVor: 3, oberschenkel: 0, rumpfVor: -3 }, KB_RACK) },
  { s: 1, v: kbSag(seite, { schienbeinVor: 3, oberschenkel: 0, rumpfVor: -4 }, KB_OBEN) },
]
const kbZurueck = (seite: 0 | 1): { s: number; v: Sagittal }[] => {
  const h = kbHin(seite)
  return [
    { s: 0, v: h[4].v },
    { s: 0.4, v: h[2].v },
    { s: 0.55, v: h[3].v },
    { s: 0.8, v: h[1].v },
    { s: 1, v: h[0].v },
  ]
}
const kbCleanPress: Uebung = {
  id: 'kb_clean_press',
  name: 'Kettlebell Umsetzen und Drücken (einarmig)',
  verwandt: ['schulterdruecken'],
  bibliothek: { id: 'EX_KB_080_KETTLEBELL_CLEAN_AND_PRESS', muster: ['WEIGHTLIFTING_TECHNIQUE', 'VERTICAL_PUSH'] },
  ansicht: 'frontal',
  zeiten: { hin: 2.3, umkehr: 0.5, zurueck: 1.9, start: 0.6 },
  exzentrisch: null,
  profil: 'linear',
  hauptgelenk: 'ellbogen',
  hin: (s, { k, seite }) => steh(k, sagStuetz(s, kbHin(seite))),
  zurueck: (r, { k, seite }) => steh(k, sagStuetz(r, kbZurueck(seite))),
  ruhe: ({ k, seite }) => steh(k, kbHin(seite)[0].v),
}

const brustwurf: Uebung = {
  id: 'medizinball_brustwurf',
  name: 'Medizinball-Brustwurf (stehend, gegen die Wand, mit Fangen)',
  verwandt: [],
  bibliothek: { id: 'EX_COND_127_MEDIZINBALL_BRUSTWURF_AUS_DE', muster: ['HORIZONTAL_PUSH', 'THROW_BALLISTIC'], hinweis: 'Bibliothek: aus dem Knien; hier stehend modelliert' },
  ansicht: 'seitlich',
  zeiten: { hin: 0.35, umkehr: 0.55, zurueck: 0.5, start: 0.9 },
  exzentrisch: 'zurueck',
  hauptgelenk: 'ellbogen',
  hin: (s, { k }) =>
    steh(k, {
      schienbeinVor: lerp(10, 6, s),
      oberschenkel: lerp(10, 4, s),
      rumpfVor: lerp(8, 14, s),
      abd: 8,
      arme: mischeSag({ arme: armSag(-5, 125, v3(-0.6, 0.2, 1), 40) }, { arme: armSag(86, 4, vorn, -8) }, s).arme,
    }),
  ruhe: ({ k }) => steh(k, { ...STAND, arme: armSag(-5, 120, v3(-0.6, 0.2, 1), 35) }),
}

// Kniebeugen: Rumpfneigung aus dem Gleichgewicht (Schwerpunkt Körper + Last über dem Mittelfuß).
function kniebeuge(k: Koerperbau, s: number, arme: ReturnType<typeof armSag>, last: (p: Pose) => V3, tiefe = 1): Pose {
  const u = s * tiefe
  const sv = lerp(3, 34, u)
  const os = lerp(0, 100, u)
  const bau = (r: number) => steh(k, { schienbeinVor: sv, oberschenkel: os, rumpfVor: r, abd: 14, kopf: -r * 0.3, arme })
  const r = balanciere(bau, k, (p) => mittelfussZ(p, k), 0, 75, (p) => ({ punkt: last(p), anteil: 0.8 }))
  return bau(r)
}
const stangeNacken = (p: Pose, k: Koerperbau): V3 => {
  const g = gelenke(p, k)
  return add(mitte(g.schultern[0], g.schultern[1]), mul(g.rumpfAchsen.z, -0.05))
}
const stangeVorn = (p: Pose, k: Koerperbau): V3 => {
  const g = gelenke(p, k)
  return add(mitte(g.schultern[0], g.schultern[1]), add(mul(g.rumpfAchsen.z, 0.12), mul(g.rumpfAchsen.y, 0.03)))
}

const kniebeugeHinten: Uebung = {
  id: 'kniebeuge',
  name: 'Kniebeuge (Langhantel hinten)',
  verwandt: ['frontkniebeuge', 'thruster'],
  bibliothek: { id: 'EX_STR_BAR_001_KNIEBEUGE', muster: ['SQUAT_KNEE_DOMINANT'] },
  ansicht: 'seitlich',
  zeiten: { hin: 1.6, umkehr: 0.15, zurueck: 1.3, start: 0.9 },
  exzentrisch: 'hin',
  hauptgelenk: 'knie',
  hin: (s, { k }) => kniebeuge(k, s, ARME_NACKEN, (p) => stangeNacken(p, k)),
  ruhe: ({ k }) => steh(k, { ...STAND, arme: ARME_NACKEN }),
}

const frontkniebeuge: Uebung = {
  id: 'frontkniebeuge',
  name: 'Frontkniebeuge (Langhantel vorn)',
  verwandt: ['kniebeuge', 'thruster'],
  bibliothek: { id: 'EX_STR_BAR_002_FRONTKNIEBEUGE', muster: ['SQUAT_KNEE_DOMINANT'] },
  ansicht: 'seitlich',
  zeiten: { hin: 1.6, umkehr: 0.15, zurueck: 1.3, start: 0.9 },
  exzentrisch: 'hin',
  hauptgelenk: 'knie',
  hin: (s, { k }) => kniebeuge(k, s, ARME_FRONT, (p) => stangeVorn(p, k)),
  ruhe: ({ k }) => steh(k, { ...STAND, arme: ARME_FRONT }),
}

const DL: { s: number; v: Sagittal }[] = [
  { s: 0, v: { schienbeinVor: 16, oberschenkel: 68, rumpfVor: 52, abd: 6, kopf: -12 } },
  { s: 0.35, v: { schienbeinVor: 2, oberschenkel: 40, rumpfVor: 50, abd: 6, kopf: -10 } },
  { s: 0.7, v: { schienbeinVor: 6, oberschenkel: 12, rumpfVor: 25, abd: 6, kopf: -4 } },
  { s: 1, v: { schienbeinVor: 2, oberschenkel: 0, rumpfVor: -2, abd: 6 } },
]
const kreuzheben: Uebung = {
  id: 'kreuzheben',
  name: 'Kreuzheben (konventionell)',
  verwandt: ['rumaenisches_kreuzheben', 'kettlebell_swing'],
  bibliothek: { id: 'EX_STR_BAR_003_KREUZHEBEN', muster: ['HINGE_HIP_EXTENSION'] },
  ansicht: 'seitlich',
  zeiten: { hin: 1.6, umkehr: 0.6, zurueck: 1.4, start: 1.2 },
  exzentrisch: 'zurueck',
  hauptgelenk: 'huefte',
  hin: (s, { k }) => stangeUeberMittelfuss(steh(k, sagStuetz(s, DL)), k),
  ruhe: ({ k }) => steh(k, STAND),
}

const rdl: Uebung = {
  id: 'rumaenisches_kreuzheben',
  name: 'Rumänisches Kreuzheben',
  verwandt: ['kreuzheben', 'kettlebell_swing'],
  bibliothek: { id: 'EX_STR_BAR_004_RUMANISCHES_KREUZHEBEN', muster: ['HINGE_HIP_EXTENSION'] },
  ansicht: 'seitlich',
  zeiten: { hin: 2.0, umkehr: 0.3, zurueck: 1.5, start: 0.5 },
  exzentrisch: 'hin',
  hauptgelenk: 'huefte',
  hin: (s, { k }) => {
    const knie = lerp(4, 20, s)
    const rumpf = lerp(0, 78, s)
    // Hüfte nach hinten: Unterschenkelvorlage so, dass der Schwerpunkt (Körper + Stange) über dem Mittelfuß bleibt.
    const bau = (sv: number) => stangeUeberMittelfuss(steh(k, { schienbeinVor: sv, oberschenkel: knie - sv, rumpfVor: rumpf, abd: 6, kopf: -rumpf * 0.25 }), k)
    const sv = balanciere(bau, k, (p) => mittelfussZ(p, k), -25, 15, (p) => {
      const g = gelenke(p, k)
      return { punkt: mitte(g.handgelenke[0], g.handgelenke[1]), anteil: 0.5 }
    })
    return bau(sv)
  },
  ruhe: ({ k }) => steh(k, STAND),
}

const schulterdruecken: Uebung = {
  id: 'schulterdruecken',
  name: 'Schulterdrücken (Kurzhanteln, stehend)',
  verwandt: ['kb_clean_press'],
  bibliothek: { id: 'EX_STR_ACC_020_SCHULTERDRUCKEN_MIT_KURZHANT', muster: ['VERTICAL_PUSH'] },
  ansicht: 'frontal',
  zeiten: { hin: 1.0, umkehr: 0.25, zurueck: 1.5, start: 0.4 },
  exzentrisch: 'zurueck',
  hauptgelenk: 'ellbogen',
  hin: (s, { k }) => steh(k, { ...STAND, arme: armFront(lerp(78, 170, s), lerp(100, 4, s), oben, 25) }),
  ruhe: ({ k }) => steh(k, { ...STAND, arme: ARME_HANTEL }),
}

const BANK = 0.43
function bank(k: Koerperbau, arm: ReturnType<typeof armSag>): Pose {
  let p = lage(k, -90, v3(0, BANK + 0.055 * k.hoehe, 0), -5)
  p = fuesseAuf(p, k, 0.22 * k.hoehe)
  return { ...p, arme: [arm, arm] }
}
const bankdruecken: Uebung = {
  id: 'bankdruecken',
  name: 'Bankdrücken (Langhantel, liegend)',
  verwandt: ['liegestuetz'],
  bibliothek: { id: 'EX_STR_BAR_005_BANKDRUCKEN', muster: ['HORIZONTAL_PUSH'] },
  ansicht: 'seitlich',
  quer: true,
  zeiten: { hin: 1.4, umkehr: 0.3, zurueck: 1.0, start: 0.6 },
  exzentrisch: 'hin',
  hauptgelenk: 'ellbogen',
  hin: (s, { k }) => {
    const oben3 = v3(0.12, -0.08, 1)
    const unten3 = v3(0.78, -0.3, -0.5)
    return bank(k, armAusRichtung(add(mul(oben3, 1 - s), mul(unten3, s)), lerp(4, 88, s), vorn))
  },
  ruhe: ({ k }) => bank(k, armSag(0, 20)),
}

function klimmzugPose(k: Koerperbau, s: number): Pose {
  const stange = 1.32 * k.hoehe
  const griff = 0.8 * k.schulterBreite
  const L = k.oberarm + k.unterarm
  const seit = griff - k.schulterBreite / 2
  const yHang = stange - Math.sqrt(Math.max(0.01, (0.99 * L) ** 2 - seit * seit))
  const ySch = lerp(yHang, stange - 0.13 * H(k), s)
  const p0 = sagittal(k, { oberschenkel: 15, schienbeinVor: 30, rumpfVor: lerp(-4, -12, s), fersenhub: 30 })
  const g = gelenke(p0, k)
  const sm = mitte(g.schultern[0], g.schultern[1])
  const p = { ...p0, wurzel: add(p0.wurzel, sub(v3(0, ySch, -0.06 * (1 - s)), sm)) }
  return haendeAn(p, k, [v3(griff, stange, 0), v3(-griff, stange, 0)], v3(1, -0.6, 0.2))
}
const klimmzug: Uebung = {
  id: 'klimmzug',
  name: 'Klimmzug (Obergriff)',
  verwandt: ['latzug'],
  bibliothek: { id: 'EX_BW_035_KLIMMZUG', muster: ['VERTICAL_PULL'] },
  ansicht: 'frontal',
  zeiten: { hin: 1.0, umkehr: 0.3, zurueck: 1.6, start: 0.6 },
  exzentrisch: 'zurueck',
  hauptgelenk: 'ellbogen',
  hin: (s, { k }) => klimmzugPose(k, s),
  ruhe: ({ k }) => steh(k, STAND),
}

const SITZ_LATZUG = 0.48
const latzug: Uebung = {
  id: 'latzug',
  name: 'Latzug zur Brust',
  verwandt: ['klimmzug'],
  bibliothek: { id: 'EX_STR_ACC_027_LATZUG_ZUR_BRUST', muster: ['VERTICAL_PULL'] },
  ansicht: 'frontal',
  zeiten: { hin: 1.0, umkehr: 0.3, zurueck: 1.6, start: 0.5 },
  exzentrisch: 'zurueck',
  hauptgelenk: 'ellbogen',
  hin: (s, { k }) => {
    const p = sitz(k, { oberschenkel: 85, schienbeinVor: 0, rumpfVor: lerp(-5, -18, s) }, SITZ_LATZUG)
    const g = gelenke(sitz(k, { oberschenkel: 85, rumpfVor: -5 }, SITZ_LATZUG), k)
    const sm = mitte(g.schultern[0], g.schultern[1])
    const L = k.oberarm + k.unterarm
    const griff = 0.85 * k.schulterBreite
    const y = lerp(sm.y + 0.93 * L, sm.y + 0.04, s)
    const z = sm.z + 0.1
    return haendeAn(p, k, [v3(griff, y, z), v3(-griff, y, z)], v3(1, -0.7, 0.1))
  },
  ruhe: ({ k }) => sitz(k, { oberschenkel: 85, schienbeinVor: 0, rumpfVor: 2, arme: armSag(30, 50) }, SITZ_LATZUG),
}

/** Ausfallschritt vorwärts und zurück, Langhantel hinten; Wurzel geführt, Beine per IK. */
function ausfall(k: Koerperbau, s: number, vorBein: 0 | 1): Pose {
  const schritt = 0.5 * k.hoehe
  const stand = steh(k, { ...STAND, arme: ARME_NACKEN })
  const yStand = stand.wurzel.y
  const yTief = k.knoechelHoehe + k.unterschenkel * 0.98 + 0.02
  const hinten = (1 - vorBein) as 0 | 1
  const xs = (i: 0 | 1) => (i === 0 ? 1 : -1) * k.hueftBreite * 0.55
  let vz: number
  let vy = k.knoechelHoehe
  let wz: number
  let wy: number
  let fersenhub: number
  if (s < 0.35) {
    const u = minRuck(s / 0.35)
    vz = schritt * u
    vy += 0.08 * Math.sin(Math.PI * u)
    wz = 0.42 * schritt * u
    wy = yStand - 0.03 * u
    fersenhub = 30 * u
  } else {
    const u = minRuck((s - 0.35) / 0.65)
    vz = schritt
    wz = 0.42 * schritt
    wy = lerp(yStand - 0.03, yTief, u)
    fersenhub = lerp(30, 50, u)
  }
  let p: Pose = { ...stand, becken: 3, wirbelsaeule: 0, wurzel: v3(0, wy, wz) }
  p = beinZiel(p, k, vorBein, v3(xs(vorBein), vy, vz), 0)
  const hy = k.knoechelHoehe + 0.6 * k.fuss * Math.sin((fersenhub * Math.PI) / 180)
  p = beinZiel(p, k, hinten, v3(xs(hinten), hy, 0), fersenhub)
  return p
}
const ausfallschritt: Uebung = {
  id: 'ausfallschritt',
  name: 'Ausfallschritt vorwärts (Langhantel, wechselseitig)',
  verwandt: ['step_up'],
  bibliothek: { id: 'EX_STR_BAR_016_AUSFALLSCHRITT_MIT_LANGHANTE', muster: ['SQUAT_KNEE_DOMINANT'] },
  ansicht: 'seitlich',
  zeiten: { hin: 1.7, umkehr: 0.2, zurueck: 1.4, start: 0.5 },
  exzentrisch: 'hin',
  wechselseitig: true,
  hauptgelenk: 'knie',
  hin: (s, { k, seite }) => ausfall(k, s, seite),
  ruhe: ({ k }) => steh(k, { ...STAND, arme: ARME_NACKEN }),
}

/** Step-up auf einen Kasten; Führungsbein = Kontextseite. Rückweg = Hinweg rückwärts (Nachziehbein zuerst hinunter). */
function stepUp(k: Koerperbau, s: number, fuehr: 0 | 1): Pose {
  const kasten = 0.42 * H(k)
  const kz = 0.5 * H(k)
  const stand = steh(k, { ...STAND, arme: ARME_HANTEL })
  const yStand = stand.wurzel.y
  const zieh = (1 - fuehr) as 0 | 1
  const xs = (i: 0 | 1) => (i === 0 ? 1 : -1) * k.hueftBreite * 0.55
  const kh = k.knoechelHoehe
  // Führungsfuß auf den Kasten (0 … 0,3)
  const u1 = minRuck(clamp(s / 0.3, 0, 1))
  const fuehrFuss = v3(xs(fuehr), lerp(kh, kasten + kh, u1) + 0.12 * Math.sin(Math.PI * u1), lerp(0, kz, u1))
  // Hochsteigen (0,3 … 0,85)
  const u2 = minRuck(clamp((s - 0.3) / 0.55, 0, 1))
  const wurzel = v3(0, lerp(yStand, yStand + kasten, u2), lerp(0, kz, u2))
  // Nachziehbein (0,6 … 0,92)
  const u3 = minRuck(clamp((s - 0.6) / 0.32, 0, 1))
  const ziehFuss = v3(xs(zieh), lerp(kh, kasten + kh, u3) + 0.1 * Math.sin(Math.PI * u3), lerp(0, kz, u3))
  let p: Pose = { ...stand, becken: 4 + 10 * Math.sin(Math.PI * u2), wurzel }
  p = beinZiel(p, k, fuehr, fuehrFuss, 0)
  p = beinZiel(p, k, zieh, ziehFuss, u3 > 0 && u3 < 1 ? 20 : 15 * u2 * (1 - u3))
  return p
}
const stepUpUebung: Uebung = {
  id: 'step_up',
  name: 'Step-up auf den Kasten (Kurzhanteln, wechselseitig)',
  verwandt: ['ausfallschritt'],
  bibliothek: { id: 'EX_STR_BAR_017_STEP_UP', muster: ['SQUAT_KNEE_DOMINANT'] },
  ansicht: 'seitlich',
  zeiten: { hin: 1.8, umkehr: 0.3, zurueck: 1.6, start: 0.4 },
  exzentrisch: 'zurueck',
  wechselseitig: true,
  hauptgelenk: 'knie',
  hin: (s, { k, seite }) => stepUp(k, s, seite),
  ruhe: ({ k }) => steh(k, { ...STAND, arme: ARME_HANTEL }),
}

/** Liegend mit Schultern an S; Becken um die Querachse geneigt (Kopf nach −z). */
function bruecke(k: Koerperbau, S: V3, becken: number, fussZ: number, haende: (p: Pose) => Paar<V3>, pol: V3): Pose {
  const r = (becken * Math.PI) / 180
  const wurzel = sub(S, v3(0, k.rumpf * Math.cos(r), k.rumpf * Math.sin(r)))
  // Kopf bleibt auf Bank bzw. Boden liegen: Nackenbeugung gleicht die Rumpfneigung unter der Waagerechten aus.
  let p: Pose = { ...lage(k, becken, wurzel), kopf: Math.max(0, -90 - becken) }
  p = fuesseAuf(p, k, fussZ, k.knoechelHoehe, 1.4)
  return haendeAn(p, k, haende(p), pol)
}
const hipThrust: Uebung = {
  id: 'hip_thrust',
  name: 'Hip Thrust (Langhantel, Schultern auf der Bank)',
  verwandt: ['glute_bridge'],
  bibliothek: { id: 'EX_STR_BAR_011_HIP_THRUST_BECKENHEBEN_MIT_L', muster: ['HINGE_HIP_EXTENSION'] },
  ansicht: 'seitlich',
  quer: true,
  zeiten: { hin: 1.0, umkehr: 0.6, zurueck: 1.3, start: 0.4 },
  exzentrisch: 'zurueck',
  hauptgelenk: 'huefte',
  hin: (s, { k }) =>
    bruecke(k, v3(0, BANK + 0.06, 0), lerp(-42, -93, s), k.rumpf + 0.95 * k.oberschenkel, (p) => {
      const g = gelenke(p, k)
      return [0, 1].map((i) => add(g.hueften[i], add(mul(g.beckenAchsen.x, (i === 0 ? 1 : -1) * 0.12 * k.hoehe), mul(g.beckenAchsen.z, 0.08)))) as Paar<V3>
    }, v3(1, 0.3, 0)),
  ruhe: (c) => hipThrust.hin(0, c),
}

/** Beckenheben am Boden: Schultern liegen, Hände flach neben dem Körper (Finger zu den Füßen). */
function brueckeBoden(k: Koerperbau, becken: number): Pose {
  const haende = (): Paar<V3> => [v3(k.schulterBreite / 2 + 0.08, 0.04, 0.45 * H(k)), v3(-k.schulterBreite / 2 - 0.08, 0.04, 0.45 * H(k))]
  return handFlach(bruecke(k, v3(0, 0.07 * H(k), 0), becken, k.rumpf + 0.42 * H(k), haende, v3(1, 0, 0)), v3(0, -0.05, 1))
}
const gluteBridge: Uebung = {
  id: 'glute_bridge',
  name: 'Glute Bridge (Beckenheben am Boden)',
  verwandt: ['hip_thrust'],
  bibliothek: { id: 'EX_BW_046_EINBEINIGE_BECKENHEBUNG', muster: ['HINGE_HIP_EXTENSION'], hinweis: 'Bibliothek führt nur die einbeinige Form; hier beidbeinig' },
  ansicht: 'seitlich',
  quer: true,
  zeiten: { hin: 1.0, umkehr: 0.6, zurueck: 1.2, start: 0.5 },
  exzentrisch: 'zurueck',
  hauptgelenk: 'huefte',
  hin: (s, { k }) => brueckeBoden(k, lerp(-92, -125, s)),
  ruhe: ({ k }) => brueckeBoden(k, -92),
}

const hampelmann: Uebung = {
  id: 'hampelmann',
  name: 'Hampelmann',
  verwandt: [],
  bibliothek: { id: null, muster: [], kamera: 'jumping_jack' },
  ansicht: 'frontal',
  zeiten: { hin: 0.4, umkehr: 0.05, zurueck: 0.4, start: 0.08 },
  exzentrisch: null,
  hauptgelenk: 'schulter',
  hin: (s, { k }) => {
    const sprung = 0.05 * Math.sin(Math.PI * s)
    const p = sagittal(k, { schienbeinVor: 6 * (1 - Math.sin(Math.PI * s)), oberschenkel: 4 * (1 - Math.sin(Math.PI * s)), rumpfVor: 2, abd: lerp(2, 14, s), fersenhub: 25 * Math.sin(Math.PI * s), arme: armFront(lerp(8, 172, s), 10, oben, 8) })
    return aufstellen(p, k, 'beide', v3(0, 0, 0), sprung)
  },
  ruhe: ({ k }) => steh(k, STAND),
}

const seitheben: Uebung = {
  id: 'seitheben',
  name: 'Seitheben (Kurzhanteln)',
  verwandt: [],
  bibliothek: { id: 'EX_STR_ACC_032_SEITHEBEN_MIT_KURZHANTELN', muster: ['ACCESSORY_ISOLATION'] },
  ansicht: 'frontal',
  zeiten: { hin: 1.0, umkehr: 0.3, zurueck: 1.5, start: 0.4 },
  exzentrisch: 'zurueck',
  hauptgelenk: 'schulter',
  hin: (s, { k }) => steh(k, { ...STAND, rumpfVor: 4, arme: armFront(lerp(12, 88, s), 15, vorn, lerp(15, 25, s)) }),
  ruhe: ({ k }) => steh(k, { ...STAND, arme: ARME_HANTEL }),
}

/**
 * Strecksprung ohne Gegenbewegung (Squat Jump): Hände in der Hüfte, Halten in
 * der Hocke, Absprung, Flug, Landung. Flughöhe aus der Flugzeit
 * h = g·t²/8 (Wurfparabel; vgl. Bosco et al. 1983).
 */
const G = 9.81
function sprung(k: Koerperbau, r: number, dauerZurueck: number): Pose {
  const ab = 0.22
  const flugEnde = 0.5
  const tFlug = (flugEnde - ab) * dauerZurueck
  const h = (G * tFlug * tFlug) / 8
  const hocke: Sagittal = { schienbeinVor: 26, oberschenkel: 70, rumpfVor: 32, abd: 6 }
  const gestreckt: Sagittal = { schienbeinVor: -2, oberschenkel: -2, rumpfVor: 0, abd: 6, fersenhub: 35 }
  const landung: Sagittal = { schienbeinVor: 18, oberschenkel: 35, rumpfVor: 15, abd: 6 }
  const stand: Sagittal = { schienbeinVor: 2, oberschenkel: 0, rumpfVor: 2, abd: 6 }
  let sag: Sagittal
  let hoehe = 0
  if (r < ab) sag = mischeSag(hocke, gestreckt, minRuck(r / ab))
  else if (r < flugEnde) {
    const u = (r - ab) / (flugEnde - ab)
    sag = mischeSag(gestreckt, { ...gestreckt, fersenhub: 20 }, u)
    hoehe = 4 * h * u * (1 - u)
  } else if (r < 0.7) sag = mischeSag({ ...gestreckt, fersenhub: 20 }, landung, minRuck((r - flugEnde) / 0.2))
  else sag = mischeSag(landung, stand, minRuck((r - 0.7) / 0.3))
  return haendeHuefte(aufstellen(sagittal(k, sag), k, 'beide', v3(0, 0, 0), hoehe), k)
}
const strecksprung: Uebung = {
  id: 'strecksprung',
  name: 'Strecksprung aus der Hocke (Squat Jump)',
  verwandt: ['kniebeuge', 'frontkniebeuge'],
  bibliothek: { id: 'EX_PLYO_067_ZWEIBEINIGER_SPRUNG_AUF_TIEF', muster: ['SQUAT_KNEE_DOMINANT', 'JUMP_PLYOMETRIC'] },
  ansicht: 'seitlich',
  zeiten: { hin: 0.9, umkehr: 1.6, zurueck: 1.6, start: 1.0 },
  exzentrisch: 'hin',
  profil: 'linear',
  hauptgelenk: 'knie',
  hin: (s, { k }) => haendeHuefte(steh(k, mischeSag({ schienbeinVor: 2, oberschenkel: 0, rumpfVor: 2, abd: 6 }, { schienbeinVor: 26, oberschenkel: 70, rumpfVor: 32, abd: 6 }, minRuck(s))), k),
  zurueck: (r, { k, dauer }) => sprung(k, r, dauer.zurueck),
  ruhe: ({ k }) => steh(k, STAND),
}

/** Liegestütz: Körper als Brett um die Zehen gedreht, Hände fest am Boden. */
function liegestuetzPose(k: Koerperbau, s: number): Pose {
  const brett = (beta: number): Pose => {
    const p = lage(k, 90 - beta, v3(0, 1, 0))
    const g = gelenke(p, k)
    const zehen = mitte(g.zehen[0], g.zehen[1])
    return { ...p, wurzel: add(p.wurzel, sub(v3(0, 0, 0), zehen)) }
  }
  const schulterY = (beta: number) => {
    const g = gelenke(brett(beta), k)
    return mitte(g.schultern[0], g.schultern[1]).y
  }
  const suche = (y: number) => {
    let a = 2
    let b = 60
    for (let i = 0; i < 30; i++) {
      const m = (a + b) / 2
      if (schulterY(m) < y) a = m
      else b = m
    }
    return (a + b) / 2
  }
  const L = k.oberarm + k.unterarm
  const hx = k.schulterBreite / 2 + 0.1 * H(k)
  const seit = hx - k.schulterBreite / 2
  // Oben: Arme fast gestreckt; unten: Oberarm etwa waagerecht, Unterarm senkrecht (Schulter ≈ Unterarmlänge über der Hand).
  const bOben = suche(0.03 + Math.sqrt(Math.max(0.01, (0.995 * L) ** 2 - seit * seit)))
  const bUnten = suche(0.03 + k.unterarm + 0.02)
  const gOben = gelenke(brett(bOben), k)
  const p = brett(lerp(bOben, bUnten, s))
  const hz = mitte(gOben.schultern[0], gOben.schultern[1]).z
  // Hände flach am Boden, Finger nach vorn.
  return handFlach(haendeAn(p, k, [v3(hx, 0.03, hz), v3(-hx, 0.03, hz)], v3(0.6, -1, 0)), v3(0, -0.04, 1))
}
const liegestuetz: Uebung = {
  id: 'liegestuetz',
  name: 'Liegestütz',
  verwandt: ['bankdruecken'],
  bibliothek: { id: 'EX_BW_034_LIEGESTUTZ', muster: ['HORIZONTAL_PUSH'] },
  ansicht: 'seitlich',
  quer: true,
  zeiten: { hin: 1.1, umkehr: 0.2, zurueck: 0.9, start: 0.4 },
  exzentrisch: 'hin',
  hauptgelenk: 'ellbogen',
  hin: (s, { k }) => liegestuetzPose(k, s),
  ruhe: ({ k }) => liegestuetzPose(k, 0),
}

const KB_UNTEN: Sagittal = { schienbeinVor: 14, oberschenkel: 22, rumpfVor: 62, abd: 10, kopf: -15, arme: armSag(34, 5, vorn, 0) }
const KB_STAND: Sagittal = { schienbeinVor: 3, oberschenkel: 0, rumpfVor: 0, abd: 10, arme: armSag(10, 5, vorn, 0) }
const KB_SCHUB: Sagittal = { schienbeinVor: 3, oberschenkel: -2, rumpfVor: -4, abd: 10, arme: armSag(60, 4, vorn, 0) }
const KB_OBEN_SWING: Sagittal = { schienbeinVor: 3, oberschenkel: 0, rumpfVor: -3, abd: 10, arme: armSag(94, 4, vorn, 0) }
const kettlebellSwing: Uebung = {
  id: 'kettlebell_swing',
  name: 'Kettlebell Swing (beidhändig, bis Brusthöhe)',
  verwandt: ['kreuzheben', 'rumaenisches_kreuzheben'],
  bibliothek: { id: 'EX_KB_078_KETTLEBELL_SWING', muster: ['HINGE_HIP_EXTENSION'] },
  ansicht: 'seitlich',
  zeiten: { hin: 0.55, umkehr: 0.05, zurueck: 1.0, start: 0 },
  exzentrisch: 'hin',
  profil: 'linear',
  hauptgelenk: 'huefte',
  hin: (s, { k }) => steh(k, mischeSag(KB_STAND, KB_UNTEN, minRuck(s))),
  zurueck: (r, { k }) =>
    steh(k, sagStuetz(r, [
      { s: 0, v: KB_UNTEN },
      { s: 0.4, v: KB_SCHUB },
      { s: 0.6, v: KB_OBEN_SWING },
      { s: 1, v: KB_STAND },
    ])),
  ruhe: ({ k }) => steh(k, KB_STAND),
}

/** Barrenstütz: Hände fest auf Holmen, Schultern sinken bis Oberarm etwa waagerecht. */
function dipPose(k: Koerperbau, s: number): Pose {
  const holm = 1.15 * H(k)
  const L = k.oberarm + k.unterarm
  const ySch = lerp(holm + 0.99 * L, holm + k.unterarm + 0.12 * k.oberarm, s)
  const p0 = sagittal(k, { oberschenkel: 10, schienbeinVor: -60, rumpfVor: lerp(5, 24, s), fersenhub: 20 })
  const g = gelenke(p0, k)
  const sm = mitte(g.schultern[0], g.schultern[1])
  const p = { ...p0, wurzel: add(p0.wurzel, sub(v3(0, ySch, 0.02 + 0.06 * s), sm)) }
  const hx = k.schulterBreite / 2 + 0.04
  return haendeAn(p, k, [v3(hx, holm, 0), v3(-hx, holm, 0)], v3(0.2, 0, -1))
}
const dips: Uebung = {
  id: 'dips',
  name: 'Dips am Barren',
  verwandt: [],
  bibliothek: { id: 'EX_BW_037_DIPS', muster: ['VERTICAL_PUSH'] },
  ansicht: 'seitlich',
  zeiten: { hin: 1.2, umkehr: 0.2, zurueck: 0.9, start: 0.5 },
  exzentrisch: 'hin',
  hauptgelenk: 'ellbogen',
  hin: (s, { k }) => dipPose(k, s),
  ruhe: ({ k }) => steh(k, STAND),
}

const ARME_KREUZ = armAusRichtung(v3(0.25, -0.45, 0.85), 135, v3(-1, 0.6, 0))
/** Hände am Hinterkopf: Finger zur Kopfmitte hin (nicht in Verlängerung des Unterarms). */
const ARME_KOPF = { ...armAusRichtung(v3(0.85, 0.5, 0.1), 140, v3(-0.8, 0.4, -0.3)), hand: v3(-0.6, 0.8, -0.1) }
function rueckenlage(k: Koerperbau, rumpfWelt: number, ws: number, arme: ReturnType<typeof armSag>): Pose {
  let p = lage(k, rumpfWelt - ws, v3(0, 0.09 * H(k), 0), ws)
  p = fuesseAuf(p, k, 0.36 * H(k), k.knoechelHoehe, 1.2)
  return { ...p, arme: [arme, arme] }
}
const situp: Uebung = {
  id: 'situp',
  name: 'Sit-up (Arme vor der Brust gekreuzt)',
  verwandt: ['crunch'],
  bibliothek: { id: null, muster: [], kamera: 'sit_up' },
  ansicht: 'seitlich',
  quer: true,
  zeiten: { hin: 1.0, umkehr: 0.2, zurueck: 1.3, start: 0.4 },
  exzentrisch: 'zurueck',
  hauptgelenk: 'huefte',
  hin: (s, { k }) => rueckenlage(k, lerp(-90, -12, s), 25 * Math.min(1, s / 0.3) * (1 - 0.4 * s), ARME_KREUZ),
  ruhe: ({ k }) => rueckenlage(k, -90, 0, ARME_KREUZ),
}

const crunch: Uebung = {
  id: 'crunch',
  name: 'Crunch (Hände am Kopf)',
  verwandt: ['situp'],
  bibliothek: { id: null, muster: [], kamera: 'crunch' },
  ansicht: 'seitlich',
  quer: true,
  zeiten: { hin: 0.8, umkehr: 0.3, zurueck: 1.0, start: 0.3 },
  exzentrisch: 'zurueck',
  hauptgelenk: 'rumpf',
  hin: (s, { k }) => rueckenlage(k, -90 + 32 * s, 32 * s, ARME_KOPF),
  ruhe: ({ k }) => rueckenlage(k, -90, 0, ARME_KOPF),
}

const thruster: Uebung = {
  id: 'thruster',
  name: 'Thruster (Frontkniebeuge mit Drücken)',
  verwandt: ['frontkniebeuge', 'kniebeuge', 'schulterdruecken'],
  bibliothek: { id: 'EX_OLY_076_FRONT_SQUAT_THRUSTER', muster: ['SQUAT_KNEE_DOMINANT', 'VERTICAL_PUSH'] },
  ansicht: 'seitlich',
  zeiten: { hin: 1.2, umkehr: 0.1, zurueck: 1.8, start: 0.4 },
  exzentrisch: 'hin',
  hauptgelenk: 'knie',
  hin: (s, { k }) => kniebeuge(k, s, ARME_FRONT, (p) => stangeVorn(p, k)),
  zurueck: (r, { k }) => {
    const auf = clamp(r / 0.55, 0, 1)
    const beine = kniebeuge(k, 1 - auf, ARME_FRONT, (p) => stangeVorn(p, k))
    const arm = stuetz(r, [
      { s: 0, v: ARME_FRONT },
      { s: 0.35, v: ARME_FRONT },
      { s: 0.8, v: armSag(172, 3, oben, 10) },
      { s: 1, v: ARME_FRONT },
    ], (a, b, t) => (mischeSag({ arme: a }, { arme: b }, t).arme as Paar<ReturnType<typeof armSag>>)[0])
    return { ...beine, arme: [arm, arm] }
  },
  ruhe: ({ k }) => steh(k, { ...STAND, arme: ARME_FRONT }),
}

export const UEBUNGEN: readonly Uebung[] = [
  bizepscurl,
  kabelrudern,
  rudernVorgebeugt,
  butterfly,
  cleanJerk,
  kbCleanPress,
  brustwurf,
  kniebeugeHinten,
  frontkniebeuge,
  kreuzheben,
  rdl,
  schulterdruecken,
  bankdruecken,
  klimmzug,
  latzug,
  ausfallschritt,
  stepUpUebung,
  hipThrust,
  gluteBridge,
  hampelmann,
  seitheben,
  strecksprung,
  liegestuetz,
  kettlebellSwing,
  dips,
  situp,
  crunch,
  thruster,
]

export const UEBUNG_BY_ID = new Map(UEBUNGEN.map((u) => [u.id, u]))
