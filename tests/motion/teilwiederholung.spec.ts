import { readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { counterSummary, PARTIAL_REP_MIN_SHARE, partialRepCheck } from '../../src/domain/repCounter'
import { comparableKey, hasPartialRepGuard, MOTION_ALGO_VERSION, type MotionSetSummaryV1 } from '../../src/domain/motionRecord'
import { finishSession, mainCounter, startSession, stepSession } from '../../src/domain/motionSession'
import { eigeneFaelle } from '../../tools/motion-validation/varianten/synthetik'
import { aufnahme, type Szenario } from './aufnahme'
import { zaehlvergleich } from './matrix'
import { unterstuetzt } from './pruefdaten'
import { UEBUNGEN } from './uebungen'
import { alleRegeln, eingabe, regelFuer, zaehle } from './zaehler'

/**
 * Teilwiederholungsschutz (R13.22-T): Zyklen mit Umfang unter der Hälfte des
 * Medians der bisher gezählten Wiederholungen des Satzes zählen nicht
 * (`partialRep`). Bezug ist der eigene Satz, nie eine Norm.
 *
 * Vier Klassen, die dieser Prüffall trennt:
 * 1. vollständige Wiederholung        → zählt (Sätze `voll`, `schnell`);
 * 2. unvollständige Wiederholung      → zählt nicht (Sätze `teilwdh`: 35 % und 55 % Weg);
 * 3. bewusst verkürzte Wiederholung   → zählt, wenn der ganze Satz kurz ist (`kurz0.7`, `kurz0.5`);
 * 4. nicht zuverlässig auswertbar     → bleibt «nicht bewertbar» (Messqualität), wird nicht beschuldigt.
 *
 * Gemessen wird «richtig erkannt» (`korrekt`: ein gezähltes Ereignis liegt in
 * einer wahren Wiederholung) getrennt von der Gesamtzahl: eine Scheinbewegung
 * gezählt bei verworfener echter Wiederholung gäbe die richtige Summe mit
 * falschem Inhalt — dort ist `korrekt` kleiner als die Zahl.
 *
 * «ohne» = `partialShare: null` (nur Prüfstand), «mit» = der Weg der App.
 */

type Fall = 'voll' | 'schnell' | 'kurz0.7' | 'kurz0.5' | 'teilwdh'
const SZ: Record<Fall, Szenario> = {
  voll: {},
  schnell: { tempo: 0.45, tempoStreuung: 0.05 },
  'kurz0.7': { kurzSatz: 0.7 },
  'kurz0.5': { kurzSatz: 0.5 },
  teilwdh: { teilwdh: [{ nach: 2, anteil: 0.35 }, { nach: 5, anteil: 0.55 }] },
}

interface Zahlen { n: number; korrekt: number; fp: number; fn: number; teilGezaehlt: number }
interface Zeile { uebung: string; regel: string; fall: Fall; wahr: number; ohne: Zahlen; mit: Zahlen; verworfenPartial: number }

let tabelle: Zeile[] | null = null
function messen(): Zeile[] {
  if (tabelle) return tabelle
  const out: Zeile[] = []
  for (const u of UEBUNGEN) {
    const r = regelFuer(u.bibliothek)
    if (!r || !unterstuetzt(r, u.ansicht)) continue
    for (const fall of Object.keys(SZ) as Fall[]) {
      const a = aufnahme({ uebung: u.id, perspektive: u.ansicht, seed: 11, wdh: 8, ...SZ[fall] })
      const zahlen = (l: ReturnType<typeof zaehle>): Zahlen & { wahr: number } => {
        const v = zaehlvergleich(a, l)
        return { wahr: v.wahr, n: l.ereignisse.length, korrekt: v.korrekt, fp: v.falschPositiv, fn: v.uebersehen, teilGezaehlt: v.teilwdhGezaehlt }
      }
      const aus = zaehle(a, r, false, { partialShare: null })
      const an = zaehle(a, r)
      const o = zahlen(aus)
      const m = zahlen(an)
      out.push({ uebung: u.id, regel: r.id, fall, wahr: m.wahr, ohne: o, mit: m, verworfenPartial: an.verworfen.filter((x) => x.grund === 'partialRep').length })
    }
  }
  tabelle = out
  if (process.env.KYDON_TABELLE) writeFileSync(process.env.KYDON_TABELLE, JSON.stringify(out, null, 1))
  return out
}
const je = (fall: Fall) => messen().filter((z) => z.fall === fall)

test.describe.configure({ mode: 'serial' })

test.describe('Teilwiederholungsschutz: Prüfung der Regel', () => {
  test('Bezug: Median der bisher gezählten Wiederholungen, strikt unter der Hälfte', () => {
    expect(PARTIAL_REP_MIN_SHARE).toBe(0.5)
    const reps = [{ romDeg: 80 }, { romDeg: 90 }, { romDeg: 100 }]
    // Median 90 → Schwelle 45; genau auf der Schwelle zählt, darunter nicht.
    expect(partialRepCheck(reps, 45)).toBeNull()
    expect(partialRepCheck(reps, 44)).toEqual({ romDeg: 44, refDeg: 90, refReps: 3, minShare: 0.5, minDeg: 45 })
    // Der Median schützt gegen eine einzelne große Ausnahme in der Vergangenheit.
    expect(partialRepCheck([{ romDeg: 40 }, { romDeg: 42 }, { romDeg: 120 }], 30)).toBeNull()
    // Ohne gezählte Wiederholung gibt es keinen Bezug: der erste Zyklus eines Satzes wird nie verworfen.
    expect(partialRepCheck([], 5)).toBeNull()
    // Anderer Anteil (nur Prüfstand) und ungültiger Anteil.
    expect(partialRepCheck(reps, 50, 0.6)?.minDeg).toBe(54)
    expect(partialRepCheck(reps, 1, 0)).toBeNull()
  })

  test('verworfene Teilwiederholung: Grund, Wert und Schwelle stehen in der Bewertung, die Zählung bleibt sauber', () => {
    const u = UEBUNGEN.find((x) => x.id === 'schulterdruecken')!
    const r = regelFuer(u.bibliothek)!
    const a = aufnahme({ uebung: u.id, perspektive: u.ansicht, seed: 11, wdh: 8, ...SZ.teilwdh })
    let s = startSession(r.regel)
    for (let i = 0; i < a.bilder.length; i++) s = stepSession(s, eingabe(a, i), { count: true }).state
    const sum = counterSummary(mainCounter(finishSession(s)))
    const teil = sum.skipped.filter((k) => k.assessment.reason === 'partialRep')
    expect(teil.length).toBeGreaterThanOrEqual(1)
    for (const k of teil) {
      const p = k.assessment.partial!
      expect(k.assessment.verdict).toBe('rejected')
      expect(p.romDeg).toBe(k.romDeg)
      expect(p.minShare).toBe(0.5)
      expect(p.minDeg).toBeCloseTo(0.5 * p.refDeg, 1)
      expect(p.romDeg).toBeLessThan(p.minDeg)
      expect(p.refReps).toBeGreaterThan(0)
      // Bezug aus den davor gezählten Wiederholungen
      const davor = sum.reps.filter((x) => x.endT <= k.startT + 1e-9).map((x) => x.romDeg)
      expect(davor.length).toBe(p.refReps)
    }
    // Verworfene Zyklen zählen nicht und gehen nicht in den Bezug ein.
    expect(sum.reps.every((x, i) => x.index === i + 1)).toBe(true)
  })

  test('der erste gezählte Zyklus eines Satzes wird nicht beurteilt (kein Bezug)', () => {
    const u = UEBUNGEN.find((x) => x.id === 'schulterdruecken')!
    const r = regelFuer(u.bibliothek)!
    // Eine Teilwiederholung ZU BEGINN (vor der ersten vollen): sie ist der erste Zyklus und zählt — bekannte Grenze.
    const a = aufnahme({ uebung: u.id, perspektive: u.ansicht, seed: 11, wdh: 6, teilwdh: [{ nach: 0, anteil: 0.55 }] })
    const l = zaehle(a, r)
    const v = zaehlvergleich(a, l)
    expect(l.verworfen.filter((x) => x.grund === 'partialRep').length).toBe(0)
    expect(v.teilwdhGezaehlt).toBe(1)
    expect(v.korrekt).toBe(6)
  })

  test('Sätze ohne Schutz (Prüfstand, partialShare null) verhalten sich wie vor R13.22-T', () => {
    const u = UEBUNGEN.find((x) => x.id === 'schulterdruecken')!
    const r = regelFuer(u.bibliothek)!
    const a = aufnahme({ uebung: u.id, perspektive: u.ansicht, seed: 11, wdh: 8, ...SZ.teilwdh })
    const aus = zaehle(a, r, false, { partialShare: null })
    expect(aus.verworfen.some((x) => x.grund === 'partialRep')).toBe(false)
    expect(zaehle(a, r).ereignisse.length).toBeLessThan(aus.ereignisse.length)
  })
})

test.describe('Teilwiederholungsschutz: alle zählbaren Übungen (synthetisch, 8 Wiederholungen, je Übung in ihrer Ansicht)', () => {
  test.beforeAll(() => {
    test.setTimeout(900_000)
    messen()
  })

  test('Klasse 1: vollständige Wiederholungen — keine richtig erkannte geht verloren, keine Fehlzählung kommt dazu', () => {
    expect(je('voll').length).toBeGreaterThanOrEqual(23)
    for (const z of [...je('voll'), ...je('schnell')]) {
      expect(z.mit.korrekt, `${z.uebung}/${z.fall}`).toBe(z.ohne.korrekt)
      expect(z.mit.fp, `${z.uebung}/${z.fall}`).toBeLessThanOrEqual(z.ohne.fp)
      expect(z.mit.fn, `${z.uebung}/${z.fall}`).toBe(z.ohne.fn)
    }
  })

  test('Klasse 3: bewusst verkürzte Sätze (ganzer Satz kurz) zählen weiter — Bezug ist der eigene Satz', () => {
    // Bekannter Verlust, ehrlich ausgewiesen: Ausfallschritt mit 70 % Weg liefert schon ohne Schutz nur Bruchstücke
    // (5 von 8); eines davon (Umfang 43° gegen 84–88°) liegt unter der Hälfte und fällt weg.
    const BEKANNT: Record<string, number> = { 'ausfallschritt/kurz0.7': 1 }
    for (const z of [...je('kurz0.7'), ...je('kurz0.5')]) {
      const erlaubt = BEKANNT[`${z.uebung}/${z.fall}`] ?? 0
      expect(z.ohne.korrekt - z.mit.korrekt, `${z.uebung}/${z.fall}`).toBeLessThanOrEqual(erlaubt)
      expect(z.mit.fp, `${z.uebung}/${z.fall}`).toBeLessThanOrEqual(z.ohne.fp)
    }
    // Die Mehrzahl der Übungen zählt den kurzen Satz vollständig (Schutz ohne Wirkung).
    const voll = je('kurz0.7').filter((z) => z.mit.korrekt === z.wahr && z.mit.n === z.wahr)
    expect(voll.length).toBeGreaterThanOrEqual(14)
    // Teilwiederholungs-Bezugsgröße ist der Satz: kein einziger konsistent kurzer Satz wird wegen «zu kurz» verworfen,
    // außer dem Bruchstück im Ausfallschritt.
    const verworfen = [...je('kurz0.7'), ...je('kurz0.5')].filter((z) => z.verworfenPartial > 0).map((z) => `${z.uebung}/${z.fall}`)
    expect(verworfen).toEqual(['ausfallschritt/kurz0.7'])
  })

  test('Klasse 2: unvollständige Wiederholungen (35 % und 55 % Weg) — weniger Fehlzählungen, richtig Erkanntes bleibt', () => {
    let vorher = 0
    let nachher = 0
    for (const z of je('teilwdh')) {
      expect(z.mit.korrekt, z.uebung).toBe(z.ohne.korrekt)
      expect(z.mit.fp, z.uebung).toBeLessThanOrEqual(z.ohne.fp)
      vorher += z.ohne.fp
      nachher += z.mit.fp
    }
    expect(vorher - nachher).toBeGreaterThanOrEqual(7)
    // Grenze der Stufe 0,5: eine Teilwiederholung mit mehr als der Hälfte des Wegs (55 %) zählt weiterhin — nicht überall verworfen.
    expect(nachher).toBeGreaterThan(0)
  })
})

test.describe('Teilwiederholungsschutz: eigene Fälle der Varianten-Auswertung (R13.20-K)', () => {
  test('schnelle Wiederholungen (Kettlebell-Schwung u. a., Tempo 0,45): 18 von 18 Sätzen exakt', () => {
    const alle = alleRegeln()
    const faelle = eigeneFaelle('voll').filter((f) => f.gruppe === 'schnell')
    expect(faelle.length).toBe(18)
    let exakt = 0
    let korrekt = 0
    for (const f of faelle) {
      const r = alle.find((x) => x.id === f.regel)!
      const l = zaehle(f.x.a, r)
      const v = zaehlvergleich(f.x.a, l)
      if (v.erkannt === v.wahr && v.korrekt === v.wahr) exakt++
      korrekt += v.korrekt
    }
    expect(exakt).toBe(18)
    expect(korrekt).toBe(144)
  })

  test('Teilwiederholungen (35 % und 55 % Weg): weniger Fehlzählungen als ohne Schutz, richtig Erkanntes unverändert', () => {
    const alle = alleRegeln()
    const faelle = eigeneFaelle('voll').filter((f) => f.gruppe === 'teilwdh')
    expect(faelle.length).toBe(18)
    let fpOhne = 0
    let fpMit = 0
    for (const f of faelle) {
      const r = alle.find((x) => x.id === f.regel)!
      const o = zaehlvergleich(f.x.a, zaehle(f.x.a, r, false, { partialShare: null }))
      const m = zaehlvergleich(f.x.a, zaehle(f.x.a, r))
      expect(m.korrekt, f.id).toBe(o.korrekt)
      fpOhne += o.falschPositiv
      fpMit += m.falschPositiv
    }
    // R13.20-K (nachgestellt am Varianten-Kern): 26 → 12; hier derselbe Weg über die App.
    expect(fpOhne).toBe(26)
    expect(fpMit).toBe(12)
  })
})

test.describe('Teilwiederholungsschutz: Versionskennung', () => {
  test('Zählfassung 1.2.0; ältere Sätze bleiben lesbar und gelten als anderes Verfahren', () => {
    expect(MOTION_ALGO_VERSION).toBe('1.2.0')
    expect(hasPartialRepGuard(MOTION_ALGO_VERSION)).toBe(true)
    expect(hasPartialRepGuard('1.1.0')).toBe(false)
    expect(hasPartialRepGuard('1.0.0')).toBe(false)
    expect(hasPartialRepGuard('1.10.0')).toBe(true)
    expect(hasPartialRepGuard('2.0.0')).toBe(true)
    expect(hasPartialRepGuard(null)).toBe(false)
    expect(hasPartialRepGuard('unbekannt')).toBe(false)
    const satz = (algo: string) => ({ rule: 'back_squat', unit: 'deg', algo, model: 'm', qual: null }) as unknown as MotionSetSummaryV1
    // Sätze verschiedener Fassung werden nicht miteinander verglichen (kein Trend über den Wechsel hinweg).
    expect(comparableKey(satz('1.1.0'))).not.toBe(comparableKey(satz(MOTION_ALGO_VERSION)))
    expect(comparableKey(satz(MOTION_ALGO_VERSION))).toBe(comparableKey(satz(MOTION_ALGO_VERSION)))
  })
})

test.describe('Teilwiederholungsschutz: Texte und Oberfläche', () => {
  const SPRACHEN = ['de', 'en', 'es', 'fr', 'da', 'nb', 'nl', 'sv']
  const hole = (o: unknown, pfad: string): unknown => pfad.split('.').reduce<unknown>((x, k) => (x as Record<string, unknown> | undefined)?.[k], o)
  const SCHLUESSEL: Record<string, string[]> = {
    'motionModel.partial': ['{{rom}}', '{{ref}}', '{{min}}'],
    'motionModel.partialHint': [],
    'feedback.sum.maybePartial': ['{{count}}', '{{maybe}}'],
    'motionModel.partialLog': [],
    'motionModel.partialItem': ['{{time}}', '{{rom}}', '{{ref}}', '{{min}}'],
    'motionModel.reason.partialRep': [],
    'deviceCheck.metric.partialReps': [],
  }

  test('alle acht Sprachen tragen die Texte samt Platzhaltern', () => {
    for (const l of SPRACHEN) {
      const d = JSON.parse(readFileSync(`src/i18n/${l}.extra.json`, 'utf8'))
      for (const [k, platzhalter] of Object.entries(SCHLUESSEL)) {
        const v = hole(d, k)
        expect(typeof v, `${l}:${k}`).toBe('string')
        expect((v as string).trim().length, `${l}:${k}`).toBeGreaterThan(3)
        for (const p of platzhalter) expect(v as string, `${l}:${k}`).toContain(p)
      }
    }
  })

  test('Texte sind nicht wertend: kein «falsch», «Fehler», «schlecht» (Klasse 3 nicht beschuldigen)', () => {
    const verboten = /falsch|fehler|schlecht|mangelhaft|wrong|bad\b|error|mistake|incorrect|faulty/i
    for (const l of SPRACHEN) {
      const d = JSON.parse(readFileSync(`src/i18n/${l}.extra.json`, 'utf8'))
      for (const k of ['motionModel.partial', 'motionModel.partialHint', 'motionModel.reason.partialRep']) {
        expect(hole(d, k) as string, `${l}:${k}`).not.toMatch(verboten)
      }
    }
  })

  test('Training: Hinweis und ±1-Korrektur bleiben; Prüfmodus zeigt Wert und Schwelle', () => {
    const ohne = (f: string) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    const cam = ohne('src/features/workout/CameraCounter.tsx')
    expect(cam).toMatch(/data-testid="camera-partial-hint"/)
    expect(cam).toMatch(/data-testid="camera-partials"/)
    // Der Prüfmodus-Teil hängt an der Aufzeichnung (telemetry), der Hinweis nicht.
    expect(cam).toMatch(/telemetry && /)
    expect(cam).toMatch(/setAdjust/)
    expect(ohne('src/features/pruefmodus/DeviceCheckParts.tsx')).toMatch(/testId="devicecheck-partials"/)
  })
})
