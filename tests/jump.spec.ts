import { expect, test } from '@playwright/test'
import {
  detectJumpEvents,
  eventsInOrder,
  expectedMinimum,
  jumpClip,
  jumpEntry,
  jumpEntryWithheld,
  jumpProtocol,
  jumpReport,
  jumpTiming,
  manualEvent,
  replaceEvent,
  sideDifference,
  JUMP_ANALYSIS_VERSION,
  JUMP_ENTRY_LIMITS,
  type JumpClip,
  type JumpEntry,
  type JumpEvent,
  type JumpReport,
  type JumpTest,
  type JumpValue,
} from '../src/domain/jump'
import { emptyData, parseStoredData } from '../src/lib/store/schema'
import { syntheticJump, type SynthJump, type SynthJumpParams } from './jumpSynthetic'
import { JUMP_SOURCES, JUMP_VALIDATION } from '../src/data/jumpValidation'
import { absoluteVisible } from '../src/domain/barPath'

/**
 * Sprungdiagnostik per Kamera (R12.12, docs/r12/sprungdiagnostik.md): die
 * Messkette am künstlichen Springer mit bekannter Flug- und Kontaktzeit
 * (tests/jumpSynthetic.ts). Rein, ohne Browser:
 * `KYDON_NO_SERVER=1 npx playwright test tests/jump.spec.ts --project=phone`.
 *
 * Geprüft wird, ob die Wahrheit im angezeigten Band liegt — nicht, ob die
 * Kamera einer Kontaktmatte gleichkommt. Das zeigt erst ein Abgleich mit
 * einem Messgerät (Prüfplan im Dokument).
 */

const SERIES = { flightS: [0.4, 0.42, 0.38, 0.41], contactS: [0.2, 0.22, 0.21] }

const run = (params: Partial<SynthJumpParams>, analyse: { test?: JumpTest; slowFactor?: number; timing?: 'frame' | 'seek' } = {}) => {
  const d = syntheticJump(params)
  const test = analyse.test ?? d.params.test
  const clip = jumpClip({ test, t: d.t, frames: d.frames, timing: analyse.timing ?? 'frame', slowFactor: analyse.slowFactor ?? d.params.slowFactor })
  const det = detectJumpEvents(clip)
  return { d, clip, det }
}

const analyse = (params: Partial<SynthJumpParams>, opts: Parameters<typeof run>[1] = {}) => {
  const { d, clip, det } = run(params, opts)
  if (!det.ok) throw new Error(`Erkennung scheiterte: ${det.reason}`)
  const report = jumpReport(clip, det.events, { calibration: d.calibration, imageSize: { width: d.width, height: d.height }, extraFlights: det.extraFlights })
  return { d, clip, events: det.events, report }
}

const inBand = (truth: number, v: { shown: boolean; lo?: number; hi?: number }) => v.shown && truth >= (v.lo as number) && truth <= (v.hi as number)

/** Höhe aus der Flugzeit wie im Code (Bosco et al. 1983): h = g·T²/8. */
const heightOf = (T: number) => (9.81 * T * T * 100) / 8

test.describe('Sprung: Zeitbasis', () => {
  test('Bildrate aus den Zeitstempeln, Zeitlupenfaktor, zu grob, Suchmodus', () => {
    const t240 = Array.from({ length: 200 }, (_, i) => i / 240)
    const ok = jumpTiming(t240, 'frame', 1)
    expect(ok.realFps).toBeCloseTo(240, 3)
    expect(ok.issue).toBeNull()
    // 30-fps-Datei: zu grob
    const t30 = Array.from({ length: 60 }, (_, i) => i / 30)
    expect(jumpTiming(t30, 'frame', 1).issue).toBe('fps')
    // Dieselbe Datei als Zeitlupe ×8 (240 Bilder je echte Sekunde)
    const slow = jumpTiming(t30, 'frame', 8)
    expect(slow.realFps).toBeCloseTo(240, 3)
    expect(slow.stepS).toBeCloseTo(1 / 240, 6)
    expect(slow.issue).toBeNull()
    // Gesuchte statt gelesene Zeitpunkte: keine echte Zeitbasis
    expect(jumpTiming(t240, 'seek', 1).issue).toBe('seek')
    expect(jumpTiming([0, 0.01, 0.02], 'frame', 1).issue).toBe('too_few_frames')
  })

  test('Zeitlupe mit gedehnten Zeitstempeln: richtiger Faktor misst, falscher wird erkannt', () => {
    // 240 Bilder je echte Sekunde, als 30-fps-Datei abgelegt (Faktor 8)
    const right = analyse({ test: 'cmj', realFps: 240, slowFactor: 8 })
    expect(right.report.timebase.state).toBe('consistent')
    expect(inBand(right.d.truth.flights[0] * 1000, right.report.reps[0].flightMs)).toBe(true)
    // Ohne Faktor: zu grob, und die Schwerkraftprobe schlägt Faktor 8 vor
    const wrong = analyse({ test: 'cmj', realFps: 240, slowFactor: 8 }, { slowFactor: 1 })
    expect(wrong.report.reps[0].flightMs).toEqual({ shown: false, reason: 'timing' })
    expect(wrong.report.timebase.state).toBe('inconsistent')
    expect(wrong.report.timebase.suggestedFactor).toBe(8)
    // 480 Bilder je Sekunde als 120-fps-Datei (Faktor 4): ohne Faktor fein genug,
    // aber die Flugbahn passt nicht zur Schwerkraft → Werte zurückgehalten
    const hidden = analyse({ test: 'cmj', realFps: 480, slowFactor: 4 }, { slowFactor: 1 })
    expect(hidden.clip.timing.issue).toBeNull()
    expect(hidden.report.timebase.state).toBe('inconsistent')
    expect(hidden.report.timebase.suggestedFactor).toBe(4)
    expect(hidden.report.reps[0].heightCm).toEqual({ shown: false, reason: 'timebase' })
  })

  test('Suchmodus (ohne Bildzeitstempel): keine Werte', () => {
    const r = analyse({ test: 'cmj', realFps: 240 }, { timing: 'seek' })
    expect(r.report.reps[0].flightMs).toEqual({ shown: false, reason: 'timing' })
    expect(r.report.reps[0].heightCm).toEqual({ shown: false, reason: 'timing' })
  })
})

