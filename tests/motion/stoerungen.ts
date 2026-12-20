/**
 * Störszenarien für die Negativprüfung (R12.3): Bewegungen, die keine
 * Wiederholung sind, aber im Training vor, während und nach einem Satz
 * vorkommen. Jede Störung ist ein Zeitverlauf von Haltungen; die Wahrheit
 * sagt dazu immer: 0 Wiederholungen.
 *
 * Wie bei den Übungen: gebaut nach der Bewegung, nicht nach dem Zähler.
 * Kamera verstellen und zweite Person im Bild sind keine Körperbewegungen
 * der Person — sie wirken im Aufnahmebau (`aufnahme.ts`) auf Kamera und
 * Erkennung; hier steht nur, was die Person dabei tut (stehen).
 */
import { BEIN_GERADE, grundstellung, type Koerperbau, type Pose } from './koerper'
import { aufstellen, armSag, armZiel, mische, sagittal, stuetz, type Paar, type Sagittal } from './haltung'
import { clamp, minRuck, v3, type Zufall } from './mathe'

export interface Verlauf {
  name: string
  dauer: number
  pose: (t: number) => Pose
}

export type StoerungId =
  | 'stehen'
  | 'aufheben'
  | 'ablegen'
  | 'hinsetzen_aufstehen'
  | 'gehen'
  | 'satzvorbereitung'
  | 'trinken'
  | 'handy'
  | 'handtuch'
  | 'dehnen'
  | 'zufall'
  | 'kamera_verstellt'
  | 'zweite_person'

export const STOERUNG_NAMEN: Record<StoerungId, string> = {
  stehen: 'ruhig stehen (atmen, leichtes Schwanken)',
  aufheben: 'Hanteln vom Boden aufheben',
  ablegen: 'Hanteln auf dem Boden ablegen',
  hinsetzen_aufstehen: 'auf die Bank setzen, sitzen, aufstehen',
  gehen: 'quer durchs Bild gehen',
  satzvorbereitung: 'Satzvorbereitung: ins Bild gehen, drehen, Arme kreisen, ausschütteln, zweimal wippen',
  trinken: 'Trainingsunterbrechung: aus der Flasche trinken',
  handy: 'Trainingsunterbrechung: aufs Telefon schauen',
  handtuch: 'Trainingsunterbrechung: Gesicht abtrocknen',
  dehnen: 'nach dem Satz: strecken, zur Seite neigen, drehen',
  zufall: 'zufällige Bewegungen (Zappeln, Gewicht verlagern, Arme, Kopf)',
  kamera_verstellt: 'Kamera wird aufgehoben und versetzt (Person steht)',
  zweite_person: 'zweite Person läuft vor der Kamera durchs Bild (Person steht)',
}

const STAND: Sagittal = { schienbeinVor: 2, oberschenkel: 0, rumpfVor: 2, abd: 4, arme: armSag(4, 10) }
const steh = (k: Koerperbau, s: Sagittal): Pose => aufstellen(sagittal(k, s), k)

/** Ruhig stehen mit Atmung und leichtem Schwanken. */
export function stehen(k: Koerperbau, dauer: number, z: Zufall, basis?: Pose): Verlauf {
  const b = basis ?? steh(k, STAND)
  const ph = z.range(0, 6.28)
  return {
    name: 'stehen',
    dauer,
    pose: (t) => ({ ...b, beckenSeit: b.beckenSeit + 1.2 * Math.sin(0.5 * t + ph), wirbelsaeule: b.wirbelsaeule + 0.8 * Math.sin(1.6 * t), kopf: b.kopf + 2 * Math.sin(0.3 * t + ph) }),
  }
}

/** Stützstellen-Verlauf aus Haltungen (Zeiten in s). */
function folge(name: string, punkte: { t: number; p: Pose }[]): Verlauf {
  const dauer = punkte[punkte.length - 1].t
  return { name, dauer, pose: (t) => stuetz(t, punkte.map((q) => ({ s: q.t, v: q.p })), mische) }
}

/** Hocke oder Hüftbeuge mit beiden Händen am Boden vor den Füßen. */
function bueckenZumBoden(k: Koerperbau, hocke: boolean): Pose {
  const sag: Sagittal = hocke ? { schienbeinVor: 30, oberschenkel: 85, rumpfVor: 45, abd: 12, kopf: -10 } : { schienbeinVor: 12, oberschenkel: 25, rumpfVor: 75, abd: 8, kopf: -20 }
  let p = steh(k, sag)
  for (const i of [0, 1] as const) p = armZiel(p, k, i, v3((i === 0 ? 1 : -1) * 0.22 * (k.hoehe / 1.75), 0.12, 0.25 * (k.hoehe / 1.75)), v3(0.5, 0, -1))
  return p
}

