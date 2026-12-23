import { comparableResults, deviceStated } from '@/domain/change'
import { athleteNames, teamRoster } from '@/domain/athleteName'
import { getTest } from '@/data/testCatalog'
import { activeFocuses } from '@/domain/trainingFocus'
import { radarProfile } from '@/lib/scoring'
import { performanceScore } from '@/domain/performanceScore'
import { confidenceScore, testTrend } from '@/domain/analytics'
import { moeglichkeitTests, type Moeglichkeit } from '@/domain/staerken'
import { nextAssessment } from '@/domain/insights'
import type { AthleteData, StoredAthlete } from '@/lib/store/localStore'
import { localDay } from '@/domain/diary'
import { ratingContextOf } from '@/domain/referenceSelection'

/**
 * Übersicht über betreute Athleten (§37, §38).
 *
 * Ein Trainer mit zwölf Kunden liest keine zwölf Profile durch. Er braucht
 * eine Zeile je Person, aus der hervorgeht, wer Aufmerksamkeit braucht — und
 * zwar aus einem nachvollziehbaren Grund, nicht aus einem Ampelgefühl.
 */

export type AttentionReason =
  | 'overdue'
  | 'declining'
  | 'thin_data'
  | 'no_assessment'

export interface AthleteRow {
  id: string
  name: string
  /** Gesamtindex über die belegten Achsen. Null ohne Messungen. */
  overall: number | null
  /** Belastbarkeit des Profils in Prozent. */
  confidence: number
  /** Belegte Veränderungen über alle Tests mit Verlauf (Urteil aus change.ts). */
  trend: TrendCounts
  /** Tests, deren Verlauf ausserhalb des Messfehlers fällt. */
  declining: string[]
  /** Tests mit belegter Entwicklungsmöglichkeit (`staerken.ts`), ohne Rangfolge. */
  moeglichkeiten: Moeglichkeit[]
  lastAssessmentOn: string | null
  nextAssessmentOn: string | null
  resultCount: number
  /** Offene Trainingsschwerpunkte. */
  openFocuses: number
  /**
   * Wann die nächste Nachmessung eines Schwerpunkts ansteht — die früheste
   * offene. Null, wenn keiner ein Datum trägt.
   */
  nextFocusReviewOn: string | null
  /** Warum diese Person Aufmerksamkeit braucht. Leer = alles im Lot. */
  attention: AttentionReason[]
}

/**
 * Unterhalb dieser Belastbarkeit ist ein Profil zu dünn für Aussagen.
 *
 * 60 und nicht 40: die Belastbarkeit setzt sich aus vier gleich gewichteten
 * Anteilen zusammen, von denen zwei (Aktualität und Qualität) bei einer
 * einzigen frischen Messung schon voll ausschlagen. Eine einzelne Messung
 * kommt damit auf 58 — ein Wert, der für eine Aussage nicht reicht, aber
 * über einer 40er-Schwelle läge. Die Schwelle sitzt deshalb so, dass
 * mindestens zwei der vier Anteile stimmen müssen.
 */
export const THIN_DATA_CONFIDENCE = 60

function toView(athlete: StoredAthlete): AthleteData {
  return {
    // Die Marke gehört dem Gerät, nicht dem Athleten — für die Auswertung
    // ist sie ohne Bedeutung.
    branding: { organisation: '', logoDataUrl: null, footer: '' },
    profile: athlete.profile,
    biometrics: athlete.biometrics,
    assessments: athlete.assessments,
    results: athlete.results,
  }
}

/** Die Verläufe aller Tests, für die einer gerechnet werden kann. */
const testTrends = (data: AthleteData) =>
  [...new Set(data.results.map((r) => r.testSlug))]
    .filter((slug) => getTest(slug))
    .map((slug) => {
      const { label, chance } = testTrend(data.results, slug)
      // Ohne Geräteangabe bei gerätegebundenen Tests kein Urteil in der Übersicht (change.ts).
      const latest = comparableResults(data.results, slug).at(-1)
      return { slug, chance, label: latest && !deviceStated(latest) && label !== 'insufficient' ? ('unclear' as const) : label }
    })
    .filter((t) => t.label !== 'insufficient')

/**
 * Die Tests hinter dem Hinweis «Verlauf fällt»: dasselbe Urteil wie im Verlauf,
 * aber 5 % für alle beurteilbaren Tests zusammen statt je Test (Bonferroni).
 * Sonst träfe der Hinweis ohne jede Veränderung bei 20 Tests jeden dritten
 * Athleten. Die übrigen fallenden Verläufe stehen als «x von y» in der Zeile.
 */
