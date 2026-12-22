import type { Page } from '@playwright/test'
import type { ReferenceEntry } from '../src/data/referenceModel'
import { REFERENCES } from '../src/data/references'

/**
 * Eine erfundene Referenz nur für die Dauer des Falls.
 *
 * Seit die beanstandeten Altvergleiche zurückgezogen sind, hat der Bestand für
 * manche Methode (Bezugswert, «kleiner ist besser» mit Mittelwert) keinen
 * Eintrag mehr. Die Rechnung dahinter bleibt im Produkt und bleibt geprüft —
 * mit einem Eintrag, der erkennbar keiner Quelle entstammt.
 */
export function withReference<T>(entry: Partial<ReferenceEntry> & Pick<ReferenceEntry, 'testSlug' | 'metricKey' | 'method'>, run: (entry: ReferenceEntry) => T): T {
  const full: ReferenceEntry = {
    cohort: 'athlete',
    cohortLabel: { de: 'Prüfgruppe (erfunden)', en: 'Test group (invented)' },
    disciplineIds: ['mma'],
    sex: 'male',
    ageMin: 18,
    ageMax: 45,
    source: { study: 'Erfundener Eintrag für die Prüfung', n: 20, license: 'published_values' },
    quality: 'B',
    ...entry,
  }
  REFERENCES.push(full)
  try {
    return run(full)
  } finally {
    REFERENCES.splice(REFERENCES.indexOf(full), 1)
  }
}

/** VO2max über beide Geschlechter und ohne Sportart — erfunden, nur für Prüffälle. */
export const VO2_POPULATION = {
  testSlug: '*',
  metricKey: 'vo2max_ml_kg_min',
  method: 'mean_sd',
  mean: 40,
  sd: 5,
  cohort: 'population',
  cohortLabel: { de: 'Bevölkerung (erfunden)', en: 'Population (invented)' },
  disciplineIds: undefined,
  sex: 'all',
  ageMin: 18,
  ageMax: 65,
} as const

/** Eine Orientierungsregel des Bestands trägt für die Dauer der Fälle eine Stufe; gibt die Rücknahme zurück. */
export function mitStufe(id: string): () => void {
  const entry = REFERENCES.find((e) => e.id === id)!
  const vorher = entry.orientationOnly
  delete entry.orientationOnly
  return () => { entry.orientationOnly = vorher }
}

/**
 * Dasselbe im gebauten Bestand: die Griffkraft nach Dodds trägt im Browser eine Stufe.
 *
 * Seit T22:00 dient sie nur der Orientierung, und keine andere Regel mit Stufe
 * passt ohne Niveau, Verfahren und Sportart. Abläufe, die eine Stufe BRAUCHEN
 * (Plan, Stempel, nächstes Ziel), bleiben so durchgehend geprüft. Bricht ab,
 * wenn der Bau die Stelle nicht mehr enthält.
 */
export async function doddsMitStufe(page: Page): Promise<() => void> {
  let ersetzt = 0
  await page.route('**/assets/*.js', async (route) => {
    // Verlässt die Seite den Bildschirm während des Ladens, ist die Antwort hinfällig.
    const antwort = await route.fetch().then(async (response) => ({ response, body: await response.text() })).catch(() => null)
    if (!antwort) return void (await route.abort().catch(() => {}))
    const { response, body } = antwort
    const neu = body.replace(/(gb_bevoelkerung:\s*)(["'`])orientierung\2/, '$1$2stufe$2')
    if (neu !== body) ersetzt++
    await route.fulfill({ response, body: neu })
  })
  return () => {
    if (ersetzt === 0) throw new Error('Bindung der Griffkraft im Bau nicht gefunden')
  }
}
