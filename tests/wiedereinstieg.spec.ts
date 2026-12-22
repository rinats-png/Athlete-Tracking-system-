/**
 * Wiedereinstieg als Dokumentationshilfe — reine Fachlogik, noch ohne
 * Oberfläche (docs/training/ENTWURF-WIEDEREINSTIEG.md). Geprüft wird, dass
 * KYDON nie selbst freigibt.
 */
import { expect, test } from '@playwright/test'
import { applyReaction, RETURN_TASKS, taskState, type ReturnPlan, type ReturnTask } from '../src/domain/returnToTraining'

const DAY = '2026-12-10'
const release = (task: ReturnTask, day = DAY) => ({ task, scope: '3 × 5 min locker', day, by: 'Physiotherapie' })
const plan = (...releases: ReturnPlan['releases']): ReturnPlan => ({ releases, haltedOn: null, concussionOn: null })

test('K-044: alle eigenen Werte gut, Kontakt nicht freigegeben — keine Freigabe; Laufen erlaubt nur Laufen', () => {
  let p = plan(release('running'))
  for (const d of ['2026-12-11', '2026-12-12', '2026-12-13']) p = applyReaction(p, { worse: false, concussionSuspected: false }, d)
  expect(taskState(p, 'running', '2026-12-14')).toMatchObject({ released: true, release: { scope: '3 × 5 min locker' } })
  for (const task of RETURN_TASKS.filter((x) => x !== 'running')) expect(taskState(p, task, '2026-12-14'), task).toEqual({ released: false, reason: 'not_released' })
})

test('K-045: Verdacht auf Gehirnerschütterung — am selben Tag und nach beliebiger Zeit gesperrt, bis neu entschieden ist', () => {
  const p = applyReaction(plan(...RETURN_TASKS.map((x) => release(x))), { worse: false, concussionSuspected: true }, '2026-12-14')
  for (const day of ['2026-12-14', '2026-12-21', '2027-12-14']) for (const task of RETURN_TASKS) expect(taskState(p, task, day), `${task} ${day}`).toEqual({ released: false, reason: 'concussion' })
  // Auch eine Freigabe vom selben Tag hebt die Sperre nicht auf.
  const sameDay = { ...p, releases: [...p.releases, release('contact', '2026-12-14')] }
  expect(taskState(sameDay, 'contact', '2026-12-20')).toEqual({ released: false, reason: 'concussion' })
  // Eine spätere fachliche Entscheidung gilt, aber nur für ihre Aufgabe und nicht im Voraus.
  const after = { ...p, releases: [...p.releases, release('running', '2026-12-18')] }
  expect(taskState(after, 'running', '2026-12-17').released).toBe(false)
  expect(taskState(after, 'running', '2026-12-18').released).toBe(true)
  expect(taskState(after, 'contact', '2026-12-18')).toEqual({ released: false, reason: 'concussion' })
})

test('Halt: eine schlechtere Reaktion hält an, gute Tage danach heben das nicht auf', () => {
  let p = applyReaction(plan(release('running')), { worse: true, concussionSuspected: false }, '2026-12-12')
  p = applyReaction(p, { worse: false, concussionSuspected: false }, '2026-12-13')
  expect(taskState(p, 'running', '2026-12-20')).toEqual({ released: false, reason: 'halted' })
  // Später nachgetragene ältere Reaktion verschiebt den Halt nicht nach vorn.
  expect(applyReaction(p, { worse: true, concussionSuspected: false }, '2026-12-11').haltedOn).toBe('2026-12-12')
})

test('Ohne Fachperson, ohne Umfang oder mit künftigem Datum ist es keine Freigabe', () => {
  for (const bad of [{ ...release('running'), by: ' ' }, { ...release('running'), scope: '' }, release('running', '2026-12-30'), release('running', 'heute')])
    expect(taskState(plan(bad), 'running', '2026-12-14').released).toBe(false)
})
