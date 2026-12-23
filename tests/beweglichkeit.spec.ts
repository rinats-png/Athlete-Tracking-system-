import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { METHOD_NOTES, ROM_KIND, notesFor } from '../src/data/mobility'
import { DISCIPLINE_BY_ID } from '../src/data/sportProfiles'
import type { LibraryExercise } from '../src/domain/libraryTypes'
import { openGuest } from './helpers'

const exercises = JSON.parse(readFileSync(new URL('../src/data/library/exerciseRegistry.json', import.meta.url), 'utf8')) as LibraryExercise[]

test('Jede Beweglichkeitsübung ist genau einmal eingeteilt, sonst keine', () => {
  const mobility = exercises.filter((e) => e.category === 'MOB').map((e) => e.id).sort()
  expect(Object.keys(ROM_KIND).sort()).toEqual(mobility)
})

test('Sätze: Quelle, ungeprüft, nur für vorhandene Disziplinen und die eigene Sportart', () => {
  const known = DISCIPLINE_BY_ID as unknown as Map<string, unknown> | Record<string, unknown>
  const has = (id: string) => (known instanceof Map ? known.has(id) : id in known)
  for (const n of METHOD_NOTES) {
    for (const s of n.sources) expect(s.url).toMatch(/^https:\/\/pubmed/)
    if (n.id === 'handball') expect(n.sources).toHaveLength(2)
    expect(n.status).toBe('unreviewed')
    for (const d of n.disciplines ?? []) expect(has(d), d).toBe(true)
  }
  expect(notesFor('ANTI_EXTENSION_STABILITY', 'wrestling').map((n) => n.id)).toEqual(['wrestling'])
  expect(notesFor('ANTI_EXTENSION_STABILITY', 'judo')).toEqual([])
  expect(notesFor('MOBILITY_ROM', null).map((n) => n.id)).toEqual(['warmup'])
  expect(notesFor(null, 'wrestling')).toEqual([])
  expect(notesFor('SQUAT_KNEE_DOMINANT', 'handball')).toEqual([])
})

test('Übungsdatenbank: Beweglichkeit getrennt nach bewegt und gehalten', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/uebungen')
  await expect(page.getByTestId('exdb-rom')).toHaveCount(0)
  await page.getByTestId('exdb-pattern-MOBILITY_ROM').click()
  await page.getByTestId('exdb-rom-passive').click()
  await expect(page.locator('[data-testid^="exdb-item-"]')).toHaveCount(3)
  await expect(page.getByTestId('exdb-item-EX_MOB_102_COUCH_STRETCH')).toContainText('Gehalten')
  await page.getByTestId('exdb-rom-active').click()
  await expect(page.locator('[data-testid^="exdb-item-"]')).toHaveCount(10)
  await expect(page.getByTestId('exdb-note-warmup')).toContainText('ungeprüft')
  // Anderes Muster: die Trennung gilt dort nicht weiter.
  await page.getByTestId('exdb-pattern-HORIZONTAL_PUSH').click()
  await expect(page.getByTestId('exdb-rom')).toHaveCount(0)
  await expect(page.locator('[data-testid^="exdb-item-"]').first()).toBeVisible()
})
