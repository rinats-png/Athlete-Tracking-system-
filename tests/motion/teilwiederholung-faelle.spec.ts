import { expect, test } from '@playwright/test'
import { counterSummary, partialRepCheck, PARTIAL_REP_MIN_SHARE, type Rep } from '../../src/domain/repCounter'
import * as kern from '../../tools/motion-validation/varianten/kern'
import { countPrepared, finishSession, mainCounter, startSession, type MotionSession } from '../../src/domain/motionSession'
import { aufnahme } from './aufnahme'
import { UEBUNG_BY_ID } from './uebungen'
import { regelFuer, vorverarbeitet, zaehle } from './zaehler'

/**
 * Prüffälle zum Teilwiederholungsschutz 1.3.0 (Anweisung Punkt 7, R13.22-T).
 *
 * Die ERWARTUNGEN kommen aus der Spezifikation (docs/r13/r13-22-teilwiederholung.md §1–§2,
 * Schwelle `0,5 × Median der bereits gezählten Wiederholungen des Satzes`, strikt kleiner),
 * nicht aus dem Code abgeschrieben.
 *
 * Weicht das Verhalten ab, ist das ein BEFUND:
 * - Ist die Abweichung eine dokumentierte Grenze, steht der ideale Fall als `test.fail(…, Begründung)`
 *   und daneben ein Fall, der das tatsächliche Verhalten festhält (gleiche Grenze, zweimal sichtbar).
 * - Die Erwartung wird nie angepasst, um einen Befund grün zu machen.
 *
 * Zwei Ebenen:
 * A. Regel auf Wiederholungsumfängen (Grad): `partialRepCheck` in der Reihenfolge, in der `admitRep` sie aufruft
 *    (nur gezählte Wiederholungen im Bezug). Erlaubt Abfolgen, die der Generator nicht ausdrücken kann
 *    (schrittweise Ermüdung, Ausreißer in der Referenz).
 * B. Synthetische Aufnahmen (Generator, Seed 11) durch den Zähler: Satzlängen 1 und 2, Teilwiederholungen
 *    am Satzanfang, Wechsel, individuell verkürzter Satz.
 */

/** Wiederholungsumfänge der Reihe nach durch die Regel des Zählers (wie `admitRep`: nur gezählte im Bezug). */
function folge(roms: number[], share: number = PARTIAL_REP_MIN_SHARE): { gezaehlt: number[]; verworfen: number[] } {
  const gezaehlt: { romDeg: number }[] = []
  const verworfen: number[] = []
  for (const r of roms) {
    if (partialRepCheck(gezaehlt, r, share)) verworfen.push(r)
    else gezaehlt.push({ romDeg: r })
  }
  return { gezaehlt: gezaehlt.map((x) => x.romDeg), verworfen }
}

