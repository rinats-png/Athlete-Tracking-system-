/**
 * Künstliche Aufnahme bauen (R12.3): Übung oder Störung → Bildfolge mit
 * Körperpunkten wie aus der Pose-Erkennung, dazu die Wahrheit
 * (Wiederholungen, Phasen, Abschnitte, Verdeckungen, Personenwechsel,
 * echte 3D-Gelenkwinkel je Bild).
 *
 * Ablauf einer Satzaufnahme: Ruhe → (Störungen vorher) → Übergang in die
 * Ausgangsstellung → Wiederholungen (mit Teilwiederholungen, Störungen
 * mittendrin) → Übergang in die Ruhe → (Störungen nachher) → Ruhe.
 * Übergänge mischen Haltungen über Gelenkwinkel (Segmentlängen bleiben).
 *
 * Herkunft jeder Aufnahme: `synthetisch`. Reale Aufnahmen kommen über das
 * Importformat in `src/domain/motionValidation.ts` dazu und werden nie mit
 * diesen gemischt.
 */
import { add, clamp, keim, lerp, minRuck, mul, v3, zufall as neuerZufall, type V3, type Zufall } from './mathe'
import { gelenke, KOERPER_BY_ID, KOERPERBAUTEN, mediapipe33, MP, wahreWinkel, type Koerperbau, type Pose, type WahreWinkel } from './koerper'
import { mische } from './haltung'
import { bild, kamera as kameraVon, neuesRauschen, rahmen, seitenverhaeltnis, type Bildfehler, type KameraEinstellung, type ProjLandmark, type Verdeckung } from './kamera'
import { UEBUNG_BY_ID, type Kontext, type Uebung } from './uebungen'
import { gehen, stehen, stoerung, type StoerungId, type Verlauf } from './stoerungen'
import { neueTiefe, schaetzeTiefe, STANDARD_TIEFENMODELL, type Tiefenmodell } from './tiefe'

export type Perspektive = 'seitlich' | 'seitlich_rechts' | 'frontal' | 'schraeg' | 'schraeg_hinten'
export const AZIMUT: Record<Perspektive, number> = { seitlich: 90, seitlich_rechts: -90, frontal: 0, schraeg: 45, schraeg_hinten: 135 }

export type AbschnittArt = 'ruhe' | 'vorbereitung' | 'uebergang' | 'satz' | 'teilwdh' | 'stoerung' | 'nachbereitung'

export interface WahreWdh {
  index: number
  start: number
  umkehr: number
  rueckStart: number
  ende: number
  vollstaendig: boolean
  /** Anteil des Bewegungswegs (1 = ganze Wiederholung). */
  anteil: number
  seite: 0 | 1
  /** Welcher Weg konzentrisch ist; null, wo die Übung keinen festlegt. */
  konzentrisch: 'hin' | 'zurueck' | null
  /** Dauer des konzentrischen Wegs (s); null, wo die Übung keinen festlegt. */
  konzentrischS: number | null
  exzentrischS: number | null
}

export interface WahrePhase {
  art: 'exzentrisch' | 'konzentrisch' | 'hin' | 'zurueck' | 'halten'
  von: number
  bis: number
  wdh: number
}

export interface Abschnitt {
  art: AbschnittArt
  name: string
  von: number
  bis: number
}

export interface Bild {
  t: number
  /** null = Erkennung lieferte keine Person. */
  punkte: ProjLandmark[] | null
}

export interface Wahrheit {
  wiederholungen: WahreWdh[]
  phasen: WahrePhase[]
  abschnitte: Abschnitt[]
  verdeckungen: Verdeckung[]
  personWechsel: { von: number; bis: number }[]
  /** Echte 3D-Gelenkwinkel der Person zu jedem gelieferten Bild (auch wenn die Erkennung eine andere Person liefert). */
  winkel: WahreWinkel[]
}

export interface Aufnahme {
  id: string
  herkunft: 'synthetisch'
  /** Ausgeführte Übung oder Störung. */
  bewegung: string
  art: 'uebung' | 'stoerung'
  koerper: string
  kamera: KameraEinstellung
  bedingung: Record<string, string | number | boolean>
  seitenverhaeltnis: number
  bilder: Bild[]
  wahrheit: Wahrheit
}

