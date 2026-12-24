import type { HeldChange } from '@/domain/change'
import { getTest, TEST_CATALOG } from '@/data/testCatalog'
import { disciplineById } from '@/data/sportProfiles'
import { axisById } from '@/data/profileAxes'
import { axisIdsFor } from '@/lib/scoring'
import { daysSince } from '@/domain/diary'
import { earlierComparable, type Confirmation } from '@/domain/change'
import { evaluateResult, type ComparisonEvaluation, type ResultEvaluation } from '@/domain/evaluation'
import { incomparableReason, latestStand, notAborted } from '@/domain/protocolMatch'
import { ratingContextOf } from '@/domain/referenceSelection'
import { OPEN_AXIS_MIN_REQUIREMENT } from '@/domain/requirementGap'
import { cleanMaxAgeSettings, resolveMaxAge, type MaxAgeSettings } from '@/domain/testMaxAge'
import type { GoalProgress } from '@/domain/testGoal'
import type { StoredAthlete, StoredResult } from '@/lib/store/localStore'

/**
 * Stärken und Entwicklungsmöglichkeiten (docs/sprint/STAERKEN.md).
 *
 * Vier Grundlagen, je Test oder Achse, NIE verrechnet und nie in eine
 * Rangfolge quer darüber gebracht. Jede Aussage nennt ihre Grundlage. Gerechnet
 * wird hier nichts: Entwicklung, Ziel und Vergleich kommen aus `evaluation.ts`.
 *
 * Aus der Lage in einer Gruppe entsteht nur bei einer geprüften Norm ein
 * Etikett. Bei jeder anderen Art steht nur die Lage da (Bewertungsarchitektur
 * Regel 4: aus dem Platz folgt dort nichts).
 *
 * Was offen ist, aber nicht gewertet wird (Messung zu alt oder nicht eindeutig
 * vergleichbar), steht getrennt unter `ruhend`.
 */

export type Etikett = 'staerke' | 'moeglichkeit'

export type Aussage =
  | { grundlage: 'entwicklung'; art: 'moeglichkeit' | 'fortschritt'; testSlug: string; performedAt: string; bestaetigung: Confirmation | null }
  /** Kein Befund, aber gesagt: sonst liest sich Schweigen als «keine Veränderung». */
  | { grundlage: 'entwicklung'; art: 'unveraendert' | 'ohne_urteil'; testSlug: string; performedAt: string }
  /** Eine frühere Veränderung hält an (`heldChange`): kein Urteil, also weder Stärke noch Möglichkeit. */
  | { grundlage: 'entwicklung'; art: 'gehalten'; testSlug: string; performedAt: string; held: HeldChange }
  | { grundlage: 'entwicklung'; art: 'nicht_vergleichbar'; testSlug: string; performedAt: string; hinweis: ReturnType<typeof incomparableReason> | 'staerken.abgebrochen' }
  | { grundlage: 'ziel'; art: Etikett; testSlug: string; performedAt: string; progress: GoalProgress; knapp: boolean }
  | { grundlage: 'vergleich'; art: Etikett | 'lage'; testSlug: string; performedAt: string; vergleich: ComparisonEvaluation }
  | { grundlage: 'anforderung'; art: 'offen'; axisId: string; grund: 'nicht_gemessen' | 'veraltet'; zuletzt: string | null; testSlugs: string[] }

/** Warum eine Aussage ruht: die Messung ist zu alt oder nicht eindeutig vergleichbar. */
export type RuhtGrund = 'zu_alt' | 'nicht_vergleichbar'

/**
 * Ein offenes Ziel oder ein belegter Rückschritt, der heute nicht gewertet wird.
 * Weder Stärke noch aktueller Schwerpunkt, nur ein gekennzeichneter Hinweis mit
 * dem Datum der Messung — damit keine Ansicht ihn still verneint.
 */