test.describe('Sprung: automatische Erkennung gegen die Wahrheit', () => {
  const cases: [JumpTest, Partial<SynthJumpParams>][] = [
    ['cmj', {}],
    ['sj', {}],
    ['dj', {}],
    ['rj', SERIES],
    ['single', { flightS: [0.35] }],
    ['slj', { flightS: [0.55], pxPerM: 350 }],
  ]
  for (const [testName, extra] of cases) {
    test(`${testName}: Ereignisse und Flugzeit im Band (120 und 240 Bilder/s, zufällige Phase)`, () => {
      let events = 0
      let eventsIn = 0
      let flights = 0
      let flightsIn = 0
      for (const fps of [120, 240]) {
        for (let s = 0; s < 6; s++) {
          const { d, events: ev, report } = analyse({ test: testName, ...extra, realFps: fps, noisePx: 2, seed: 11 + s, phase: (s * 0.618 + 0.1) % 1 })
          expect(ev.length).toBe(d.truth.events.length)
          ev.forEach((e, k) => {
            expect(e.kind).toBe(d.truth.events[k].kind)
            // Mindestens ein Bildabstand je Ereignis
            expect(e.u).toBeGreaterThanOrEqual(1 / fps - 1e-9)
            events++
            if (Math.abs(e.t - d.truth.events[k].t) <= e.u) eventsIn++
          })
          report.reps.forEach((r, k) => {
            if (!r.flightMs.shown) {
              // Zurückgehalten nur wegen eines zu breiten Bandes
              expect(r.flightMs.reason).toBe('band')
              return
            }
            flights++
            if (inBand(d.truth.flights[k] * 1000, r.flightMs)) flightsIn++
          })
        }
      }
      expect(eventsIn / events).toBeGreaterThanOrEqual(0.95)
      expect(flights).toBeGreaterThan(0)
      expect(flightsIn / flights).toBeGreaterThanOrEqual(0.95)
    })
  }

  // R12.R: Ab etwa 3 px Rauschen wurde der Absprung systematisch zu spät und die
  // Landung zu früh erkannt (Flugzeit zu kurz, bis −3 Bildintervalle im Mittel
  // beim Standweitsprung bei 5 px). Ursachen (sprungdiagnostik.md §6): Die
  // Fußhöhe ist das Minimum mehrerer verrauschter Punkte und liegt deshalb im
  // Mittel unter dem Boden; und das Fenster des Knickmodells hing an der
  // verrauschten Schwellenüberschreitung. Grenzen: Der systematische Anteil
  // der Flugzeit bleibt je Test unter der Hälfte (1 Δt) und über alle Tests
  // unter einem Viertel (0,5 Δt) des schmalsten möglichen Flugzeitbandes
  // (± 1 Δt je Ereignis = ± 2 Δt); das Band enthält weiterhin ≥ 95 % der Ereignisse.
  test('Erwartetes Minimum verrauschter Punkte (Normalverteilung): bekannte Werte', () => {
    // Zwei gleich tiefe Punkte: −σ/√π; vier: −1,0294 σ (Erwartungswert der kleinsten von vier Standardnormalen)
    expect(expectedMinimum([0, 0], 1)).toBeCloseTo(-1 / Math.sqrt(Math.PI), 3)
    expect(expectedMinimum([0, 0, 0, 0], 2)).toBeCloseTo(-2 * 1.0294, 2)
    expect(expectedMinimum([0], 3)).toBeCloseTo(0, 3)
    // Ein Punkt weit darüber zählt nicht; ohne Rauschen das Minimum selbst
    expect(expectedMinimum([0, 50], 2)).toBeCloseTo(0, 3)
    expect(expectedMinimum([1, 4], 0)).toBe(1)
  })

  test('Rauschen 1, 3 und 5 px (240 Bilder/s): keine systematische Verschiebung der Flugzeit', () => {
    for (const noisePx of [1, 3, 5]) {
      const perTest: number[] = []
      let events = 0
      let eventsIn = 0
      for (const [testName, extra] of cases) {
        const errs: number[] = []
        // 30 Clips je Test: der Mittelwert soll den systematischen Anteil zeigen, nicht den Zufall
        // (Streuung je Clip bei 5 px bis ≈ 1,5 Δt → Standardfehler ≈ 0,3 Δt).
        for (let s = 0; s < 30; s++) {
          const { d, det } = run({ test: testName, ...extra, realFps: 240, noisePx, seed: 101 + 13 * s, phase: (s * 0.381 + 0.05) % 1 })
          if (!det.ok) throw new Error(`Erkennung scheiterte: ${det.reason}`)
          expect(det.events.length).toBe(d.truth.events.length)
          det.events.forEach((e, k) => {
            events++
            if (Math.abs(e.t - d.truth.events[k].t) <= e.u) eventsIn++
            const next = det.events[k + 1]
            if (e.kind === 'takeoff' && next?.kind === 'landing') {
              const truth = d.truth.events[k + 1].t - d.truth.events[k].t
              errs.push((next.t - e.t - truth) * 240)
            }
          })
        }
        const mean = errs.reduce((a, b) => a + b, 0) / errs.length
        expect(Math.abs(mean), `${testName} bei ${noisePx} px: mittlerer Flugzeitfehler ${mean.toFixed(2)} Δt`).toBeLessThanOrEqual(1)
        perTest.push(mean)
      }
      const pooled = perTest.reduce((a, b) => a + b, 0) / perTest.length
      expect(Math.abs(pooled), `alle Tests bei ${noisePx} px: ${pooled.toFixed(2)} Δt`).toBeLessThanOrEqual(0.5)
      expect(eventsIn / events).toBeGreaterThanOrEqual(0.95)
    }
  })

  test('Höhe aus der Flugzeit (Bosco 1983) mit Band; bei 240 Bildern/s angezeigt', () => {
    const { d, report } = analyse({ test: 'cmj', realFps: 240, seed: 3 })
    const h = report.reps[0].heightCm
    expect(h.shown).toBe(true)
    expect(inBand(heightOf(d.truth.flights[0]), h)).toBe(true)
    if (h.shown) {
      expect(h.lo).toBeLessThan(h.value)
      expect(h.hi).toBeGreaterThan(h.value)
      // Band nicht breiter als die Anzeigegrenze (± 10 %)
      expect((h.hi - h.lo) / 2 / h.value).toBeLessThanOrEqual(0.1 + 1e-9)
    }
  })

  test('Niedersprung: Kontaktzeit und RSI enthalten die Wahrheit', () => {
    for (const seed of [1, 2, 3]) {
      const { d, report } = analyse({ test: 'dj', realFps: 240, seed })
      const r = report.reps[0]
      expect(inBand(d.truth.contacts[0] * 1000, r.contactMs as never)).toBe(true)
      const rsiTruth = heightOf(d.truth.flights[0]) / 100 / d.truth.contacts[0]
      expect(inBand(rsiTruth, r.rsi as never)).toBe(true)
    }
  })

  test('Niedersprung ohne Kasten wird nicht als Niedersprung gewertet', () => {
    const { det } = run({ test: 'cmj' }, { test: 'dj' })
    expect(det).toEqual({ ok: false, reason: 'dj_no_drop' })
  })

  test('Sprungserie: alle Sprünge, Kontakte im Band, Mittel und bester Sprung', () => {
    const { d, report } = analyse({ test: 'rj', ...SERIES, realFps: 240 })
    expect(report.reps.length).toBe(4)
    expect(report.summary?.n).toBe(4)
    report.reps.slice(1).forEach((r, k) => expect(inBand(d.truth.contacts[k] * 1000, r.contactMs as never)).toBe(true))
    const shown = report.reps.filter((r) => r.heightCm.shown)
    const best = shown.reduce((m, r) => ((r.heightCm as { value: number }).value > (m.heightCm as { value: number }).value ? r : m), shown[0])
    expect(report.summary?.best).toBe(best.n)
  })

  test('Serie mit nur einem Sprung: zu wenige Sprünge', () => {
    const { det } = run({ test: 'cmj' }, { test: 'rj' })
    expect(det).toEqual({ ok: false, reason: 'too_few_jumps' })
  })

  test('Einbeinig: springendes Bein erkannt; beidbeinig gesprungen → Hinweis', () => {
    const one = analyse({ test: 'single', flightS: [0.35] })
    expect(one.report.jumpSide).toBe(one.d.truth.jumpSide)
    expect(one.report.warnings).not.toContain('single_both_feet')
    const both = analyse({ test: 'cmj' }, { test: 'single' })
    expect(both.report.jumpSide).toBeNull()
    expect(both.report.warnings).toContain('single_both_feet')
  })

  test('Standweitsprung: Weite mit Kalibrierung im Band, keine Höhe, ohne Kalibrierung keine Weite', () => {
    for (const seed of [1, 2, 3]) {
      const { d, report } = analyse({ test: 'slj', flightS: [0.55], pxPerM: 350, seed })
      expect(inBand((d.truth.distanceM as number) * 100, report.distanceCm as never)).toBe(true)
      expect(report.reps[0].heightCm).toEqual({ shown: false, reason: 'implausible' })
      expect(report.reps[0].flightMs.shown).toBe(true)
    }
    const { clip, events } = analyse({ test: 'slj', flightS: [0.55], pxPerM: 350 })
    expect(jumpReport(clip, events).distanceCm).toBeNull()
  })

  test('Bewegungstiefe aus der Hüfte (relativ zur Beinlänge)', () => {
    const { d, report } = analyse({ test: 'cmj', depthM: 0.3, legM: 0.86 })
    expect(report.kinematics?.depthRel).toBeCloseTo(d.params.depthM / d.params.legM, 1)
    expect(report.kinematics?.kneeMinDeg).toBeGreaterThan(40)
    expect(report.kinematics?.kneeMinDeg).toBeLessThan(150)
  })
})

