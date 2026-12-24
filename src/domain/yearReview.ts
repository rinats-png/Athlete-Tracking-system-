import type { RatingContext } from '@/domain/referenceSelection'
import { judgedBetween } from '@/domain/performanceAssessment'
import { incomparableReason, protocolKey } from '@/domain/protocolMatch'
import { getTest } from '@/data/testCatalog'
import { comparableResults, heldChange, type HeldChange, underSameConditions } from '@/domain/change'
import type { StoredResult } from '@/lib/store/localStore'
import { localDay } from '@/domain/diary'
import { changeSituation, countSituations, type ChangeSituation, type SituationCounts } from '@/domain/changeSituation'
import { comparableByProtocol } from '@/domain/protocolRevision'

/**
 * Jahr eines Zeitpunkts nach dem ORTSTAG des Geräts (R11.5): eine Messung an
 * Silvester um 23 Uhr in Berlin gehört ins alte Jahr, auch wenn es in UTC
 * schon das neue ist. `timeZone` nur für Prüffälle.
 */
export function yearOf(iso: string, timeZone?: string): number {
  return Number(localDay(new Date(iso), timeZone).slice(0, 4))
}

const monthOf = (iso: string): number => Number(localDay(new Date(iso)).slice(5, 7))

/**
 * Was in einem Jahr passiert ist.
 *
 * Der Rückblick ist die eine Ansicht, die jemand freiwillig öffnet und
 * weitergibt — und genau deshalb muss er beim Zählen streng sein. Ein
 * «grösster Fortschritt», der aus einer Tagesschwankung stammt, wäre die
 * peinlichste Stelle der App: sie steht dann als Bild in einem Gruppenchat.
 *
 * Deshalb gilt hier dasselbe Mass wie am einzelnen Ergebnis: eine
 * Verbesserung zählt nur, wenn sie über der Schwelle aus der eigenen Streuung
 * liegt (`judgeAgainst` in change.ts). Was darunter liegt, erscheint als «stabil», nicht
 * als Fortschritt.
 *
 * Ein persönlicher Bestwert dagegen ist ein Fakt und braucht kein Mass: die
 * Zahl war so gemessen. Er wird gezählt, aber nicht als Entwicklung
 * ausgegeben.
 */

export interface YearTestChange {
  testSlug: string
  first: number
  last: number
  /** Richtungsbereinigt: positiv heisst besser; null, wo Prozent nichts bedeuten. */
  changePercent: number | null
  /** In der Einheit des Tests, Vorzeichen wie gemessen. */
  difference: number
  /** In Richtung «besser», auch wo es keine Prozentangabe gibt. */
  up: boolean
  /** Grösser als die eigene Streuung? Null, wenn die Streuung unbekannt ist. */
  proven: boolean | null
  situation: ChangeSituation
  /** Eine Meldung, die bis zur letzten Messung des Jahres anhält. Eigene Angabe, zählt nicht als Veränderung seit Jahresbeginn. */
  held: HeldChange | null
}

export interface YearReview {
  year: number
  results: number
  testsUsed: number
  assessments: number
  /** Messungen, die im Jahr einen persönlichen Bestwert gesetzt haben. */
  personalBests: number
  /** Grösste belegte Verbesserung des Jahres. */
  biggestGain: YearTestChange | null
  /** Grösster belegter Rückgang — er gehört genauso dazu. */
  biggestDrop: YearTestChange | null
  /** Alle Tests mit zwei vergleichbaren Messungen im Jahr, stärkste Veränderung zuerst. */
  changes: YearTestChange[]
  /** Alle Tests des Jahres nach Lage; ohne zweite vergleichbare Messung im Jahr: kein Vergleich. */
  situations: SituationCounts
  /** Monate mit mindestens einer Messung, 0–12. */
  activeMonths: number
}