export function aufheben(k: Koerperbau, z: Zufall): Verlauf {
  const stand = steh(k, STAND)
  const unten = bueckenZumBoden(k, z.chance(0.5))
  const mitHantel = steh(k, { ...STAND, arme: armSag(10, 6) })
  return folge('aufheben', [
    { t: 0, p: stand },
    { t: 1.1, p: unten },
    { t: 1.6, p: unten },
    { t: 2.8, p: mitHantel },
    { t: 3.3, p: mitHantel },
  ])
}

export function ablegen(k: Koerperbau, z: Zufall): Verlauf {
  const mitHantel = steh(k, { ...STAND, arme: armSag(10, 6) })
  const unten = bueckenZumBoden(k, z.chance(0.5))
  const stand = steh(k, STAND)
  return folge('ablegen', [
    { t: 0, p: mitHantel },
    { t: 1.2, p: unten },
    { t: 1.6, p: unten },
    { t: 2.7, p: stand },
    { t: 3.0, p: stand },
  ])
}

export function hinsetzenAufstehen(k: Koerperbau, z: Zufall): Verlauf {
  const stand = steh(k, STAND)
  const sitz = (() => {
    const p = sagittal(k, { schienbeinVor: 8, oberschenkel: 85, rumpfVor: 10, abd: 8, arme: armSag(35, 60) })
    const q = { ...p, wurzel: v3(0, 0.45 + 0.055 * k.hoehe, -0.3) }
    return q
  })()
  const vor = steh(k, { schienbeinVor: 20, oberschenkel: 70, rumpfVor: 40, abd: 8, arme: armSag(40, 30) })
  const sitzDauer = z.range(2.5, 4)
  return folge('hinsetzen_aufstehen', [
    { t: 0, p: stand },
    { t: 1.0, p: mische(vor, sitz, 0.5) },
    { t: 1.6, p: sitz },
    { t: 1.6 + sitzDauer, p: { ...sitz, kopf: 10 } },
    { t: 2.4 + sitzDauer, p: mische(vor, sitz, 0.3) },
    { t: 3.3 + sitzDauer, p: stand },
  ])
}

/**
 * Gehen (vereinfachte Gangkurven): Hüfte ±22°, Knie bis 60° in der Schwungphase,
 * Arme gegengleich ±18°. Richtung quer zur Kamera (Gier 90°/−90°).
 */
export function gehen(k: Koerperbau, von: number, bis: number, tempo = 1.25): Verlauf {
  const dauer = Math.abs(bis - von) / tempo
  const richtung = Math.sign(bis - von) || 1
  const T = 1.05
  const basis = grundstellung(k)
  return {
    name: 'gehen',
    dauer,
    pose: (t) => {
      const beine = [0, 1].map((i) => {
        const ph = ((t / T + (i === 0 ? 0 : 0.5)) % 1 + 1) % 1
        const huefte = 8 + 22 * Math.cos(2 * Math.PI * ph)
        const knie = ph > 0.55 ? 60 * Math.sin((Math.PI * (ph - 0.55)) / 0.45) : 12 * Math.sin((Math.PI * ph) / 0.55)
        return { ...BEIN_GERADE, hueftBeugung: huefte, knie, sprung: 8 * Math.sin(2 * Math.PI * ph) }
      }) as Paar<typeof BEIN_GERADE>
      const armPh = (i: number) => -18 * Math.cos(2 * Math.PI * (t / T + (i === 0 ? 0 : 0.5)))
      const arme = [armSag(armPh(0), 18), armSag(armPh(1), 18)] as Paar<ReturnType<typeof armSag>>
      const y = basis.wurzel.y - 0.03 - 0.015 * (1 - Math.cos((4 * Math.PI * t) / T))
      return { ...basis, gier: 90 * richtung, becken: 4, beine, arme, wurzel: v3(von + richtung * tempo * t, y, 0) }
    },
  }
}