export type Ruhend = { testSlug: string; performedAt: string; grund: RuhtGrund } & (
  | { art: 'rueckschritt' }
  | { art: 'ziel'; progress: GoalProgress; knapp: boolean }
)

/** Die letzte brauchbare Messung je Test: mit Wert und vergleichbar (ein Abbruch ist es nie). */
export function brauchbareStaende(results: StoredResult[]): Map<string, StoredResult> {
  const stand = new Map<string, StoredResult>()
  for (const r of results) {
    if (r.score == null || incomparableReason(r)) continue
    const current = stand.get(r.testSlug)
    if (!current || r.performedAt > current.performedAt) stand.set(r.testSlug, r)
  }
  return stand
}

const zuAlt = (r: StoredResult, asOf: Date, maxAge?: MaxAgeSettings) => daysSince(r.performedAt, asOf) > resolveMaxAge(r.testSlug, maxAge).days

/** Gilt dieser Stand noch? Ein Abbruch danach ändert daran nichts. */
export function ruhtGrund(results: StoredResult[], stand: StoredResult, asOf: Date = new Date(), maxAge?: MaxAgeSettings): RuhtGrund | null {
  if (zuAlt(stand, asOf, maxAge)) return 'zu_alt'
  const neuerUnbrauchbar = results.some(
    (r) => r.testSlug === stand.testSlug && r.performedAt > stand.performedAt && notAborted(r) && (r.score == null || incomparableReason(r) != null),
  )
  return neuerUnbrauchbar ? 'nicht_vergleichbar' : null
}

export interface StaerkenProfil {
  /** Siehe {@link Ruhend}; neueste Messung zuerst. */
  ruhend: Ruhend[]
  staerken: Aussage[]
  moeglichkeiten: Aussage[]
  fortschritte: Aussage[]
  lagen: Aussage[]
  /** Unverändert, noch nicht beurteilbar oder nicht vergleichbar. */
  verlauf: Aussage[]
  offen: Aussage[]
  /** Nur ohne Stärke und Möglichkeit: was als Nächstes dazu führt. `leer`: kein Schritt zu nennen. */
  naechsterSchritt: 'messen' | 'veraltet' | 'wiederholen' | 'ruhend' | 'ziel' | 'leer' | null
}

/**
 * Etikett aus einem Vergleich: nur `norm`, oberes oder unteres Viertel. Die
 * Viertelgrenze ist eine Festlegung von KYDON ohne Studienquelle.
 */
export function etikettAusVergleich(vergleich: Pick<ComparisonEvaluation, 'kind' | 'place'>): Etikett | null {
  const range = vergleich.kind === 'norm' ? vergleich.place.range : null
  if (!range) return null
  if (range.from != null && range.from >= 75) return 'staerke'
  if (range.to != null && range.to <= 25) return 'moeglichkeit'
  return null
}

const hatLage = (p: ComparisonEvaluation['place']) => p.range != null || p.quarters.length > 0 || p.nearCenter || p.percentFromCenter != null

function erster(evaluation: ResultEvaluation): ComparisonEvaluation | null {
  for (const list of [evaluation.norm, evaluation.empirical, evaluation.orientation, evaluation.modelled]) {
    if (Array.isArray(list)) return (list as ComparisonEvaluation[]).find((c) => hatLage(c.place)) ?? null
  }
  return null
}

/**
 * Die neueste Messung je Test, neueste zuerst. Hat sie keinen Wert oder ist sie
 * nicht vergleichbar, springt NICHT still eine ältere ein.
 */
function neueste(results: StoredResult[]): StoredResult[] {
  const latest = new Map<string, StoredResult>()
  for (const r of results) {
    if (!getTest(r.testSlug)) continue
    const current = latest.get(r.testSlug)
    if (!current || r.performedAt > current.performedAt) latest.set(r.testSlug, r)
  }
  return [...latest.values()].sort((a, b) => b.performedAt.localeCompare(a.performedAt))
}