test.describe('A · Regel auf Wiederholungsumfängen', () => {
  test('Satz mit nur einer Wiederholung: die erste zählt (kein Bezug)', () => {
    expect(folge([100])).toEqual({ gezaehlt: [100], verworfen: [] })
    expect(partialRepCheck([], 20)).toBeNull()
  })

  test('Satz mit nur zwei Wiederholungen: volle, dann Teil → Teil verworfen', () => {
    expect(folge([100, 40])).toEqual({ gezaehlt: [100], verworfen: [40] })
  })

  test('Satz mit nur zwei Wiederholungen: Grenze genau bei der Hälfte (strikt kleiner)', () => {
    expect(folge([100, 50]).gezaehlt).toEqual([100, 50])
    expect(folge([100, 49.9]).verworfen).toEqual([49.9])
  })

  test('Erste Wiederholung unvollständig: ideal verworfen — Befund, kein Bezug bei der ersten', () => {
    test.fail(true, 'Befund: die erste Wiederholung eines Satzes hat keinen Bezug und zählt (docs §1, §7). Nur die absolute Untergrenze 35° wirkt.')
    expect(folge([40, 100])).toEqual({ gezaehlt: [100], verworfen: [40] })
  })

  test('Erste Wiederholung unvollständig: tatsächliches Verhalten (festgehalten)', () => {
    expect(folge([40, 100])).toEqual({ gezaehlt: [40, 100], verworfen: [] })
  })

  test('Erste zwei Wiederholungen unvollständig: ideal verworfen — Befund, gleiche Grenze', () => {
    test.fail(true, 'Befund: ohne gezählte Wiederholung kein Bezug; die zweite Teilwiederholung hat als Bezug die erste Teilwiederholung (Median 40).')
    expect(folge([40, 40, 100, 100])).toEqual({ gezaehlt: [100, 100], verworfen: [40, 40] })
  })

  test('Erste zwei Wiederholungen unvollständig: tatsächliches Verhalten (festgehalten)', () => {
    expect(folge([40, 40, 100, 100])).toEqual({ gezaehlt: [40, 40, 100, 100], verworfen: [] })
  })

  test('Wechsel zwischen vollständigen und verkürzten Wiederholungen: Teile verworfen, Ganze zählen', () => {
    // Bezug bleibt bei 100 (Median der gezählten), 60 liegt darüber, 45 und 40 darunter.
    const r = folge([100, 45, 100, 60, 100, 40, 100])
    expect(r.verworfen).toEqual([45, 40])
    expect(r.gezaehlt).toEqual([100, 100, 60, 100, 100])
  })

  test('Ermüdung: schrittweise Verringerung von 100 auf 45 — ideal unter 50 % des Ausgangs verworfen — Befund', () => {
    test.fail(true, 'Befund/Grenze: der Bezug ist der Median des laufenden Satzes und wandert mit ihm; eine schleichende Abnahme wird nicht als Teilwiederholung erkannt (docs §7).')
    const roms = Array.from({ length: 12 }, (_, i) => 100 - 5 * i)
    const r = folge(roms)
    expect(r.verworfen).toEqual([45])
  })

  test('Ermüdung: tatsächliches Verhalten — alle zwölf zählen, der Bezug folgt dem Satz nach unten', () => {
    const roms = Array.from({ length: 12 }, (_, i) => 100 - 5 * i)
    expect(folge(roms)).toEqual({ gezaehlt: roms, verworfen: [] })
  })

  test('Bewusst verkürzter Satz (Klasse 3, ganzer Satz kurz): zählt vollständig', () => {
    expect(folge([60, 60, 60, 60, 60, 60, 60, 60]).gezaehlt).toHaveLength(8)
    expect(folge([45, 45, 46, 44, 45, 45, 46, 45]).verworfen).toEqual([])
  })

  test('Individuell eingeschränkter Bewegungsumfang (Konstanz um 70°, leichte Streuung): zählt vollständig', () => {
    expect(folge([70, 66, 72, 68, 70, 69, 71, 67]).verworfen).toEqual([])
  })

  test('Ausreißer hoch in den Referenzwiederholungen: Bezug bleibt, volle zählen, echte Teilwiederholung verworfen', () => {
    // Median von [100,100,170,100,100] = 100; der hohe Ausreißer bleibt gezählt und senkt den Bezug nicht.
    const r = folge([100, 100, 170, 100, 100, 45])
    expect(r.gezaehlt).toEqual([100, 100, 170, 100, 100])
    expect(r.verworfen).toEqual([45])
  })

  test('Ausreißer tief am Satzanfang: ideal wird die echte Teilwiederholung 45 verworfen — Befund', () => {
    test.fail(true, 'Befund/Grenze: ein zu flacher erster Zyklus ohne Bezug wird gezählt; bei zwei Referenzwerten ist der Median das Mittel (70), die Schwelle sinkt auf 35° und 45° zählt.')
    expect(folge([40, 100, 45]).verworfen).toEqual([45])
  })

  test('Ausreißer tief am Satzanfang: tatsächliches Verhalten (festgehalten)', () => {
    expect(folge([40, 100, 45])).toEqual({ gezaehlt: [40, 100, 45], verworfen: [] })
  })

  test('Ausreißer hoch am Satzanfang (zu großer erster Zyklus, z. B. Gegenbewegung mitgezählt): ideal zählen alle vollen — Befund', () => {
    test.fail(true, 'Befund/Grenze: ein erster gezählter Zyklus, der mehr als doppelt so groß ist wie die volle Wiederholung, setzt den Bezug so hoch, dass alle folgenden vollen Wiederholungen verworfen werden (Median = Ausreißer).')
    expect(folge([90, 40, 40, 40]).gezaehlt).toEqual([90, 40, 40, 40])
  })

  test('Ausreißer hoch am Satzanfang: tatsächliches Verhalten (festgehalten): nur der Ausreißer zählt', () => {
    expect(folge([90, 40, 40, 40])).toEqual({ gezaehlt: [90], verworfen: [40, 40, 40] })
  })

  test('Schwelle: 0,5 und Median sind unverändert', () => {
    expect(PARTIAL_REP_MIN_SHARE).toBe(0.5)
  })
})

