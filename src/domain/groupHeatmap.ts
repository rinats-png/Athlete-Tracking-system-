import { athleteNames, teamRoster } from '@/domain/athleteName'
import { axisIdsFor } from '@/lib/scoring'
import { imBlick, requirementGapOf, type RequirementRow } from '@/domain/requirementGap'
import { cleanMaxAgeSettings } from '@/domain/testMaxAge'
import type { StoredAthlete } from '@/lib/store/localStore'
import { ratingContextOf } from '@/domain/referenceSelection'

/**
 * Die Gruppen-Heatmap — wo die GANZE Gruppe unter der Anforderung liegt.
 *
 * WAS SIE ZEIGT: wie viele Athleten einer Gruppe auf derselben Achse unter
 * der Anforderung ihrer Disziplin liegen. Das ist eine Zählung. Sie nennt keine
 * Ursache: Auswahl, Alter oder Sportart können genauso dahinterstehen wie das
 * Training. An zwanzig einzelnen Profilen sieht man die Häufung nicht.
 *
 * WIE GERECHNET WIRD: je Athlet die Anforderungslücke (requirementGap.ts),
 * je Achse die Zahl derer, bei denen sie offen ist, neben der Zahl derer,
 * die dort überhaupt gemessen sind. Der Nenner steht immer daneben: «3 von
 * 4» ist eine andere Aussage als «3 von 20».
 *
 * Gruppiert wird nach Disziplin: die Achsen eines Marathonläufers und eines
 * Judoka lassen sich nicht in dieselbe Spalte schreiben. Athleten ohne
 * Disziplin bilden eine eigene Gruppe mit den sechs allgemeinen Achsen.
 *
 * WAS HIER NICHT PASSIERT: kein Mittelwert über die Gruppe als «Gruppenwert»
 * — ein Median über zwei von zwölf wäre keine Aussage über die Gruppe. Und
 * keine Empfehlung, was mit dem Muster zu tun ist (§81). Die Heatmap zeigt
 * es; der Trainer entscheidet.
 */

export interface HeatmapCell {
  athleteId: string
  axisId: string
  /** Perzentil 0–100, null ohne Messung oder ohne Referenz. */
  score: number | null
  open: boolean
  /** `open` steht nur auf der Orientierung aus dem Gruppenvergleich. */
  orientation: boolean
  measured: boolean
}

export interface HeatmapColumn {
  axisId: string
  /** Anforderungshöhe der Disziplin, null bei Kennzahlachsen. */
  requirement: number | null
  /** Wie viele Athleten auf dieser Achse gemessen und eingeordnet sind. */
  covered: number
  /** Wie viele davon unter der Anforderung liegen. */
  openCount: number
  /** Wie viele Eingeordnete nach einer geprüften Norm eingeordnet sind. */
  normCovered: number
  /** Ob unter `openCount` blosse Orientierung aus dem Gruppenvergleich ist. */
  orientation: boolean
  /** Anteil der Offenen an den Eingeordneten, 0–1. Null ohne Eingeordnete. */
  openShare: number | null
  /** Ob das als Muster der Gruppe gilt — siehe PATTERN_MIN_ATHLETES / _MIN_SHARE. */
  pattern: boolean
}

export interface HeatmapGroup {
  disciplineId: string | null
  athletes: { id: string; name: string }[]
  columns: HeatmapColumn[]
  cells: HeatmapCell[]
  /** Achsen, die als Muster der Gruppe gelten, stärkster Anteil zuerst. */
  patterns: HeatmapColumn[]
}

/** Eigene Setzung, nur eine Zählung. Keine Aussage über Ursache oder Programm. */
export const PATTERN_MIN_ATHLETES = 4
export const PATTERN_MIN_SHARE = 0.5

/**
 * Achsen mit Messung, solange niemand auf irgendeiner Achse eingestuft ist.
 * Dann ist «kein Muster» keine Aussage, sondern es fehlt die Grundlage.
 */
export function unratedColumns(group: HeatmapGroup): number {
  if (group.columns.some((c) => c.covered > 0)) return 0
  return new Set(group.cells.filter((c) => c.measured).map((c) => c.axisId)).size
}

/**
 * Ob sich über ein Muster überhaupt etwas sagen lässt: mindestens eine Achse,
 * auf der jemand aktuell eingestuft ist. Ohne sie ist «kein Muster» falsch.
 */
export function patternKnown(group: HeatmapGroup): boolean {
  return group.columns.some((c) => c.normCovered > 0)
}

export function groupHeatmap(athletes: StoredAthlete[], asOf: Date = new Date()): HeatmapGroup[] {
  const names = athleteNames(athletes)
  const active = teamRoster(athletes)
  const byDiscipline = new Map<string | null, StoredAthlete[]>()
  for (const athlete of active) {
    const key = athlete.profile.disciplineId ?? null
    byDiscipline.set(key, [...(byDiscipline.get(key) ?? []), athlete])
  }

  const groups: HeatmapGroup[] = []
  for (const [disciplineId, members] of byDiscipline) {
    const axisIds = axisIdsFor(disciplineId)
    const rowsByAthlete = new Map<string, Map<string, RequirementRow>>()
    for (const athlete of members) {
      const gap = requirementGapOf(athlete.results, disciplineId, ratingContextOf(athlete.profile), asOf, cleanMaxAgeSettings(athlete.coachMaxAge ?? null))
      const all = [...gap.ranked, ...gap.unmeasured, ...gap.unweighted]
      rowsByAthlete.set(athlete.id, new Map(all.map((r) => [r.axisId, r])))
    }

    const cells: HeatmapCell[] = []
    const columns: HeatmapColumn[] = axisIds.map((axisId) => {
      let covered = 0
      let openCount = 0
      let normCovered = 0
      let orientation = false
      let requirement: number | null = null
      for (const athlete of members) {
        const row = rowsByAthlete.get(athlete.id)?.get(axisId)
        const score = row?.score ?? null
        const open = row ? imBlick(row) : false
        const orientiert = row?.orientation === true
        if (orientiert) orientation = true
        if (score != null && (row?.basis as { norm?: boolean } | null | undefined)?.norm) normCovered++
        if (row?.requirement != null) requirement = row.requirement
        if (score != null) covered++
        if (open) openCount++
        // Gemessen und eingeordnet sind zwei Aussagen: eine Achse kann
        // Messungen tragen, aber keine Referenz haben — dann steht dort
        // «ohne Referenz», nicht der Strich für «nichts gemessen».
        cells.push({ athleteId: athlete.id, axisId, score, open, orientation: orientiert, measured: (row?.measurements ?? 0) > 0 })
      }
      const openShare = covered === 0 ? null : Math.round((openCount / covered) * 100) / 100
      return {
        axisId,
        requirement,
        covered,
        openCount,
        normCovered,
        orientation,
        openShare,
        pattern: openCount >= PATTERN_MIN_ATHLETES && covered > 0 && openCount / covered >= PATTERN_MIN_SHARE,
      }
    })

    groups.push({
      disciplineId,
      athletes: members.map((a) => ({ id: a.id, name: names.get(a.id) ?? '' })),
      columns,
      cells,
      patterns: columns.filter((c) => c.pattern).sort((a, b) => (b.openShare ?? 0) - (a.openShare ?? 0)),
    })
  }

  // Grösste Gruppe zuerst — sie ist die, für die die Heatmap gebaut ist.
  return groups.sort((a, b) => b.athletes.length - a.athletes.length)
}
