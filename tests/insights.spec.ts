import { expect, test } from '@playwright/test'
import {
  RETEST_AFTER_DAYS,
  nextAssessment,
  recommendations,
  testsForDimension,
} from '../src/domain/insights'
import type { StoredAssessment, StoredResult } from '../src/lib/store/localStore'

/**
 * Diese Datei bewacht drei Grenzen, die KYDON nicht überschreiten darf:
 * keine medizinische Aussage, keine erfundene Wissenschaft, kein
 * Trainingsplan. Sie prüft ausserdem, dass jeder Hinweis nur so stark
 * auftritt, wie er belegt ist.
 */

const result = (
  testSlug: string,
  performedAt: string,
  score: number,
  overrides: Partial<StoredResult> = {},
): StoredResult =>
  ({
    id: `${testSlug}-${performedAt}`,
    testSlug,
    performedAt: `${performedAt}T09:00:00.000Z`,
    values: {},
    metrics: {},
    score,
    bodyWeightKg: 82,
    ageYears: 34,
    sex: 'male',
    assessmentId: null,
    attempts: [],
    attemptSelection: null,
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    createdAt: `${performedAt}T09:00:00.000Z`,
    ...overrides,
  }) as StoredResult

const fullProfile = { sex: 'male', birthDate: '1992-01-01' }
const asOf = new Date('2026-05-01T12:00:00.000Z')

test.describe('Hinweise', () => {
  test('fehlender Vergleichskontext steht ganz oben', () => {
    const list = recommendations([], { sex: null, birthDate: null }, asOf)
    expect(list[0].kind).toBe('add_profile_data')
  })

  test('ungemessene Achsen werden mit konkreten Tests vorgeschlagen', () => {
    const list = recommendations([], fullProfile, asOf)
    const missing = list.filter((r) => r.kind === 'measure_missing_axis')
    expect(missing).toHaveLength(6)
    for (const item of missing) {
      expect(item.suggestedTestSlugs.length).toBeGreaterThan(0)
      // Der Vorschlag muss wirklich auf diese Achse einzahlen.
      expect(testsForDimension(item.dimension!)).toContain(item.suggestedTestSlugs[0])
    }
  })

  test('eine veraltete Messung wird zur Wiederholung vorgeschlagen', () => {
    const stale = recommendations(
      [result('back_squat_1rm', '2025-11-01', 165)],
      fullProfile,
      asOf,
    ).find((r) => r.kind === 'retest_stale')
    expect(stale).toBeTruthy()
    expect(stale!.values.days).toBeGreaterThan(RETEST_AFTER_DAYS)
    expect(stale!.suggestedTestSlugs).toEqual(['back_squat_1rm'])
  })

  test('eine frische Messung wird nicht zur Wiederholung vorgeschlagen', () => {
    const list = recommendations(
      [result('back_squat_1rm', '2026-04-20', 165)],
      fullProfile,
      asOf,
    )
    expect(list.some((r) => r.kind === 'retest_stale')).toBe(false)
  })

  test('die Datenlage kommt vor der inhaltlichen Beobachtung', () => {
    const list = recommendations(
      [result('back_squat_1rm', '2026-04-20', 165), result('cooper_12min', '2026-04-20', 2400)],
      { ...fullProfile, testGoals: { back_squat_1rm: 200 } },
      asOf,
    )
    const limiterIndex = list.findIndex((r) => r.kind === 'address_limiter')
    const dataIndex = list.findIndex((r) => r.kind === 'measure_missing_axis')
    expect(limiterIndex).toBeGreaterThan(dataIndex)
  })

  test('kein Hinweis formuliert eine Trainings- oder Gesundheitsanweisung', () => {
    // Die Texte stehen in der Übersetzung; hier wird geprüft, dass der
    // Datentyp gar keinen Platz für eine Anweisung vorsieht: Regelart,
    // Belege, Testvorschläge aus dem eigenen Katalog — und seit §30 ein
    // Trainingsschwerpunkt.
    //
    // Der Schwerpunkt weitet die Grenze NICHT auf: er nennt die Qualitäten
    // der Achse und ein Zeitfenster zum Nachmessen, hat aber selbst kein Feld
    // für Übungen, Sätze oder Wiederholungen. Das prüft
    // `flags-emphasis.spec.ts` an seinem eigenen Datentyp.
    const list = recommendations(
      [result('back_squat_1rm', '2026-04-20', 165)],
      { ...fullProfile, testGoals: { back_squat_1rm: 200 } },
      asOf,
    )
    for (const item of list) {
      expect(Object.keys(item).sort()).toEqual(
        [
          'dimension',
          'emphasis',
          'emphasisConfidence',
          'evidence',
          'kind',
          'priority',
          'suggestedTestSlugs',
          'values',
        ].sort(),
      )
      // Ein Schwerpunkt hängt ausschliesslich an der inhaltlichen
      // Beobachtung, nie an einem Hinweis zur Datenlage.
      if (item.kind !== 'address_limiter') {
        expect(item.emphasis, item.kind).toBeNull()
        expect(item.emphasisConfidence, item.kind).toBeNull()
      }
      for (const slug of item.suggestedTestSlugs) {
        expect(testsForDimension(item.dimension!)).toContain(slug)
      }
    }
  })
})

