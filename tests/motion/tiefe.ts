/**
 * Tiefenrauschmodell des Prüfstands (R12.19a).
 *
 * Die Pose-Erkennung schätzt die Tiefe z aus einem einzigen Bild. Der
 * Generator kennt die wahre Tiefe (`ProjLandmark.z`, rauschfrei) — damit zu
 * zählen wäre eine theoretische Obergrenze, keine Prüfung (Befund R12.18 A).
 * Dieses Modul erzeugt daraus eine GESCHÄTZTE Tiefe `zGeschaetzt` mit den
 * Fehlerarten, die eine monokulare Schätzung hat:
 *
 * - Rauschen deutlich größer als in x/y: `faktor` × das Bildrauschen des
 *   Generators (Standard 4), zeitlich korreliert mit `tau` (Standard 0,3 s,
 *   träger als das Zittern in x/y mit 0,1 s).
 * - Verdeckte oder abgewandte Punkte (Sichtbarkeit < 0,5): `verdecktFaktor`
 *   mal so viel Rauschen.
 * - Ausreißer: je Punkt und Bild mit Wahrscheinlichkeit `ausreisser` ein Sprung
 *   von `ausreisserHoehe` × Körperhöhe (Standardabweichung).
 * - Seitenverwechslung der Tiefe: je Gruppe (Arme, Beine) `tauschRate` Tausche
 *   je Sekunde, je 0,2–0,8 s lang: links und rechts haben die Tiefe getauscht.
 * - Maßstabsfehler je Aufnahme («up to scale»): z × gleichverteilt
 *   `massstab` (Standard 0,7–1,3) — unterschiedliche Körperproportionen und
 *   Abstände schätzt die Erkennung nicht metrisch.
 *
 * DIE ZAHLEN SIND ANNAHMEN, KEINE MESSUNG DER ERKENNUNG. Sie sind bewusst
 * ungünstiger als das Bildrauschen gewählt («z-Rauschen deutlich größer als
 * xy»); docs/r12/raeumlich.md §2 zeigt die Ergebnisse auch für ein leichteres
 * und ein schwereres Modell. Welches stimmt, zeigt erst der Echtgeräte-
 * Prüfmodus (Rohdaten mit z, `RawCapture` v2).
 *
 * Eigener Zufallsstrom: x, y und Sichtbarkeit jeder Aufnahme bleiben genau wie
 * ohne dieses Modul (die Verwechslungsmatrix ändert sich dadurch nicht).
 */
import type { Zufall } from './mathe'

export interface Tiefenmodell {
  id: string
  faktor: number
  tau: number
  verdecktFaktor: number
  ausreisser: number
  ausreisserHoehe: number
  tauschRate: number
  massstab: [number, number]
}

export const TIEFENMODELLE: Record<'leicht' | 'mittel' | 'schwer', Tiefenmodell> = {
  leicht: { id: 'leicht', faktor: 2, tau: 0.2, verdecktFaktor: 1.5, ausreisser: 0.002, ausreisserHoehe: 0.08, tauschRate: 0.02, massstab: [0.85, 1.15] },
  mittel: { id: 'mittel', faktor: 4, tau: 0.3, verdecktFaktor: 2.5, ausreisser: 0.005, ausreisserHoehe: 0.15, tauschRate: 0.05, massstab: [0.7, 1.3] },
  schwer: { id: 'schwer', faktor: 8, tau: 0.4, verdecktFaktor: 3, ausreisser: 0.01, ausreisserHoehe: 0.25, tauschRate: 0.1, massstab: [0.6, 1.4] },
}
export const STANDARD_TIEFENMODELL = TIEFENMODELLE.mittel

const PAARE: Record<'arme' | 'beine', [number, number][]> = {
  arme: [[13, 14], [15, 16], [17, 18], [19, 20], [21, 22]],
  beine: [[25, 26], [27, 28], [29, 30], [31, 32]],
}

export interface Tiefenzustand {
  e: number[]
  t: number | null
  massstab: number | null
  tauschBis: Record<'arme' | 'beine', number>
}
export const neueTiefe = (): Tiefenzustand => ({ e: new Array(33).fill(0), t: null, massstab: null, tauschBis: { arme: -Infinity, beine: -Infinity } })

/**
 * Geschätzte Tiefe für ein Bild. `z` = wahre relative Tiefe je Punkt
 * (Maßstab der Bildbreite), `koerperBreiten` = Körperhöhe im Bild in
 * Bildbreiten, `rauschen` = Bildrauschen des Generators (Anteil der
 * Körperhöhe).
 */
export function schaetzeTiefe(
  punkte: readonly { z: number; visibility: number }[],
  t: number,
  koerperBreiten: number,
  rauschen: number,
  m: Tiefenmodell,
  st: Tiefenzustand,
  zz: Zufall,
): number[] {
  st.massstab ??= zz.range(m.massstab[0], m.massstab[1])
  const dt = st.t == null ? 1 : Math.max(0, t - st.t)
  st.t = t
  const rho = Math.exp(-dt / m.tau)
  const neu = Math.sqrt(Math.max(0, 1 - rho * rho))
  for (const g of ['arme', 'beine'] as const) {
    if (t > st.tauschBis[g] && zz.chance(1 - Math.exp(-m.tauschRate * dt))) st.tauschBis[g] = t + zz.range(0.2, 0.8)
  }
  const sigma = m.faktor * rauschen * koerperBreiten
  const out = punkte.map((p, i) => {
    st.e[i] = rho * st.e[i] + neu * zz.gauss()
    let v = p.z * (st.massstab as number) + sigma * (p.visibility < 0.5 ? m.verdecktFaktor : 1) * st.e[i]
    if (zz.chance(m.ausreisser)) v += zz.gauss() * m.ausreisserHoehe * koerperBreiten
    return v
  })
  for (const g of ['arme', 'beine'] as const) {
    if (t <= st.tauschBis[g]) for (const [l, r] of PAARE[g]) [out[l], out[r]] = [out[r], out[l]]
  }
  return out
}
