/**
 * Suche über alles, was man in der App trainieren oder messen kann:
 * Sportarten, Tests, fertige Einheiten aus den Plänen, Pläne und Übungen.
 *
 * Drei Wege führen zum Treffer:
 *   Name       «Norwegian 4×4», «Cooper», «Judo» — auch «4x4» und «4 x 4»
 *   Sportart   «Judo» findet auch die Tests und Pläne, die zu Judo gehören
 *   Ziel       «Griffkraft», «VO2max», «Kraftausdauer» — als Wort im Suchfeld
 *              oder als gewählter Chip (`TrainingFocus`)
 *
 * Gefunden wird nur, was es gibt. Die Ziele sind eine Einordnung zum Finden
 * (`data/searchFocus.ts`), keine Aussage über die Wirkung; die Einheiten der
 * Bibliothek bleiben fachlich ungeprüft und werden so angezeigt (Regel 11).
 *
 * Rein: kein React, kein Speicher. Die Bibliothek (Pläne, Übungen) kommt als
 * Parameter, weil sie nachgeladen wird.
 */
import type { Localized } from '@/i18n/pick'
import type { TestDefinition } from '@/data/testCatalog'
import { CATEGORY_SEARCH_TERMS, SPORT_CATEGORIES, type Discipline } from '@/data/sportProfiles'
import type { LibraryExercise, PlanHead, PlanWeek } from '@/domain/libraryTypes'
import { DIMS_OF_GOAL, GOALS_OF_DISCIPLINE, fold } from '@/domain/library'
import { aliasesOfRegistryExercise } from '@/data/exerciseAliases'
import {
  EXTRA_FOCI_OF_PLAN_GOAL,
  EXTRA_TEST_FOCI,
  FOCI_OF_EXERCISE_CATEGORY,
  FOCI_OF_PATTERN,
  FOCI_OF_SESSION_TEMPLATE,
  FOCUS_OF_DIMENSION,
  FOCUS_OF_TEST_CATEGORY,
  FOCUS_TERMS,
  GRIP_EXERCISES,
  TRAINING_FOCI,
  type TrainingFocus,
} from '@/data/searchFocus'

export type SearchKind = 'session' | 'test' | 'sport' | 'plan' | 'exercise'

/** Reihenfolge der Gruppen: wer trainieren will, sieht zuerst die Einheiten. */
export const SEARCH_KINDS: SearchKind[] = ['session', 'test', 'sport', 'plan', 'exercise']

export interface SearchDoc {
  kind: SearchKind
  /** Testkennung, Disziplin, Plan, Übung — bei Einheiten `plan|woche|index`. */
  id: string
  /** Anzeigename; mehrsprachig bei Tests und Sportarten, sonst wie im Seed. */
  name: Localized | string
  /** Normalisierter Name in allen vorhandenen Sprachen (für die Rangfolge). */
  primary: string
  /** Normalisierter Begleittext: Plan, Sportarten, Inhalt der Einheit. */
  secondary: string
  focus: TrainingFocus[]
  /** Weitere Namen, je für sich normalisiert: Trifft die Eingabe einen genau, zählt das wie der Name selbst. */
  aliases?: string[]
  /** Nur bei Einheiten: wo sie im Plan steht, damit der Player sie bauen kann. */
  session?: { planId: string; planTitle: string; goal: string; template: string; week: number; index: number }
  /** Nur bei Tests: die Sportarten, zu denen er gehört. */
  sportIds?: string[]
}

export interface SearchHit {
  doc: SearchDoc
  score: number
}

/**
 * Text für den Vergleich: klein, ohne Akzente, «×» und «4 x 4» als «4x4»,
 * «VO₂max» und «VO2 max» als «vo2max», alles andere als Leerzeichen.
 */