export interface Bildzeit {
  /** Nennbildrate (Bilder je Sekunde). */
  fps: number
  /** Schwankung der Bildabstände (± Anteil, gleichverteilt). */
  streuung?: number
  /** Wahrscheinlichkeit, dass ein Bild verloren geht. */
  verlust?: number
  /** Lücken: Rate je Sekunde und Dauerbereich (s). */
  luecken?: { rate: number; dauer: [number, number] }
  /** Wahrscheinlichkeit, dass die Erkennung in einem Bild keine Person liefert. */
  keinePerson?: number
}

export type VerdeckungsArt = 'arm_nah' | 'arm_fern' | 'bein_nah' | 'unterkoerper' | 'handgelenke'

export interface Szenario {
  /** Übung (Bibliothek `uebungen.ts`) oder Störung. */
  uebung?: string
  stoerung?: StoerungId
  koerper?: string
  wdh?: number
  /** Teilwiederholungen: nach der Wiederholung `nach` (0 = vor der ersten) eine mit Wegeanteil `anteil`. */
  teilwdh?: { nach: number; anteil: number }[]
  /**
   * Bewusst verkürzter Satz (R13.22-T: Rack Pull, Pin Squat, Board Press, Lengthened Partials):
   * ALLE Wiederholungen laufen nur über diesen Wegeanteil und gelten als vollständig —
   * anders als `teilwdh`, die einzelne unvollständige Wiederholungen einstreut.
   */
  kurzSatz?: number
  /** Zeitfaktor (> 1 = langsamer). */
  tempo?: number
  tempoStreuung?: number
  /** Zunahme der konzentrischen Dauer je Wiederholung (Ermüdung). */
  ermuedung?: number
  perspektive?: Perspektive
  kamera?: Partial<KameraEinstellung> & { quer?: boolean }
  bildzeit?: Bildzeit
  fehler?: Partial<Bildfehler>
  vorher?: StoerungId[]
  nachher?: StoerungId[]
  /** Störung nach Wiederholung `nach` (mitten im Satz). */
  mitten?: { nach: number; stoerung: StoerungId }[]
  /** Verdeckte Körperteile während des Satzes: Anteil der Satzzeit in Fenstern von 0,4–1,5 s. */
  verdeckung?: { art: VerdeckungsArt; anteil: number }
  /** Zweite Person: Erkennung springt während des Fensters (Anteil der Satzzeit) auf sie. */
  zweitePerson?: { bei: number; dauer: number }
  /** Kamera wird während des Satzes (Anteil) versetzt. */
  kameraVersetzt?: { bei: number; azimut: number; abstand: number; hoehe: number }
  /** Arbeitsseite der ersten Wiederholung. */
  seite?: 0 | 1
  /** Tiefenrauschmodell für `zGeschaetzt` (R12.19a); Standard `STANDARD_TIEFENMODELL`. */
  tiefe?: Tiefenmodell
  /** Ruhe vor und nach dem Satz (s). */
  ruhe?: number
  seed?: number
}

interface Teil {
  art: AbschnittArt
  name: string
  dauer: number
  pose: (t: number) => Pose
  wdh?: Omit<WahreWdh, 'start' | 'umkehr' | 'rueckStart' | 'ende' | 'konzentrisch'> & { hin: number; halten: number; zurueck: number; exz: Uebung['exzentrisch'] }
}

const lin = (x: number) => clamp(x, 0, 1)

