import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { PlanWeek } from '../src/domain/libraryTypes'
import type { LibraryExercise } from '../src/domain/libraryTypes'
import { planSuspicion, type SuspectReference } from '../src/domain/planSuspect'
import { openDemo, PLAN_ON, PLAN_OFF_REASON } from './helpers'

/**
 * Früher verfälscht gespeicherte Vorlagen erkennen: der alte Export machte aus
 * «30 s» 30 Wiederholungen und ließ Ausdauerteile weg. Nichts wird gelöscht.
 */
const dir = new URL('../src/data/library/', import.meta.url)
const exercises = JSON.parse(readFileSync(new URL('exerciseRegistry.json', dir), 'utf8')) as LibraryExercise[]
const weeks = JSON.parse(readFileSync(new URL('plans/PLN_HYROX_BASE_8W.json', dir), 'utf8')) as PlanWeek[]
const nameOf = (id: string) => exercises.find((e) => e.id === id)!.name

const references: SuspectReference[] = weeks.flatMap((w) =>
  w.sessions.map((s) => ({
    title: s.name,
    conditioning: s.items.some((i) => i.kind === 'conditioning'),
    exercises: s.items.flatMap((i) => (i.kind === 'exercise' ? [{ name: nameOf(i.exercise_id), reps: i.reps == null ? null : String(i.reps) }] : [])),
  })),
)

/** Nachbildung des früheren Exports (bis Commit a4ddfdd). */
const oldExport = () =>
  JSON.stringify({
    format: 'kydon-plan',
    version: 1,
    name: 'HYROX alt',
    weeks: 8,
    phase: 'BUILD',
    sessions: weeks[0].sessions.map((s, i) => ({
      day: i + 1,
      weekFrom: 1,
      weekTo: 1,
      intent: 'GPP',
      title: s.name.slice(0, 60),
      ruleId: null,
      exercises: s.items.flatMap((it) => {
        if (it.kind !== 'exercise') return []
        const reps = Number.parseInt(String(it.reps ?? ''), 10)
        return [{ name: nameOf(it.exercise_id).slice(0, 60), sets: it.sets ?? 1, reps: Number.isFinite(reps) && reps <= 100 ? reps : null, load: '' }]
      }),
    })),
  })

test('der alte Export wird an Ausdauerteil und Dosis erkannt', () => {
  const found = planSuspicion(oldExport(), references)!
  expect(found.conditioning.length).toBeGreaterThan(0)
  expect(found.dose).toContainEqual({ exercise: nameOf('EX_CORE_107_UNTERARMSTUTZ'), original: '30 s', now: 30 })
})

test('die verlustfreie Dateifassung 2 bekommt nie einen Hinweis', () => {
  const v2 = { ...JSON.parse(oldExport()), version: 2 }
  expect(planSuspicion(v2, references)).toBeNull()
  expect(planSuspicion(JSON.stringify(v2), references)).toBeNull()
})

test('eigene und unveränderte Pläne bleiben ohne Hinweis', () => {
  const own = { version: 1, sessions: [{ title: 'Schwellentraining am Berg', ruleId: null, exercises: [{ name: nameOf('EX_CORE_107_UNTERARMSTUTZ'), reps: 30 }] }] }
  expect(planSuspicion(own, references)).toBeNull()
  // Gleiche Einheit, aber eine Zahl, die so in der Bibliothek steht.
  const full = weeks[0].sessions[0]
  const same = { version: 1, sessions: [{ title: full.name, ruleId: null, exercises: [{ name: nameOf('EX_BW_034_LIEGESTUTZ'), reps: 8 }] }] }
  expect(planSuspicion(same, references)).toBeNull()
  expect(planSuspicion('kein JSON', references)).toBeNull()
})

test('verlustfreie Dateien (Fassung 2) und kaputter Inhalt bleiben ohne Absturz und ohne Hinweis', () => {
  const full = weeks[0].sessions.map((s) => ({ title: s.name.slice(0, 60), ruleId: null, parts: [0] }))
  expect(planSuspicion({ version: 2, sessions: full }, references)).toBeNull()
  for (const exercises of [{}, 5, 'x']) expect(() => planSuspicion({ version: 1, sessions: [{ title: weeks[0].sessions[0].name, exercises }] }, references)).not.toThrow()
})

test('die gespeicherte Vorlage zeigt den Hinweis und bleibt erhalten', async ({ page }) => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  await openDemo(page)
  await page.evaluate((content) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    store.athletes[0].planTemplates = [{ id: 'alt', name: 'HYROX alt', weeks: 8, versions: [{ version: 1, savedAt: '2026-11-01T10:00:00.000Z', content }] }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, oldExport())
  await page.goto('/plan/vorlagen')
  await expect(page.getByTestId('my-template-suspect-alt')).toContainText('30 s')
  await expect(page.getByTestId('my-template-use-alt')).toBeEnabled()
})
