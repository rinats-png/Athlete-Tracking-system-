import { expect, test } from '@playwright/test'
import {
  OPEN_AXIS_MAX_SCORE,
  OPEN_AXIS_MIN_REQUIREMENT,
  requirementGap,
} from '../src/domain/requirementGap'
import { disciplineById } from '../src/data/sportProfiles'
import type { RadarAxis } from '../src/types/domain'
import type { ComparisonBasis } from '../src/domain/comparisonBasis'

/**
 * Die Anforderungslücke stellt Anforderung und eigenen Stand nebeneinander —
 * ohne Rangfolge (P9). Diese Fälle bewachen, dass die Achsen in der festen
 * Reihenfolge des Profils stehen, dass Ungemessenes nie als schwach zählt, und
 * dass Kennzahlachsen ohne Gewicht nicht eingereiht werden.
 */

/** `norm`: die Lage stammt aus einer geprüften Norm im unteren Viertel. */
const axis = (axisId: string, score: number | null, testCount = 2, norm = false): RadarAxis => {
  const known = ['endurance', 'max_strength', 'relative_strength', 'strength_endurance', 'power', 'agility']
  return {
    axisId,
    dimension: (known.includes(axisId) ? axisId : null) as RadarAxis['dimension'],
    score,
    testCount: score == null ? 0 : testCount,
    latestPerformedAt: score == null ? null : '2026-04-01T09:00:00.000Z',
    hasData: score != null,
    ...(norm && { basis: { key: 'n', cohort: 'athlete', label: { de: 'n', en: 'n' }, evidence: 'published', moeglichkeit: true } as ComparisonBasis }),
  }
}

test.describe('Anforderungslücke', () => {
  test('ohne Disziplin gibt es nichts einzureihen', () => {
    const gap = requirementGap([axis('endurance', 40), axis('power', 60)], null)
    expect(gap.disciplineId).toBeNull()
    expect(gap.ranked).toHaveLength(0)
  })

  test('die Achsen stehen in Profilreihenfolge, nicht nach Anforderung oder Perzentil', () => {
    const run = disciplineById('run_5k_discipline')!
    for (const [e, p] of [[55, 20], [20, 90]]) {
      const gap = requirementGap([axis('power', p), axis('endurance', e)], 'run_5k_discipline')
      const ids = gap.ranked.map((r) => r.axisId)
      expect(ids).toEqual(run.axisIds.filter((id) => ids.includes(id)))
      expect(ids).toHaveLength(2)
    }
  })

  test('ungemessene Achsen zählen nicht als schwach, sie stehen als offene Frage', () => {
    const gap = requirementGap([axis('relative_strength', 55), axis('strength_endurance', null)], 'judo')
    expect(gap.ranked.map((r) => r.axisId)).not.toContain('strength_endurance')
    expect(gap.unmeasured.map((r) => r.axisId)).toContain('strength_endurance')
  })

  test('Kennzahlachsen ohne Anforderungshöhe werden nicht eingereiht', () => {
    // Judo führt «grip» und «fight_endurance» als Kennzahlachsen.
    const gap = requirementGap([axis('grip', 40), axis('relative_strength', 50)], 'judo')
    expect(gap.ranked.map((r) => r.axisId)).not.toContain('grip')
    expect(gap.unweighted.map((r) => r.axisId)).toContain('grip')
    expect(gap.unweighted[0].requirement).toBeNull()
  })

  test('offen heisst hohe Anforderung und unteres Viertel einer geprüften Norm — beides muss zutreffen', () => {
    const below = requirementGap(
      [
        axis('endurance', OPEN_AXIS_MAX_SCORE - 1, 2, true), // Anforderung 1.0 → offen
        axis('power', 20, 2, true), // Anforderung 0.3 < 0.7 → nicht offen, trotz Norm
      ],
      'run_5k_discipline',
    )
    const open = (gap: ReturnType<typeof requirementGap>, id: string) => gap.ranked.find((r) => r.axisId === id)!.open
    expect(open(below, 'endurance')).toBe(true)
    expect(open(below, 'power')).toBe(false)
    expect(below.openCount).toBe(1)

    // Ohne geprüfte Norm öffnet auch ein tiefes Perzentil nichts (E5).
    expect(open(requirementGap([axis('endurance', 5)], 'run_5k_discipline'), 'endurance')).toBe(false)
    expect(OPEN_AXIS_MIN_REQUIREMENT).toBeGreaterThan(0.3)
  })

  test('die Belegstärke folgt der Zahl der Messungen', () => {
    const gap = requirementGap([axis('relative_strength', 50, 1), axis('power', 50, 3)], 'judo')
    const ev = (id: string) => gap.ranked.find((r) => r.axisId === id)!.evidence
    expect(ev('relative_strength')).toBe('weak')
    expect(ev('power')).toBe('strong')
  })
})
