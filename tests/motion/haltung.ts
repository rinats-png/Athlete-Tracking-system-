/**
 * Haltungen aus Bewegungsbeschreibungen bauen (R12.3).
 *
 * Hilfen für die Übungsbibliothek: Segmentwinkel in der Sagittalebene der
 * Welt in Gelenkwinkel umrechnen, die Person auf den Boden stellen
 * (Füße bleiben stehen), Beine und Arme per inverser Kinematik an feste
 * Punkte führen (Hände an der Stange, Füße auf dem Kasten) und den
 * Rumpf so neigen, dass der Körperschwerpunkt über dem Mittelfuß liegt.
 *
 * Konvention Sagittalebene (Welt, Blick nach +z): Winkel eines Segments
 * gegen die Senkrechte, nach vorn positiv.
 * - `oberschenkel`: Richtung Hüfte → Knie gegen «senkrecht nach unten»
 *   (0 = Stand, 90 = Oberschenkel waagerecht nach vorn).
 * - `schienbeinVor`: Vorlage des Unterschenkels (Knie vor dem Knöchel positiv).
 * - `rumpfVor`: Neigung Becken → Schultern gegen die Senkrechte (vorn positiv).
 * Daraus: Kniebeugung = oberschenkel + schienbeinVor, Hüftbeugung =
 * oberschenkel + Beckenneigung, Dorsalextension = schienbeinVor − Fersenhub.
 */
import { add, apply, clamp, DEG, dot, len, lerp, lerp3, mul, norm, sub, transpose, v3, type V3 } from './mathe'
import { beckenMatrix, gelenke, grundstellung, oberarmRichtung, rumpfMatrix, schwerpunkt, SEITE_X, unterarmRichtung, type Arm, type Bein, type Koerperbau, type Pose } from './koerper'

export type Paar<T> = [T, T]
const paar = <T>(v: T | Paar<T> | undefined, d: T): Paar<T> => (v == null ? [d, d] : Array.isArray(v) ? (v as Paar<T>) : [v, v])

export interface Sagittal {
  schienbeinVor?: number | Paar<number>
  oberschenkel?: number | Paar<number>
  rumpfVor?: number
  wirbelsaeule?: number
  /** Ferse angehoben (Grad Plantarflexion des Fußes gegen den Boden). */
  fersenhub?: number | Paar<number>
  /** Abspreizen der Hüfte (Grad, je Seite nach außen). */
  abd?: number | Paar<number>
  kopf?: number
  arme?: Arm | Paar<Arm>
}

/** Haltung aus Segmentwinkeln; die Wurzel liegt noch bei der Grundstellung (danach `aufstellen`). */
export function sagittal(k: Koerperbau, s: Sagittal): Pose {
  const p = grundstellung(k)
  const sv = paar(s.schienbeinVor, 0)
  const os = paar(s.oberschenkel, 0)
  const fh = paar(s.fersenhub, 0)
  const ab = paar(s.abd, 0)
  const ws = s.wirbelsaeule ?? 0
  const becken = (s.rumpfVor ?? 0) - ws
  const beine = [0, 1].map((i): Bein => ({
    hueftBeugung: os[i] + becken,
    hueftAbd: ab[i],
    knie: os[i] + sv[i],
    sprung: sv[i] - fh[i],
  })) as Paar<Bein>
  const arme = s.arme ? (Array.isArray(s.arme) ? (s.arme.map((a) => ({ ...a })) as Paar<Arm>) : ([{ ...s.arme }, { ...s.arme }] as Paar<Arm>)) : p.arme
  return { ...p, becken, wirbelsaeule: ws, kopf: s.kopf ?? 0, beine, arme }
}

export type Stand = 'beide' | 0 | 1

/**
 * Person so verschieben, dass die tragenden Füße auf dem Boden stehen
 * (tiefster Fersen- oder Zehenpunkt auf `boden`) und ihre Knöchel waagerecht
 * an `fussMitte` liegen (Mitte beider Knöchel bzw. Knöchel des Standbeins).
 */
