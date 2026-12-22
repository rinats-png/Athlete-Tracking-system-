import { expect, test } from '@playwright/test'
import { exportPlan, importPlan } from '../src/domain/planFile'
import { addExercise, addOwnSession, createOwnBlock, setRotation } from '../src/domain/trainingBlock'
import { toggleSupersetWithPrevious } from '../src/domain/superset'

/**
 * Planaustausch über die Trainer-Zuweisung (`exportPlan` → Angebot →
 * `importPlan`): eigene Pläne und ältere Dateien. Bibliothekspläne mit
 * Konditionsteilen, Pausen und RPE: tests/planFileV2.spec.ts.
 */
const NOW = '2026-10-27T10:00:00.000Z'
let n = 0
const ctx = () => ({ newId: () => `i${n++}`, now: NOW, startDay: '2026-11-02', disciplineId: null, family: null, trainingAgeYears: null, mode: 'preview' as const })

test.describe('Planaustausch für die Zuweisung', () => {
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
