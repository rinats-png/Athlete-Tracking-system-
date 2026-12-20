/**
 * Kinematisches Körpermodell für die synthetische Bewegungsbibliothek (R12.3).
 *
 * UNABHÄNGIG VOM ZÄHLER: Das Modell beschreibt Segmente und Gelenke eines
 * Menschen (Längen, Massenanteile, Gelenkfreiheitsgrade). Es kennt weder die
 * Zählregeln (`src/data/cameraExercises.ts`) noch den Zähler
 * (`src/domain/repCounter.ts`). Ausgabe sind die 33 Körperpunkte in der
 * Reihenfolge der MediaPipe-Pose-Erkennung — als 3D-Weltpunkte; die
 * Projektion ins Bild macht `kamera.ts`.
 *
 * SEGMENTLÄNGEN als Anteil der Körperhöhe H nach Drillis & Contini (1966),
 * wiedergegeben in Winter, D. A. (2009): Biomechanics and Motor Control of
 * Human Movement, 4. Aufl., Abb. 4.1: Oberarm 0,186 H, Unterarm 0,146 H,
 * Hand 0,108 H, Oberschenkel 0,245 H, Unterschenkel 0,246 H, Fußlänge
 * 0,152 H, Knöchelhöhe 0,039 H, Schulterhöhe 0,818 H, Hüfthöhe 0,530 H,
 * Schulterbreite 0,259 H, Hüftbreite 0,191 H.
 * MASSENANTEILE nach Dempster (1955), ebenda Tab. 4.1: Hand 0,006, Unterarm
 * 0,016, Oberarm 0,028, Fuß 0,0145, Unterschenkel 0,0465, Oberschenkel 0,100,
 * Rumpf 0,497, Kopf und Hals 0,081 (Summe 1).
 *
 * Diese Zahlen sind ERZEUGUNGSPARAMETER der künstlichen Daten, keine Normen
 * über Menschen; die Körperbauten unten sind bewusst gestreckte Varianten,
 * um die Abhängigkeit der Erkennung von Proportionen zu prüfen, keine
 * Bevölkerungsverteilung.
 *
 * Abweichung vom Anteil «Hüftbreite»: MediaPipe setzt die Hüftpunkte
 * ungefähr auf die Hüftgelenke, nicht auf die Trochanter. Der Generator
 * nimmt dafür 0,6 × Hüftbreite (Annahme, an realen Aufnahmen zu prüfen).
 *
 * Gelenkwinkel nach der ISB-Empfehlung für die Schulter (Wu et al. 2005,
 * J Biomech 38: 981–992) vereinfacht: Elevationsebene (0° = seitlich in der
 * Frontalebene, 90° = vorn in der Sagittalebene) und Elevation (0° = Arm
 * hängt, 180° = über Kopf). Ellbogen, Knie: Beugung 0° = gestreckt.
 */
import { add, apply, cross, dot, joint3, len, mmul, mul, norm, rotAxis, rotX, rotY, rotZ, sub, v3, type M3, type V3 } from './mathe'

export interface Koerperbau {
  id: string
  name: string
  /** Körperhöhe in m. */
  hoehe: number
  oberarm: number
  unterarm: number
  hand: number
  oberschenkel: number
  unterschenkel: number
  fuss: number
  knoechelHoehe: number
  /** Hüftgelenkmitte → Schultermitte (Rumpflänge). */
  rumpf: number
  /** Schultermitte → Kopfmitte. */
  hals: number
  schulterBreite: number
  hueftBreite: number
}

const ANTEIL = {
  oberarm: 0.186,
  unterarm: 0.146,
  hand: 0.108,
  oberschenkel: 0.245,
  unterschenkel: 0.246,
  fuss: 0.152,
  knoechel: 0.039,
  schulter: 0.818,
  huefte: 0.53,
  schulterBreite: 0.259,
  hueftBreite: 0.191,
} as const