/** Eine Wiederholung als Teil (Zeitverlauf); `anteil` < 1 = Teilwiederholung (Rückweg = Hinweg rückwärts). */
function wiederholung(u: Uebung, k: Koerperbau, j: number, seite: 0 | 1, anteil: number, tf: number, erm: number, bewusst = false): Teil {
  const a = clamp(anteil, 0.05, 1)
  const kurz = a < 1 ? Math.max(0.45, a) : 1
  const konzHin = u.exzentrisch === 'zurueck'
  const konzRueck = u.exzentrisch === 'hin'
  const hin = u.zeiten.hin * tf * kurz * (konzHin ? 1 + erm * j : 1)
  const halten = u.zeiten.umkehr * tf * (a < 1 ? 0.5 : 1)
  const zurueck = u.zeiten.zurueck * tf * kurz * (konzRueck ? 1 + erm * j : 1)
  const start = u.zeiten.start * tf
  const prof = u.profil === 'linear' ? lin : minRuck
  const c: Kontext = { k, seite, dauer: { hin, zurueck } }
  const ruhePose = u.hin(0, c)
  return {
    art: a < 1 && !bewusst ? 'teilwdh' : 'satz',
    name: a < 1 && !bewusst ? `Teilwiederholung ${Math.round(a * 100)} %` : `Wiederholung ${j + 1}`,
    dauer: hin + halten + zurueck + start,
    pose: (t) => {
      if (t < hin) return u.hin(a * prof(t / hin), c)
      if (t < hin + halten) return u.hin(a, c)
      const r = (t - hin - halten) / Math.max(1e-6, zurueck)
      if (r < 1) return a < 1 || !u.zurueck ? u.hin(a * (1 - prof(r)), c) : u.zurueck(prof(r), c)
      return ruhePose
    },
    wdh: { index: j, vollstaendig: a >= 1 || bewusst, anteil: a, seite, hin, halten, zurueck, exz: u.exzentrisch, konzentrischS: konzHin ? hin : konzRueck ? zurueck : null, exzentrischS: konzHin ? zurueck : konzRueck ? hin : null },
  }
}

function ausVerlauf(v: Verlauf, art: AbschnittArt): Teil {
  return { art, name: v.name, dauer: v.dauer, pose: v.pose }
}

/** Unterschied zweier Haltungen (grob, für die Länge eines Übergangs). */
function abstand(a: Pose, b: Pose, k: Koerperbau): number {
  const ga = mediapipe33(gelenke(a, k))
  const gb = mediapipe33(gelenke(b, k))
  let m = 0
  for (let i = 11; i < 33; i++) m = Math.max(m, Math.hypot(ga[i].x - gb[i].x, ga[i].y - gb[i].y, ga[i].z - gb[i].z))
  return m
}

function uebergang(a: Pose, b: Pose, k: Koerperbau, art: AbschnittArt = 'uebergang'): Teil | null {
  const d = abstand(a, b, k)
  if (d < 0.02) return null
  const dauer = clamp(0.5 + d * 1.1, 0.5, 2.2)
  return { art, name: 'Übergang', dauer, pose: (t) => mische(a, b, minRuck(t / dauer)) }
}

/** Fenster (Anfang, Dauer) über eine Zeitspanne verteilt, bis der Anteil erreicht ist. */
function fenster(z: Zufall, von: number, bis: number, anteil: number): { von: number; bis: number }[] {
  const out: { von: number; bis: number }[] = []
  const ziel = (bis - von) * anteil
  let summe = 0
  let guard = 0
  while (summe < ziel && guard++ < 200) {
    const d = Math.min(z.range(0.4, 1.5), ziel - summe + 0.05)
    const a = z.range(von, Math.max(von, bis - d))
    if (out.some((f) => a < f.bis + 0.2 && a + d > f.von - 0.2)) continue
    out.push({ von: a, bis: a + d })
    summe += d
  }
  return out.sort((x, y) => x.von - y.von)
}

/** Kamerapunkte der näheren bzw. ferneren Seite zur Kamera. */
function verdeckungsPunkte(art: VerdeckungsArt, nah: 0 | 1): number[] {
  const fern = (1 - nah) as 0 | 1
  switch (art) {
    case 'arm_nah':
      return [MP.ellbogen[nah], MP.handgelenk[nah], MP.kleinfinger[nah], MP.zeigefinger[nah], MP.daumen[nah]]
    case 'arm_fern':
      return [MP.ellbogen[fern], MP.handgelenk[fern], MP.kleinfinger[fern], MP.zeigefinger[fern], MP.daumen[fern]]
    case 'bein_nah':
      return [MP.knie[nah], MP.knoechel[nah], MP.ferse[nah], MP.zehe[nah]]
    case 'unterkoerper':
      return [...MP.knie, ...MP.knoechel, ...MP.ferse, ...MP.zehe]
    case 'handgelenke':
      return [...MP.handgelenk, ...MP.kleinfinger, ...MP.zeigefinger, ...MP.daumen]
  }
}

