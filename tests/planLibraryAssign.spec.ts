import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { materializePlan } from '../src/domain/library'
import { exportPlan, importPlan, planFileLosses } from '../src/domain/planFile'
import { addExercise, addOwnSession, createOwnBlock, setRotation } from '../src/domain/trainingBlock'
import { toggleSupersetWithPrevious } from '../src/domain/superset'

/**
 * Bibliothekspläne in der Trainer-Zuweisung und im Planaustausch (offener
 * Bereich 14): der Weg geht über `exportPlan` → Angebot → `importPlan`. Die
 * Datei trägt weder Konditionsteile noch Zeit- und Streckenvorgaben, Pausen
 * oder RPE (Audit T6): solche Pläne werden abgelehnt, nicht verfälscht.
 */
const dir = new URL('../src/data/library/', import.meta.url)
const exercises = JSON.parse(readFileSync(new URL('exerciseRegistry.json', dir), 'utf8')) as LibraryExercise[]
const index = JSON.parse(readFileSync(new URL('programIndex.json', dir), 'utf8')) as ProgramIndex
const weeksOf = (id: string) => JSON.parse(readFileSync(new URL(`plans/${id}.json`, dir), 'utf8')) as PlanWeek[]
const NOW = '2026-10-27T10:00:00.000Z'
let n = 0
const ctx = () => ({ newId: () => `i${n++}`, now: NOW, startDay: '2026-11-02', disciplineId: null, family: null, trainingAgeYears: null, mode: 'preview' as const })

test.describe('Bibliothekspläne im Planaustausch', () => {
  test('kein Bibliotheksplan geht verlustfrei in die Datei: Export lehnt ab', () => {
    for (const p of index.plans) {
      const block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b', startDay: '2026-10-26', now: NOW, disciplineId: null })
      expect(planFileLosses(block), p.plan_id).not.toEqual([])
      expect(() => exportPlan(block), p.plan_id).toThrow('plan_not_representable')
    }
  })

  test('Supersatz und Reihenfolge-Schalter gehen mit', () => {
    let b = createOwnBlock({ id: 'b', name: 'Mein Plan', family: null, disciplineId: null, phase: 'BUILD', weeks: 4, startDay: '2026-10-26', now: NOW })
    const r = addOwnSession(b, { id: 's-a', day: 1, intent: 'MAX_STRENGTH', title: 'Push', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, NOW)
    if (!r.ok) throw new Error(r.error)
    b = r.block
    for (const name of ['Bankdrücken', 'Rudern']) {
      const e = addExercise(b, 's-a', { exerciseKey: null, name, sets: 3, reps: 8, load: '' }, NOW)
      if (e.ok) b = e.block
    }
    const link = toggleSupersetWithPrevious(b, 's-a', 1, NOW)
    if (!link.ok) throw new Error(link.error)
    b = setRotation(link.block, true, NOW)
    const back = importPlan(exportPlan(b), ctx())
    if (!back.ok) throw new Error(back.error)
    expect(back.block.rotation).toBe(true)
    expect(back.block.sessions[0].blocks.map((x) => (x as { superset?: string }).superset)).toEqual(['A', 'A'])
  })

  test('ältere Dateien ohne die neuen Felder laden weiter', () => {
    const old = JSON.stringify({ format: 'kydon-plan', version: 1, name: 'Alt', weeks: 4, phase: 'BUILD', sessions: [{ day: 1, intent: 'MAX_STRENGTH', exercises: [{ name: 'Kniebeuge', sets: 3, reps: 5, load: '' }] }] })
    const r = importPlan(old, ctx())
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.block.rotation).toBeUndefined()
  })
})