test.describe('Sprung: Hinweise statt erfundener Genauigkeit', () => {
  test('Squat Jump: Gegenbewegung und fehlendes Halten werden gemeldet', () => {
    expect(analyse({ test: 'sj' }).report.warnings).not.toContain('sj_countermovement')
    expect(analyse({ test: 'sj' }).report.warnings).not.toContain('sj_no_hold')
    expect(analyse({ test: 'sj', sjDipM: 0.06 }).report.warnings).toContain('sj_countermovement')
    expect(analyse({ test: 'sj', sjNoHold: true }).report.warnings).toContain('sj_no_hold')
  })

  test('Landung mit tieferer Hüfte als beim Absprung: Flugzeitmethode überschätzt → Hinweis', () => {
    expect(analyse({ test: 'cmj' }).report.warnings).not.toContain('landing_flexed')
    expect(analyse({ test: 'cmj', landingFlexM: 0.1 }).report.warnings).toContain('landing_flexed')
  })

  test('Seitenunterschied der Füße: 30 ms erkannt, ohne Versatz im Messfehler', () => {
    const lag = analyse({ test: 'cmj', footLagS: 0.03 }).report.feet
    expect(lag).not.toBeNull()
    expect(lag?.takeoffDiffMs ?? 0).toBeLessThan(-(lag?.uMs ?? 0))
    for (const seed of [1, 2, 3]) {
      const none = analyse({ test: 'cmj', seed }).report.feet
      expect(Math.abs(none?.takeoffDiffMs ?? Infinity)).toBeLessThanOrEqual(none?.uMs ?? 0)
      expect(Math.abs(none?.landingDiffMs ?? Infinity)).toBeLessThanOrEqual(none?.uMs ?? 0)
    }
  })

  test('Lücke in der Erkennung am Absprung: Band wird breiter und enthält die Wahrheit', () => {
    const base = analyse({ test: 'cmj' })
    // Fenster in Modellzeit (Wahrheit ist relativ zum ersten Bild)
    const takeoff = base.d.truth.events[0].t + base.d.t[0]
    const { d, events, report } = analyse({ test: 'cmj', dropWindow: [takeoff - 0.012, takeoff + 0.008] })
    expect(report.warnings).toContain('event_gap')
    expect(Math.abs(events[0].t - d.truth.events[0].t)).toBeLessThanOrEqual(events[0].u)
    expect(events[0].u).toBeGreaterThan(base.events[0].u)
  })

  test('Einzelne Aussetzer und unregelmäßige Bildabstände: Erkennung bleibt im Band', () => {
    const { d, events } = analyse({ test: 'cmj', dropout: 0.05, jitter: 0.15, seed: 5 })
    events.forEach((e, k) => expect(Math.abs(e.t - d.truth.events[k].t)).toBeLessThanOrEqual(e.u))
  })

  test('Ohne Person: keine Signale, nur Handmarkierung', () => {
    const d = syntheticJump({ test: 'cmj' })
    const clip = jumpClip({ test: 'cmj', t: d.t, frames: d.frames.map(() => null), timing: 'frame', slowFactor: 1 })
    expect(clip.signals).toBeNull()
    expect(clip.signalsIssue).toBe('no_person')
    expect(detectJumpEvents(clip)).toEqual({ ok: false, reason: 'no_signals' })
  })
})

