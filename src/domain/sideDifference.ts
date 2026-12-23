import { getTest } from '@/data/testCatalog'
import { beyond, detectionLimit, earlierComparable, MIN_POINTS_FOR_ERROR, onePerDay, ownScatter } from '@/domain/change'
import { sameDevice } from '@/domain/reactionTime'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Ist eine Seite wirklich langsamer, oder schwankt nur die Messung?
 *
 * Beurteilt wird der Seitenunterschied d = links − rechts EINER Messung gegen
 * null. Wie stark d von Tag zu Tag schwankt, sagen die früheren Messungen
 * derselben Person unter demselben Protokoll, je Tag eine: dieselbe Streuung
 * und dieselbe Schwelle wie bei jeder Veränderung (`change.ts`). Null ist
 * ein fester Vergleichswert ohne eigene Schwankung, deshalb zählt nur die
 * Schwankung von d selbst (`baseCount` unendlich).
 *
 * Eine feste Prozentgrenze gibt es nicht. In Studien wechselte die langsamere
 * Seite beim 505 zwischen zwei Terminen oft (Kappa 0,18, Bishop et al. 2022,
 * 10.1519/JSC.0000000000003567); eine einzelne Messung sagt darüber wenig.
 * Eine andere Zeitnahme-Ausrüstung zählt nicht mit; ein angegebenes gegen ein
 * nicht angegebenes Gerät ist kein gleiches Gerät (wie in `conditionConflict`).
 * Über Ursache, Verletzung oder Risiko sagt der Unterschied nichts.
 */

/** Tests, deren Seitenunterschied so beurteilt wird: Felder links und rechts. */
const COMPARED: Record<string, [string, string]> = { agility_505: ['turnLeftS', 'turnRightS'] }

export interface SideDifference {
  left: number
  right: number
  /** Betrag, in der Einheit der Felder. */
  difference: number
  /** `open`: zu wenige frühere Messungen an verschiedenen Tagen. */
  verdict: 'left_slower' | 'right_slower' | 'within_noise' | 'open'
  /** Erst ein grösserer Unterschied ist belegt. */
  limit: number | null
  /** Fehlende Messungen an weiteren Tagen, bis ein Urteil möglich ist. */
  missing: number
  /** Im Mittel der früheren Messungen war die andere Seite langsamer; nur bei benannter Seite. */
  reversed: boolean
  /** Es gibt spätere Messungen: weitere ändern an diesem offenen Urteil nichts mehr. */
  past: boolean
}

export function sideDifference(results: StoredResult[], result: StoredResult): SideDifference | null {
  const keys = COMPARED[result.testSlug]
  if (!keys) return null
  const signed = (r: StoredResult): number | null => {
    const [l, x] = keys.map((k) => r.values[k])
    return Number.isFinite(l) && Number.isFinite(x) ? l - x : null
  }
  const own = signed(result)
  if (own == null) return null
  const step = getTest(result.testSlug)?.fields.find((f) => f.key === keys[0])?.step ?? null
  const device = (r: StoredResult) => (r.context?.equipment ?? '').trim()
  const sameEquipment = (r: StoredResult) => device(r) === device(result) || sameDevice(device(r), device(result))
  const earlier = onePerDay(earlierComparable(results, result).filter(sameEquipment), result).flatMap((r) => signed(r) ?? [])
  const limit = detectionLimit(ownScatter(earlier), Infinity, step)
  const verdict = limit == null ? 'open' : !beyond(own, limit) ? 'within_noise' : own > 0 ? 'left_slower' : 'right_slower'
  // Unter einem Ableseschritt ist das Mittel null (oder nur ein Kommarest).
  const usual = earlier.length ? earlier.reduce((a, b) => a + b, 0) / earlier.length : 0
  return {
    left: result.values[keys[0]],
    right: result.values[keys[1]],
    difference: Math.abs(own),
    verdict,
    limit,
    missing: Math.max(0, MIN_POINTS_FOR_ERROR - earlier.length),
    reversed: verdict.endsWith('_slower') && beyond(usual, (step ?? 0) * 0.999) && usual * own < 0,
    past: results.some((r) => r.testSlug === result.testSlug && r.performedAt > result.performedAt),
  }
}