export function staerkenProfil(
  athlete: { profile: StoredAthlete['profile']; results: StoredResult[] },
  asOf: Date = new Date(),
  maxAge?: MaxAgeSettings,
): StaerkenProfil {
  const { profile, results } = athlete
  const context = ratingContextOf(profile)
  const out: Aussage[] = []
  const frisch = new Set<string>()
  const alt = new Map<string, string>()
  const unbrauchbar = new Set<string>()

  const ruhend: Ruhend[] = []
  const staende = brauchbareStaende(results)

  /**
   * Entwicklung, Ziel und Vergleich einer Messung. Zurück kommt ein offenes Ziel,
   * dessen Messvariante offen ist: kein Befund, aber auch nicht erledigt.
   */
  function befunde(result: StoredResult, out: Aussage[]): { progress: GoalProgress; knapp: boolean } | null {
    const { testSlug, performedAt } = result
    const evaluation = evaluateResult(results, result, { context, goal: profile.testGoals?.[testSlug], maxAge })
    const { development, goal } = evaluation
    if (development.available) {
      const { reliable, confirmation } = development.assessment
      if (reliable.verdict === 'worse' || reliable.verdict === 'better') {
        out.push({ grundlage: 'entwicklung', art: reliable.verdict === 'worse' ? 'moeglichkeit' : 'fortschritt', testSlug, performedAt, bestaetigung: confirmation })
      } else if (reliable.reason !== 'first') {
        const { held } = development.assessment
        if (held) out.push({ grundlage: 'entwicklung', art: 'gehalten', testSlug, performedAt, held })
        else out.push({ grundlage: 'entwicklung', art: reliable.verdict === 'within_noise' ? 'unveraendert' : 'ohne_urteil', testSlug, performedAt })
      }
    }
    const vergleich = erster(evaluation)
    let unklar: { progress: GoalProgress; knapp: boolean } | null = null
    // Schon beim Ausgangswert erfüllt ist kein Erfolg (wie in der Zielanzeige am Test).
    if (goal.available && !(goal.progress.reached && goal.progress.metAtStart)) {
      const ziel = { progress: goal.progress, knapp: goal.certainty === 'within_noise' }
      if (!goal.variantUnclear) out.push({ grundlage: 'ziel', art: goal.progress.reached ? 'staerke' : 'moeglichkeit', testSlug, performedAt, ...ziel })
      else if (!goal.progress.reached) unklar = ziel
    }
    if (vergleich) {
      out.push({ grundlage: 'vergleich', art: etikettAusVergleich(vergleich) ?? 'lage', testSlug, performedAt, vergleich })
    }
    return unklar
  }

  const rueckschritt = (a: Aussage) =>
    a.grundlage === 'entwicklung' && (a.art === 'moeglichkeit' || (a.art === 'gehalten' && a.held.verdict === 'worse'))

  /** Was an einem Stand offen ist, als Hinweis statt als Befund. */
  function ruhen(stand: StoredResult, grund: RuhtGrund) {
    const { testSlug, performedAt } = stand
    const da: Aussage[] = []
    const unklar = befunde(stand, da)
    if (da.some(rueckschritt)) ruhend.push({ art: 'rueckschritt', testSlug, performedAt, grund })
    const offenesZiel = da.find((a) => a.grundlage === 'ziel' && a.art === 'moeglichkeit')
    const ziel = offenesZiel?.grundlage === 'ziel' ? { progress: offenesZiel.progress, knapp: offenesZiel.knapp } : unklar
    if (ziel) ruhend.push({ art: 'ziel', testSlug, performedAt, grund, ...ziel })
  }

  /**
   * Ein Rückschritt aus einer anders erfassten Reihe (etwa vor dem Wechsel des
   * Messverfahrens), solange die neue noch kein Urteil trägt.
   */
  function frueher(stand: StoredResult) {
    if (ruhend.some((x) => x.art === 'rueckschritt' && x.testSlug === stand.testSlug)) return
    const reihe = new Set(earlierComparable(results, stand).map((r) => r.id))
    const vorher = results
      .filter((r) => r.testSlug === stand.testSlug && r.performedAt < stand.performedAt && r.score != null && !incomparableReason(r) && !reihe.has(r.id))
      .sort((a, b) => b.performedAt.localeCompare(a.performedAt))[0]
    if (!vorher) return
    const { development } = evaluateResult(results, stand, { context, maxAge })
    if (development.available && !['too_few', 'equipment'].includes(development.assessment.reliable.reason ?? '')) return
    const da: Aussage[] = []
    befunde(vorher, da)
    if (da.some(rueckschritt)) ruhend.push({ art: 'rueckschritt', testSlug: vorher.testSlug, performedAt: vorher.performedAt, grund: zuAlt(vorher, asOf, maxAge) ? 'zu_alt' : 'nicht_vergleichbar' })
  }

  for (const result of neueste(results)) {
    const { testSlug, performedAt } = result
    const hinweis = incomparableReason(result)
    // Abgebrochen: die Zahl gibt weder Ziel- noch Entwicklungsbefund.
    const abbruch = !notAborted(result)
    const brauchbar = result.score != null && !hinweis && !abbruch
    const stand = staende.get(testSlug)
    // Zu alt gemessen: weder Stärke noch Möglichkeit, die Anforderung unten nennt es.
    if (zuAlt(result, asOf, maxAge)) {
      alt.set(testSlug, performedAt)
      if (stand) {
        ruhen(stand, 'zu_alt')
        frueher(stand)
      }
      continue
    }
    if (!brauchbar) {
      unbrauchbar.add(testSlug)
      out.push({ grundlage: 'entwicklung', art: 'nicht_vergleichbar', testSlug, performedAt, hinweis: abbruch ? 'staerken.abgebrochen' : hinweis })
      if (!stand) continue
      // Ein Abbruch löscht nichts Bestehendes: der Stand davor (`latestStand`) gilt
      // weiter, mit seinem Datum. Aus dem Abbruch selbst entsteht nichts.
      const davor = latestStand(results.filter((r) => r.testSlug === testSlug && r.score != null).sort((a, b) => b.performedAt.localeCompare(a.performedAt)))
      const grund = abbruch && davor === stand ? ruhtGrund(results, stand, asOf, maxAge) : zuAlt(stand, asOf, maxAge) ? 'zu_alt' : 'nicht_vergleichbar'
      if (grund) ruhen(stand, grund)
      else {
        const da: Aussage[] = []
        const unklar = befunde(stand, da)
        out.push(...da.filter((a) => a.art !== 'unveraendert' && a.art !== 'ohne_urteil'))
        if (unklar) ruhend.push({ art: 'ziel', testSlug, performedAt: stand.performedAt, grund: 'nicht_vergleichbar', ...unklar })
      }
      frueher(stand)
      continue
    }
    frisch.add(testSlug)
    const unklar = befunde(result, out)
    if (unklar) ruhend.push({ art: 'ziel', testSlug, performedAt, grund: 'nicht_vergleichbar', ...unklar })
    frueher(result)
  }

  const discipline = disciplineById(profile.disciplineId ?? null)
  if (discipline) {
    for (const axisId of axisIdsFor(discipline.id)) {
      const source = axisById(axisId)?.source
      if (source?.kind !== 'dimension') continue
      if ((discipline.dimensionWeights[source.dimension] ?? 0) < OPEN_AXIS_MIN_REQUIREMENT) continue
      const tests = TEST_CATALOG.filter((t) => source.dimension in t.dimensionMetrics).sort((a, b) => a.sortOrder - b.sortOrder).map((t) => t.slug)
      // Nicht vergleichbar steht schon unter dem Verlauf, mit Grund.
      if (tests.some((slug) => frisch.has(slug) || unbrauchbar.has(slug))) continue
      const veraltet = tests.filter((slug) => alt.has(slug))
      out.push({
        grundlage: 'anforderung', art: 'offen', axisId,
        grund: veraltet.length ? 'veraltet' : 'nicht_gemessen',
        zuletzt: veraltet.map((slug) => alt.get(slug)!).sort().at(-1) ?? null,
        testSlugs: (veraltet.length ? veraltet : tests).slice(0, 2),
      })
    }
  }

  // Nach Grundlage geordnet, darin neueste Messung zuerst (stabil aus `neueste`).
  const order = ['entwicklung', 'ziel', 'vergleich', 'anforderung']
  const datum = (a: Aussage) => (a.grundlage === 'anforderung' ? '' : a.performedAt)
  out.sort((a, b) => order.indexOf(a.grundlage) - order.indexOf(b.grundlage) || datum(b).localeCompare(datum(a)))
  ruhend.sort((a, b) => b.performedAt.localeCompare(a.performedAt))
  const zielGesetzt = Object.entries(profile.testGoals ?? {}).some(([slug, goal]) => getTest(slug) && Number.isFinite(goal))
  const staerken = out.filter((a) => a.art === 'staerke')
  const moeglichkeiten = out.filter((a) => a.art === 'moeglichkeit')
  const counts = new Map<string, number>()
  for (const r of results) if (r.score != null) counts.set(r.testSlug, (counts.get(r.testSlug) ?? 0) + 1)
  return {
    ruhend,
    staerken,
    moeglichkeiten,
    fortschritte: out.filter((a) => a.art === 'fortschritt'),
    lagen: out.filter((a) => a.art === 'lage'),
    verlauf: out.filter((a) => a.art === 'unveraendert' || a.art === 'gehalten' || a.art === 'ohne_urteil' || a.art === 'nicht_vergleichbar'),
    offen: out.filter((a) => a.art === 'offen'),
    naechsterSchritt:
      staerken.length || moeglichkeiten.length ? null
        : frisch.size === 0 ? (unbrauchbar.size ? 'wiederholen' : alt.size ? 'veraltet' : 'messen')
          // Hält eine Veränderung an, stünde «erst dann zeigt sich eine Veränderung» dagegen.
          : !out.some((a) => a.art === 'gehalten') && [...frisch].some((slug) => (counts.get(slug) ?? 0) < 2) ? 'wiederholen'
            // «Setze ein Ziel» nur, wenn wirklich keines da ist und nichts ruht.
            : ruhend.length ? 'ruhend' : zielGesetzt ? 'leer' : 'ziel',
  }
}

