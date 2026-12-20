import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { counterSummary } from '../../src/domain/repCounter'
import { EVAL_METHODS, prepareSequence, STANDARD_METHOD } from '../../src/domain/motionPipeline'
import { finishSession, mainCounter, methodCounts, startSession, stepSession } from '../../src/domain/motionSession'
import { aufnahme } from './aufnahme'
import { TIEFENMODELLE } from './tiefe'
import { UEBUNGEN } from './uebungen'
import { alleRegeln, eingabe, regelFuer, zaehle } from './zaehler'

/**
 * Ein Weg (R12.19a): Prüfstand, Prüfmodus und App zählen über dieselbe
 * Vorverarbeitung (`src/domain/motionPipeline.ts`: Skelettmodul,
 * Tiefenverlässlichkeit) und dieselben Sitzungsschritte
 * (`src/domain/motionSession.ts`).
 *
 * - Gleiche Eingabe → gleiches Ergebnis über beide Einstiege: der Prüfstand
 *   (`zaehle`, vorverarbeitete Bilder + `countPrepared`) und der Ablauf der
 *   App (`startSession` → `stepSession` je Bild → `finishSession`, wie
 *   `CameraCounter`), für jedes Verfahren.
 * - Der Quelltext von `CameraCounter`, `CalibrationScreen` und Prüfstand ruft
 *   diesen Weg auf und keinen eigenen Zähler daneben.
 */

const regel = (id: string) => alleRegeln().find((r) => r.id === id)!
const FAELLE = [
  { uebung: 'kniebeuge', regel: 'back_squat', perspektive: 'seitlich' as const },
  { uebung: 'kniebeuge', regel: 'back_squat', perspektive: 'schraeg' as const },
  { uebung: 'bizepscurl', regel: 'biceps_curl', perspektive: 'frontal' as const },
]