export function decliningTests(data: AthleteData): string[] {
  const judged = testTrends(data).filter((t) => t.label !== 'unclear')
  // 0,1 % Spielraum: `testTrend` urteilt mit Tabellenwerten auf drei Stellen.
  return judged.filter((t) => t.label === 'declining' && (t.chance ?? 1) <= (0.05 / judged.length) * 1.001).map((t) => t.slug)
}

/**
 * In wie vielen Tests eine Veränderung belegt ist. Bewusst KEINE
 * Gesamtrichtung: entschied ein einziger von zehn Tests, zeigte sie ohne jede
 * Veränderung in 36 bis 38 % der Fälle nach oben oder unten
 * (docs/sprint/ENTWICKLUNG-PRUEFUNG.md, E-5).
 */
export interface TrendCounts {
  improving: number
  declining: number
  /** Tests, deren Verlauf sich beurteilen lässt. */
  judged: number
  /** Tests mit Verlauf, aber noch ohne Urteil. */
  open: number
}

export function trendCounts(data: AthleteData): TrendCounts {
  const labels = testTrends(data).map((t) => t.label)
  const count = (label: string) => labels.filter((l) => l === label).length
  const open = count('unclear')
  return { improving: count('improving'), declining: count('declining'), judged: labels.length - open, open }
}

export function athleteRows(
  athletes: StoredAthlete[],
  asOf: Date = new Date(),
): AthleteRow[] {
  const names = athleteNames(athletes)
  return teamRoster(athletes)
    .map((athlete): AthleteRow => {
      const data = toView(athlete)
      const axes = radarProfile(data.results, 'population', asOf, data.profile.disciplineId, ratingContextOf(data.profile))
      const confidence = confidenceScore(data.results, asOf, data.profile).score
      const trend = trendCounts(data)
      const declining = decliningTests(data)
      const moeglichkeiten = moeglichkeitTests(athlete, asOf)

      const completed = data.assessments
        .filter((a) => a.status === 'completed')
        .sort((a, b) => b.performedOn.localeCompare(a.performedOn))
      const next = nextAssessment(data.assessments, data.results, asOf)

      const open = activeFocuses(athlete.focuses)
      const reviews = open
        .map((focus) => focus.reviewAt)
        .filter((date): date is string => date != null)
        .sort()

      const attention: AttentionReason[] = []
      if (data.results.length === 0) attention.push('no_assessment')
      else {
        if (next.overdue) attention.push('overdue')
        if (declining.length > 0) attention.push('declining')
        if (confidence < THIN_DATA_CONFIDENCE) attention.push('thin_data')
      }

      return {
        id: athlete.id,
        name: names.get(athlete.id) ?? '',
        overall: performanceScore(axes).value,
        confidence,
        trend,
        declining,
        moeglichkeiten,
        lastAssessmentOn: completed[0]?.performedOn ?? null,
        nextAssessmentOn: next.date,
        resultCount: data.results.length,
        openFocuses: open.length,
        nextFocusReviewOn: reviews[0] ?? null,
        attention,
      }
    })
}

/** Höchstzahl je Mehrfachaufnahme — so viele, wie ein Testtag fasst. */
export const MAX_BULK_NAMES = 250

/** Ein Name je Zeile; Leerzeilen zählen nicht, was über die Grenze geht, wird gemeldet. */
export function parseNameList(text: string): { names: string[]; dropped: number } {
  const all = text.split(/\r?\n/).map((line) => line.trim().slice(0, 120).trim()).filter(Boolean)
  return { names: all.slice(0, MAX_BULK_NAMES), dropped: Math.max(0, all.length - MAX_BULK_NAMES) }
}

export interface CoachSummary {
  athletes: number
  assessmentsThisMonth: number
  needsAttention: number
  /** Belegte Verbesserungen und beurteilbare Tests über alle Athleten. */
  improvingTests: number
  judgedTests: number
}

export function coachSummary(
  athletes: StoredAthlete[],
  asOf: Date = new Date(),
  /** Schon gerechnete Zeilen, damit die Übersicht nicht zweimal rechnet. */
  rows: AthleteRow[] = athleteRows(athletes, asOf),
): CoachSummary {
  const month = localDay(asOf).slice(0, 7)


  const assessmentsThisMonth = teamRoster(athletes)
    .reduce(
      (sum, athlete) =>
        sum +
        athlete.assessments.filter(
          (assessment) =>
            assessment.status === 'completed' && assessment.performedOn.startsWith(month),
        ).length,
      0,
    )

  return {
    athletes: rows.length,
    assessmentsThisMonth,
    needsAttention: rows.filter((r) => r.attention.length > 0).length,
    improvingTests: rows.reduce((sum, r) => sum + r.trend.improving, 0),
    judgedTests: rows.reduce((sum, r) => sum + r.trend.judged, 0),
  }
}