export function aufstellen(p: Pose, k: Koerperbau, stand: Stand = 'beide', fussMitte: V3 = v3(0, 0, 0), boden = 0): Pose {
  const g = gelenke(p, k)
  const seiten = stand === 'beide' ? [0, 1] : [stand]
  const ank = seiten.map((i) => g.knoechel[i])
  const m = mul(ank.reduce((a, b) => add(a, b), v3(0, 0, 0)), 1 / ank.length)
  const tief = Math.min(...seiten.flatMap((i) => [g.fersen[i].y, g.zehen[i].y]))
  const d = v3(fussMitte.x - m.x, boden - tief, fussMitte.z - m.z)
  return { ...p, wurzel: add(p.wurzel, d) }
}

/** Person als Ganzes verschieben. */
export function verschiebe(p: Pose, d: V3): Pose {
  return { ...p, wurzel: add(p.wurzel, d) }
}

/**
 * Bein i so beugen, dass der Knöchel an `ziel` (Welt) liegt — zweigliedrige
 * inverse Kinematik in der Sagittalebene des Beckens, Knie nach vorn
 * (Beckensystem). `fersenhub` hebt die Ferse an (Zehenstand), sonst liegt
 * der Fuß waagerecht (bei aufrechtem Becken).
 */
export function beinZiel(p: Pose, k: Koerperbau, i: 0 | 1, ziel: V3, fersenhub = 0): Pose {
  const B = beckenMatrix(p)
  const s = SEITE_X[i]
  const lokal = apply(transpose(B), sub(ziel, p.wurzel))
  const d = sub(lokal, v3((s * k.hueftBreite) / 2, 0, 0))
  const Lt = k.oberschenkel
  const Ls = k.unterschenkel
  const D = clamp(Math.hypot(d.y, d.z), Math.abs(Lt - Ls) + 1e-3, Lt + Ls - 1e-4)
  const gamma = Math.acos(clamp((Lt * Lt + Ls * Ls - D * D) / (2 * Lt * Ls), -1, 1)) * DEG
  const knie = 180 - gamma
  const alpha = Math.atan2(d.z, -d.y) * DEG
  const beta = Math.acos(clamp((Lt * Lt + D * D - Ls * Ls) / (2 * Lt * D), -1, 1)) * DEG
  const hueftBeugung = alpha + beta
  // Unterschenkel gegen die Weltsenkrechte (vorn positiv = Knöchel vor dem Knie); waagerechter Fuß: Dorsalextension = −Winkel.
  const schienbeinWelt = hueftBeugung - knie - p.becken
  const beine = [...p.beine] as Paar<Bein>
  beine[i] = { ...beine[i], hueftBeugung, knie, hueftAbd: 0, sprung: -schienbeinWelt - fersenhub }
  return { ...p, beine }
}

/** Oberarm-Richtung (Rumpfsystem, x nach außen) → Elevationsebene und Elevation. */
export function armAusRichtung(u: V3, ellbogen: number, beuge: V3): Arm {
  const n = norm(u)
  const elevation = Math.acos(clamp(-n.y, -1, 1)) * DEG
  const ebene = Math.hypot(n.x, n.z) < 1e-9 ? 90 : Math.atan2(n.z, n.x) * DEG
  return { ebene, elevation, ellbogen, beuge: norm(beuge) }
}

/**
 * Arm in der Sagittalebene des Rumpfs: `beugung` = Schulterflexion (vorn
 * positiv, hinten negativ), `abd` = zusätzliches Abspreizen nach außen.
 * Interpoliert glatt (anders als Ebene/Elevation bei 0°).
 */
export function armSag(beugung: number, ellbogen: number, beuge: V3 = v3(0, 0, 1), abd = 0): Arm {
  const b = (beugung * Math.PI) / 180
  const a = (abd * Math.PI) / 180
  const u = v3(Math.sin(a) * Math.cos(b), -Math.cos(a) * Math.cos(b), Math.sin(b))
  return armAusRichtung(u, ellbogen, beuge)
}

/** Arm in der Frontalebene: `abd` = Abduktion (0 hängt, 90 waagerecht, 180 oben), `vor` = Ebene nach vorn gedreht. */
export function armFront(abd: number, ellbogen: number, beuge: V3 = v3(0, 1, 0), vor = 0): Arm {
  return { ebene: vor, elevation: abd, ellbogen, beuge: norm(beuge) }
}