test.describe('Nächster Termin', () => {
  const completed: StoredAssessment = {
    id: 'a1',
    title: null,
    batterySlug: null,
    performedOn: '2026-03-01',
    status: 'completed',
    plannedTestSlugs: [],
    readiness: null, nextAssessmentOn: null,
    createdAt: '2026-03-01T09:00:00.000Z',
    completedAt: '2026-03-01T18:00:00.000Z',
  }

  test('gerechnet wird ab der letzten abgeschlossenen Diagnostik', () => {
    const next = nextAssessment([completed], [], asOf)
    expect(next.basis).toBe('last_assessment')
    expect(next.date).toBe('2026-05-30')
    expect(next.overdue).toBe(false)
  })

  test('ein laufender Termin ist keine Grundlage', () => {
    const next = nextAssessment(
      [{ ...completed, status: 'in_progress', completedAt: null }],
      [result('back_squat_1rm', '2026-03-01', 165)],
      asOf,
    )
    expect(next.basis).toBe('last_result')
  })

  test('ein überschrittener Termin wird als überfällig gekennzeichnet', () => {
    const next = nextAssessment([{ ...completed, performedOn: '2025-06-01' }], [], asOf)
    expect(next.overdue).toBe(true)
  })

  test('ohne jede Grundlage wird kein Datum erfunden', () => {
    const next = nextAssessment([], [], asOf)
    expect(next.date).toBeNull()
    expect(next.basis).toBe('none')
  })
})

test.describe('Hinweise im Bildschirm', () => {
  test('jede Aussage trägt ihre Datenmenge sichtbar mit, keine Belegstärke', async ({ page }) => {
    const { openDemo } = await import('./helpers')
    await openDemo(page)
    await page.goto('/analyse', { waitUntil: 'domcontentloaded' })

    await expect(page.getByTestId('staerken-alle')).toContainText(/grundlage|Ziel|Messung|belegen/i)
    await expect(page.getByText(/\d+ Messung(en)?/).first()).toBeVisible()
    // An der Empfehlung steht die Zahl der Messungen, nie eine Belegstärke.
    await expect(page.getByText(/gut belegt|eingeschränkt belegt|schwach belegt/i)).toHaveCount(0)
    await expect(page.getByTestId('recommendation').first()).toBeVisible()
    for (const row of await page.getByTestId('recommendation').all()) await expect(row).not.toContainText(/gut belegt|eingeschränkt belegt|schwach belegt/)
    await expect(page.getByText('Nächster Termin')).toBeVisible()
    // Die Herleitung des Terminvorschlags steht dabei, nicht in einer Fussnote.
    await expect(page.getByText(/Voreinstellung dieser App|letzte Messung/).first()).toBeVisible()
  })
})