/** Ins Bild gehen, zur Kamera drehen, Arme kreisen, ausschütteln, zweimal wippen. */
export function satzvorbereitung(k: Koerperbau, z: Zufall): Verlauf {
  const geh = gehen(k, -1.6, 0)
  const stand = steh(k, STAND)
  const kreis = (w: number): Pose => steh(k, { ...STAND, arme: armSag(w, 15, v3(0, 0, 1), 10) })
  const wipp = steh(k, { schienbeinVor: 14, oberschenkel: 18, rumpfVor: 8, abd: 6, arme: armSag(20, 20) })
  const t0 = geh.dauer
  const pts: { t: number; p: Pose }[] = [
    { t: t0 + 0.7, p: stand },
    { t: t0 + 1.4, p: kreis(120) },
    { t: t0 + 1.9, p: kreis(-30) },
    { t: t0 + 2.5, p: kreis(140) },
    { t: t0 + 3.0, p: kreis(-25) },
    { t: t0 + 3.4, p: stand },
  ]
  // ausschütteln: schnelle kleine Ellbogenbewegungen
  for (let j = 0; j < 6; j++) pts.push({ t: t0 + 3.6 + j * 0.18, p: steh(k, { ...STAND, arme: armSag(15, j % 2 ? 40 : 10) }) })
  const tw = t0 + 3.6 + 6 * 0.18 + 0.3
  pts.push({ t: tw, p: stand }, { t: tw + 0.6, p: wipp }, { t: tw + 1.2, p: stand }, { t: tw + 1.8, p: wipp }, { t: tw + 2.4, p: stand }, { t: tw + 2.4 + z.range(0.5, 1.2), p: stand })
  const nach = folge('satzvorbereitung', pts.map((q) => ({ t: q.t - t0, p: q.p })))
  return {
    name: 'satzvorbereitung',
    dauer: t0 + nach.dauer,
    pose: (t) => (t < t0 ? geh.pose(t) : t < t0 + 0.7 ? mische(geh.pose(t0), stand, minRuck((t - t0) / 0.7)) : nach.pose(t - t0)),
  }
}

/** Arm einer Seite an den Mund (Flasche), Kopf in den Nacken. */
export function trinken(k: Koerperbau, z: Zufall): Verlauf {
  const i = z.chance(0.5) ? 0 : 1
  const stand = steh(k, STAND)
  const arme = [armSag(4, 10), armSag(4, 10)] as Paar<ReturnType<typeof armSag>>
  arme[i] = armSag(42, 142, v3(-0.4, 0.3, 1), 12)
  const trink = steh(k, { ...STAND, kopf: -22, arme })
  const halten = z.range(1.5, 3)
  return folge('trinken', [
    { t: 0, p: stand },
    { t: 0.9, p: trink },
    { t: 0.9 + halten, p: trink },
    { t: 1.8 + halten, p: stand },
  ])
}

export function handy(k: Koerperbau, z: Zufall): Verlauf {
  const stand = steh(k, STAND)
  const lesen = (e: number) => steh(k, { ...STAND, kopf: 28, arme: armSag(22, e, v3(-0.3, 0.2, 1), 6) })
  const pts: { t: number; p: Pose }[] = [{ t: 0, p: stand }, { t: 0.8, p: lesen(100) }]
  const n = Math.round(z.range(4, 8))
  for (let j = 0; j < n; j++) pts.push({ t: 0.8 + (j + 1) * 0.5, p: lesen(j % 2 ? 96 : 104) })
  pts.push({ t: 0.8 + (n + 1) * 0.5 + 0.8, p: stand })
  return folge('handy', pts)
}

export function handtuch(k: Koerperbau, z: Zufall): Verlauf {
  const stand = steh(k, STAND)
  const gesicht = (e: number, w: number) => steh(k, { ...STAND, kopf: 8, arme: armSag(w, e, v3(-0.5, 0.5, 1), 8) })
  const pts: { t: number; p: Pose }[] = [{ t: 0, p: stand }, { t: 0.7, p: gesicht(140, 50) }]
  const n = Math.round(z.range(3, 5))
  for (let j = 0; j < n; j++) pts.push({ t: 0.7 + (j + 1) * 0.45, p: j % 2 ? gesicht(140, 50) : gesicht(118, 38) })
  pts.push({ t: 0.7 + (n + 1) * 0.45 + 0.7, p: stand })
  return folge('handtuch', pts)
}