test.describe('Sprung: Handkorrektur Bild für Bild', () => {
  const frameOf = (clip: JumpClip, tReal: number) => clip.t.findIndex((x) => x >= tReal)

  test('Handmarkierung: Mitte zwischen zwei Bildern, Band ein Bildabstand', () => {
    const { clip } = analyse({ test: 'cmj', realFps: 240 })
    const e = manualEvent(clip, 'takeoff', 100)
    expect(e.t).toBeCloseTo((clip.t[99] + clip.t[100]) / 2, 9)
    expect(e.u).toBeCloseTo(clip.t[100] - clip.t[99], 9)
    expect(e.source).toBe('manual')
  })

  test('Ersetzen: Reihenfolge bleibt gewahrt, Vorschlag bleibt im Protokoll sichtbar', () => {
    const { d, clip, events } = analyse({ test: 'cmj', realFps: 240 })
    const k = frameOf(clip, d.truth.events[0].t)
    const moved = replaceEvent(clip, events, 0, k + 1) as JumpEvent[]
    expect(moved).not.toBeNull()
    expect(moved[0].source).toBe('manual')
    expect(moved[0].autoI).toBe(events[0].i)
    expect(eventsInOrder('cmj', moved)).toBe(true)
    // Absprung hinter die Landung: abgelehnt
    expect(replaceEvent(clip, events, 0, events[1].i + 5)).toBeNull()
    const report = jumpReport(clip, moved)
    expect(report.manual).toBe(true)
    expect(inBand(d.truth.flights[0] * 1000, report.reps[0].flightMs)).toBe(true)
  })

  test('Nur Handmarkierung (ohne Körperpunkte): Flugzeit aus den Bildern, Zeitbasis ungeprüft', () => {
    const d = syntheticJump({ test: 'cmj', realFps: 240 })
    const clip = jumpClip({ test: 'cmj', t: d.t, frames: d.frames.map(() => null), timing: 'frame', slowFactor: 1 })
    const k0 = frameOf(clip, d.truth.events[0].t)
    const k1 = frameOf(clip, d.truth.events[1].t)
    const events = [manualEvent(clip, 'takeoff', k0), manualEvent(clip, 'landing', k1)]
    const report = jumpReport(clip, events)
    expect(report.warnings).toContain('timebase_unchecked')
    expect(inBand(d.truth.flights[0] * 1000, report.reps[0].flightMs)).toBe(true)
  })

  test('Seitenvergleich: im Messfehler, wenn sich die Bänder überlappen', () => {
    expect(sideDifference({ value: 20, lo: 18, hi: 22 }, { value: 23, lo: 21, hi: 25 }).withinError).toBe(true)
    const apart = sideDifference({ value: 20, lo: 19, hi: 21 }, { value: 25, lo: 24, hi: 26 })
    expect(apart.withinError).toBe(false)
    expect(apart.diff).toBe(-5)
  })
})

