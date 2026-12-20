import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { flatPoints } from '../../src/lib/pose'
import { appLandmarks, type Landmark } from '../../src/domain/repCounter'
import { AUFSTELLHILFE, neueAuswertung } from '../../tools/motion-validation/inference/seite/appAdapter'
import { aufnahme } from '../motion/aufnahme'
import { alleRegeln, zaehle } from '../motion/zaehler'

/**
 * R13.5 Gleichheitsprüfung: Die Benchmark-Laufzeit rechnet wie die App.
 * Prüfstand und App dürfen nie wieder verschieden rechnen (R12.18, Befund A).
 *
 * 1. Dieselbe Punktfolge durch den Adapter der Laufzeit und durch den
 *    App-Pfad des Prüfstands (`tests/motion/zaehler.ts`, die Aufrufe von
 *    CameraCounter) ergibt dieselbe Zählung, dieselben Zeitpunkte und
 *    dieselben Wiederholungswerte.
 * 2. Die Laufzeit zählt mit `appLandmarks(detectPose().image)`, die App ohne
 *    Prüfmodus mit `detect()` = `flatPoints`: dieselben Punkte.
 * 3. Die Konstanten und Aufrufe des Kamerazählers stimmen mit dem Adapter überein.
 * 4. Liegen reale Ergebnisse vor (KYDON_DATEN), wird je Video die gespeicherte
 *    Punktfolge in Node erneut durch den Adapter geschickt: dieselbe Zählung
 *    wie im Browser beim Erkennen.
 */

const regel = (id: string) => alleRegeln().find((r) => r.id === id)!

