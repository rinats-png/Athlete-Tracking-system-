import { expect, test } from '@playwright/test'
import { aufnahme, type Perspektive } from './aufnahme'
import { KOERPERBAUTEN } from './koerper'
import { BEKANNTE_GRENZEN, bekannteGrenze } from './matrix'
import { UEBUNG_BY_ID } from './uebungen'
import { alleRegeln, regelFuer, zaehle } from './zaehler'

/**
 * Negativfälle der Übungserkennung (R12.3) — mit dem UNABHÄNGIGEN Generator
 * dieses Ordners nachgeprüft, was R12.2 für seine Verwechslungspaare angibt
 * (docs/r12/bewegungsmodelle.md §6, dazu die Fehlzählungen der externen
 * Prüfung R11 aus §1/§5): Wird Übung X ausgeführt und die Regel von Y
 * gewählt, zählt die App nichts.
 *
 * Bedingungen: die Ansicht, die die Regel verlangt (seitlich bzw. von vorn),
 * alle fünf Körperbauten, 8 Wiederholungen, Rauschen und Bildzeit wie in
 * Teil A der Matrix. Erwartung: 0 Zählungen.
 *
 * Paare, die R12.2 bewusst NICHT trennt (§6 «alle», §4 Grenzen), stehen
 * hier mit derselben Erwartung, aber als erwartetes Scheitern
 * (`test.fail`) mit Fundstelle: sie laufen mit, werden weder übersprungen
 * noch gelockert, und ein Prüffall schlägt an, sobald die Grenze behoben ist
 * (dann die Markierung entfernen).
 */

interface Paar {
  ausgefuehrt: string
  regel: string
  quelle: string
}

const NEIN: Paar[] = [
  // §6 Verwechslungspaare mit «nein»
  { ausgefuehrt: 'kniebeuge', regel: 'deadlift', quelle: '§6' },
  { ausgefuehrt: 'kreuzheben', regel: 'back_squat', quelle: '§6' },
  { ausgefuehrt: 'kreuzheben', regel: 'front_squat', quelle: '§6' },
  { ausgefuehrt: 'schulterdruecken', regel: 'bench_press', quelle: '§6' },
  { ausgefuehrt: 'bankdruecken', regel: 'shoulder_press', quelle: '§6' },
  { ausgefuehrt: 'latzug', regel: 'pull_up', quelle: '§6' },
  { ausgefuehrt: 'step_up', regel: 'lunge', quelle: '§6' },
  { ausgefuehrt: 'glute_bridge', regel: 'hip_thrust', quelle: '§6' },
  { ausgefuehrt: 'seitheben', regel: 'jumping_jack', quelle: '§6 (Seitheben bis Schulterhöhe)' },
  { ausgefuehrt: 'hampelmann', regel: 'butterfly', quelle: '§6' },
  { ausgefuehrt: 'seitheben', regel: 'butterfly', quelle: '§6' },
  { ausgefuehrt: 'schulterdruecken', regel: 'clean_and_jerk', quelle: '§6' },
  { ausgefuehrt: 'bizepscurl', regel: 'shoulder_press', quelle: '§6' },
  { ausgefuehrt: 'bizepscurl', regel: 'bent_over_row', quelle: '§6' },
  { ausgefuehrt: 'bizepscurl', regel: 'push_up', quelle: '§6' },
  { ausgefuehrt: 'kabelrudern', regel: 'biceps_curl', quelle: '§6' },
  // Externe Prüfung R11: Bizepscurls unter Kabelrudern, Butterfly, Umsetzen und Stoßen, Kettlebell Clean & Press
  { ausgefuehrt: 'bizepscurl', regel: 'seated_cable_row', quelle: '§1, §6' },
  { ausgefuehrt: 'bizepscurl', regel: 'butterfly', quelle: '§1, §6' },
  { ausgefuehrt: 'bizepscurl', regel: 'clean_and_jerk', quelle: '§1, §6' },
  { ausgefuehrt: 'bizepscurl', regel: 'kettlebell_clean_press', quelle: '§1, §6' },
]

/** §6 «alle» bzw. «6»: bewusst nicht behoben. */
const BEKANNT: Paar[] = [
  { ausgefuehrt: 'klimmzug', regel: 'lat_pulldown', quelle: '§6' },
  { ausgefuehrt: 'kniebeuge', regel: 'lunge', quelle: '§6' },
  { ausgefuehrt: 'kniebeuge', regel: 'squat_jump', quelle: '§6' },
  { ausgefuehrt: 'strecksprung', regel: 'back_squat', quelle: '§6' },
]

const ANSICHT: Record<string, Perspektive> = { side: 'seitlich', front: 'frontal', any: 'seitlich' }

/** Zählungen der Regel über alle Körperbauten, in der Ansicht der Regel. */
function zaehlungen(p: Paar): { gesamt: number; je: string } {
  const r = alleRegeln().find((x) => x.id === p.regel)
  expect(r, `Regel ${p.regel} im Katalog`).toBeTruthy()
  const je: string[] = []
  let gesamt = 0
  KOERPERBAUTEN.forEach((k, i) => {
    const a = aufnahme({ uebung: p.ausgefuehrt, perspektive: ANSICHT[r!.regel.view], koerper: k.id, seed: 300 + i })
    const n = zaehle(a, r!).ereignisse.length
    gesamt += n
    je.push(`${k.id} ${n}/${a.wahrheit.wiederholungen.length}`)
  })
  return { gesamt, je: je.join(', ') }
}

test.describe('Negativfälle: R12.2-Verwechslungspaare, unabhängiger Generator', () => {
  for (const p of NEIN) {
    test(`${p.ausgefuehrt} unter ${p.regel} zählt nicht (bewegungsmodelle.md ${p.quelle})`, () => {
      expect(UEBUNG_BY_ID.has(p.ausgefuehrt)).toBe(true)
      const z = zaehlungen(p)
      expect(z.gesamt, `Zählungen je Körperbau: ${z.je}`).toBe(0)
    })
  }

  for (const p of BEKANNT) {
    test(`${p.ausgefuehrt} unter ${p.regel}: bekannte Grenze (bewegungsmodelle.md ${p.quelle})`, () => {
      test.fail(true, `Bekannte Grenze, bewusst nicht behoben: docs/r12/bewegungsmodelle.md ${p.quelle}`)
      // Dieselbe Liste kennzeichnet die Zelle in der Matrix.
      expect(bekannteGrenze(p.ausgefuehrt, p.regel), 'in BEKANNTE_GRENZEN').not.toBeNull()
      const z = zaehlungen(p)
      expect(z.gesamt, `Zählungen je Körperbau: ${z.je}`).toBe(0)
    })
  }

  test('Medizinball-Brustwurf hat keine Kameraregel (Würfe zählt die Kamera nicht, §5)', () => {
    const u = UEBUNG_BY_ID.get('medizinball_brustwurf')!
    expect(regelFuer(u.bibliothek)).toBeNull()
  })

  test('jede bekannte Grenze der Matrix ist eine Zelle aus §4/§6, nicht aus den «nein»-Paaren', () => {
    for (const p of NEIN) expect(bekannteGrenze(p.ausgefuehrt, p.regel), `${p.ausgefuehrt} × ${p.regel}`).toBeNull()
    expect(BEKANNTE_GRENZEN.every((g) => g.quelle.startsWith('bewegungsmodelle.md'))).toBe(true)
  })
})