/** Bezugspunkt und passender Abstand: alle Gelenke der Stichproben sollen mit Rand ins Bild passen. */
function kameraEinrichten(posen: Pose[], k: Koerperbau, kam: KameraEinstellung, autoAbstand: boolean): { kam: KameraEinstellung; bezug: V3 } {
  const pts = posen.flatMap((p) => mediapipe33(gelenke(p, k)))
  const xs = pts.map((p) => p.x)
  const zs = pts.map((p) => p.z)
  const bezug = v3((Math.min(...xs) + Math.max(...xs)) / 2, 0, (Math.min(...zs) + Math.max(...zs)) / 2)
  if (!autoAbstand) return { kam, bezug }
  for (let d = 1.8; d <= 7; d += 0.2) {
    const kk = { ...kam, abstand: d }
    const r = rahmen(kk, bezug)
    const ok = pts.every((p) => {
      const d2 = add(p, v3(0, 0, 0))
      const vor = (d2.x - r.pos.x) * r.vor.x + (d2.y - r.pos.y) * r.vor.y + (d2.z - r.pos.z) * r.vor.z
      if (vor < 0.3) return false
      const u = kk.breite / 2 + (r.f * ((d2.x - r.pos.x) * r.rechts.x + (d2.y - r.pos.y) * r.rechts.y + (d2.z - r.pos.z) * r.rechts.z)) / vor
      const vv = kk.hoeheBild / 2 - (r.f * ((d2.x - r.pos.x) * r.hoch.x + (d2.y - r.pos.y) * r.hoch.y + (d2.z - r.pos.z) * r.hoch.z)) / vor
      return u > 0.06 * kk.breite && u < 0.94 * kk.breite && vv > 0.05 * kk.hoeheBild && vv < 0.95 * kk.hoeheBild
    })
    if (ok) return { kam: kk, bezug }
  }
  return { kam: { ...kam, abstand: 7 }, bezug }
}

export interface Aufbau {
  teile: (Teil & { von: number })[]
  dauer: number
  k: Koerperbau
  kam: KameraEinstellung
  bezug: V3
  satz: { von: number; bis: number }
}

