import type { StoredAthlete, StoredDecision } from '@/lib/store/localStore'
import type { Entry, RecordArea } from './syncRecords'

/**
 * Welcher Teil eines Datensatzes ohne Einwilligung reisen darf, wo beides an EINEM Vergleichsstück hängt: Termin mit
 * Tagesform, Entscheidung mit gesundheitsnahem Anlass, Erledigung mit Puls oder Beschwerden. Die Filter
 * (`sensitiveData.ts`) und die Kennungen (`entryStamps.ts`) rechnen beide hiermit. Rein.
 */
type Completion = StoredAthlete['trainingBlocks'][number]['completions'][number]

/** Tagesangaben, die gesundheitsnah sind (Felder eines Tagebucheintrags). */
export const SENSITIVE_DIARY_FIELDS = ['sleepHours', 'sleepQuality', 'energy', 'stress', 'soreness'] as const

/** Anlässe einer Entscheidung, die eine gesundheitsnahe Aussage sind (`DECISION_TRIGGERS`). */
export const SENSITIVE_DECISION_TRIGGERS: readonly string[] = ['sleep_below_baseline', 'energy_below_baseline', 'stress_above_baseline']

export const sensitiveMetric = (metric: StoredDecision['metric']): boolean => metric?.kind === 'diary' && (SENSITIVE_DIARY_FIELDS as readonly string[]).includes(metric.key)

/** Eine Entscheidung ohne gesundheitsnahen Anlass und ohne die Tagesangabe, an der sie sich misst. */
export function decisionWithoutPrivate(d: StoredDecision): StoredDecision {
  const trigger = SENSITIVE_DECISION_TRIGGERS.includes(d.trigger)
  const metric = sensitiveMetric(d.metric)
  return trigger || metric ? { ...d, ...(trigger ? { trigger: 'other' as const } : {}), ...(metric ? { metric: null } : {}) } : d
}

export const completionWithoutPrivate = (c: Completion): Completion => ({ ...c, avgHr: null, maxHr: null, pain: false })

/** Das Vergleichsstück ohne Zurückgehaltenes. `key`: das Feld eines Plans (`fieldsOf`). */
export function travelling(area: RecordArea, value: unknown, key = ''): unknown {
  if (value == null) return value
  if (area === 'assessments') return { ...(value as Entry), readiness: null }
  if (area === 'decisions') return decisionWithoutPrivate(value as StoredDecision)
  if (area === 'trainingBlocks' && key.startsWith('c:')) return completionWithoutPrivate(value as Completion)
  return value
}