export function yearReview(
  results: StoredResult[],
  assessments: { performedOn: string; status: string }[],
  year: number,
  context?: RatingContext,
): YearReview {
  const inYear = results.filter(
    (r) => r.score != null && yearOf(r.performedAt) === year,
  )

  const bySlug = new Map<string, StoredResult[]>()
  for (const result of inYear) {
    const list = bySlug.get(result.testSlug) ?? []
    list.push(result)
    bySlug.set(result.testSlug, list)
  }

  const changes: YearTestChange[] = []
  for (const [testSlug, all] of bySlug) {
    const test = getTest(testSlug)
    if (!test) continue
    // Gerätegebundene Tests (Reaktionszeit am Bildschirm): erste und letzte
    // Messung des Jahres nur auf dem Gerät, auf dem auch der Messfehler
    // geschätzt wird (change.ts) — ein Gerätewechsel ist keine Entwicklung.
    // Dasselbe gilt für das Protokoll: massgeblich ist die letzte Messung des Jahres.
    const usable = all.filter((r) => incomparableReason(r) == null)
    if (usable.length < 2) continue
    const latest = usable.reduce((a, b) => (b.performedAt > a.performedAt ? b : a))
    // Auch Gerät und Versuchszahl wie bei der letzten Messung: sonst verdeckt eine abweichende erste den Verlauf danach.
    const list = underSameConditions(comparableResults(all, testSlug, undefined, latest), latest)
    if (list.length < 2) continue
    const sorted = [...list].sort((a, b) => a.performedAt.localeCompare(b.performedAt))
    const [first, last] = [sorted[0], sorted[sorted.length - 1]]

    // Das Mass kommt aus der GESAMTEN Historie davor, nicht nur aus dem Jahr:
    // die Streuung eines Tests ist eine Eigenschaft des Tests und des
    // Athleten, keine des Kalenders.
    const { verdict, reason, changePercent, difference } = judgedBetween(results, last, [first], context)
    const situation = changeSituation({ verdict, reason })
    // Die Differenz ist keine Entwicklung. Der Test zählt unten als «kein Vergleich».
    if (situation === 'incomparable') continue
    changes.push({
      testSlug,
      first: first.score as number,
      last: last.score as number,
      changePercent,
      difference,
      up: difference > 0 !== (test.direction === 'lower_is_better'),
      proven: verdict === 'unknown_error' ? null : verdict !== 'within_noise',
      situation,
      held: heldChange(results, last),
    })
  }
  changes.sort((a, b) => Math.abs(b.changePercent ?? 0) - Math.abs(a.changePercent ?? 0))

  const proven = changes.filter((c) => c.proven === true)
  const biggestGain = proven.find((c) => c.up) ?? null
  // `proven` ist nach dem Betrag der Änderung sortiert — der erste Rückgang
  // ist damit der grösste, nicht der kleinste.
  const biggestDrop = proven.find((c) => !c.up) ?? null

  return {
    year,
    results: inYear.length,
    testsUsed: bySlug.size,
    assessments: assessments.filter(
      (a) => a.status === 'completed' && a.performedOn.startsWith(String(year)),
    ).length,
    personalBests: countPersonalBests(results, year),
    biggestGain,
    biggestDrop,
    changes,
    situations: countSituations([...changes.map((c) => c.situation), ...Array.from({ length: bySlug.size - changes.length }, () => 'incomparable' as const)]),
    activeMonths: new Set(inYear.map((r) => monthOf(r.performedAt))).size,
  }
}

/**
 * Messungen des Jahres, die besser waren als alles davor.
 *
 * Verglichen wird gegen die gesamte Historie vor der Messung, nicht nur gegen
 * das Jahr, und nur unter demselben Protokoll — sonst wäre die erste Messung jedes Januars ein «Bestwert».
 */
function countPersonalBests(results: StoredResult[], year: number): number {
  const bySlug = new Map<string, StoredResult[]>()
  for (const result of comparableByProtocol(results)) {
    if (result.score == null) continue
    const critical = getTest(result.testSlug)?.deviceBound === 'critical'
    const key = `${result.testSlug}|${critical ? (result.context?.equipment ?? '').trim().toLowerCase() : ''}|${protocolKey(result)}`
    const list = bySlug.get(key) ?? []
    list.push(result)
    bySlug.set(key, list)
  }

  let count = 0
  for (const list of bySlug.values()) {
    const test = getTest(list[0].testSlug)
    if (!test) continue
    const sorted = [...list].sort((a, b) => a.performedAt.localeCompare(b.performedAt))
    let best: number | null = null
    for (const result of sorted) {
      const score = result.score as number
      const isBest =
        best == null
          ? false // Die allererste Messung ist ein Anfang, kein Rekord.
          : test.direction === 'lower_is_better'
            ? score < best
            : score > best
      if (isBest && yearOf(result.performedAt) === year) count++

      best =
        best == null
          ? score
          : test.direction === 'lower_is_better'
            ? Math.min(best, score)
            : Math.max(best, score)
    }
  }
  return count
}
