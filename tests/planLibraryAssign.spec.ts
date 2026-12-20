import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { materializePlan } from '../src/domain/library'
import { exportPlan, importPlan, PLAN_FILE_MAX_BYTES } from '../src/domain/planFile'
import { addExercise, addOwnSession, createOwnBlock, setRotation } from '../src/domain/trainingBlock'
import { toggleSupersetWithPrevious } from '../src/domain/superset'

/**
 * Bibliothekspläne in der Trainer-Zuweisung und im Planaustausch (offener
 * Bereich 14): der Weg geht über `exportPlan` → Angebot → `importPlan`. Vorher
 * kamen Bibliothekseinheiten als leere Einheiten an, weil nur Übungen vom Typ
 * `exercise` mitgingen.
 */
const dir = new URL('../src/data/library/', import.meta.url)
const exercises = JSON.parse(readFileSync(new URL('exerciseRegistry.json', dir), 'utf8')) as LibraryExercise[]
const index = JSON.parse(readFileSync(new URL('programIndex.json', dir), 'utf8')) as ProgramIndex
const weeksOf = (id: string) => JSON.parse(readFileSync(new URL(`plans/${id}.json`, dir), 'utf8')) as PlanWeek[]
const NOW = '2026-10-27T10:00:00.000Z'
let n = 0
const ctx = () => ({ newId: () => `i${n++}`, now: NOW, startDay: '2026-11-02', disciplineId: null, family: null, trainingAgeYears: null, mode: 'preview' as const })

test.describe('Bibliothekspläne im Planaustausch', () => {
  for (const p of index.plans) {
    test(`${p.plan_id}: Datei bleibt unter der Grenze und kommt mit Übungen an`, () => {
      const block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b', startDay: '2026-10-26', now: NOW, disciplineId: null })
      const text = exportPlan(block)
      expect(text.length, 'Dateigröße').toBeLessThan(PLAN_FILE_MAX_BYTES)
      const r = importPlan(text, ctx())
      if (!r.ok) throw new Error(`Import schlägt fehl: ${r.error}`)
      const source = block.sessions.filter((s) => !s.removed)
      expect(r.report.skipped, 'übersprungene Einheiten').toBe(0)
      expect(r.block.sessions).toHaveLength(source.length)
      source.forEach((s, i) => {
        const got = r.block.sessions[i]
        const wanted = s.blocks.filter((b) => b.type === 'library_exercise' || b.type === 'exercise').length
        expect(got.blocks.length, `${s.title}: Übungen`).toBe(Math.min(wanted, 10))
        // Beim Empfänger ist es eine eigene Einheit: keine Evidenz, keine Regel aus der Datei.
        expect(got).toMatchObject({ kind: 'own', evidenceStrength: null, ruleId: null })
      })
    })
  }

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
