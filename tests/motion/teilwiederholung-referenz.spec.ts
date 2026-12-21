import { expect, test } from '@playwright/test'
import { partialRepCheck, PARTIAL_REP_MIN_SHARE } from '../../src/domain/repCounter'
import {
  admitSatz,
  bezug,
  C_OBERGRENZE,
  D_ANPASSUNG,
  fortschreiben,
  FORT_MAX,
  KAL_MAX_STREUUNG,
  MIN_KAL,
  robusteKalibrierung,
  SCHWELLE,
  uebungsStartwert,
  vorsatzReferenz,
  type VarianteId,
} from '../../tools/motion-validation/teilwdh-hybrid/referenz'
import { auswerten, bewerte, FAELLE, GRUPPEN, KONTEXTE, lauf, LAEUFE, VARIANTEN, vergleich, fehler } from '../../tools/motion-validation/teilwdh-hybrid/faelle'

/**
 * R13-Q Phase 1: Prototyp der hybriden individuellen Referenz (Konzept und Auswertung:
 * docs/r13/teilwiederholung-hybrid.md). Keine Produktübernahme: `src/domain` bleibt unverändert.
 *
 * Geprüft wird:
 * 1. Variante A ist 1.3.0: der Prototyp entscheidet bitgleich wie die echte `partialRepCheck`.
 * 2. Die Schutzregeln (Mindestzahl, Ausreißer, Streuung, Begrenzung, Rückfall, Zurücksetzen).
 * 3. Die Auswertung: keine Variante erfüllt die Übernahme-Regel. Ändert sich das, schlägt dieser Test an.
 * Befunde (Grenzen der Varianten) stehen als Prüffall, der das tatsächliche Verhalten festhält.
 */

/** Die echte 1.3.0-Regel, wie `admitRep` sie anwendet: nur gezählte Wiederholungen im Bezug. */
function produkt(umfaenge: number[]): boolean[] {
  const gezaehlt: { romDeg: number }[] = []
  return umfaenge.map((u) => {
    if (partialRepCheck(gezaehlt, u, PARTIAL_REP_MIN_SHARE)) return false
    gezaehlt.push({ romDeg: u })
    return true
  })
}

test.describe('1 · Variante A ist die Medianlösung 1.3.0', () => {
  test('Entscheidungen wie partialRepCheck in allen synthetischen Läufen', () => {
    for (const fall of FAELLE)
      for (let nr = 0; nr < LAEUFE; nr++) {
        const l = lauf(fall, nr)
        expect(admitSatz(l.umfaenge, 'A').entscheide, `${fall.id} #${nr}`).toEqual(produkt(l.umfaenge))
      }
  })

  test('Schwelle 0,5 unverändert; die echte Konstante stimmt überein', () => {
    expect(SCHWELLE).toBe(PARTIAL_REP_MIN_SHARE)
    expect(SCHWELLE).toBe(0.5)
  })

  test('Ohne Kontext ist jede Variante gleich A (Rückfall auf 1.3.0)', () => {
    const umf = [100, 40, 100, 95, 60, 100]
    for (const v of VARIANTEN) expect(admitSatz(umf, v, {}).entscheide, v).toEqual(admitSatz(umf, 'A').entscheide)
  })
})

test.describe('2 · Schutzregeln der Referenz', () => {
  test('Kalibrierung braucht mindestens MIN_KAL plausible Wiederholungen', () => {
    expect(robusteKalibrierung([100, 100])).toBeNull()
    expect(robusteKalibrierung([100, 101, 99])?.ref).toBe(100)
  })

  test('Ausreißer in der Kalibrierung fallen heraus (mehr als 20 % vom Median)', () => {
    expect(robusteKalibrierung([100, 100, 100, 170])).toEqual({ ref: 100, n: 3 })
    // Mit nur drei Werten bleibt nach dem Ausreißerfilter zu wenig: keine Kalibrierung.
    expect(robusteKalibrierung([100, 100, 170])).toBeNull()
  })

  test('Zu stark streuende Kalibrierung zählt nicht (Streuung über KAL_MAX_STREUUNG)', () => {
    expect(KAL_MAX_STREUUNG).toBe(0.25)
    expect(robusteKalibrierung([100, 115, 135, 120])).toBeNull()
  })

  test('Frühere Sätze: mindestens zwei Sätze mit je MIN_VORSATZ_WDH gezählten Wiederholungen', () => {
    expect(MIN_KAL).toBe(3)
    expect(vorsatzReferenz({ vorsaetze: [[100, 100, 100]] })).toBeNull()
    expect(vorsatzReferenz({ vorsaetze: [[100, 100], [100, 100, 100]] })).toBeNull()
    expect(vorsatzReferenz({ vorsaetze: [[100, 100, 100], [90, 100, 110]] })).toBe(100)
  })

  test('Vorsätze anderer Übung oder Perspektive gehen nicht ein (Aufrufer reicht nur den Schlüssel durch)', () => {
    // Der Schlüssel ist Sache des Aufrufers. Diese Funktion nimmt nur, was ihr übergeben wird:
    // mit leerem Kontext gilt A, egal was andere Schlüssel enthalten.
    expect(bezug('E', [], {})).toBeNull()
  })

  test('C: der Bezug weicht höchstens C_OBERGRENZE vom Satzmedian ab', () => {
    expect(C_OBERGRENZE).toBe(0.25)
    // Kalibrierung 200, Satz 100: Mischung 150, begrenzt auf 125.
    expect(bezug('C', [100], { kalibrierung: [200, 200, 200] })).toBe(125)
    // Kalibrierung 50: Mischung 75, innerhalb der Grenze.
    expect(bezug('C', [100], { kalibrierung: [50, 50, 50] })).toBe(75)
  })

  test('D: die Kalibrierung passt den Übungsstartwert nur innerhalb D_ANPASSUNG an', () => {
    expect(D_ANPASSUNG).toBe(0.25)
    const k = { vorsaetze: [[100, 100, 100], [100, 100, 100]], kalibrierung: [200, 200, 200] }
    expect(uebungsStartwert(k)).toBe(100)
    expect(bezug('D', [], k)).toBe(125)
  })

  test('Fortschreibung einer gespeicherten Referenz höchstens ±FORT_MAX je Satzende (kein schleichendes Nachziehen)', () => {
    expect(FORT_MAX).toBe(0.1)
    expect(fortschreiben(100, 200)).toBeCloseTo(110, 9)
    expect(fortschreiben(100, 50)).toBeCloseTo(90, 9)
    expect(fortschreiben(100, 104)).toBeCloseTo(104, 9)
  })

  test('Die externe Referenz bleibt während eines Satzes fest (nicht bei jeder Wiederholung nachgezogen)', () => {
    const k = { kalibrierung: [100, 100, 100] }
    // Nach einer vollen 130 darf sich der Kalibrierbezug nicht ändern: B bleibt bei 100.
    expect(bezug('B', [130, 130], k)).toBe(100)
  })

  test('Zurücksetzen: ohne Kalibrierung und Vorsätze gilt wieder A', () => {
    const umf = [100, 100, 45, 100]
    expect(admitSatz(umf, 'B', {}).entscheide).toEqual(admitSatz(umf, 'A', {}).entscheide)
    expect(admitSatz(umf, 'D', {}).entscheide).toEqual(admitSatz(umf, 'A', {}).entscheide)
  })

  test('Keine Bewertung kleinerer Bewegungsweiten als Ermüdung: ein stetiger Abfall wird nicht verworfen, solange er über der Schwelle liegt', () => {
    const roms = [100, 95, 90, 85, 80, 75, 70, 65, 60]
    expect(admitSatz(roms, 'A').gezaehlt).toHaveLength(9)
  })
})