/** Zeitplan der Aufnahme (ohne Bilder). */
export function aufbauen(sz: Szenario): Aufbau {
  const seed = sz.seed ?? 1
  const z = neuerZufall(keim('aufbau', seed, sz.uebung ?? sz.stoerung ?? '-'))
  const k = KOERPER_BY_ID.get(sz.koerper ?? 'mittel') ?? KOERPERBAUTEN[0]
  const u = sz.uebung ? UEBUNG_BY_ID.get(sz.uebung) : undefined
  if (sz.uebung && !u) throw new Error(`Unbekannte Übung ${sz.uebung}`)
  const teile: Teil[] = []
  const ruheDauer = sz.ruhe ?? 1.5
  const seite0: 0 | 1 = sz.seite ?? 1
  const c0: Kontext = { k, seite: seite0, dauer: { hin: 1, zurueck: 1 } }
  const ruhePose = u ? u.ruhe(c0) : stehen(k, 1, z).pose(0)
  teile.push(ausVerlauf(stehen(k, ruheDauer, z, ruhePose), 'ruhe'))
  for (const s of sz.vorher ?? []) teile.push(ausVerlauf(stoerung(s, k, z), 'vorbereitung'))
  let satzVon = 0
  let satzBis = 0
  if (u) {
    const n = sz.wdh ?? 8
    const tempo = sz.tempo ?? 1
    const streu = sz.tempoStreuung ?? 0.08
    const erm = sz.ermuedung ?? 0.03
    const teil = [...(sz.teilwdh ?? [])]
    const mitten = [...(sz.mitten ?? [])]
    const satzTeile: Teil[] = []
    const einseitig = u.wechselseitig ? null : seite0
    let seite = seite0
    for (let j = 0; j <= n; j++) {
      for (const t of teil.filter((x) => x.nach === j)) satzTeile.push(wiederholung(u, k, j, seite, t.anteil, tempo * clamp(1 + streu * z.gauss(), 0.7, 1.3), 0))
      for (const m of mitten.filter((x) => x.nach === j)) satzTeile.push(ausVerlauf(stoerung(m.stoerung, k, z), 'stoerung'))
      if (j === n) break
      satzTeile.push(wiederholung(u, k, j, einseitig ?? seite, sz.kurzSatz ?? 1, tempo * clamp(1 + streu * z.gauss(), 0.7, 1.3), erm, sz.kurzSatz != null))
      if (u.wechselseitig) seite = (1 - seite) as 0 | 1
    }
    // In die Ausgangsstellung und am Ende zurück in die Ruhe.
    const start = u.hin(0, c0)
    let vorige = teile.length ? teile[teile.length - 1].pose(teile[teile.length - 1].dauer) : ruhePose
    const ein = uebergang(vorige, start, k, 'vorbereitung')
    if (ein) teile.push(ein)
    const vorSatz = teile.reduce((s, t) => s + t.dauer, 0)
    satzVon = vorSatz
    for (const t of satzTeile) {
      vorige = teile[teile.length - 1].pose(teile[teile.length - 1].dauer)
      const ue = uebergang(vorige, t.pose(0), k)
      if (ue) teile.push(ue)
      teile.push(t)
    }
    satzBis = teile.reduce((s, t) => s + t.dauer, 0)
    const aus = uebergang(teile[teile.length - 1].pose(teile[teile.length - 1].dauer), ruhePose, k, 'nachbereitung')
    if (aus) teile.push(aus)
  } else if (sz.stoerung) {
    satzVon = teile.reduce((s, t) => s + t.dauer, 0)
    const v = stoerung(sz.stoerung, k, z)
    const ue = uebergang(teile[teile.length - 1].pose(teile[teile.length - 1].dauer), v.pose(0), k, 'stoerung')
    if (ue) teile.push(ue)
    teile.push(ausVerlauf(v, 'stoerung'))
    satzBis = teile.reduce((s, t) => s + t.dauer, 0)
  }
  for (const s of sz.nachher ?? []) {
    const v = stoerung(s, k, z)
    const ue = uebergang(teile[teile.length - 1].pose(teile[teile.length - 1].dauer), v.pose(0), k, 'nachbereitung')
    if (ue) teile.push(ue)
    teile.push(ausVerlauf(v, 'nachbereitung'))
  }
  const ende = teile[teile.length - 1].pose(teile[teile.length - 1].dauer)
  teile.push(ausVerlauf(stehen(k, ruheDauer, z, ende), 'ruhe'))
  let t0 = 0
  const mitZeit = teile.map((t) => {
    const x = { ...t, von: t0 }
    t0 += t.dauer
    return x
  })
  // Kamera: Ansicht, Format, Abstand.
  const quer = sz.kamera?.quer ?? u?.quer ?? false
  const persp: Perspektive = sz.perspektive ?? (u?.ansicht === 'frontal' ? 'frontal' : 'seitlich')
  const kam0 = kameraVon({ azimut: AZIMUT[persp], hoehe: quer ? 0.6 : 1.0, ...sz.kamera, quer })
  const stichprobe: Pose[] = [ruhePose]
  if (u) for (const s of [0, 0.25, 0.5, 0.75, 1]) stichprobe.push(u.hin(s, c0), u.hin(s, { ...c0, seite: (1 - seite0) as 0 | 1 }))
  if (u?.zurueck) for (const r of [0.25, 0.5, 0.75]) stichprobe.push(u.zurueck(r, c0))
  const { kam, bezug } = kameraEinrichten(stichprobe, k, kam0, sz.kamera?.abstand == null)
  return { teile: mitZeit, dauer: t0, k, kam, bezug, satz: { von: satzVon, bis: satzBis } }
}

/** Haltung der Person zur Zeit t. */
export function poseBei(a: Aufbau, t: number): Pose {
  const tt = clamp(t, 0, a.dauer - 1e-9)
  let lo = 0
  let hi = a.teile.length - 1
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1
    if (a.teile[m].von <= tt) lo = m
    else hi = m - 1
  }
  const teil = a.teile[lo]
  return teil.pose(tt - teil.von)
}

