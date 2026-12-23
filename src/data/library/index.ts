import type { ExerciseText, LibraryExercise, PlanWeek, ProgramIndex } from '@/domain/libraryTypes'

/**
 * Nachladen der Trainingsbibliothek. Die Daten (≈ 350 KB Index + Übungen,
 * 15–80 KB je Plan) gehören nicht ins Startpaket; sie kommen erst, wenn ein
 * Bildschirm der Bibliothek öffnet, und liegen danach im Service-Worker-Cache
 * — offline nutzbar (Regel 3).
 *
 * Erzeugt mit `node scripts/buildLibrary.mjs` aus `content/library/`.
 */

// Ein Fehlschlag bleibt nicht stehen: der nächste Aufruf lädt neu.
let exercises: Promise<LibraryExercise[]> | null = null
let index: Promise<ProgramIndex> | null = null

export function loadExercises(): Promise<LibraryExercise[]> {
  exercises ??= import('./exerciseRegistry.json').then((m) => m.default as unknown as LibraryExercise[]).catch((e: unknown) => {
    exercises = null
    throw e
  })
  return exercises
}

export function loadProgramIndex(): Promise<ProgramIndex> {
  index ??= import('./programIndex.json').then((m) => m.default as unknown as ProgramIndex).catch((e: unknown) => {
    index = null
    throw e
  })
  return index
}

const planFiles = import.meta.glob<{ default: PlanWeek[] }>('./plans/*.json')

export async function loadPlanWeeks(planId: string): Promise<PlanWeek[] | null> {
  const load = planFiles[`./plans/${planId}.json`]
  if (!load) return null
  return (await load()).default
}

export const PLAN_IDS = Object.keys(planFiles).map((p) => p.replace('./plans/', '').replace('.json', ''))

const textFiles = import.meta.glob<{ default: Record<string, ExerciseText> }>('./exerciseTexts/*.json')

/** Texte einer Übung (Ausführung, Muskeln, Transfer, Quellen); lädt die Datei ihrer Kategorie. */
export async function loadExerciseText(category: string, id: string): Promise<ExerciseText | null> {
  const load = textFiles[`./exerciseTexts/${category}.json`]
  if (!load) return null
  return (await load()).default[id] ?? null
}

const tableFiles = import.meta.glob<{ default: Record<string, string> }>('./i18n/*/*.json')

/**
 * Übersetzungstabelle eines Bereichs (`exercises`, `index`, `plans`,
 * `texts_<KAT>`) für eine Sprache; `null` für Deutsch oder wenn es keine
 * gibt. Je Sprache und Bereich ein eigener Baustein, nachgeladen.
 */
export async function loadLibraryTable(lang: string, area: string): Promise<Record<string, string> | null> {
  const load = tableFiles[`./i18n/${lang}/${area}.json`]
  if (!load) return null
  return (await load()).default
}