export function dehnen(k: Koerperbau, z: Zufall): Verlauf {
  const stand = steh(k, STAND)
  const hoch = steh(k, { ...STAND, arme: armSag(172, 5, v3(0, 1, 0), 8), fersenhub: 10 })
  const oben = steh(k, { ...STAND, arme: armSag(170, 10, v3(0, 1, 0), 10) })
  // Seitneigung über die Beckenseitneigung (Rumpf und Becken gemeinsam), Drehung im Rumpf.
  return folge('dehnen', [
    { t: 0, p: stand },
    { t: 1.0, p: hoch },
    { t: 2.2, p: hoch },
    { t: 3.0, p: { ...oben, beckenSeit: 14 } },
    { t: 4.0, p: { ...oben, beckenSeit: -14 } },
    { t: 4.8, p: stand },
    { t: 5.6, p: { ...stand, rumpfDreh: 35 } },
    { t: 6.4, p: { ...stand, rumpfDreh: -35 } },
    { t: 7.2 + z.range(0, 0.6), p: stand },
  ])
}

/**
 * Zufällige Bewegungen: Summe langsamer Schwingungen mit zufälligen
 * Frequenzen (0,15–0,8 Hz) und Phasen an Becken, Rumpf, Kopf, Armen und
 * Knien, dazu zwei bis drei zufällige Gesten (Arm heben, bücken).
 */
export function zufall(k: Koerperbau, dauer: number, z: Zufall): Verlauf {
  const welle = (amp: number) => {
    const n = 3
    const f = Array.from({ length: n }, () => z.range(0.15, 0.8))
    const ph = Array.from({ length: n }, () => z.range(0, 6.283))
    const a = Array.from({ length: n }, () => z.range(0.3, 1) * amp)
    return (t: number) => f.reduce((s, fi, j) => s + a[j] * Math.sin(2 * Math.PI * fi * t + ph[j]), 0) / 1.6
  }
  const w = {
    gier: welle(25), seit: welle(4), dreh: welle(15), ws: welle(10), kopf: welle(15), knie: welle(10),
    arm: [0, 1].map(() => ({ beug: welle(40), abd: welle(25), ell: welle(40) })),
  }
  const gesten = Array.from({ length: Math.round(z.range(2, 3.99)) }, () => ({ t: z.range(1, Math.max(1.5, dauer - 2)), d: z.range(0.8, 1.6), arm: z.chance(0.5) ? 0 : 1, art: z.pick(['heben', 'buecken', 'drehen'] as const) }))
  return {
    name: 'zufall',
    dauer,
    pose: (t) => {
      let geste = 0
      let art: 'heben' | 'buecken' | 'drehen' = 'heben'
      let arm = 0
      for (const g of gesten) {
        const u = (t - g.t) / g.d
        if (u > 0 && u < 1) {
          geste = Math.sin(Math.PI * u)
          art = g.art
          arm = g.arm
        }
      }
      const kn = Math.max(0, 5 + w.knie(t))
      const arme = [0, 1].map((i) => {
        const hoch = art === 'heben' && i === arm ? 110 * geste : 0
        return armSag(clamp(10 + w.arm[i].beug(t) + hoch, -40, 175), clamp(20 + w.arm[i].ell(t), 0, 145), v3(0, 0, 1), clamp(10 + w.arm[i].abd(t), -10, 80))
      }) as Paar<ReturnType<typeof armSag>>
      const buecken = art === 'buecken' ? 45 * geste : 0
      const p = steh(k, { schienbeinVor: kn / 2 + buecken * 0.2, oberschenkel: kn / 2 + buecken * 0.2, rumpfVor: 2 + Math.max(-10, w.ws(t)) + buecken, abd: 5, kopf: w.kopf(t), arme })
      return { ...p, gier: w.gier(t) + (art === 'drehen' ? 50 * geste : 0), beckenSeit: w.seit(t), rumpfDreh: w.dreh(t) }
    },
  }
}

/** Eine Störung als Verlauf (für Personenbewegung; Kamera/zweite Person: Person steht). */
export function stoerung(id: StoerungId, k: Koerperbau, z: Zufall): Verlauf {
  switch (id) {
    case 'stehen':
      return stehen(k, z.range(2, 4), z)
    case 'aufheben':
      return aufheben(k, z)
    case 'ablegen':
      return ablegen(k, z)
    case 'hinsetzen_aufstehen':
      return hinsetzenAufstehen(k, z)
    case 'gehen':
      return gehen(k, -2.2, 2.2)
    case 'satzvorbereitung':
      return satzvorbereitung(k, z)
    case 'trinken':
      return trinken(k, z)
    case 'handy':
      return handy(k, z)
    case 'handtuch':
      return handtuch(k, z)
    case 'dehnen':
      return dehnen(k, z)
    case 'zufall':
      return zufall(k, 20, z)
    case 'kamera_verstellt':
      return stehen(k, 10, z)
    case 'zweite_person':
      return stehen(k, 10, z)
  }
}