test.describe('Benchmark-Laufzeit rechnet wie die App (R13.5)', () => {
  for (const f of [
    { uebung: 'kreuzheben', regel: 'deadlift', bib: 'EX_STR_BAR_003_KREUZHEBEN', perspektive: 'seitlich' as const },
    { uebung: 'rumaenisches_kreuzheben', regel: 'hip_hinge', bib: 'EX_STR_BAR_004_RUMANISCHES_KREUZHEBEN', perspektive: 'seitlich' as const },
    { uebung: 'rumaenisches_kreuzheben', regel: 'hip_hinge', bib: 'EX_STR_BAR_004_RUMANISCHES_KREUZHEBEN', perspektive: 'schraeg' as const },
  ]) {
    test(`Punktfolge ${f.uebung} ${f.perspektive}: Adapter = Prüfstand (${f.regel})`, () => {
      for (const seed of [101, 102, 103]) {
        const a = aufnahme({ uebung: f.uebung, perspektive: f.perspektive, koerper: 'mittel', seed, wdh: 4 })
        const app = zaehle(a, regel(f.regel))
        const aw = neueAuswertung([f.bib])
        let letzte = 0
        for (const b of a.bilder) {
          // Die App gibt dem Zähler ms/1000; der Prüfstand die Zeit in s. Hier dieselbe Zeit in ms.
          aw.bild({ ms: b.t * 1000, raw: b.punkte as Landmark[] | null, world: null, aspect: a.seitenverhaeltnis, luma: null })
          letzte = b.t
        }
        const r = aw.ende(letzte, 'lite').regeln[0]
        expect(r.regel).toBe(f.regel)
        expect(r.summary.reps.length, `Seed ${seed}`).toBe(app.wdh.length)
        expect(r.ereignisse.length).toBe(app.ereignisse.length)
        r.ereignisse.forEach((t, i) => expect(t).toBeCloseTo(app.ereignisse[i], 9))
        r.summary.reps.forEach((rep, i) => {
          expect(rep.romDeg).toBeCloseTo(app.wdh[i].romDeg, 6)
          expect(rep.endT).toBeCloseTo(app.wdh[i].endT, 9)
        })
        expect(r.summary.skipped.length).toBe(app.verworfen.length)
      }
    })
  }

  test('detectPose → appLandmarks liefert dieselben Punkte wie detect (flatPoints)', () => {
    const roh = [
      { x: 0.41, y: 0.52, z: -0.2, visibility: 0.93, presence: 0.99 },
      { x: 0.6, y: 0.5, z: 0.1 },
      { x: 1.02, y: -0.01, z: 0, visibility: 0.1 },
    ]
    // toResult in pose.ts: Sichtbarkeit fehlt → 0, z fehlt → 0.
    const image = roh.map((p) => ({ x: p.x, y: p.y, z: p.z ?? 0, visibility: p.visibility ?? 0, ...(p.presence != null ? { presence: p.presence } : {}) }))
    expect(appLandmarks(image)).toEqual(flatPoints(roh))
  })

  test('Kamerazähler: Konstanten und Aufrufe wie im Adapter', () => {
    const code = readFileSync('src/features/workout/CameraCounter.tsx', 'utf8')
    expect(code).toMatch(new RegExp(`const READY_MS = ${AUFSTELLHILFE.READY_MS}\\b`))
    expect(code).toMatch(new RegExp(`const MAX_JITTER = ${AUFSTELLHILFE.MAX_JITTER}\\b`))
    expect(code).toMatch(new RegExp(`const SAMPLE_MS = ${AUFSTELLHILFE.SAMPLE_MS}\\b`))
    expect(code).toMatch(/const MIN_BRIGHTNESS = QUALITY_LIMITS\.minBrightness/)
    // Seit R12.19a zählt die App über den einen Vorverarbeitungsweg (`motionSession`): Rohpunkte mit
    // Tiefe und Welt in die Sitzung, Zähler, Ansicht und Merkmale mit den Punkten des Hauptverfahrens (R12.19f).
    expect(code).toMatch(/stepSession\(session\.current, \{ t: now \/ 1000, aspect, image: raw, world \}, \{ count: counting \}\)/)
    expect(code).toMatch(/lm = stepped\.landmarks/)
    expect(code).toMatch(/stepPerspective\(persp\.current, rule, now \/ 1000, lm, aspect, \{ spatial: session\.current\.method !== '2d' \}\)/)
    expect(code).toMatch(/pushBiomechFrame\(bio\.current, now \/ 1000, lm, null, aspect\)/)
    expect(code).toMatch(/loadPoseDetector\(\{ model: config\.model, delegate: config\.delegate \}\)/)
    const adapter = readFileSync('tools/motion-validation/inference/seite/appAdapter.ts', 'utf8')
    expect(adapter).toMatch(/stepPipeline\(pipe, \{ t, aspect: b\.aspect, image: b\.raw, world: b\.world \}\)/)
    expect(adapter).toMatch(/const lm = step\.frame\.points\[STANDARD_METHOD\]/)
    expect(adapter).toMatch(/L\.session = countPrepared\(L\.session, step\.frame\)/)
    expect(adapter).toMatch(/stepPerspective\(L\.persp, L\.regel, t, lm, b\.aspect\)/)
    expect(adapter).toMatch(/pushBiomechFrame\(L\.bio, t, lm, null, b\.aspect\)/)
    expect(adapter).not.toMatch(/appLandmarks\(|stepCounter\(/)
    // Nur der Adapter importiert produktiven Code; die übrige Seite spricht nur mit ihm.
    for (const f of ['main.ts', 'typen.ts']) expect(readFileSync(`tools/motion-validation/inference/seite/${f}`, 'utf8')).not.toMatch(/from '@\//)
  })

  test('Reale Ergebnisse: gespeicherte Punktfolge zählt in Node wie im Browser', () => {
    const ordner = path.join(process.env.KYDON_DATEN ?? '/home/user/kydon-daten', '_ergebnisse', 'mydeadlift')
    test.skip(!existsSync(ordner), 'keine realen Ergebnisse vorhanden (lokaler Datenbereich)')
    const dateien = readdirSync(ordner).filter((d) => /^[0-9a-f]{64}\.json$/.test(d)).slice(0, 10)
    test.skip(dateien.length === 0, 'keine realen Ergebnisse vorhanden')
    for (const d of dateien) {
      const v = JSON.parse(readFileSync(path.join(ordner, d), 'utf8'))
      const e = v.ergebnis
      const aw = neueAuswertung(v.konfig.regeln)
      let letzte = 0
      for (const b of e.bilder) {
        if (b.ausgelassen) continue
        const raw = b.raw ? b.raw.map((p: number[]) => ({ x: p[0], y: p[1], z: p[2], visibility: p[3] })) : null
        const world = b.welt ? b.welt.map((p: number[]) => ({ x: p[0], y: p[1], z: p[2], visibility: p[3] })) : null
        aw.bild({ ms: b.ms, raw, world, aspect: b.aspect, luma: b.luma })
        letzte = b.ms / 1000
      }
      const neu = aw.ende(letzte, e.erkennung.model)
      // Stimmt nur, solange der Auswertungscode seit der Erkennung gleich ist (sonst `motion:benchmark`).
      e.auswertung.regeln.forEach((r: { regel: string; summary: { reps: { romDeg: number; endT: number }[] }; ereignisse: number[] }, i: number) => {
        expect(neu.regeln[i].regel).toBe(r.regel)
        expect(neu.regeln[i].summary.reps.length, `${d.slice(0, 12)} ${r.regel}`).toBe(r.summary.reps.length)
        expect(neu.regeln[i].ereignisse).toEqual(r.ereignisse)
        neu.regeln[i].summary.reps.forEach((rep, j) => expect(rep.romDeg).toBe(r.summary.reps[j].romDeg))
      })
    }
  })
})
