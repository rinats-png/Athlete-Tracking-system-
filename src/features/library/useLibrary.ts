import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PLAN_IDS, loadExercises, loadExerciseText, loadLibraryTable, loadPlanWeeks, loadProgramIndex } from '@/data/library'
import type { ExerciseText, LibraryExercise, PlanWeek, ProgramIndex } from '@/domain/libraryTypes'
import type { ImportLibrary } from '@/domain/planLibraryMatch'
import { mapExercise, mapExerciseText, mapPlanWeeks, mapProgramIndex, translator } from '@/domain/libraryI18n'
import { APP_LOCALES, toAppLocale } from '@/i18n/locales'
import type { SuspectReference } from '@/domain/planSuspect'

/**
 * Bibliothek in der Sprache der Oberfläche. Deutsch kommt unverändert; jede
 * andere Sprache lädt ihre Tabelle des Bereichs nach (eigener Baustein, nicht
 * im Startpaket) und übersetzt die sichtbaren Felder (`domain/libraryI18n`).
 * Ergebnisse bleiben je Sprache im Speicher, damit dieselben Objekte
 * zurückkommen und nichts zweimal gerechnet wird.
 */
const memo = new Map<string, Promise<unknown>>()
function cached<T>(key: string, make: () => Promise<T>): Promise<T> {
  let p = memo.get(key) as Promise<T> | undefined
  if (!p) {
    p = make()
    memo.set(key, p)
    // Ein gescheiterter Ladeversuch (Funkloch) bleibt nicht liegen; der nächste Aufruf lädt neu.
    p.catch(() => memo.delete(key))
  }
  return p
}

async function localized<T>(lang: string, area: string, load: () => Promise<T>, map: (d: T, f: (s: string) => string) => T): Promise<T> {
  const data = await load()
  if (lang === 'de') return data
  // Fehlt die Tabelle (offline, noch nicht im Cache), bleibt der deutsche Text — nie eine Leerstelle.
  return map(data, translator(await loadLibraryTable(lang, area).catch(() => null)))
}

const exercisesIn = (lang: string) =>
  cached(`ex:${lang}`, () => localized(lang, 'exercises', loadExercises, (list, f) => list.map((e) => mapExercise(e, f))))
const indexIn = (lang: string) => cached(`idx:${lang}`, () => localized(lang, 'index', loadProgramIndex, mapProgramIndex))
const weeksIn = (lang: string, planId: string) =>
  cached(`plan:${lang}:${planId}`, () =>
    localized(lang, 'plans', () => loadPlanWeeks(planId), (w, f) => (w ? mapPlanWeeks(w, f) : w)),
  )
const textIn = (lang: string, category: string, id: string) =>
  cached(`txt:${lang}:${category}:${id}`, () =>
    localized(lang, `texts_${category}`, () => loadExerciseText(category, id), (x, f) => (x ? mapExerciseText(x, f) : x)),
  )

function useLang(): string {
  const { i18n } = useTranslation()
  return toAppLocale(i18n.language)
}

/** Lädt Übungsdatenbank und Programmindex nach; `null`, solange sie unterwegs sind. */
export function useLibrary(enabled = true): { exercises: LibraryExercise[] | null; index: ProgramIndex | null } {
  const lang = useLang()
  const [exercises, setExercises] = useState<LibraryExercise[] | null>(null)
  const [index, setIndex] = useState<ProgramIndex | null>(null)
  useEffect(() => {
    if (!enabled) return
    let live = true
    void exercisesIn(lang).then((e) => live && setExercises(e))
    void indexIn(lang).then((i) => live && setIndex(i))
    return () => {
      live = false
    }
  }, [enabled, lang])
  return { exercises, index }
}

/** Wochen eines Plans; `undefined` beim Laden, `null` wenn es den Plan nicht gibt. */
export function usePlanWeeks(planId: string | undefined): PlanWeek[] | null | undefined {
  const lang = useLang()
  const [weeks, setWeeks] = useState<PlanWeek[] | null | undefined>(undefined)
  useEffect(() => {
    let live = true
    setWeeks(undefined)
    if (!planId) return setWeeks(null)
    void weeksIn(lang, planId).then((w) => live && setWeeks(w))
    return () => {
      live = false
    }
  }, [planId, lang])
  return weeks
}

/**
 * Die Wochen aller Pläne (für die Suche über die Einheiten); `null`, solange
 * sie unterwegs sind. Rund 0,5 MB, einmal geladen und danach im Cache.
 */
export function useAllPlanWeeks(enabled = true): Record<string, PlanWeek[]> | null {
  const lang = useLang()
  const [all, setAll] = useState<Record<string, PlanWeek[]> | null>(null)
  useEffect(() => {
    if (!enabled) return
    let live = true
    void Promise.all(PLAN_IDS.map(async (id) => [id, await weeksIn(lang, id)] as const)).then((pairs) => {
      if (live) setAll(Object.fromEntries(pairs.filter((p): p is readonly [string, PlanWeek[]] => p[1] != null)))
    })
    return () => {
      live = false
    }
  }, [enabled, lang])
  return all
}

/** Ein Plan mit Index und Übungen in der Sprache der Oberfläche, zum Prüfen einer Plandatei; `null`, wenn es ihn nicht gibt. */
export async function libraryForImport(lang: string, planId: string): Promise<ImportLibrary | null> {
  const [index, exercises, weeks] = await Promise.all([indexIn(lang), exercisesIn(lang), weeksIn(lang, planId)])
  const plan = index.plans.find((p) => p.plan_id === planId)
  return plan && weeks ? { plan, weeks, index, exercises } : null
}

/** Texte einer Übung; `undefined` beim Laden, `null` wenn es keine gibt. */
export function useExerciseText(category: string | undefined, id: string | undefined): ExerciseText | null | undefined {
  const lang = useLang()
  const [text, setText] = useState<ExerciseText | null | undefined>(undefined)
  useEffect(() => {
    let live = true
    setText(undefined)
    if (!category || !id) return
    void textIn(lang, category, id).then((x) => live && setText(x))
    return () => {
      live = false
    }
  }, [category, id, lang])
  return text
}

/** Jede Bibliothekseinheit in jeder Sprache: eine alte Vorlage kann in einer anderen Oberflächensprache entstanden sein. */
async function suspectReferences(): Promise<SuspectReference[]> {
  const out: SuspectReference[] = []
  for (const lang of APP_LOCALES) {
    const names = new Map((await exercisesIn(lang)).map((e) => [e.id, e.name]))
    for (const weeks of await Promise.all(PLAN_IDS.map((id) => weeksIn(lang, id)))) {
      for (const session of (weeks ?? []).flatMap((w) => w.sessions)) {
        out.push({
          title: session.name,
          conditioning: session.items.some((i) => i.kind === 'conditioning'),
          exercises: session.items.flatMap((i) => (i.kind === 'exercise' ? [{ name: names.get(i.exercise_id) ?? i.exercise_id, reps: i.reps == null ? null : String(i.reps) }] : [])),
        })
      }
    }
  }
  return out
}

/** Vergleichsgrundlage für `planSuspicion`; `null`, solange sie lädt. */
export function useSuspectReferences(): SuspectReference[] | null {
  const [refs, setRefs] = useState<SuspectReference[] | null>(null)
  useEffect(() => {
    let alive = true
    void cached('suspect', suspectReferences).then((r) => alive && setRefs(r), () => undefined)
    return () => {
      alive = false
    }
  }, [])
  return refs
}