/** Massenanteile (Dempster 1955, nach Winter 2009 Tab. 4.1). */
export const MASSE = { hand: 0.006, unterarm: 0.016, oberarm: 0.028, fuss: 0.0145, unterschenkel: 0.0465, oberschenkel: 0.1, rumpf: 0.497, kopf: 0.081 } as const

interface Streckung {
  beine?: number
  rumpf?: number
  arme?: number
  breite?: number
}

function bau(id: string, name: string, hoehe: number, f: Streckung = {}): Koerperbau {
  const b = f.beine ?? 1
  const r = f.rumpf ?? 1
  const a = f.arme ?? 1
  const w = f.breite ?? 1
  const H = hoehe
  return {
    id,
    name,
    hoehe: H,
    oberarm: ANTEIL.oberarm * H * a,
    unterarm: ANTEIL.unterarm * H * a,
    hand: ANTEIL.hand * H * a,
    oberschenkel: ANTEIL.oberschenkel * H * b,
    unterschenkel: ANTEIL.unterschenkel * H * b,
    fuss: ANTEIL.fuss * H,
    knoechelHoehe: ANTEIL.knoechel * H,
    rumpf: (ANTEIL.schulter - ANTEIL.huefte) * H * r,
    hals: 0.1 * H,
    schulterBreite: ANTEIL.schulterBreite * H * w,
    hueftBreite: ANTEIL.hueftBreite * H * 0.6 * w,
  }
}

/** Körperbauten des Generators (Varianten, keine Bevölkerungsdaten). */
export const KOERPERBAUTEN: readonly Koerperbau[] = [
  bau('mittel', 'mittel (Proportionen nach Drillis & Contini), 1,75 m', 1.75),
  bau('langbeinig', 'langbeinig, kurzer Rumpf, 1,82 m', 1.82, { beine: 1.07, rumpf: 0.92 }),
  bau('langer_rumpf', 'langer Rumpf, kurze Beine und Arme, 1,68 m', 1.68, { beine: 0.94, rumpf: 1.08, arme: 0.95 }),
  bau('gross_langarmig', 'groß, lange Arme, 1,95 m', 1.95, { arme: 1.08 }),
  bau('klein_breit', 'klein und breit, 1,58 m', 1.58, { breite: 1.12, beine: 0.97 }),
]
export const KOERPER_BY_ID = new Map(KOERPERBAUTEN.map((k) => [k.id, k]))

/** Ein Arm im Rumpfsystem. */
export interface Arm {
  /** Elevationsebene in Grad: 0 = seitlich, 90 = vorn, > 90 = vor dem Körper zur Mitte, < 0 = hinter der Frontalebene. */
  ebene: number
  /** Elevation in Grad: 0 = hängt, 90 = waagerecht, 180 = über Kopf. */
  elevation: number
  /** Ellbogenbeugung in Grad (0 = gestreckt). */
  ellbogen: number
  /** Richtung, in die sich der Unterarm beugt (Rumpfsystem; x = nach außen, y = oben, z = vorn). */
  beuge: V3
  /**
   * Richtung Handgelenk → Fingergrundgelenke (Rumpfsystem wie `beuge`), z. B.
   * Hand flach am Boden. Fehlt: in Verlängerung des Unterarms (Handgelenk gerade).
   */
  hand?: V3
}

export interface Bein {
  /** Hüftbeugung gegen das Becken (Grad, vorn positiv). */
  hueftBeugung: number
  /** Abspreizen (Grad, nach außen positiv). */
  hueftAbd: number
  /** Kniebeugung (Grad, 0 = gestreckt). */
  knie: number
  /** Dorsalextension im oberen Sprunggelenk (Grad; 0 = Fuß rechtwinklig zum Unterschenkel). */
  sprung: number
}

/**
 * Vollständige Haltung. Becken = Wurzel; Rumpf = Becken + Wirbelsäulenbeugung.
 * Seite 0 = links, 1 = rechts (wie MediaPipe: aus Sicht der Person).
 */