export function normalizeSearch(s: string): string {
  return fold(s)
    .replace(/₂/g, '2')
    // ø und æ zerlegt NFD nicht: «Løb» bliebe sonst «l b».
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae')
    .replace(/(\d)\s*[x×*]\s*(?=\d)/g, '$1x')
    .replace(/\bvo2\s*-?\s*max\b/g, 'vo2max')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const words = (q: string) => (q ? q.split(' ') : [])

/** Ziele, die die Eingabe als Wort oder als Ganzes nennt («griffkraft», «max strength»). */
export function focusOfQuery(query: string): TrainingFocus[] {
  const q = normalizeSearch(query)
  if (!q) return []
  const tokens = new Set(words(q))
  return TRAINING_FOCI.filter((f) => FOCUS_TERMS[f].some((term) => {
    const t = normalizeSearch(term)
    return t === q || (!t.includes(' ') && tokens.has(t)) || (t.includes(' ') && ` ${q} `.includes(` ${t} `))
  }))
}

const localizedTexts = (l: Localized) => Object.values(l).filter((x): x is string => typeof x === 'string')
const uniq = <T,>(xs: T[]) => [...new Set(xs)]

// ---------------------------------------------------------------------------
// Dokumente
// ---------------------------------------------------------------------------

export function sportDocs(disciplines: Discipline[]): SearchDoc[] {
  return disciplines.map((d) => {
    const category = SPORT_CATEGORIES.find((c) => c.id === d.categoryId)
    const names = [
      ...localizedTexts(d.name),
      ...(d.aliases ?? []),
      ...(category ? localizedTexts(category.name) : []),
      ...(CATEGORY_SEARCH_TERMS[d.categoryId] ?? []),
    ]
    return {
      kind: 'sport',
      id: d.id,
      name: d.name,
      primary: normalizeSearch(uniq(names).join(' ')),
      secondary: '',
      focus: [],
      aliases: names.map(normalizeSearch),
    }
  })
}

/**
 * Sportarten zur Eingabe, beste zuerst — für die Listen im Einstieg und im
 * Testbereich. Ohne Eingabe bleibt die übergebene Reihenfolge.
 */
export function searchSports(disciplines: Discipline[], query: string): Discipline[] {
  if (!normalizeSearch(query)) return disciplines
  const byId = new Map(disciplines.map((d) => [d.id, d]))
  return searchAll(sportDocs(disciplines), query).map((hit) => byId.get(hit.doc.id)!)
}

/** Ziele eines Tests: Kategorie, Ergänzungstabelle, VO2max aus der Kennzahl. */
export function testFoci(test: TestDefinition): TrainingFocus[] {
  const out: TrainingFocus[] = [FOCUS_OF_TEST_CATEGORY[test.category]]
  for (const [focus, slugs] of Object.entries(EXTRA_TEST_FOCI) as [TrainingFocus, string[]][]) if (slugs.includes(test.slug)) out.push(focus)
  const metrics = [...test.derivedMetrics, ...test.fields.map((f) => f.key), ...Object.values(test.dimensionMetrics)]
  if (metrics.some((m) => m != null && m.toLowerCase().startsWith('vo2max'))) out.push('vo2max')
  return uniq(out)
}

export function testDocs(tests: TestDefinition[], disciplines: Discipline[]): SearchDoc[] {
  const sportsOf = new Map<string, Discipline[]>()
  for (const d of disciplines) for (const t of d.tests) sportsOf.set(t.slug, [...(sportsOf.get(t.slug) ?? []), d])
  return tests.map((t) => {
    const sports = sportsOf.get(t.slug) ?? []
    return {
      kind: 'test',
      id: t.slug,
      name: t.name,
      primary: normalizeSearch([...localizedTexts(t.name), ...localizedTexts(t.shortName)].join(' ')),
      secondary: normalizeSearch([t.slug.replace(/_/g, ' '), ...sports.flatMap((d) => [...localizedTexts(d.name), ...(d.aliases ?? [])])].join(' ')),
      focus: testFoci(t),
      sportIds: sports.map((d) => d.id),
    }
  })
}

/** Ziele einer Übung: Kategorie, Bewegungsmuster, Griff. */
export function exerciseFoci(e: LibraryExercise): TrainingFocus[] {
  return uniq([
    ...(FOCI_OF_EXERCISE_CATEGORY[e.category] ?? []),
    ...e.patterns.flatMap((p) => FOCI_OF_PATTERN[p] ?? []),
    ...(GRIP_EXERCISES.includes(e.id) ? (['grip'] as TrainingFocus[]) : []),
  ])
}

export function exerciseDocs(exercises: LibraryExercise[]): SearchDoc[] {
  return exercises.map((e) => ({
    kind: 'exercise',
    id: e.id,
    name: e.name,
    // Mit englischen und weiteren Namen: «bench press» findet das Bankdrücken auch auf Deutsch.
    primary: normalizeSearch([e.name, ...aliasesOfRegistryExercise(e.id)].join(' ')),
    secondary: normalizeSearch(e.section),
    focus: exerciseFoci(e),
    aliases: aliasesOfRegistryExercise(e.id).map(normalizeSearch),
  }))
}

/** Sportarten, deren Planziel dieser Plan trägt (`GOALS_OF_DISCIPLINE`). */
function sportsOfGoal(goal: string, disciplines: Discipline[]): Discipline[] {
  return disciplines.filter((d) => (GOALS_OF_DISCIPLINE[d.id] ?? []).includes(goal))
}

const sportText = (ds: Discipline[]) => ds.flatMap((d) => [...localizedTexts(d.name), ...(d.aliases ?? [])]).join(' ')

/**
 * Fertige Einheiten aus den Plänen. Dieselbe Einheit steht in vielen Wochen
 * eines Plans; gezeigt wird sie einmal, mit der Dosis ihrer ersten Woche.
 * In zwei Plänen ist sie zweimal da — die Pläne dosieren verschieden.
 */
export function sessionDocs(plans: PlanHead[], weeksByPlan: Record<string, PlanWeek[]>, exercises: LibraryExercise[], disciplines: Discipline[]): SearchDoc[] {
  const byId = new Map(exercises.map((e) => [e.id, e]))
  const out: SearchDoc[] = []
  for (const plan of plans) {
    const weeks = weeksByPlan[plan.plan_id]
    if (!weeks) continue
    const seen = new Set<string>()
    const sports = sportText(sportsOfGoal(plan.goal, disciplines))
    for (const w of [...weeks].sort((a, b) => a.week - b.week)) {
      w.sessions.forEach((s, index) => {
        if (seen.has(s.name)) return
        seen.add(s.name)
        const items = s.items.map((it) => (it.kind === 'exercise' ? byId.get(it.exercise_id)?.name ?? '' : `${it.modality} ${it.description}`))
        const itemFoci = s.items.flatMap((it) => {
          const e = it.kind === 'exercise' ? byId.get(it.exercise_id) : undefined
          return e && exerciseFoci(e).includes('grip') ? (['grip'] as TrainingFocus[]) : []
        })
        out.push({
          kind: 'session',
          id: `${plan.plan_id}|${w.week}|${index}`,
          name: s.name,
          primary: normalizeSearch(s.name),
          secondary: normalizeSearch([plan.title, sports, ...items].join(' ')),
          focus: uniq([...(FOCI_OF_SESSION_TEMPLATE[s.session_template_id] ?? []), ...itemFoci]),
          session: { planId: plan.plan_id, planTitle: plan.title, goal: plan.goal, template: s.session_template_id, week: w.week, index },
        })
      })
    }
  }
  return out
}

/** Ziele eines Plans: Fähigkeiten des Planziels, Ergänzungen, und — wenn geladen — die seiner Einheiten. */
export function planFoci(plan: PlanHead, weeks?: PlanWeek[]): TrainingFocus[] {
  return uniq([
    ...(DIMS_OF_GOAL[plan.goal] ?? []).map((d) => FOCUS_OF_DIMENSION[d]).filter((f): f is TrainingFocus => f != null),
    ...(EXTRA_FOCI_OF_PLAN_GOAL[plan.goal] ?? []),
    ...(weeks ?? []).flatMap((w) => w.sessions.flatMap((s) => FOCI_OF_SESSION_TEMPLATE[s.session_template_id] ?? [])),
  ])
}

export function planDocs(plans: PlanHead[], weeksByPlan: Record<string, PlanWeek[]>, disciplines: Discipline[]): SearchDoc[] {
  return plans.map((p) => ({
    kind: 'plan',
    id: p.plan_id,
    name: p.title,
    primary: normalizeSearch(p.title),
    secondary: normalizeSearch([p.goal.replace(/_/g, ' '), p.level, sportText(sportsOfGoal(p.goal, disciplines))].join(' ')),
    focus: planFoci(p, weeksByPlan[p.plan_id]),
  }))
}

// ---------------------------------------------------------------------------
// Suche
// ---------------------------------------------------------------------------

/**
 * Rangfolge eines Dokuments für die Eingabe; `null` = kein Treffer.
 *
 * Jedes Wort der Eingabe muss passen: im Namen, im Begleittext oder als
 * Zielwort eines Ziels, das das Dokument trägt. Der Name zählt mehr als der
 * Begleittext, ein Treffer über das Ziel am wenigsten.
 */
export function scoreDoc(doc: SearchDoc, query: string, queryFoci: TrainingFocus[] = focusOfQuery(query)): number | null {
  const q = normalizeSearch(query)
  if (!q) return 0
  if (queryFoci.length > 0 && q.includes(' ') && queryFoci.some((f) => doc.focus.includes(f))) {
    // Ein mehrteiliges Zielwort («max strength») als Ganzes.
    const whole = queryFoci.some((f) => FOCUS_TERMS[f].some((t) => normalizeSearch(t) === q))
    if (whole) return 10
  }
  const name = ` ${doc.primary} `
  let score = 0
  for (const w of words(q)) {
    if (name.includes(` ${w}`)) score += 30
    else if (doc.primary.includes(w)) score += 20
    else if (doc.secondary.includes(w)) score += 6
    else if (focusOfQuery(w).some((f) => doc.focus.includes(f))) score += 10
    else return null
  }
  if (doc.primary === q || doc.aliases?.includes(q)) score += 100
  else if (doc.primary.startsWith(q)) score += 50
  else if (name.includes(` ${q}`)) score += 25
  return score
}

const nameLength = (d: SearchDoc) => d.primary.length

/**
 * Treffer für Eingabe und gewählte Ziele (Chips), nach Rang. Ohne Eingabe und
 * ohne Ziel gibt es nichts — die Suche zeigt dann nur ihre Einstiege.
 */
export function searchAll(docs: SearchDoc[], query: string, chips: TrainingFocus[] = []): SearchHit[] {
  const q = normalizeSearch(query)
  if (!q && chips.length === 0) return []
  const qf = focusOfQuery(q)
  const hits: SearchHit[] = []
  for (const doc of docs) {
    if (chips.length > 0 && !chips.every((c) => doc.focus.includes(c))) continue
    const score = scoreDoc(doc, q, qf)
    if (score != null) hits.push({ doc, score })
  }
  return hits.sort((a, b) => b.score - a.score || nameLength(a.doc) - nameLength(b.doc) || a.doc.primary.localeCompare(b.doc.primary))
}

/** Treffer nach Art, in der Reihenfolge von `SEARCH_KINDS`. */
export function groupHits(hits: SearchHit[]): { kind: SearchKind; hits: SearchHit[] }[] {
  return SEARCH_KINDS.map((kind) => ({ kind, hits: hits.filter((h) => h.doc.kind === kind) })).filter((g) => g.hits.length > 0)
}

/**
 * Was misst die gewählte Sportart? Je Ziel die Rolle des Tests im Profil
 * (Kern vor Zusatz). Daraus sagt die Suche bei einer Übung oder Einheit
 * sachlich, ob ihr Ziel in der eigenen Sportart gemessen wird — keine
 * Aussage über Wirkung, nur über das Testprofil.
 */
export function sportFocusRoles(discipline: Discipline | null | undefined, tests: TestDefinition[]): Partial<Record<TrainingFocus, 'core' | 'optional'>> {
  const out: Partial<Record<TrainingFocus, 'core' | 'optional'>> = {}
  if (!discipline) return out
  const bySlug = new Map(tests.map((t) => [t.slug, t]))
  for (const dt of discipline.tests) {
    const test = bySlug.get(dt.slug)
    if (!test) continue
    for (const f of testFoci(test)) if (out[f] !== 'core') out[f] = dt.role
  }
  return out
}

/** Ziele einer Übung oder Einheit, geteilt nach ihrer Rolle in der Sportart. */
export function focusFit(focus: TrainingFocus[], roles: Partial<Record<TrainingFocus, 'core' | 'optional'>>): { core: TrainingFocus[]; optional: TrainingFocus[]; none: TrainingFocus[] } {
  return {
    core: focus.filter((f) => roles[f] === 'core'),
    optional: focus.filter((f) => roles[f] === 'optional'),
    none: focus.filter((f) => roles[f] == null),
  }
}