test.describe('Ein Vorverarbeitungsweg für Prüfstand, Prüfmodus und App (R12.19a)', () => {
  test('gleiche Eingabe, gleiches Ergebnis: Prüfstand (zaehle) und App-Ablauf (stepSession)', () => {
    let gezaehlt = 0
    for (const f of FAELLE) {
      const a = aufnahme({ uebung: f.uebung, perspektive: f.perspektive, koerper: 'mittel', seed: 101, tiefe: TIEFENMODELLE.mittel })
      const r = regel(f.regel)
      // App-Ablauf: alle drei Verfahren parallel wie im Prüfmodus.
      let s = startSession(r.regel, { parallel: true })
      for (let i = 0; i < a.bilder.length; i++) s = stepSession(s, eingabe(a, i), { count: true }).state
      const fertig = finishSession(s)
      const app = methodCounts(fertig)
      for (const m of EVAL_METHODS) {
        const bank = zaehle(a, r, false, { verfahren: m })
        expect(app[m], `${f.uebung}/${f.perspektive}/${m}`).toBe(bank.wdh.length)
        // Ganze Wiederholungen samt Merkmalen und Urteilen, nicht nur die Zahl.
        let nur = startSession(r.regel, { method: m })
        for (let i = 0; i < a.bilder.length; i++) nur = stepSession(nur, eingabe(a, i), { count: true }).state
        const summe = counterSummary(mainCounter(finishSession(nur)))
        expect(JSON.stringify(summe.reps), `${f.uebung}/${f.perspektive}/${m}`).toBe(JSON.stringify(bank.wdh))
        expect(summe.skipped.length).toBe(bank.verworfen.length)
      }
      gezaehlt += app[STANDARD_METHOD] ?? 0
    }
    // Der Vergleich ist nicht leer: es wurde gezählt.
    expect(gezaehlt).toBeGreaterThan(0)
  })

  test('Teilwiederholungsschutz (R13.22-T): App-Ablauf und Prüfstand verwerfen dieselben Zyklen aus demselben Grund', () => {
    let verworfen = 0
    for (const id of ['schulterdruecken', 'frontkniebeuge', 'kabelrudern']) {
      const u = UEBUNGEN.find((x) => x.id === id)!
      const r = regelFuer(u.bibliothek)!
      const a = aufnahme({ uebung: u.id, perspektive: u.ansicht, seed: 11, wdh: 8, teilwdh: [{ nach: 2, anteil: 0.35 }, { nach: 5, anteil: 0.55 }] })
      let s = startSession(r.regel, { method: STANDARD_METHOD })
      for (let i = 0; i < a.bilder.length; i++) s = stepSession(s, eingabe(a, i), { count: true }).state
      const summe = counterSummary(mainCounter(finishSession(s)))
      const bank = zaehle(a, r)
      expect(summe.reps.length, id).toBe(bank.wdh.length)
      expect(summe.skipped.map((x) => x.assessment.reason ?? '–')).toEqual(bank.verworfen.map((x) => x.grund))
      verworfen += summe.skipped.filter((x) => x.assessment.reason === 'partialRep').length
    }
    expect(verworfen).toBeGreaterThan(0)
  })

  test('Vorverarbeitung ist rein und ausserhalb der App aufrufbar (prepareSequence = Schritt für Schritt)', () => {
    const a = aufnahme({ uebung: 'kniebeuge', perspektive: 'schraeg', koerper: 'gross', seed: 103, tiefe: TIEFENMODELLE.mittel })
    const inputs = a.bilder.map((_, i) => eingabe(a, i))
    const x = prepareSequence(inputs)
    const y = prepareSequence(inputs)
    expect(JSON.stringify(x)).toBe(JSON.stringify(y))
    // 2D-Punkte tragen keine Tiefe (Rückfallverfahren unabhängig von der Tiefenqualität).
    expect(x.every((f) => f.points['2d'] == null || f.points['2d'].every((p) => p.z === undefined))).toBe(true)
    // Räumlich nimmt die geschätzte Tiefe, adaptiv nur einen Teil davon.
    const mitZ = (k: 'raeumlich' | 'adaptiv') => x.reduce((n, f) => n + (f.points[k]?.filter((p) => p.z != null).length ?? 0), 0)
    expect(mitZ('raeumlich')).toBeGreaterThan(0)
    expect(mitZ('adaptiv')).toBeLessThanOrEqual(mitZ('raeumlich'))
  })

  test('Quelltext: CameraCounter, Kalibrierung und Prüfstand rufen diesen Weg auf, keinen Zähler daneben', () => {
    const ohneKommentare = (f: string) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    const cam = ohneKommentare('src/features/workout/CameraCounter.tsx')
    expect(cam).toMatch(/from '@\/domain\/motionSession'/)
    expect(cam).toMatch(/stepSession\(session\.current, \{ t: now \/ 1000, aspect, image: raw, world \}, \{ count: counting \}\)/)
    expect(cam).toMatch(/lm = stepped\.landmarks/)
    expect(cam).toMatch(/counter\.current = mainCounter\(session\.current\)/)
    expect(cam).toMatch(/finishSession\(session\.current\)/)
    // Kein eigener Zähler, keine Punkte an der Vorverarbeitung vorbei.
    expect(cam).not.toMatch(/\bstepCounter\(|\bstartCounter\(|\bfinishCounter\(|appLandmarks|\.detect\(/)
    // Teilwiederholungsschutz: die App setzt keine eigene Schwelle (nur der Prüfstand darf ihn abschalten).
    expect(cam).not.toMatch(/partialShare|partialRepCheck/)
    const kal = ohneKommentare('src/features/workout/CalibrationScreen.tsx')
    expect(kal).toMatch(/stepPipeline\(pipe, /)
    expect(kal).not.toMatch(/detector\.detect\(/)
    // Referenzwiederholungen (R12.19c) zählen über denselben Sitzungsweg, nicht mit eigenem Zähler.
    expect(kal).toMatch(/stepSession\(r\.session, /)
    expect(kal).not.toMatch(/\bstepCounter\(|startCounter\(/)
    const bank = ohneKommentare('tests/motion/zaehler.ts')
    expect(bank).toMatch(/from '\.\.\/\.\.\/src\/domain\/motionSession'/)
    expect(bank).toMatch(/countPrepared\(s, f\)/)
    expect(bank).not.toMatch(/\bstepCounter\(|appLandmarks/)
  })

  test('Quelltext (R12.19f): Biomechanik-Prüfstand und Benchmark-Laufzeit gehen denselben Weg wie die App', () => {
    const ohneKommentare = (f: string) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    // Biomechanik-Prüfstand (`analyse`): Sammler und Zähler bekommen die vorverarbeiteten Punkte, wie in CameraCounter.
    const bio = ohneKommentare('tests/biomechSynth.ts')
    expect(bio).toMatch(/stepSession\(s, \{ t: f\.t, aspect, image: f\.lm, world: null \}, \{ count: true \}\)/)
    expect(bio).toMatch(/pushBiomechFrame\(bio, f\.t, lm, null, aspect\)/)
    expect(bio).not.toMatch(/\bstepCounter\(|\bstartCounter\(|pushBiomechFrame\(bio, f\.t, f\.lm/)
    // Benchmark-Laufzeit für reale Datensätze (R13.5): eine Vorverarbeitung je Bild, jede Regel zählt deren Punkte.
    const lauf = ohneKommentare('tools/motion-validation/inference/seite/appAdapter.ts')
    expect(lauf).toMatch(/stepPipeline\(pipe, /)
    expect(lauf).toMatch(/countPrepared\(L\.session, step\.frame\)/)
    expect(lauf).not.toMatch(/\bstepCounter\(|appLandmarks\(/)
  })

  test('Quelltext (R12.19f): Kalibrierung lädt dieselbe Erkennung wie der Zähler (Kamera, Modell, Rechenweg, Auflösung)', () => {
    // Referenzen gelten nur für dasselbe Modell (`referenceFor`): lädt die Kalibrierung ein anderes als der
    // Satz, wird keine Referenz je verwendet.
    for (const f of ['src/features/workout/CameraCounter.tsx', 'src/features/workout/CalibrationScreen.tsx']) {
      const code = readFileSync(f, 'utf8')
      expect(code, f).toMatch(/useState\(\(\) => effectiveConfig\(loadCameraSettings\(\)\)\)/)
      expect(code, f).toMatch(/loadPoseDetector\(\{ model: config\.model, delegate: config\.delegate \}\)/)
      expect(code, f).toMatch(/width: \{ ideal: config\.width \}, height: \{ ideal: config\.height \}/)
      expect(code, f).not.toMatch(/loadPoseDetector\(\)/)
    }
  })
})
