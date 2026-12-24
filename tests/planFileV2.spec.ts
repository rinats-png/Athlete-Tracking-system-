import { expect, test } from '@playwright/test'
import { withheldReason } from '../src/domain/withheldPlans'
import { readFileSync } from 'node:fs'
import { TRAINING_RULES } from '../src/data/trainingRules'
import { applyAdjustment, applySubstitution, proposeAdjustment } from '../src/domain/adaptation'
import { libraryBlockReviewed, materializePlan, substitutes } from '../src/domain/library'
import { mapExercise, mapPlanWeeks, mapProgramIndex, translator } from '../src/domain/libraryI18n'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { exportPlan, importPlan, planFileLibrary, planFileLosses, PLAN_FILE_MAX_BYTES, type ImportContext } from '../src/domain/planFile'
import { MAX_CONTENT_CHARS, saveAsTemplate } from '../src/domain/planLibrary'
import { blockReviewState } from '../src/domain/planReview'
import { addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import { blocksFor, durationOf } from '../src/domain/trainingPlan'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'

/**
 * Plandatei Fassung 2: Konditionsteile, Zeit- und Streckenvorgaben, Pausen
 * und Ziel-RPE gehen verlustfrei mit (Export, Vorlage, Zuweisung, Import).
 * Evidenz und Prüfstand kommen beim Empfänger aus SEINER Bibliothek (Regel 11).
 */
const dir = new URL('../src/data/library/', import.meta.url)
const read = <T,>(f: string) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as T
const exercises = read<LibraryExercise[]>('exerciseRegistry.json')
const index = read<ProgramIndex>('programIndex.json')
const weeksOf = (id: string) => read<PlanWeek[]>(`plans/${id}.json`)
const planOf = (id: string) => index.plans.find((p) => p.plan_id === id)!
const libOf = (id: string, i: ProgramIndex = index) => ({ plan: i.plans.find((p) => p.plan_id === id)!, weeks: weeksOf(id), index: i, exercises })
/** Dieselbe Bibliothek, als wären alle Methodenregeln fachlich geprüft. */
const reviewedIndex: ProgramIndex = { ...index, methodRules: index.methodRules.map((r) => ({ ...r, review_status: 'REVIEWED', reviewed_role: 'Sportwissenschaft', reviewed_on: '2026-12-01', evidence_refs: r.evidence_refs?.length ? r.evidence_refs : [{ cite: 'Prüffall' }] })) as ProgramIndex['methodRules'] }

const NOW = '2026-10-27T10:00:00.000Z'
const AID = '11111111-2222-4333-8444-555555555555'
let n = 0
const ctx = (over: Partial<ImportContext> = {}): ImportContext => ({ newId: () => `i${n++}`, now: NOW, startDay: '2026-10-26', disciplineId: null, family: null, trainingAgeYears: null, mode: 'preview', ...over })
const block = (id: string) => materializePlan(planOf(id), weeksOf(id), index, exercises, { id: 'b', startDay: '2026-10-26', now: NOW, disciplineId: null })
const ok = (r: ReturnType<typeof importPlan>) => {
  if (!r.ok) throw new Error(r.error)
  return r
}

/** Alles, was eine Vorgabe ist oder sie einordnet; Kennungen und Zeitstempel bleiben beim Empfänger eigene. */
const targets = (b: StoredTrainingBlock) => ({
  name: b.name,
  weeks: b.weeks,
  phase: b.phase,
  family: b.family,
  libraryPlanId: b.libraryPlanId,
  libraryVersion: b.libraryVersion,
  retestMetrics: b.retestMetrics,
  sessions: b.sessions.map(({ id: _id, ...s }) => s),
})
const parts = (b: StoredTrainingBlock) => b.sessions.flatMap((s) => s.blocks)

test.describe('Plandatei Fassung 2: alle Bibliothekspläne hin und zurück', () => {
  test('Datei, Vorlage und Zuweisung tragen jede Vorgabe der 16 Pläne', () => {
    expect(index.plans).toHaveLength(16)
    const counted = { conditioning: 0, timeOrDistance: 0, rest: 0, rpe: 0 }
    for (const p of index.plans) {
      const sender = block(p.plan_id)
      expect(planFileLosses(sender), p.plan_id).toEqual([])
      const file = exportPlan(sender)
      expect(JSON.parse(file).version, p.plan_id).toBe(2)
      expect(planFileLibrary(file)).toBe(p.plan_id)
      // Grenzen der Vorlage und der Datenbank (`octet_length(payload::text)`, dort mit Leerzeichen).
      expect(file.length, p.plan_id).toBeLessThanOrEqual(MAX_CONTENT_CHARS)
      expect(new TextEncoder().encode(JSON.stringify(JSON.parse(file), null, 1)).length, p.plan_id).toBeLessThan(PLAN_FILE_MAX_BYTES)

      const count = (list: StoredTrainingBlock['sessions'][number]['blocks']) => {
        for (const part of list) {
          if (part.type === 'library_conditioning') counted.conditioning++
          if (part.type !== 'library_exercise') continue
          if (part.restS != null) counted.rest++
          if (part.rpe != null) counted.rpe++
          if (part.reps != null && /\d\s*(min|s|sek|sec|m|km)\b/i.test(part.reps)) counted.timeOrDistance++
        }
      }
      // Zurückgehaltene Pläne kommen nicht mehr an (tests/plaeneZurueckgehalten.spec.ts); die Datei trägt sie weiter verlustfrei.
      if (withheldReason(p.plan_id)) {
        expect(importPlan(file, ctx({ library: libOf(p.plan_id) })), p.plan_id).toEqual({ ok: false, error: 'withheld' })
        count(parts(sender))
        continue
      }

      const back = ok(importPlan(file, ctx({ library: libOf(p.plan_id) })))
      expect(back.report, p.plan_id).toMatchObject({ fromLibrary: sender.sessions.length, skipped: 0, unknownRules: 0 })
      expect(targets(back.block), p.plan_id).toEqual(targets(sender))

      const saved = saveAsTemplate([], sender, sender.name, () => 't', NOW)
      if (!saved.ok) throw new Error(`${p.plan_id}: ${saved.error}`)
      expect(targets(ok(importPlan(saved.list[0].versions[0].content, ctx({ library: libOf(p.plan_id) }))).block)).toEqual(targets(sender))

      const assigned = ok(importPlan(JSON.stringify(JSON.parse(file)), ctx({ library: libOf(p.plan_id), assignmentId: AID })))
      expect(targets(assigned.block), p.plan_id).toEqual(targets(sender))
      expect(assigned.block.sessions.map((s) => s.id)).toEqual(sender.sessions.map((_, i) => `11111111-${i}`))

      count(parts(back.block))
    }
    expect(counted).toEqual({ conditioning: 306, timeOrDistance: 196, rest: 1783, rpe: 1746 })
  })

  test('Empfänger mit anderer Sprache: Zahlen gleich, Texte aus seiner Bibliothek', () => {
    const fr = (area: string) => translator(read<Record<string, string>>(`i18n/fr/${area}.json`))
    for (const id of ['PLN_HYROX_BASE_8W', 'PLN_STR_BASE_8W', 'PLN_RUN10K_BASE_10W']) {
      const frIndex = mapProgramIndex(index, fr('index'))
      const lib = { plan: frIndex.plans.find((p) => p.plan_id === id)!, weeks: mapPlanWeeks(weeksOf(id), fr('plans')), index: frIndex, exercises: exercises.map((e) => mapExercise(e, fr('exercises'))) }
      const sender = block(id)
      const back = ok(importPlan(exportPlan(sender), ctx({ library: lib })))
      expect(back.block.libraryVersion, id).toBe(planOf(id).version)
      const inFrench = materializePlan(lib.plan, lib.weeks, lib.index, lib.exercises, { id: 'b', startDay: '2026-10-26', now: NOW, disciplineId: null })
      expect(back.block.sessions.map((s) => s.blocks), id).toEqual(inFrench.sessions.map((s) => s.blocks))
    }
  })

  test('Anpassungen und Ersatzübungen der App selbst bleiben Bibliotheksinhalt', () => {
    let sender = block('PLN_STR_BASE_8W')
    const down = proposeAdjustment(sender, -20, index.methodRules, '2026-10-26')
    expect(down.changes.length).toBeGreaterThan(0)
    sender = applyAdjustment(sender, down, { id: 'a1', now: NOW, source: 'manual' })
    const easier = proposeAdjustment(sender, -10, index.methodRules, '2026-10-26')
    expect(easier.changes.length).toBeGreaterThan(0)
    sender = applyAdjustment(sender, easier, { id: 'a2', now: NOW, source: 'manual' })
    const first = sender.sessions[0].blocks.find((p) => p.type === 'library_exercise')
    if (first?.type !== 'library_exercise') throw new Error('keine Übung')
    const target = exercises.find((e) => e.id === first.exerciseId)!
    const other = substitutes(target, exercises)[0]
    sender = applySubstitution(sender, { from: first.exerciseId, fromName: first.name, to: other.id, toName: other.name }, { id: 'a3', now: NOW, today: '2026-10-26' })
    expect(parts(sender).some((p) => p.type === 'library_exercise' && p.exerciseId === other.id)).toBe(true)
    const back = ok(importPlan(exportPlan(sender), ctx({ library: libOf('PLN_STR_BASE_8W') })))
    expect(back.block.libraryVersion).toBe(sender.libraryVersion)
    expect(back.block.sessions.map((s) => s.blocks)).toEqual(sender.sessions.map((s) => s.blocks))
  })

  test('Dauer einer Konditionseinheit innerhalb der Regel bleibt Bibliotheksinhalt', () => {
    for (const p of index.plans) {
      const sender = block(p.plan_id)
      const up = proposeAdjustment(sender, -10, index.methodRules, '2026-10-26')
      if (!up.changes.some((c) => c.field === 'durationMin')) continue
      const changed = applyAdjustment(sender, up, { id: 'a1', now: NOW, source: 'manual' })
      const back = ok(importPlan(exportPlan(changed), ctx({ library: libOf(p.plan_id) })))
      expect(back.block.libraryVersion).toBe(p.version)
      expect(back.block.sessions.map((s) => s.blocks)).toEqual(changed.sessions.map((s) => s.blocks))
      return
    }
    throw new Error('kein Plan mit anpassbarer Dauer')
  })
})

test.describe('Plandatei Fassung 2: Regel 11', () => {
  const ID = 'PLN_STR_BASE_8W'
  const reviewState = (b: StoredTrainingBlock) => blockReviewState(b, [], () => libraryBlockReviewed(reviewedIndex.plans.find((p) => p.plan_id === ID)!, b.libraryVersion, reviewedIndex.methodRules))
  const tamper = (change: (part: Record<string, unknown>) => void) => {
    const file = JSON.parse(exportPlan(block(ID)))
    change(file.parts.find((p: { type: string }) => p.type === 'library_exercise'))
    return JSON.stringify(file)
  }

  test('unveränderter Inhalt gilt wie die Bibliothek; Abweichendes bleibt erhalten und ungeprüft', () => {
    const clean = ok(importPlan(exportPlan(block(ID)), ctx({ library: libOf(ID, reviewedIndex) })))
    expect(reviewState(clean.block)).toBe('reviewed')
    for (const change of [
      (p: Record<string, unknown>) => (p.restS = 15),
      (p: Record<string, unknown>) => (p.sets = 20),
      (p: Record<string, unknown>) => (p.reps = '99'),
      (p: Record<string, unknown>) => (p.exerciseId = 'EX_ERFUNDEN'),
      (p: Record<string, unknown>) => (p.ruleId = 'MR_ERFUNDEN'),
    ]) {
      const file = tamper(change)
      const back = ok(importPlan(file, ctx({ library: libOf(ID, reviewedIndex) })))
      expect(back.block.libraryVersion).not.toBe(planOf(ID).version)
      expect(reviewState(back.block)).toBe('unreviewed')
      const wanted = JSON.parse(file)
      expect(back.block.sessions.map((s) => s.blocks)).toEqual(wanted.sessions.map((s: { parts: number[] }) => s.parts.map((i) => wanted.parts[i])))
    }
  })

  test('andere Bibliotheksfassung: Inhalt bleibt, gilt als ungeprüft', () => {
    const file = JSON.parse(exportPlan(block(ID)))
    file.library.version = '1.9'
    const back = ok(importPlan(JSON.stringify(file), ctx({ library: libOf(ID, reviewedIndex) })))
    expect(back.block.libraryVersion).toBe('1.9~')
    expect(reviewState(back.block)).toBe('unreviewed')
    expect(back.block.sessions.map((s) => s.blocks)).toEqual(block(ID).sessions.map((s) => s.blocks))
  })

  test('ohne Vorschauschalter: nur geprüfter, unveränderter Bibliotheksinhalt', () => {
    const file = exportPlan(block(ID))
    expect(importPlan(file, ctx({ mode: 'live', library: libOf(ID) }))).toEqual({ ok: false, error: 'unreviewed' })
    expect(importPlan(file, ctx({ mode: 'off', library: libOf(ID, reviewedIndex) }))).toEqual({ ok: false, error: 'unreviewed' })
    expect(ok(importPlan(file, ctx({ mode: 'live', library: libOf(ID, reviewedIndex) }))).block.libraryPlanId).toBe(ID)
    expect(importPlan(tamper((p) => (p.sets = 20)), ctx({ mode: 'live', library: libOf(ID, reviewedIndex) }))).toEqual({ ok: false, error: 'unreviewed' })
    // Bibliothekseinheiten ohne Plan lassen sich nicht prüfen.
    const loose = JSON.parse(file)
    delete loose.library
    expect(importPlan(JSON.stringify(loose), ctx({ mode: 'live' }))).toEqual({ ok: false, error: 'unreviewed' })
  })

  test('unbekannter Plan und neuere Fassung werden benannt abgelehnt, nicht umgedeutet', () => {
    const file = JSON.parse(exportPlan(block(ID)))
    expect(importPlan(JSON.stringify(file), ctx())).toEqual({ ok: false, error: 'library' })
    expect(importPlan(JSON.stringify(file), ctx({ library: libOf('PLN_STR_UL_10W') }))).toEqual({ ok: false, error: 'library' })
    expect(importPlan(JSON.stringify({ ...file, version: 3 }), ctx())).toEqual({ ok: false, error: 'newer' })
    // Ein Feld, das diese Fassung nicht kennt, wird nicht still weggelassen.
    expect(importPlan(JSON.stringify({ ...file, tempo: '3-1-1' }), ctx({ library: libOf(ID) }))).toEqual({ ok: false, error: 'not_a_plan' })
    expect(importPlan(JSON.stringify({ ...file, sessions: [{ ...file.sessions[0], parts: [999] }] }), ctx({ library: libOf(ID) }))).toEqual({ ok: false, error: 'not_a_plan' })
  })
})

test.describe('Plandatei: eigene und berechnete Pläne', () => {
  const own = (over: Record<string, unknown>) => {
    let b = createOwnBlock({ id: 'b', name: 'Eigen', family: null, disciplineId: null, phase: 'BUILD', weeks: 4, startDay: '2026-10-26', now: NOW })
    const r = addOwnSession(b, { id: 'a', day: 1, intent: 'MAX_STRENGTH', title: 'x', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, NOW)
    if (!r.ok) throw new Error(r.error)
    b = r.block
    return { ...b, sessions: [{ ...b.sessions[0], ...over }] } as StoredTrainingBlock
  }

  test('was Fassung 1 ganz trägt, bleibt Fassung 1 (ältere Apps lesen es weiter)', () => {
    const b = own({ blocks: [{ type: 'exercise', exerciseKey: 'back_squat', name: 'Kniebeuge', sets: 3, reps: 5, load: '80 kg' }] })
    expect(JSON.parse(exportPlan(b)).version).toBe(1)
  })

  test('Intervalle und Übungen mit Pause und RPE in eigenen Einheiten gehen in Fassung 2 mit', () => {
    const blocks = [
      { type: 'interval', modality: 'row', repetitions: 5, workSeconds: 120, recoverySeconds: 90, intensity: { type: 'rpe', min: 7, max: 8 } },
      { type: 'library_exercise', exerciseId: 'EX_X', name: 'Farmers Walk', sets: 3, reps: '20 m', rpe: 7, restS: 120, intensity: null, intent: 'GPP', role: 'accessory', ruleId: null, note: 'schwer' },
      { type: 'library_conditioning', modality: 'run', description: 'locker', durationMin: 25, distance: '5 km', zone: 'GA1', note: '' },
    ]
    const b = own({ blocks, note: 'Pausen einhalten' })
    const file = exportPlan(b)
    expect(JSON.parse(file).version).toBe(2)
    const back = ok(importPlan(file, ctx()))
    expect(back.block.sessions[0]).toMatchObject({ kind: 'own', title: 'x', note: 'Pausen einhalten', plannedDurationMin: 60 })
    expect(back.block.sessions[0].blocks).toEqual(blocks)
  })

  test('angepasste Regeleinheit: in der Spanne der Regel bleibt sie Regel, darüber wird sie eigen — Werte bleiben in beiden Fällen', () => {
    const rule = TRAINING_RULES.find((r) => r.id === 'max_strength_80')!
    const base = blocksFor(rule)[0]
    if (base.type !== 'strength') throw new Error('x')
    const family = rule.eligibleFamilies[0]
    const session = (sets: number) => {
      const b = own({ kind: 'rule', title: '', ruleId: rule.id, ruleVersion: rule.version, primaryIntent: rule.intent, plannedDurationMin: durationOf([base]), blocks: [{ ...base, sets }] })
      return { ...b, phase: rule.eligiblePhases[0], family }
    }
    const recipient = ctx({ family, trainingAgeYears: 20 })
    const inRange = ok(importPlan(exportPlan(session(rule.prescription.sets![1])), recipient))
    expect(inRange.block.sessions[0]).toMatchObject({ kind: 'rule', ruleId: rule.id, blocks: [{ ...base, sets: rule.prescription.sets![1] }] })
    const above = ok(importPlan(exportPlan(session(rule.prescription.sets![1] + 3)), recipient))
    expect(above.block.sessions[0]).toMatchObject({ kind: 'own', ruleId: null, evidenceStrength: null, blocks: [{ ...base, sets: rule.prescription.sets![1] + 3 }] })
    // Ohne Vorschauschalter wandert die Dosis einer ungeprüften Regel nicht mit (wie in Fassung 1).
    const live = ok(importPlan(exportPlan(session(rule.prescription.sets![1])), ctx({ family, trainingAgeYears: 20, mode: 'live' })))
    expect(live.block.sessions[0]).toMatchObject({ kind: 'own', blocks: [] })
    expect(live.report.unknownRules).toBe(1)
  })
})
