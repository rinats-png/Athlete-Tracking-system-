import type { Page } from '@playwright/test'
import { buildDemoData } from '../src/data/demoSeed'
import { getTest } from '../src/data/testCatalog'
import { deriveMetrics, primaryValue } from '../src/lib/metrics/derive'
import { emptyAthlete } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData, StoredResult } from '../src/lib/store/localStore'
import { resetState } from './helpers'

/**
 * Trainer-Demobestand für die Prüffälle der Gruppenflächen.
 *
 * WARUM ES IHN GIBT: der Demobestand der App ist EIN Athlet. Heatmap,
 * Wirksamkeitsnachweis und Gruppenbericht zeigen mit einem Athleten nur
 * ihren Leerzustand — geprüft war bisher genau der. Hier steht derselbe
 * Demoathlet (Alex Roth, Judo) in einem Kader mit vier weiteren Judoka,
 * deren Werte so gesetzt sind, dass jede Aussage der Flächen einmal vorkommt:
 *
 *  - Kraftausdauer: Alex trägt seine Demowerte, die vier anderen 58 % und
 *    60 % davon (bei «weniger ist besser» umgekehrt). Ohne geprüfte
 *    Referenz bleibt die Achse «ohne Referenz»;
 *  - Griffkraft-Reihen für den Nachweis: Jonas mit einem Sprung über die
 *    eigene Streuung (belegte Verbesserung), Tim mit einem Abfall (belegter
 *    Rückgang), Mira ohne Veränderung (innerhalb der Schwankung), Ole mit nur
 *    einer Messung (nichts zu vergleichen).
 *
 * Alle Daten liegen relativ zu heute, damit das Zwölf-Monats-Fenster des
 * Nachweises sie immer erfasst. Nur Testdaten, kein Bezug zu echten Personen.
 */

const DAY = 86_400_000

export function messung(slug: string, values: Record<string, number>, tageZurueck: number, id: string): StoredResult {
  const test = getTest(slug)
  if (!test) throw new Error(`Test ${slug} fehlt im Katalog`)
  const at = new Date(Date.now() - tageZurueck * DAY)
  at.setUTCHours(10, 0, 0, 0)
  const iso = at.toISOString()
  const ctx = { bodyWeightKg: 80, ageYears: 28, sex: 'male' as const }
  const metrics = deriveMetrics(test, values, ctx)
  return {
    id,
    testSlug: slug,
    performedAt: iso,
    values,
    metrics,
    score: primaryValue(test, values, metrics),
    bodyWeightKg: 80,
    ageYears: 28,
    sex: 'male',
    assessmentId: null,
    attempts: [],
    attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    photo: null,
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    createdAt: iso,
  } as StoredResult
}

/** Die Werte des letzten Demotermins (demoSeed.ts, 14.06.2026), die eine Kraftausdauer-Achse tragen. */
const LETZTER_TERMIN: Record<string, Record<string, number>> = {
  grip_hang_time: { durationSeconds: 78 },
  gi_grip_hang: { durationSeconds: 58 },
  pull_up_max_reps: { reps: 18 },
  countermovement_jump: { jumpHeightCm: 42.0 },
  sprint_10m: { durationSeconds: 1.78 },
}

function sechzigProzent(id: string): StoredResult[] {
  // Zwei Termine (vor 60 und vor 30 Tagen): erst ab zwei Messungen trägt eine
  // Achse im Gruppenbericht einen Formstand (Anteil an der eigenen Bestleistung).
  return [
    [60, 0.58],
    [30, 0.6],
  ].flatMap(([tage, faktor]) =>
    Object.entries(LETZTER_TERMIN).map(([slug, values]) => {
      const lower = getTest(slug)?.direction === 'lower_is_better'
      const scaled = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Math.round((lower ? v / faktor : v * faktor) * 100) / 100]))
      return messung(slug, scaled, tage, `${id}-${slug}-${tage}`)
    }),
  )
}

export const KADER = [
  { id: 'kader-jonas', name: 'Jonas Weber', grip: [50, 51, 50, 51, 62] },
  { id: 'kader-mira', name: 'Mira Kaya', grip: [50, 51, 50, 51, 50.5] },
  { id: 'kader-tim', name: 'Tim Berger', grip: [50, 51, 50, 51, 50, 51, 35] },
  { id: 'kader-ole', name: 'Ole Brandt', grip: [52] },
] as const

export function trainerDemo(): StoredData {
  const store = buildDemoData()
  store.role = 'coach'
  store.athletes[0].name = 'Alex Roth'
  for (const k of KADER) {
    const a = emptyAthlete(k.id) as unknown as StoredAthlete
    const [firstName, lastName] = k.name.split(' ')
    a.name = k.name
    a.profile = {
      ...a.profile,
      firstName,
      lastName,
      sex: 'male',
      birthDate: '1998-05-01',
      heightCm: 178,
      disciplineId: 'judo',
      sportCategoryId: 'combat',
      onboardingCompletedAt: '2026-01-01T00:00:00.000Z',
    }
    a.consent = { grantedAt: '2026-01-01T00:00:00.000Z', grantedBy: 'Athlet', forMinor: false, withdrawnAt: null }
    // Die jüngste Griffkraftmessung liegt zehn Tage zurück, die übrigen im Monatsabstand davor.
    const tage = [210, 180, 150, 120, 90, 60, 10].slice(7 - k.grip.length)
    a.results = [...k.grip.map((g, i) => messung('grip_strength', { gripKg: g }, tage[i], `${k.id}-grip-${i}`)), ...sechzigProzent(k.id)]
    store.athletes.push(a)
  }
  return store
}

/** Öffnet die App angemeldet mit einem vorgegebenen Bestand (Trainer-Demo oder ein abgeleiteter). */
export async function openStore(page: Page, store: StoredData) {
  await resetState(page)
  await page.evaluate((s) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    // Eigener Bestand, nicht die Demo: so verhält sich die App wie bei einem Trainer.
    localStorage.setItem('kydon.mode', 'own')
  }, store)
  await page.reload({ waitUntil: 'domcontentloaded' })
}

export async function openTrainerDemo(page: Page) {
  await openStore(page, trainerDemo())
}

/** Entwürfe des Gruppentests liegen je Konto (features/coach/groupDraft.ts); hier das der nachgestellten Anmeldung. Ohne Konto: Fassung davor. */
export const ENTWURF_ALT = 'kydon.draft.group.'
export const ENTWURF = `${ENTWURF_ALT}00000000-0000-4000-8000-000000000001|`

/**
 * Bis die Zweitschrift den Stand hat, den der volle Speicher nicht mehr nahm. Der Vermerk
 * steht seit dem 23.12.2026 neben ihr (lib/store/backup.ts, OVERTAKEN), nicht mehr im `localStorage`.
 */
export const zweitschriftVorn = (page: Page) =>
  page.waitForFunction(
    () =>
      new Promise<boolean>((fertig) => {
        const auf = indexedDB.open('kydon')
        auf.onerror = () => fertig(false)
        auf.onsuccess = () => {
          const get = auf.result.transaction('snapshots').objectStore('snapshots').get('overtaken')
          get.onsuccess = () => {
            auf.result.close()
            fertig(get.result != null)
          }
          get.onerror = () => fertig(false)
        }
      }),
  )