/** Alle offenen eigenen Ziele, ob aktuell gewertet (`ruht: null`) oder ruhend; neueste Messung zuerst. */
export function offeneZiele(profil: StaerkenProfil) {
  return [
    ...profil.moeglichkeiten.flatMap((a) => (a.grundlage === 'ziel' ? [{ testSlug: a.testSlug, performedAt: a.performedAt, progress: a.progress, ruht: null as RuhtGrund | null }] : [])),
    ...profil.ruhend.flatMap((a) => (a.art === 'ziel' ? [{ testSlug: a.testSlug, performedAt: a.performedAt, progress: a.progress, ruht: a.grund as RuhtGrund | null }] : [])),
  ].sort((a, b) => b.performedAt.localeCompare(a.performedAt))
}

export interface Moeglichkeit {
  testSlug: string
  grundlage: 'entwicklung' | 'ziel' | 'vergleich'
}

/** Für Listen mit mehreren Athleten: Test und Grundlage, nie zusammengeworfen. */
export function moeglichkeitTests(athlete: Pick<StoredAthlete, 'profile' | 'results' | 'coachMaxAge'>, asOf: Date = new Date()): Moeglichkeit[] {
  const { moeglichkeiten } = staerkenProfil(athlete, asOf, cleanMaxAgeSettings(athlete.coachMaxAge ?? null))
  return moeglichkeiten.flatMap((a) => (a.grundlage === 'anforderung' ? [] : [{ testSlug: a.testSlug, grundlage: a.grundlage }]))
}