/** Bildzeitpunkte: Nennrate, Schwankung, verlorene Bilder, Lücken. */
export function bildzeiten(dauer: number, bz: Bildzeit, z: Zufall): number[] {
  const dt = 1 / bz.fps
  const ts: number[] = []
  let t = z.range(0, dt)
  while (t < dauer) {
    ts.push(t)
    t += dt * (1 + (bz.streuung ?? 0) * z.range(-1, 1))
  }
  const luecken: { von: number; bis: number }[] = []
  if (bz.luecken) {
    let s = 0
    while (true) {
      s += -Math.log(Math.max(1e-9, z.next())) / bz.luecken.rate
      if (s >= dauer) break
      luecken.push({ von: s, bis: s + z.range(bz.luecken.dauer[0], bz.luecken.dauer[1]) })
    }
  }
  return ts.filter((x) => !(bz.verlust && z.chance(bz.verlust)) && !luecken.some((l) => x >= l.von && x < l.bis))
}

/** Die vollständige künstliche Aufnahme. */
export function aufnahme(sz: Szenario): Aufnahme {
  const seed = sz.seed ?? 1
  const a = aufbauen(sz)
  const z = neuerZufall(keim('bilder', seed, sz.uebung ?? sz.stoerung ?? '-', sz.koerper ?? 'mittel', sz.perspektive ?? '-'))
  const bz: Bildzeit = sz.bildzeit ?? { fps: 30, streuung: 0.1 }
  const fehler: Bildfehler = { rauschen: 0.004, ausreisser: 0.001, ...sz.fehler }
  const ts = bildzeiten(a.dauer, bz, z)
  // Wahrheit: Wiederholungen und Phasen.
  const wdh: WahreWdh[] = []
  const phasen: WahrePhase[] = []
  for (const t of a.teile) {
    if (!t.wdh) continue
    const w = t.wdh
    const start = t.von
    const umkehr = start + w.hin
    const rueckStart = umkehr + w.halten
    const ende = rueckStart + w.zurueck
    const nr = wdh.length
    wdh.push({ index: nr, start, umkehr, rueckStart, ende, vollstaendig: w.vollstaendig, anteil: w.anteil, seite: w.seite, konzentrisch: w.exz === 'zurueck' ? 'hin' : w.exz === 'hin' ? 'zurueck' : null, konzentrischS: w.konzentrischS, exzentrischS: w.exzentrischS })
    const hinArt = w.exz === 'hin' ? 'exzentrisch' : w.exz === 'zurueck' ? 'konzentrisch' : 'hin'
    const rueckArt = w.exz === 'hin' ? 'konzentrisch' : w.exz === 'zurueck' ? 'exzentrisch' : 'zurueck'
    phasen.push({ art: hinArt, von: start, bis: umkehr, wdh: nr }, { art: 'halten', von: umkehr, bis: rueckStart, wdh: nr }, { art: rueckArt, von: rueckStart, bis: ende, wdh: nr })
  }
  // Verdeckung: Fenster im Satz, Punkte der näheren/ferneren Seite (aus der Kameralage bestimmt).
  const nah: 0 | 1 = (() => {
    const g = gelenke(poseBei(a, a.satz.von), a.k)
    const r = rahmen(a.kam, a.bezug)
    const zur = v3(r.pos.x - g.becken.x, r.pos.y - g.becken.y, r.pos.z - g.becken.z)
    return g.rumpfAchsen.x.x * zur.x + g.rumpfAchsen.x.y * zur.y + g.rumpfAchsen.x.z * zur.z >= 0 ? 0 : 1
  })()
  const verdeckungen: Verdeckung[] = sz.verdeckung ? fenster(z, a.satz.von, a.satz.bis, sz.verdeckung.anteil).map((f) => ({ ...f, punkte: verdeckungsPunkte(sz.verdeckung!.art, nah) })) : []
  // Zweite Person: läuft nah vor der Kamera quer durchs Bild; die Erkennung springt im Fenster auf sie.
  const satzDauer = Math.max(0.1, a.satz.bis - a.satz.von)
  const zweitFenster = sz.zweitePerson ? { von: a.satz.von + sz.zweitePerson.bei * satzDauer, bis: a.satz.von + sz.zweitePerson.bei * satzDauer + sz.zweitePerson.dauer } : sz.stoerung === 'zweite_person' ? { von: a.satz.von + 3, bis: a.satz.von + 5.5 } : null
  const zweiteK = KOERPERBAUTEN[(KOERPERBAUTEN.indexOf(a.k) + 2) % KOERPERBAUTEN.length]
  const rk = rahmen(a.kam, a.bezug)
  const zweiteBahn = zweitFenster ? (() => {
    // Gerade zwischen Kamera und Person, 1,2 m vor der Kamera, quer zur Blickachse.
    const mitte = add(rk.pos, mul(v3(rk.vor.x, 0, rk.vor.z), 1.2))
    const weg = 3.0
    const start = add(mitte, mul(v3(rk.rechts.x, 0, rk.rechts.z), -weg / 2))
    const v = gehen(zweiteK, 0, weg, weg / Math.max(0.5, zweitFenster.bis - zweitFenster.von + 1.2))
    const gier = (Math.atan2(rk.rechts.x, rk.rechts.z) * 180) / Math.PI
    return { v, start, gier, t0: zweitFenster.von - 0.6 }
  })() : null
  // Kamera versetzt: Übergang mit Wackeln, danach neue Lage.
  const kv = sz.kameraVersetzt ?? (sz.stoerung === 'kamera_verstellt' ? { bei: 0.3, azimut: a.kam.azimut - 50, abstand: a.kam.abstand * 0.8, hoehe: a.kam.hoehe + 0.3 } : null)
  const kvVon = kv ? a.satz.von + kv.bei * satzDauer : Infinity
  const kvBis = kvVon + 2.5
  const wackel = neuerZufall(keim('wackeln', seed))
  const wf = Array.from({ length: 4 }, () => ({ f: wackel.range(0.8, 3), p: wackel.range(0, 6.28) }))
  const kameraBei = (t: number): KameraEinstellung => {
    if (!kv || t < kvVon) return a.kam
    const ziel = { ...a.kam, azimut: kv.azimut, abstand: kv.abstand, hoehe: kv.hoehe }
    if (t >= kvBis) return ziel
    const u = minRuck((t - kvVon) / (kvBis - kvVon))
    const sh = Math.sin(Math.PI * u)
    const w = (j: number) => Math.sin(2 * Math.PI * wf[j].f * t + wf[j].p)
    return {
      ...a.kam,
      azimut: lerp(a.kam.azimut, ziel.azimut, u) + 12 * sh * w(0),
      abstand: lerp(a.kam.abstand, ziel.abstand, u),
      hoehe: lerp(a.kam.hoehe, ziel.hoehe, u) + 0.25 * sh,
      neigung: 25 * sh * w(1),
      rollen: 20 * sh * w(2),
    }
  }
  // Geschätzte Tiefe: eigener Zufallsstrom, x/y bleiben unverändert (R12.19a).
  const tiefenModell = sz.tiefe ?? STANDARD_TIEFENMODELL
  const tiefenZufall = neuerZufall(keim('tiefe', seed, sz.uebung ?? sz.stoerung ?? '-', sz.koerper ?? 'mittel', sz.perspektive ?? '-', tiefenModell.id))
  const tiefenZustand = neueTiefe()
  const rauschA = neuesRauschen()
  const rauschB = neuesRauschen()
  const bilder: Bild[] = []
  const winkel: WahreWinkel[] = []
  const personWechsel: { von: number; bis: number }[] = []
  let wechselSeit: number | null = null
  for (const t of ts) {
    const p = poseBei(a, t)
    const g = gelenke(p, a.k)
    winkel.push(wahreWinkel(g))
    const kam = kameraBei(t)
    const r = kam === a.kam ? rk : rahmen(kam, a.bezug)
    const verdeckt = new Set<number>()
    for (const v of verdeckungen) if (t >= v.von && t < v.bis) for (const i of v.punkte) verdeckt.add(i)
    let punkte: ProjLandmark[] | null = bild(mediapipe33(g), { rumpfX: g.rumpfAchsen.x, beckenX: g.beckenAchsen.x }, kam, r, t, fehler, rauschA, z, verdeckt)
    // Zweite Person: im Fenster liefert die Erkennung (mit Flackern an den Rändern) die andere Person.
    let wechsel = false
    if (zweitFenster && zweiteBahn) {
      const tv = t - zweiteBahn.t0
      if (tv >= 0 && tv <= zweiteBahn.v.dauer) {
        const q = zweiteBahn.v.pose(tv)
        const q2: Pose = { ...q, gier: zweiteBahn.gier, wurzel: add(zweiteBahn.start, mul(v3(rk.rechts.x, 0, rk.rechts.z), q.wurzel.x)) }
        q2.wurzel = { ...q2.wurzel, y: q.wurzel.y }
        const g2 = gelenke(q2, zweiteK)
        const imFenster = t >= zweitFenster.von && t < zweitFenster.bis
        const rand = Math.min(Math.abs(t - zweitFenster.von), Math.abs(t - zweitFenster.bis)) < 0.3
        wechsel = imFenster ? !rand || z.chance(0.6) : rand && z.chance(0.3)
        const p2 = bild(mediapipe33(g2), { rumpfX: g2.rumpfAchsen.x, beckenX: g2.beckenAchsen.x }, kam, r, t, fehler, rauschB, z, new Set())
        if (wechsel) punkte = p2
      }
    }
    if (wechsel && wechselSeit == null) wechselSeit = t
    if (!wechsel && wechselSeit != null) {
      personWechsel.push({ von: wechselSeit, bis: t })
      wechselSeit = null
    }
    if (punkte) {
      let lo = Infinity
      let hi = -Infinity
      for (const q of punkte) {
        lo = Math.min(lo, q.y)
        hi = Math.max(hi, q.y)
      }
      const zg = schaetzeTiefe(punkte, t, Math.max(0.05, ((hi - lo) * kam.hoeheBild) / kam.breite), fehler.rauschen, tiefenModell, tiefenZustand, tiefenZufall)
      punkte = punkte.map((q, i) => ({ ...q, zGeschaetzt: zg[i] }))
    }
    if (bz.keinePerson && z.chance(bz.keinePerson)) punkte = null
    bilder.push({ t, punkte })
  }
  if (wechselSeit != null) personWechsel.push({ von: wechselSeit, bis: a.dauer })
  const abschnitte: Abschnitt[] = a.teile.map((t) => ({ art: t.art, name: t.name, von: t.von, bis: t.von + t.dauer }))
  const bedingung: Record<string, string | number | boolean> = {
    perspektive: sz.perspektive ?? (UEBUNG_BY_ID.get(sz.uebung ?? '')?.ansicht === 'frontal' ? 'frontal' : 'seitlich'),
    fps: bz.fps,
    streuung: bz.streuung ?? 0,
    verlust: bz.verlust ?? 0,
    luecken: bz.luecken ? bz.luecken.rate : 0,
    rauschen: fehler.rauschen,
    tempo: sz.tempo ?? 1,
    abstand: Math.round(a.kam.abstand * 10) / 10,
    hoehe: a.kam.hoehe,
    neigung: a.kam.neigung,
    format: a.kam.breite > a.kam.hoeheBild ? 'quer' : 'hoch',
  }
  if (sz.verdeckung) bedingung.verdeckung = `${sz.verdeckung.art}:${sz.verdeckung.anteil}`
  if (sz.kurzSatz != null) bedingung.kurzSatz = String(sz.kurzSatz)
  if (sz.teilwdh?.length) bedingung.teilwdh = sz.teilwdh.map((t) => t.anteil).join('/')
  if (sz.zweitePerson) bedingung.zweitePerson = true
  if (sz.kameraVersetzt) bedingung.kameraVersetzt = true
  if (sz.mitten?.length) bedingung.mitten = sz.mitten.map((m) => m.stoerung).join('/')
  if (sz.vorher?.length) bedingung.vorher = sz.vorher.join('/')
  if (sz.nachher?.length) bedingung.nachher = sz.nachher.join('/')
  return {
    id: `${sz.uebung ?? sz.stoerung}|${sz.koerper ?? 'mittel'}|${bedingung.perspektive}|${bz.fps}|${seed}`,
    herkunft: 'synthetisch',
    bewegung: sz.uebung ?? sz.stoerung ?? 'unbekannt',
    art: sz.uebung ? 'uebung' : 'stoerung',
    koerper: a.k.id,
    kamera: a.kam,
    bedingung,
    seitenverhaeltnis: seitenverhaeltnis(a.kam),
    bilder,
    wahrheit: { wiederholungen: wdh, phasen, abschnitte, verdeckungen, personWechsel, winkel },
  }
}