export interface Pose {
  /** Mitte der Hüftgelenke in Weltkoordinaten (m). */
  wurzel: V3
  /** Gierwinkel (Grad) um die Senkrechte; 0 = Blick nach +z. */
  gier: number
  /** Neigung des Beckens um die Querachse (Grad): +90 = Bauchlage (Kopf nach vorn), −90 = Rückenlage. */
  becken: number
  /** Seitneigung des Beckens (Grad, links hoch positiv). */
  beckenSeit: number
  /** Beugung des Rumpfs gegen das Becken (Grad, vorn positiv). */
  wirbelsaeule: number
  /** Drehung der Schultern gegen das Becken (Grad, links nach vorn positiv). */
  rumpfDreh: number
  /** Kopfneigung gegen den Rumpf (Grad, vorn positiv). */
  kopf: number
  beine: [Bein, Bein]
  arme: [Arm, Arm]
}

export const SEITE_X = [1, -1] as const

export const BEIN_GERADE: Bein = { hueftBeugung: 0, hueftAbd: 0, knie: 0, sprung: 0 }
export const ARM_HAENGT: Arm = { ebene: 90, elevation: 4, ellbogen: 8, beuge: v3(0, 0, 1) }

export function grundstellung(k: Koerperbau): Pose {
  return {
    wurzel: v3(0, k.knoechelHoehe + k.unterschenkel + k.oberschenkel, 0),
    gier: 0,
    becken: 0,
    beckenSeit: 0,
    wirbelsaeule: 0,
    rumpfDreh: 0,
    kopf: 0,
    beine: [{ ...BEIN_GERADE }, { ...BEIN_GERADE }],
    arme: [{ ...ARM_HAENGT }, { ...ARM_HAENGT }],
  }
}

/** Benannte 3D-Punkte (Welt) — Gelenke plus Hilfspunkte für Kopf, Hände, Füße. */
export interface Gelenke {
  becken: V3
  hueften: [V3, V3]
  knie: [V3, V3]
  knoechel: [V3, V3]
  fersen: [V3, V3]
  zehen: [V3, V3]
  schultern: [V3, V3]
  ellbogen: [V3, V3]
  handgelenke: [V3, V3]
  kleinfinger: [V3, V3]
  zeigefinger: [V3, V3]
  daumen: [V3, V3]
  kopf: V3
  nase: V3
  augen: [V3, V3]
  augenInnen: [V3, V3]
  augenAussen: [V3, V3]
  ohren: [V3, V3]
  mund: [V3, V3]
  /** Achsen des Rumpfs (Welt): x nach links, y nach oben (Becken → Schultern), z Brust vorn. */
  rumpfAchsen: { x: V3; y: V3; z: V3 }
  beckenAchsen: { x: V3; y: V3; z: V3 }
}

const achsen = (m: M3) => ({ x: apply(m, v3(1, 0, 0)), y: apply(m, v3(0, 1, 0)), z: apply(m, v3(0, 0, 1)) })

/** Oberarmrichtung im Rumpfsystem aus Elevationsebene und Elevation (Seite s: +1 links, −1 rechts). */
export function oberarmRichtung(arm: Arm, s: number): V3 {
  const th = (arm.elevation * Math.PI) / 180
  const ph = (arm.ebene * Math.PI) / 180
  return v3(s * Math.sin(th) * Math.cos(ph), -Math.cos(th), Math.sin(th) * Math.sin(ph))
}

/** Unterarmrichtung im Rumpfsystem: Oberarm um die Ellbogenbeugung zur Beugerichtung gedreht. */
export function unterarmRichtung(arm: Arm, s: number): V3 {
  const u = oberarmRichtung(arm, s)
  const b = v3(arm.beuge.x * s, arm.beuge.y, arm.beuge.z)
  let w = sub(b, mul(u, dot(b, u)))
  if (len(w) < 1e-6) {
    // Beugerichtung parallel zum Oberarm: nach vorn bzw. oben ausweichen.
    const alt = Math.abs(u.z) < 0.9 ? v3(0, 0, 1) : v3(0, 1, 0)
    w = sub(alt, mul(u, dot(alt, u)))
  }
  w = norm(w)
  const e = (arm.ellbogen * Math.PI) / 180
  return norm(add(mul(u, Math.cos(e)), mul(w, Math.sin(e))))
}