// ---- B · Synthetische Aufnahmen durch den Zähler ----------------------------------------------

/**
 * Liegestütz (`push_up`): hier erkennt der Zähler die 35-%-Wegteile als eigene Zyklen (Bankdrücken
 * und Kniebeuge tun es nicht: Bankdrücken lässt sie ganz weg, Kniebeuge verwirft sie vorher mit
 * «kneeAndHip»). Der Weganteil 0,35 ergibt hier ca. 50 % des Gelenkwinkels (48° von 95°), also an der Schwelle.
 */
const u = UEBUNG_BY_ID.get('liegestuetz')!
const regel = regelFuer(u.bibliothek)!

/** Zählereignisse und Teilwiederholungen (verworfen, Grund `partialRep`) für eine Aufnahme. */
function lauf(sz: Parameters<typeof aufnahme>[0], schutz?: number | null) {
  const a = aufnahme({ uebung: 'liegestuetz', perspektive: u.ansicht, seed: 11, ...sz })
  const l = zaehle(a, regel, false, schutz === undefined ? {} : { partialShare: schutz })
  return { wdh: l.ereignisse.length, verworfenPartial: l.verworfen.filter((x) => x.grund === 'partialRep').length, l }
}

test.describe('B · Synthetische Aufnahmen (Liegestütz, Generator Seed 11, 8 Wiederholungen)', () => {
  test('Satz mit nur einer Wiederholung: eine Zählung, nichts verworfen', () => {
    const r = lauf({ wdh: 1 })
    expect(r.wdh).toBe(1)
    expect(r.verworfenPartial).toBe(0)
  })

  test('Satz mit nur zwei Wiederholungen, zweite unvollständig: die unvollständige zählt nicht', () => {
    const r = lauf({ wdh: 2, teilwdh: [{ nach: 1, anteil: 0.35 }] })
    expect(r.verworfenPartial).toBe(1)
    expect(r.wdh).toBe(2)
  })

  test('Vollständiger Satz: nichts verworfen; gleiche Zählung mit und ohne Schutz', () => {
    const mit = lauf({ wdh: 8 })
    const ohne = lauf({ wdh: 8 }, null)
    expect(mit.verworfenPartial).toBe(0)
    expect(mit.wdh).toBe(8)
    expect(ohne.wdh).toBe(8)
  })

  test('Erste Wiederholung unvollständig: ideal nicht gezählt — Befund (kein Bezug bei der ersten)', () => {
    test.fail(true, 'Befund: die erste Teilwiederholung (48° statt ca. 95°) hat keinen Bezug und zählt. Ideal: 8 Zählungen.')
    expect(lauf({ wdh: 8, teilwdh: [{ nach: 0, anteil: 0.35 }] }).wdh).toBe(8)
  })

  test('Erste Wiederholung unvollständig: tatsächliches Verhalten (festgehalten): 9 Zählungen', () => {
    expect(lauf({ wdh: 8, teilwdh: [{ nach: 0, anteil: 0.35 }] }).wdh).toBe(9)
  })

  test('Erste zwei Wiederholungen unvollständig: ideal 8 Zählungen — Befund (zweiter Bezug ist der erste Teil)', () => {
    test.fail(true, 'Befund: der Bezug der zweiten Teilwiederholung ist der Mittelwert aus erstem Teil und voller Wiederholung (71,5°); 48° liegt darüber.')
    expect(lauf({ wdh: 8, teilwdh: [{ nach: 0, anteil: 0.35 }, { nach: 1, anteil: 0.35 }] }).wdh).toBe(8)
  })

  test('Erste zwei Wiederholungen unvollständig: tatsächliches Verhalten (festgehalten): 10 Zählungen', () => {
    expect(lauf({ wdh: 8, teilwdh: [{ nach: 0, anteil: 0.35 }, { nach: 1, anteil: 0.35 }] }).wdh).toBe(10)
  })

  test('Wechsel zwischen vollständigen und 35-%-Wiederholungen: ideal alle drei Teile verworfen — Befund an der Schwelle', () => {
    test.fail(true, 'Befund: der Teil nach Wiederholung 1 hat 48° gegen einen Bezug von 95° — knapp über 50 % (Weganteil ≠ Winkelanteil). Ideal: 3 verworfen.')
    expect(lauf({ wdh: 8, teilwdh: [{ nach: 1, anteil: 0.35 }, { nach: 3, anteil: 0.35 }, { nach: 5, anteil: 0.35 }] }).verworfenPartial).toBe(3)
  })

  test('Wechsel zwischen vollständigen und 35-%-Wiederholungen: tatsächliches Verhalten (festgehalten): 2 verworfen, 9 Zählungen', () => {
    const r = lauf({ wdh: 8, teilwdh: [{ nach: 1, anteil: 0.35 }, { nach: 3, anteil: 0.35 }, { nach: 5, anteil: 0.35 }] })
    expect(r.verworfenPartial).toBe(2)
    expect(r.wdh).toBe(9)
  })

  test('Bewusst verkürzter Satz (Klasse 3, Weganteil 0,7): zählt vollständig, der Schutz verwirft nichts', () => {
    const r = lauf({ wdh: 8, kurzSatz: 0.7 })
    expect(r.verworfenPartial).toBe(0)
    expect(r.wdh).toBe(8)
  })
})