/** Oberarmrichtung (Rumpfsystem, x nach außen) eines Arms. */
export const armRichtung = (a: Arm): V3 => oberarmRichtung(a, 1)

/**
 * Arm i so stellen, dass das Handgelenk an `ziel` (Welt) liegt. `pol` gibt die
 * Richtung, in die der Ellbogen zeigt (Rumpfsystem, x nach außen).
 */
export function armZiel(p: Pose, k: Koerperbau, i: 0 | 1, ziel: V3, pol: V3): Pose {
  const g = gelenke(p, k)
  const R = rumpfMatrix(p)
  const s = SEITE_X[i]
  const spiegel = (v: V3) => v3(v.x * s, v.y, v.z)
  const d = spiegel(apply(transpose(R), sub(ziel, g.schultern[i])))
  const Lu = k.oberarm
  const Lf = k.unterarm
  const D = clamp(len(d), Math.abs(Lu - Lf) + 1e-3, Lu + Lf - 1e-4)
  const dn = norm(d)
  const gamma = Math.acos(clamp((Lu * Lu + Lf * Lf - D * D) / (2 * Lu * Lf), -1, 1)) * DEG
  const beta = Math.acos(clamp((Lu * Lu + D * D - Lf * Lf) / (2 * Lu * D), -1, 1))
  let q = sub(pol, mul(dn, dot(pol, dn)))
  if (len(q) < 1e-6) q = sub(v3(0, -1, 0), mul(dn, dot(v3(0, -1, 0), dn)))
  q = norm(q)
  const u = add(mul(dn, Math.cos(beta)), mul(q, Math.sin(beta)))
  const f = norm(sub(mul(dn, D), mul(u, Lu)))
  const arme = [...p.arme] as Paar<Arm>
  arme[i] = armAusRichtung(u, 180 - gamma, f)
  return { ...p, arme }
}

const mischeArm = (x: Arm, y: Arm, t: number): Arm => {
  const ul = lerp3(armRichtung(x), armRichtung(y), t)
  const fl = lerp3(unterarmRichtung(x, 1), unterarmRichtung(y, 1), t)
  const arm = armAusRichtung(len(ul) < 1e-6 ? armRichtung(y) : ul, lerp(x.ellbogen, y.ellbogen, t), len(fl) < 1e-6 ? y.beuge : norm(fl))
  if (!x.hand && !y.hand) return arm
  // Handstellung: von der eigenen bzw. der geraden Verlängerung des Unterarms aus mischen.
  const hl = lerp3(x.hand ? norm(x.hand) : unterarmRichtung(x, 1), y.hand ? norm(y.hand) : unterarmRichtung(y, 1), t)
  return len(hl) < 1e-6 ? arm : { ...arm, hand: norm(hl) }
}

/** Mischung zweier Haltungen (Gelenkwinkel linear, Arme über ihre Richtungen). Segmentlängen bleiben erhalten. */
export function mische(a: Pose, b: Pose, t: number): Pose {
  if (t <= 0) return a
  if (t >= 1) return b
  const n = (x: number, y: number) => lerp(x, y, t)
  const bein = (x: Bein, y: Bein): Bein => ({ hueftBeugung: n(x.hueftBeugung, y.hueftBeugung), hueftAbd: n(x.hueftAbd, y.hueftAbd), knie: n(x.knie, y.knie), sprung: n(x.sprung, y.sprung) })
  return {
    wurzel: lerp3(a.wurzel, b.wurzel, t),
    gier: n(a.gier, b.gier),
    becken: n(a.becken, b.becken),
    beckenSeit: n(a.beckenSeit, b.beckenSeit),
    wirbelsaeule: n(a.wirbelsaeule, b.wirbelsaeule),
    rumpfDreh: n(a.rumpfDreh, b.rumpfDreh),
    kopf: n(a.kopf, b.kopf),
    beine: [bein(a.beine[0], b.beine[0]), bein(a.beine[1], b.beine[1])],
    arme: [mischeArm(a.arme[0], b.arme[0], t), mischeArm(a.arme[1], b.arme[1], t)],
  }
}

