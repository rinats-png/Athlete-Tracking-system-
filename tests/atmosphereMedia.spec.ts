import { expect, test } from '@playwright/test'
import { readFileSync, statSync } from 'node:fs'
import { EDITORIAL } from '../src/data/atmosphereArt'
import { archivedExerciseImageUrl, exerciseImageUrl } from '../src/data/exerciseImages'
import { EXERCISES } from '../src/data/exercises'
import { REGISTRY_TO_LEGACY } from '../src/data/library/legacyExerciseMap'
import { DISCIPLINES } from '../src/data/sportProfiles'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { archivedTestImageUrl, testImageUrl } from '../src/data/testImages'
import { libraryExerciseImage } from '../src/data/visuals'
import type { LibraryExercise, ProgramIndex } from '../src/domain/libraryTypes'
import { parseCsv } from '../src/lib/csvImport'
import { openDemo } from './helpers'

function mediaRegister() {
  const table = parseCsv(readFileSync('docs/atmosphere-medien.csv', 'utf8'))!
  return table.rows.map((row) => {
    expect(row).toHaveLength(table.headers.length)
    return Object.fromEntries(table.headers.map((key, index) => [key, row[index]]))
  })
}

test('Medienregister deckt die App-Kataloge vollständig ab und referenziert vorhandene Archivdateien', () => {
  const media = mediaRegister()
  const exerciseRegistry: LibraryExercise[] = JSON.parse(readFileSync('src/data/library/exerciseRegistry.json', 'utf8'))
  const programIndex: ProgramIndex = JSON.parse(readFileSync('src/data/library/programIndex.json', 'utf8'))
  const catalogs = {
    Übung: [...exerciseRegistry.map(({ id }) => id), ...EXERCISES.map(({ key }) => key)],
    Test: TEST_CATALOG.map(({ slug }) => slug),
    Disziplin: DISCIPLINES.map(({ id }) => id),
    Programm: programIndex.plans.map(({ plan_id }) => plan_id),
  }
  for (const [type, identifiers] of Object.entries(catalogs)) {
    expect(media.filter((row) => row.Typ === type).map((row) => row.Kennung).sort(), type).toEqual(identifiers.sort())
  }
  for (const row of media) {
    const catalogPath = row.Typ === 'Übung'
      ? archivedExerciseImageUrl(REGISTRY_TO_LEGACY[row.Kennung] ?? row.Kennung)
      : row.Typ === 'Test' ? archivedTestImageUrl(row.Kennung) : null
    expect(row.Archivpfad, row.Kennung).toBe(catalogPath ? `public${catalogPath}` : '')
    if (row.Archivpfad) {
      expect(statSync(row.Archivpfad).size, row.Kennung).toBe(Number(row.Archivbytes))
    } else {
      expect(row.Archivbytes, row.Kennung).toBe('')
    }
  }
})

test('der Fotopilot ist registriert und Kontextbilder werden nicht als ungeprüfte Technikmedien ausgeliefert', () => {
  const brief = readFileSync('docs/atmosphere-abnahme/medienpilot.md', 'utf8')
  const subjects = [...brief.matchAll(/^\| `([^`]+)` \|/gm)].map(([, key]) => key)
  expect(new Set(subjects).size).toBe(20)
  const media = mediaRegister()
  for (const subject of subjects) {
    const row = media.find(({ Kennung }) => Kennung === subject)
    expect(row?.['Katalog/Protokoll'], subject).toBeTruthy()
    expect(row?.Typ, subject).toMatch(/^(Übung|Test)$/)
  }
  for (const row of media.filter(({ Freigabestand }) => Freigabestand === 'Rechte und Technik prüfen')) {
    const photo = row.Typ === 'Test' ? testImageUrl(row.Kennung) : libraryExerciseImage(row.Kennung)
    expect(photo, row.Kennung).toBeNull()
  }
  for (const url of Object.values(EDITORIAL)) expect(statSync(new URL(url)).size, url).toBeGreaterThan(0)
})

test('historische Technikmotive bleiben für Kniebeuge und Klimmzugtest dem Archiv vorbehalten', () => {
  expect(archivedExerciseImageUrl('back_squat')).toBe('/testbilder/U_back_squat.jpg')
  expect(exerciseImageUrl('back_squat')).toBeNull()
  expect(archivedTestImageUrl('pull_up_max_reps')).toBe('/testbilder/S_pull_up_max_reps.webp')
  expect(testImageUrl('pull_up_max_reps')).toBeNull()
})

test('Technikdetails zeigen das Protokoll ohne historisches Bild', async ({ page }) => {
  await openDemo(page)
  await page.goto('/plan/uebungen/EX_STR_BAR_001_KNIEBEUGE', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('exercise-detail').waitFor()
  await expect(page.getByTestId('ex-steps').locator('ol li').first()).toBeVisible()
  await expect(page.getByTestId('exercise-detail').locator('img[src*="/testbilder/"]')).toHaveCount(0)
  await page.goto('/tests/pull_up_max_reps/details', { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: /Klimmzüge maximal/ }).waitFor()
  await expect(page.getByRole('heading', { name: /Protokoll/i }).first()).toBeVisible()
  await expect(page.locator('main img[src*="/testbilder/"]')).toHaveCount(0)
})