test.describe('C · Gleiche Eingabe, gleiche Entscheidung: Prüfstand, Prüfmodus, App', () => {
  const faelle: { name: string; sz: Parameters<typeof aufnahme>[0] }[] = [
    { name: 'voll', sz: { wdh: 8 } },
    { name: 'zweite Teil', sz: { wdh: 2, teilwdh: [{ nach: 1, anteil: 0.35 }] } },
    { name: 'Wechsel', sz: { wdh: 8, teilwdh: [{ nach: 1, anteil: 0.35 }, { nach: 3, anteil: 0.35 }, { nach: 5, anteil: 0.35 }] } },
    { name: 'verkürzt 0,7', sz: { wdh: 8, kurzSatz: 0.7 } },
  ]

  for (const f of faelle) {
    test(`Satz «${f.name}»: App-Ablauf = Prüfmodus (Hauptverfahren) = Prüfstand mit Schutz 0,5 (gleiche Punkte, gleiche Entscheidungen)`, () => {
      const a = aufnahme({ uebung: 'liegestuetz', perspektive: u.ansicht, seed: 11, ...f.sz })
      const frames = vorverarbeitet(a, '2d')
      // App-Ablauf (CameraCounter): startSession → countPrepared je Bild → finishSession.
      let app = startSession(regel.regel, {})
      for (const fr of frames) app = countPrepared(app, fr)
      app = finishSession(app)
      // Prüfmodus: derselbe Weg mit allen Verfahren parallel; das Hauptverfahren muss gleich zählen.
      let pm = startSession(regel.regel, { method: '2d', parallel: true })
      for (const fr of frames) pm = countPrepared(pm, fr)
      pm = finishSession(pm)
      // Prüfstand mit Schutz (partialShare 0,5), Eingabe = dieselben vorverarbeiteten Punkte.
      const bilder = frames.map((fr) => ({ t: fr.t, punkte: fr.points['2d'] }))
      const stand = kern.zaehle(bilder, regel.id, a.seitenverhaeltnis, { partialShare: 0.5 })

      const appSum = counterSummary(mainCounter(app))
      const reps = (x: MotionSession) => mainCounter(x).reps.reps.map((r: Rep) => r.romDeg)
      const gruende = (x: MotionSession) => mainCounter(x).reps.skipped.map((c) => c.assessment.reason ?? '–')
      expect(reps(pm)).toEqual(reps(app))
      expect(counterSummary(mainCounter(pm)).rejected).toEqual(appSum.rejected)
      expect(stand.wdh.map((r) => r.romDeg)).toEqual(reps(app))
      expect(stand.verworfen.map((c) => c.assessment.reason ?? '–')).toEqual(gruende(app))
    })
  }

  test('Prüfstand OHNE Schutz (partialShare null, Standard des Kerns) zählt die Teilwiederholung mit; die App verwirft sie', () => {
    const a = aufnahme({ uebung: 'liegestuetz', perspektive: u.ansicht, seed: 11, wdh: 2, teilwdh: [{ nach: 1, anteil: 0.35 }] })
    const frames = vorverarbeitet(a, '2d')
    const bilder = frames.map((fr) => ({ t: fr.t, punkte: fr.points['2d'] }))
    const ohne = kern.zaehle(bilder, regel.id, a.seitenverhaeltnis)
    let app = startSession(regel.regel, {})
    for (const fr of frames) app = countPrepared(app, fr)
    app = finishSession(app)
    expect(ohne.wdh.length).toBe(3)
    expect(mainCounter(app).reps.reps.length).toBe(2)
    expect(counterSummary(mainCounter(app)).rejected.partialRep).toBe(1)
  })
})