/** Beckenrotation (Welt ← Becken). */
export const beckenMatrix = (p: Pose): M3 => mmul(rotY(p.gier), mmul(rotX(p.becken), rotZ(p.beckenSeit)))
/** Rumpfrotation (Welt ← Rumpf). */
export const rumpfMatrix = (p: Pose): M3 => mmul(beckenMatrix(p), mmul(rotX(p.wirbelsaeule), rotY(p.rumpfDreh)))

/** Oberschenkelrichtung im Beckensystem. */
export function oberschenkelRichtung(b: Bein, s: number): V3 {
  // Beugung: «unten» nach vorn drehen (−x-Drehung), dann um die Längsachse nach außen abspreizen.
  const beug = apply(rotX(-b.hueftBeugung), v3(0, -1, 0))
  return apply(rotAxis(v3(0, 0, 1), s * b.hueftAbd), beug)
}

/** Vorwärtskinematik: Pose → benannte Weltpunkte. */
export function gelenke(p: Pose, k: Koerperbau): Gelenke {
  const B = beckenMatrix(p)
  const R = rumpfMatrix(p)
  const ba = achsen(B)
  const ra = achsen(R)
  const hueften: V3[] = []
  const knie: V3[] = []
  const knoechel: V3[] = []
  const fersen: V3[] = []
  const zehen: V3[] = []
  for (const i of [0, 1] as const) {
    const s = SEITE_X[i]
    const bein = p.beine[i]
    const H = add(p.wurzel, apply(B, v3((s * k.hueftBreite) / 2, 0, 0)))
    const dT = oberschenkelRichtung(bein, s)
    // Knieachse: Querachse, mit dem Abspreizen mitgedreht.
    const achse = apply(rotAxis(v3(0, 0, 1), s * bein.hueftAbd), v3(1, 0, 0))
    const dS = apply(rotAxis(achse, bein.knie), dT)
    const dF = apply(rotAxis(achse, -(90 + bein.sprung)), dS)
    const K = add(H, apply(B, mul(dT, k.oberschenkel)))
    const A = add(K, apply(B, mul(dS, k.unterschenkel)))
    const fussVor = apply(B, dF)
    const sohle = apply(B, mul(dS, k.knoechelHoehe))
    const F = add(add(A, sohle), mul(fussVor, -0.22 * k.fuss))
    const Z = add(add(A, mul(sohle, 0.6)), mul(fussVor, 0.72 * k.fuss))
    hueften.push(H)
    knie.push(K)
    knoechel.push(A)
    fersen.push(F)
    zehen.push(Z)
  }
  const schulterMitte = add(p.wurzel, mul(ra.y, k.rumpf))
  const schultern: V3[] = []
  const ellbogen: V3[] = []
  const handgelenke: V3[] = []
  const kleinfinger: V3[] = []
  const zeigefinger: V3[] = []
  const daumen: V3[] = []
  for (const i of [0, 1] as const) {
    const s = SEITE_X[i]
    const arm = p.arme[i]
    const S = add(schulterMitte, mul(ra.x, (s * k.schulterBreite) / 2))
    const dU = apply(R, oberarmRichtung(arm, s))
    const dV = apply(R, unterarmRichtung(arm, s))
    const E = add(S, mul(dU, k.oberarm))
    const W = add(E, mul(dV, k.unterarm))
    const dH = arm.hand ? norm(apply(R, v3(arm.hand.x * s, arm.hand.y, arm.hand.z))) : dV
    // Handfläche: quer zum Unterarm, auf der Seite der Beugung (Daumen zur Körpermitte vorn);
    // bei abgewinkelter (aufgelegter) Hand waagerecht quer zur Fingerrichtung, Daumen zur Mitte.
    let quer = arm.hand ? cross(dH, v3(0, 1, 0)) : cross(dV, dU)
    if (len(quer) < 1e-6) quer = cross(dV, dU)
    if (len(quer) < 1e-6) quer = cross(dV, ra.z)
    quer = norm(quer)
    // Handbreite ~0,05 H (Annahme): Fingergrundgelenke ±0,022 H neben der Mitte.
    const handVor = mul(dH, 0.75 * k.hand)
    kleinfinger.push(add(add(W, handVor), mul(quer, -0.022 * s * k.hoehe)))
    zeigefinger.push(add(add(W, handVor), mul(quer, 0.022 * s * k.hoehe)))
    daumen.push(add(add(W, mul(dH, 0.35 * k.hand)), mul(quer, 0.03 * s * k.hoehe)))
    schultern.push(S)
    ellbogen.push(E)
    handgelenke.push(W)
  }
  // Kopf: auf der Rumpfachse über der Schultermitte, um die Querachse geneigt.
  const K = mmul(R, rotX(p.kopf))
  const ka = achsen(K)
  const kopf = add(schulterMitte, mul(ka.y, k.hals))
  const h = k.hoehe
  const auf = (lat: number, hoch: number, vor: number) => add(kopf, add(mul(ka.x, lat * h), add(mul(ka.y, hoch * h), mul(ka.z, vor * h))))
  const paar = (lat: number, hoch: number, vor: number): [V3, V3] => [auf(lat, hoch, vor), auf(-lat, hoch, vor)]
  return {
    becken: p.wurzel,
    hueften: hueften as [V3, V3],
    knie: knie as [V3, V3],
    knoechel: knoechel as [V3, V3],
    fersen: fersen as [V3, V3],
    zehen: zehen as [V3, V3],
    schultern: schultern as [V3, V3],
    ellbogen: ellbogen as [V3, V3],
    handgelenke: handgelenke as [V3, V3],
    kleinfinger: kleinfinger as [V3, V3],
    zeigefinger: zeigefinger as [V3, V3],
    daumen: daumen as [V3, V3],
    kopf,
    nase: auf(0, -0.005, 0.06),
    augen: paar(0.032, 0.022, 0.05),
    augenInnen: paar(0.018, 0.022, 0.054),
    augenAussen: paar(0.045, 0.022, 0.044),
    ohren: paar(0.07, 0.012, 0.0),
    mund: paar(0.022, -0.03, 0.052),
    rumpfAchsen: ra,
    beckenAchsen: ba,
  }
}