/**
 * Gleichgewicht: einen Parameter (z. B. die Rumpfneigung) so wählen, dass der
 * Schwerpunkt von Körper und Last waagerecht über `zielZ` liegt. Bisektion
 * im Bereich [lo, hi]; der Schwerpunkt muss dort monoton wandern.
 */
export function balanciere(bau: (x: number) => Pose, k: Koerperbau, zielZ: (p: Pose) => number, lo: number, hi: number, last?: (p: Pose) => { punkt: V3; anteil: number }): number {
  const fehler = (x: number) => {
    const p = bau(x)
    const c = schwerpunkt(gelenke(p, k), last?.(p))
    return c.z - zielZ(p)
  }
  let a = lo
  let b = hi
  let fa = fehler(a)
  const fb = fehler(b)
  if (Math.sign(fa) === Math.sign(fb)) return Math.abs(fa) < Math.abs(fb) ? a : b
  for (let it = 0; it < 15; it++) {
    const m = (a + b) / 2
    const fm = fehler(m)
    if (Math.sign(fm) === Math.sign(fa)) {
      a = m
      fa = fm
    } else b = m
  }
  return (a + b) / 2
}

/** Mittelfuß (Welt, z) der beiden Füße einer Haltung. */
export function mittelfussZ(p: Pose, k: Koerperbau): number {
  const g = gelenke(p, k)
  return (g.fersen[0].z + g.zehen[0].z + g.fersen[1].z + g.zehen[1].z) / 4
}

/** Mittelpunkt zweier Punkte. */
export const mitte = (a: V3, b: V3): V3 => mul(add(a, b), 0.5)

/** Stückweise Interpolation über Stützstellen (s aufsteigend), glatt (minimaler Ruck) zwischen den Stützstellen. */
export function stuetz<T>(s: number, punkte: readonly { s: number; v: T }[], misch: (a: T, b: T, t: number) => T): T {
  if (s <= punkte[0].s) return punkte[0].v
  for (let j = 1; j < punkte.length; j++) {
    if (s <= punkte[j].s) {
      const a = punkte[j - 1]
      const b = punkte[j]
      const t = (s - a.s) / Math.max(1e-9, b.s - a.s)
      const m = t * t * t * (10 - 15 * t + 6 * t * t)
      return misch(a.v, b.v, m)
    }
  }
  return punkte[punkte.length - 1].v
}

/** Zahlen-Mischung für `stuetz`. */
export const zahl = (a: number, b: number, t: number) => lerp(a, b, t)

/** Mischung zweier Sagittal-Beschreibungen (Zahlen und Arme). */
export function mischeSag(a: Sagittal, b: Sagittal, t: number): Sagittal {
  const pz = (x: number | Paar<number> | undefined, y: number | Paar<number> | undefined): Paar<number> => {
    const px = paar(x, 0)
    const py = paar(y, 0)
    return [lerp(px[0], py[0], t), lerp(px[1], py[1], t)]
  }
  const aa = a.arme ? (Array.isArray(a.arme) ? a.arme : [a.arme, a.arme]) : null
  const ba = b.arme ? (Array.isArray(b.arme) ? b.arme : [b.arme, b.arme]) : null
  return {
    schienbeinVor: pz(a.schienbeinVor, b.schienbeinVor),
    oberschenkel: pz(a.oberschenkel, b.oberschenkel),
    rumpfVor: lerp(a.rumpfVor ?? 0, b.rumpfVor ?? 0, t),
    wirbelsaeule: lerp(a.wirbelsaeule ?? 0, b.wirbelsaeule ?? 0, t),
    fersenhub: pz(a.fersenhub, b.fersenhub),
    abd: pz(a.abd, b.abd),
    kopf: lerp(a.kopf ?? 0, b.kopf ?? 0, t),
    arme: aa && ba ? [mischeArm(aa[0], ba[0], t), mischeArm(aa[1], ba[1], t)] : (b.arme ?? a.arme),
  }
}