test.describe('3 · Auswertung: Übernahme-Regel', () => {
  const t = auswerten()

  test('Die Auswertung umfasst alle Fallgruppen, Kontexte und Varianten', () => {
    expect(GRUPPEN).toHaveLength(6)
    expect(KONTEXTE).toHaveLength(4)
    expect(VARIANTEN).toEqual(['A', 'B', 'C', 'D', 'E'])
    const alle = FAELLE.length * LAEUFE
    for (const k of KONTEXTE)
      for (const g of GRUPPEN) {
        const z = t.A[k][g]
        expect(z.richtig + z.verwVoll + z.richtigVerworfen + z.verbleibend + z.messfehlerGezaehlt + z.messfehlerVerworfen).toBeGreaterThan(0)
      }
    expect(alle).toBeGreaterThan(0)
  })

  test('Keine Variante erfüllt die Übernahme-Regel (sonst bleibt 1.3.0)', () => {
    for (const v of ['B', 'C', 'D', 'E'] as VarianteId[]) expect(vergleich(t, v).vorschlag, v).toBe(false)
  })

  test('Verschlechterungen je Variante sind dokumentiert (Ergebnis festgehalten)', () => {
    // Ermüdung: ein früherer voller Satz (100) als Bezug verwirft die Abfall-Wiederholungen unter 50 %.
    expect(vergleich(t, 'E').schlechter).toEqual(expect.arrayContaining(['vorsaetze/ermuedung (+120)', 'beides/ermuedung (+120)']))
    // Bewusst verkürzt und eingeschränkt: eine alte Kalibrierung auf 100 verwirft die kurze Bewegung ganz.
    expect(vergleich(t, 'B').schlechter).toEqual(expect.arrayContaining(['kalib/verkuerzt (+320)', 'kalib/eingeschraenkt (+320)']))
  })

  test('Verbesserungen je Variante sind belegt: die erste Wiederholung wird mit Referenz beurteilt', () => {
    expect(fehler(t.B.kalib.erste)).toBeLessThan(fehler(t.A.kalib.erste))
    expect(fehler(t.E.vorsaetze.erste)).toBeLessThan(fehler(t.A.vorsaetze.erste))
    expect(vergleich(t, 'B').besser).toEqual(expect.arrayContaining(['kalib/erste', 'kalib/ausreisser']))
  })

  test('Ohne Kontext (Kaltstart) ist jede Variante bitgleich zu A', () => {
    for (const v of VARIANTEN) expect(t[v].kalt).toEqual(t.A.kalt)
  })

  test('Befund: C sperrt sich, wenn der erste Zyklus schon gegen die Kalibrierung fällt', () => {
    // Ohne gezählte Wiederholung ist der Bezug die Kalibrierung. Fällt die erste echte Wiederholung
    // darunter, wird sie nicht gezählt; ohne gezählte Wiederholung wandert der Bezug nie. Die Sperre
    // ist im Verfahren nicht aufgelöst (Schutz nötig, siehe Konzept, Abschnitt Befunde).
    expect(admitSatz([45, 45, 45, 45], 'C', { kalibrierung: [100, 100, 100] }).gezaehlt).toEqual([])
    expect(admitSatz([45, 45, 45, 45], 'A', { kalibrierung: [100, 100, 100] }).gezaehlt).toEqual([45, 45, 45, 45])
  })

  test('Die Zählung einer Wiederholung steht auf der Wahrheit des Falls, nicht auf der Entscheidung', () => {
    const fall = FAELLE.find((f) => f.id === 'erste-1')!
    const l = lauf(fall, 0)
    const z = bewerte(l, 'A', l.kontext.kalt)
    expect(z.verwVoll).toBe(0)
    expect(z.verbleibend).toBe(1)
  })
})