/** Die 33 Punkte in MediaPipe-Reihenfolge (0 Nase … 32 rechte Fußspitze). */
export function mediapipe33(g: Gelenke): V3[] {
  const L = 0
  const Rr = 1
  return [
    g.nase,
    g.augenInnen[L], g.augen[L], g.augenAussen[L],
    g.augenInnen[Rr], g.augen[Rr], g.augenAussen[Rr],
    g.ohren[L], g.ohren[Rr],
    g.mund[L], g.mund[Rr],
    g.schultern[L], g.schultern[Rr],
    g.ellbogen[L], g.ellbogen[Rr],
    g.handgelenke[L], g.handgelenke[Rr],
    g.kleinfinger[L], g.kleinfinger[Rr],
    g.zeigefinger[L], g.zeigefinger[Rr],
    g.daumen[L], g.daumen[Rr],
    g.hueften[L], g.hueften[Rr],
    g.knie[L], g.knie[Rr],
    g.knoechel[L], g.knoechel[Rr],
    g.fersen[L], g.fersen[Rr],
    g.zehen[L], g.zehen[Rr],
  ]
}

/** MediaPipe-Indizes der Körperpunkte (Prüfung und Verdeckung). */
export const MP = {
  nase: 0,
  schulter: [11, 12],
  ellbogen: [13, 14],
  handgelenk: [15, 16],
  kleinfinger: [17, 18],
  zeigefinger: [19, 20],
  daumen: [21, 22],
  huefte: [23, 24],
  knie: [25, 26],
  knoechel: [27, 28],
  ferse: [29, 30],
  zehe: [31, 32],
} as const