test.describe('Sprung: Prüfprotokoll', () => {
  test('Enthält Zeitbasis, Ereignisse und Referenzvergleich — keine Körperpunkte, kein Video', () => {
    const { d, clip, events, report } = analyse({ test: 'dj', realFps: 240 })
    const truthFlight = d.truth.flights[0] * 1000
    const p = jumpProtocol(clip, events, report, {
      now: '2026-12-20T10:00:00.000Z',
      dropHeightCm: 40,
      reference: { flightMs: truthFlight, contactMs: d.truth.contacts[0] * 1000, device: 'Kontaktmatte' },
    })
    expect(p.kind).toBe('kydon-jump-protocol')
    expect(p.unvalidated).toBe(true)
    expect(p.events.length).toBe(3)
    expect(p.reference?.flight?.inBand).toBe(true)
    expect(p.reference?.contact?.inBand).toBe(true)
    const json = JSON.stringify(p)
    // Keine Punktfolgen: weder Bildkoordinaten noch Sichtbarkeiten
    expect(json).not.toMatch(/"x":|"y":|"v":|"frames":\[/)
    expect(json.length).toBeLessThan(6000)
  })
})

test('Freigabe: ungeprüft → nur in der Vorschau sichtbar; jede Quelle hinterlegt, mit DOI', () => {
  expect(JUMP_VALIDATION.review.state).toBe('unreviewed')
  expect(JUMP_VALIDATION.evidence.strength).toBe('INSUFFICIENT')
  expect(JUMP_VALIDATION.evidence.limitations.length).toBeGreaterThan(0)
  for (const id of JUMP_VALIDATION.evidence.sourceIds) {
    expect(JUMP_SOURCES[id]).toBeTruthy()
    expect(JUMP_SOURCES[id].url).toMatch(/^https:\/\/doi\.org\/10\./)
  }
  expect(absoluteVisible(JUMP_VALIDATION.review, 'live')).toBe(false)
  expect(absoluteVisible(JUMP_VALIDATION.review, 'off')).toBe(false)
  expect(absoluteVisible(JUMP_VALIDATION.review, 'preview')).toBe(true)
})

// Für die Gesamtheit: der Generator selbst liefert, was er verspricht.
test('Generator: Wahrheit zur Flugzeit passt, Zeitlupe dehnt die Dateizeit', () => {
  const d: SynthJump = syntheticJump({ test: 'cmj', realFps: 240, slowFactor: 4 })
  expect(d.truth.flights[0]).toBeCloseTo(0.5, 3)
  const step = d.t[1] - d.t[0]
  expect(step).toBeCloseTo(4 / 240, 6)
})

// ---------------------------------------------------------------------------
// Gespeicherte Zusammenfassung (R12.12b, Art `jump` ab Schema 49)
// ---------------------------------------------------------------------------

test.describe('Sprung: gespeicherte Zusammenfassung (Art «jump»)', () => {
  const ctx = { id: 'j-1', now: '2026-12-20T10:00:00.000Z' }

  /** Über den Ladeweg des Bestands prüfen: nichts abgewiesen, nichts verändert. */
  const roundTrip = (entries: JumpEntry[]) => {
    const d = emptyData() as any
    d.athletes[0].motionEntries = entries
    const parsed = parseStoredData(d)
    expect(parsed.report.rejected).toEqual([])
    expect(parsed.report.quarantine ?? []).toEqual([])
    expect(parsed.data!.athletes[0].motionEntries).toEqual(entries)
  }

  /** Gespeichertes Band: Wert gerundet, Band nach außen gerundet (nie schmaler als gerechnet). */
  const expectStored = (stored: { value: number; lo: number; hi: number } | null, v: JumpValue | null) => {
    expect(v && v.shown).toBeTruthy()
    if (!v || !v.shown) return
    expect(stored).not.toBeNull()
    expect(Math.abs((stored as { value: number }).value - v.value)).toBeLessThan(0.051)
    expect(stored!.lo).toBeLessThanOrEqual(v.lo)
    expect(stored!.hi).toBeGreaterThanOrEqual(v.hi)
    expect(v.lo - stored!.lo).toBeLessThan(0.11)
    expect(stored!.hi - v.hi).toBeLessThan(0.11)
  }

  test('Countermovement Jump bei 240 Bildern/s: Werte mit Band, fest «nicht validiert», Fassung; schema-gültig; keine Punkte, keine Ereignisse', () => {
    const { report } = analyse({ test: 'cmj', realFps: 240, seed: 3 })
    const e = jumpEntry(report, ctx) as JumpEntry
    expect(e).not.toBeNull()
    expect(e).toMatchObject({ id: 'j-1', kind: 'jump', measuredAt: ctx.now, createdAt: ctx.now, unvalidated: true, analysisVersion: JUMP_ANALYSIS_VERSION })
    expect(e.jump).toMatchObject({ test: 'cmj', slowFactor: 1, manual: false, timebase: 'consistent', dropHeightCm: null, distanceCm: null, jumpSide: null })
    expect(e.jump.realFps).toBeCloseTo(240, 0)
    expect(e.jump.reps).toHaveLength(1)
    expectStored(e.jump.reps[0].flightMs, report.reps[0].flightMs)
    expectStored(e.jump.reps[0].heightCm, report.reps[0].heightCm)
    // Kein Kontakt vor dem Sprung: leer, nicht 0
    expect(e.jump.reps[0].contactMs).toBeNull()
    expect(e.jump.reps[0].rsi).toBeNull()
    expect(e.jump.warnings).toEqual(report.warnings)
    expect(jumpEntryWithheld(e.jump)).toBeNull()
    roundTrip([e])
    // Nur Kennzahlen: keine Bildkoordinaten, keine Bildnummern, keine Bildwinkel, kein Referenzgerät
    const json = JSON.stringify(e)
    expect(json).not.toMatch(/"x":|"y":|"v":|"frames"|"events"|"kinematics"|"feet"|"reference"|"knee/)
    expect(json.length).toBeLessThan(1000)
  })

  test('Zeitbasis zu grob: alle Zeiten null (nie 0), Grund und Zustand der Zeitbasis gespeichert; Suchmodus ebenso', () => {
    // 240 B/s als 30-fps-Datei, ohne Faktor gelesen: 30 Bilder je echte Sekunde
    const coarse = analyse({ test: 'cmj', realFps: 240, slowFactor: 8 }, { slowFactor: 1 })
    const e = jumpEntry(coarse.report, ctx) as JumpEntry
    expect(e.jump.reps).toEqual([{ flightMs: null, heightCm: null, contactMs: null, rsi: null }])
    expect(e.jump.slowFactor).toBe(1)
    expect(e.jump.realFps).toBeCloseTo(30, 0)
    expect(e.jump.timebase).toBe('inconsistent')
    expect(e.jump.warnings).toContain('timing_fps')
    expect(jumpEntryWithheld(e.jump)).toBe('timing')
    expect(JSON.stringify(e.jump.reps)).not.toMatch(/:0[,}]/)
    roundTrip([e])
    const seek = jumpEntry(analyse({ test: 'cmj', realFps: 240 }, { timing: 'seek' }).report, ctx) as JumpEntry
    expect(seek.jump.reps[0]).toEqual({ flightMs: null, heightCm: null, contactMs: null, rsi: null })
    expect(seek.jump.warnings).toContain('timing_seek')
    expect(jumpEntryWithheld(seek.jump)).toBe('timing')
  })

  test('Flugbahn passt nicht zur Schwerkraft: Werte null, Zeitbasis «inconsistent», Grund «timebase»', () => {
    const hidden = analyse({ test: 'cmj', realFps: 480, slowFactor: 4 }, { slowFactor: 1 })
    const e = jumpEntry(hidden.report, ctx) as JumpEntry
    expect(e.jump.reps[0]).toEqual({ flightMs: null, heightCm: null, contactMs: null, rsi: null })
    expect(e.jump.timebase).toBe('inconsistent')
    expect(e.jump.warnings.some((w) => w.startsWith('timing_'))).toBe(false)
    expect(jumpEntryWithheld(e.jump)).toBe('timebase')
    roundTrip([e])
  })

  test('Niedersprung: Kontaktzeit und RSI mit Band, Boxhöhe nur beim Niedersprung und nur im Bereich; Zeitlupe ×8', () => {
    const { report } = analyse({ test: 'dj', realFps: 240, slowFactor: 8, seed: 2 })
    const e = jumpEntry(report, { ...ctx, dropHeightCm: 40 }) as JumpEntry
    expect(e.jump.slowFactor).toBe(8)
    expect(e.jump.dropHeightCm).toBe(40)
    expectStored(e.jump.reps[0].contactMs, report.reps[0].contactMs)
    expectStored(e.jump.reps[0].rsi, report.reps[0].rsi)
    roundTrip([e])
    expect((jumpEntry(report, { ...ctx, dropHeightCm: 151 }) as JumpEntry).jump.dropHeightCm).toBeNull()
    expect((jumpEntry(report, { ...ctx, dropHeightCm: Number.NaN }) as JumpEntry).jump.dropHeightCm).toBeNull()
    expect((jumpEntry(report, { ...ctx, dropHeightCm: 0 }) as JumpEntry).jump.dropHeightCm).toBeNull()
    // Boxhöhe bei einem anderen Test: nicht gespeichert
    const cmj = analyse({ test: 'cmj', realFps: 240 })
    expect((jumpEntry(cmj.report, { ...ctx, dropHeightCm: 40 }) as JumpEntry).jump.dropHeightCm).toBeNull()
  })

  test('Sprungserie: je Sprung eine Zeile, erster Sprung ohne Kontakt; zu breites Band → null mit Grund «band»', () => {
    const { report } = analyse({ test: 'rj', ...SERIES, realFps: 240 })
    const e = jumpEntry(report, ctx) as JumpEntry
    expect(e.jump.reps).toHaveLength(report.reps.length)
    expect(e.jump.reps[0].contactMs).toBeNull()
    report.reps.slice(1).forEach((r, k) => (r.contactMs && r.contactMs.shown ? expectStored(e.jump.reps[k + 1].contactMs, r.contactMs) : expect(e.jump.reps[k + 1].contactMs).toBeNull()))
    roundTrip([e])
    // Zurückgehaltene Werte einzelner Sprünge: null, Grund einmal je Eintrag
    const band: JumpValue = { shown: false, reason: 'band' }
    const partly: JumpReport = { ...report, reps: report.reps.map((r, k) => (k === 1 ? { ...r, flightMs: band, heightCm: band, rsi: band } : r)) }
    const p = jumpEntry(partly, ctx) as JumpEntry
    expect(p.jump.reps[1]).toMatchObject({ flightMs: null, heightCm: null, rsi: null })
    expect(p.jump.reps[0].heightCm).not.toBeNull()
    expect(p.jump.warnings.filter((w) => w === 'omitted_band')).toHaveLength(1)
    expect(jumpEntryWithheld(p.jump)).toBeNull()
    // Keine einzige Höhe: der Grund steht für die Liste bereit
    const none: JumpReport = { ...report, reps: report.reps.map((r) => ({ ...r, flightMs: band, heightCm: band, rsi: r.rsi ? band : null })) }
    expect(jumpEntryWithheld((jumpEntry(none, ctx) as JumpEntry).jump)).toBe('band')
  })

  test('Standweitsprung: Weite nur mit Kalibrierung, Höhe leer ohne Grund «implausibel»; ohne Kalibrierung vermerkt', () => {
    const withCal = analyse({ test: 'slj', flightS: [0.55], pxPerM: 350, seed: 1 })
    const e = jumpEntry(withCal.report, ctx) as JumpEntry
    expectStored(e.jump.distanceCm, withCal.report.distanceCm)
    expect(e.jump.reps[0].heightCm).toBeNull()
    expect(e.jump.reps[0].flightMs).not.toBeNull()
    expect(e.jump.warnings).not.toContain('omitted_implausible')
    expect(e.jump.warnings).not.toContain('no_calibration')
    expect(jumpEntryWithheld(e.jump)).toBeNull()
    roundTrip([e])
    const noCal = jumpEntry(jumpReport(withCal.clip, withCal.events), ctx) as JumpEntry
    expect(noCal.jump.distanceCm).toBeNull()
    expect(noCal.jump.warnings).toContain('no_calibration')
    expect(jumpEntryWithheld(noCal.jump)).toBe('no_calibration')
    roundTrip([noCal])
  })

  test('Einbeinig: Sprungbein gespeichert; Handkorrektur vermerkt', () => {
    const one = analyse({ test: 'single', flightS: [0.35] })
    const e = jumpEntry(one.report, ctx) as JumpEntry
    expect(e.jump.jumpSide).toBe(one.d.truth.jumpSide)
    expect(e.jump.test).toBe('single')
    const moved = replaceEvent(one.clip, one.events, 0, one.events[0].i + 1) as JumpEvent[]
    const m = jumpEntry(jumpReport(one.clip, moved), ctx) as JumpEntry
    expect(m.jump.manual).toBe(true)
    roundTrip([e, { ...m, id: 'j-2' }])
  })

  test('Ohne vollständige Ereignisse kein Eintrag', () => {
    const { clip, events } = analyse({ test: 'cmj', realFps: 240 })
    expect(jumpEntry(jumpReport(clip, events.slice(0, 1)), ctx)).toBeNull()
    expect(jumpEntry(jumpReport(clip, [events[1], events[0]]), ctx)).toBeNull()
  })

  test('Kappungen wie im Schema: höchstens 60 Sprünge (vermerkt), 20 Hinweise zu je 40 Zeichen; nicht endliche Werte → null', () => {
    const { report } = analyse({ test: 'rj', ...SERIES, realFps: 240 })
    const many: JumpReport = { ...report, reps: Array.from({ length: 75 }, (_, k) => ({ ...report.reps[k % report.reps.length], n: k + 1 })) }
    const e = jumpEntry(many, ctx) as JumpEntry
    expect(e.jump.reps).toHaveLength(JUMP_ENTRY_LIMITS.reps)
    expect(e.jump.warnings).toContain('reps_truncated')
    roundTrip([e])
    const noisy = { ...report, warnings: Array.from({ length: 30 }, (_, k) => `hinweis_${k}_${'x'.repeat(60)}`) } as unknown as JumpReport
    const w = jumpEntry(noisy, ctx) as JumpEntry
    expect(w.jump.warnings.length).toBeLessThanOrEqual(JUMP_ENTRY_LIMITS.warnings)
    expect(w.jump.warnings.every((x) => x.length <= JUMP_ENTRY_LIMITS.warningChars)).toBe(true)
    roundTrip([w])
    const nan: JumpReport = { ...report, reps: report.reps.map((r, k) => (k === 0 ? { ...r, flightMs: { shown: true, value: Number.NaN, lo: 1, hi: 2 } } : r)) }
    const n = jumpEntry(nan, ctx) as JumpEntry
    expect(n.jump.reps[0].flightMs).toBeNull()
    expect(n.jump.warnings).toContain('omitted_implausible')
    roundTrip([n])
  })
})