/** Seite (0 links, 1 rechts) eines MediaPipe-Index; null = Mitte (Nase). */
export function seiteVon(index: number): 0 | 1 | null {
  if (index === 0) return null
  if (index <= 10) return index <= 3 || index === 7 || index === 9 ? 0 : 1
  return index % 2 === 1 ? 0 : 1
}

/** Die tatsächlichen (3D-)Gelenkwinkel — die Wahrheit für den Validierungsrahmen. */
export interface WahreWinkel {
  /** Kniewinkel Hüfte–Knie–Knöchel (180 = gestreckt), je Seite. */
  knie: [number, number]
  /** Hüftwinkel Schulter–Hüfte–Knie. */
  huefte: [number, number]
  /** Ellbogenwinkel Schulter–Ellbogen–Handgelenk. */
  ellbogen: [number, number]
  /** Schulterwinkel Hüfte–Schulter–Ellbogen. */
  schulter: [number, number]
  /** Neigung Becken → Schultermitte gegen die Waagerechte (90 = senkrecht). */
  rumpf: number
}

export function wahreWinkel(g: Gelenke): WahreWinkel {
  const both = (f: (i: 0 | 1) => number): [number, number] => [f(0), f(1)]
  const sm = mul(add(g.schultern[0], g.schultern[1]), 0.5)
  const hm = mul(add(g.hueften[0], g.hueften[1]), 0.5)
  const d = sub(sm, hm)
  const horiz = Math.hypot(d.x, d.z)
  return {
    knie: both((i) => joint3(g.hueften[i], g.knie[i], g.knoechel[i])),
    huefte: both((i) => joint3(g.schultern[i], g.hueften[i], g.knie[i])),
    ellbogen: both((i) => joint3(g.schultern[i], g.ellbogen[i], g.handgelenke[i])),
    schulter: both((i) => joint3(g.hueften[i], g.schultern[i], g.ellbogen[i])),
    rumpf: (Math.atan2(d.y, horiz) * 180) / Math.PI,
  }
}

/** Körperschwerpunkt (Welt) aus Segmentmitten und Massenanteilen; `last` = Zusatzmasse (Anteil der Körpermasse) an einem Punkt. */
export function schwerpunkt(g: Gelenke, last?: { punkt: V3; anteil: number }): V3 {
  let sum = v3(0, 0, 0)
  let m = 0
  const seg = (a: V3, b: V3, anteil: number, f = 0.5) => {
    sum = add(sum, mul(add(a, mul(sub(b, a), f)), anteil))
    m += anteil
  }
  for (const i of [0, 1] as const) {
    seg(g.schultern[i], g.ellbogen[i], MASSE.oberarm, 0.436)
    seg(g.ellbogen[i], g.handgelenke[i], MASSE.unterarm, 0.43)
    seg(g.handgelenke[i], g.zeigefinger[i], MASSE.hand, 0.506)
    seg(g.hueften[i], g.knie[i], MASSE.oberschenkel, 0.433)
    seg(g.knie[i], g.knoechel[i], MASSE.unterschenkel, 0.433)
    seg(g.fersen[i], g.zehen[i], MASSE.fuss, 0.5)
  }
  const sm = mul(add(g.schultern[0], g.schultern[1]), 0.5)
  seg(g.becken, sm, MASSE.rumpf, 0.5)
  seg(g.kopf, g.kopf, MASSE.kopf, 0)
  if (last) {
    sum = add(sum, mul(last.punkt, last.anteil))
    m += last.anteil
  }
  return mul(sum, 1 / m)
}
