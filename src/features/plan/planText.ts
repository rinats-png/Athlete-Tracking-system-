import type { TFunction } from 'i18next'
import { formatChange, formatLimit } from '@/lib/resultView'
import type { MetricReport } from '@/domain/trainingBlock'
import type { StoredPlannedSession } from '@/lib/store/localStore'

/** Text eines Blocks einer Einheit; gleiche Wörter in Vorschau, Block und Player. */
export function blockText(b: StoredPlannedSession['blocks'][number], t: TFunction): string {
  switch (b.type) {
    case 'interval':
      return t('plan.block.interval', { reps: b.repetitions, work: b.workSeconds / 60, rec: b.recoverySeconds / 60, min: b.intensity.type === 'hr_percent_max' ? b.intensity.min : 0, max: b.intensity.type === 'hr_percent_max' ? b.intensity.max : 0 })
    case 'sprint_repeats':
      return t('plan.block.sprint', { sets: b.sets, reps: b.repetitions, dist: b.distanceM, rec: b.maxRecoverySeconds })
    case 'strength': {
      const l = b.loadTarget
      const range = l.type === 'percent_1rm' ? { min: l.min, max: l.max } : { min: 0, max: 0 }
      // `maxRepsPerSet` aus alten Blöcken wird nicht mehr gezeigt: die Grenze je Satz war nicht belegt.
      return b.sets != null ? t('plan.block.strength', { ...range, sets: b.sets }) : t('plan.block.strengthOpen', range)
    }
    case 'exercise':
      return `${b.name}: ${[`${b.sets}${b.reps != null ? ` × ${b.reps}` : ''}`, b.load].filter(Boolean).join(' · ')}`
    case 'jumps':
      return t('plan.block.jumps')
    case 'library_exercise':
      return `${b.name}: ${[b.sets != null && b.reps ? `${b.sets} × ${b.reps}` : b.reps ?? (b.sets != null ? `${b.sets}` : ''), b.intensity, b.rpe != null ? `RPE ${b.rpe}` : '', b.restS != null ? t('lib.restS', { s: b.restS }) : ''].filter(Boolean).join(' · ')}`
    case 'library_conditioning':
      return [b.description, b.durationMin != null ? t('lib.minutes', { n: b.durationMin }) : '', b.distance, b.zone].filter(Boolean).join(' · ')
    default:
      return ''
  }
}

export { diaryKindOf } from '@/domain/activeWorkout'

type Tr = (key: string, opts?: Record<string, unknown>) => string
interface NamedSession {
  kind: 'rule' | 'open' | 'own' | 'library'
  title: string
  primaryIntent: string
  ruleId: string | null
}
/** Name einer Einheit: bei eigenen der selbst gewählte Titel, sonst die Absicht. */
export const sessionName = (s: NamedSession, t: Tr): string => ((s.kind === 'own' || s.kind === 'library') && s.title ? s.title : t(`plan.intent.${s.primaryIntent}`))
/** Zeile darunter: Regel, «Eigene Einheit» oder «Offen». */
export const sessionSource = (s: NamedSession, t: Tr): string => (s.kind === 'library' ? t('lib.sessionTag') : s.ruleId ? t(`plan.rules.${s.ruleId}.title`) : s.kind === 'own' ? t('own.tag') : t('plan.openSession'))

/** Urteil einer Blockmessung gegen den Messfehler; ein nicht gemessener Retest ist offen, nie ein Misserfolg. */
export function verdictLine(m: MetricReport, finished: boolean, t: TFunction, locale: string): string {
  if (m.status === 'open' || !m.report) return finished ? t('block.report.missing') : t('block.report.open')
  const r = m.report
  const slug = m.metric
  const params = { change: formatChange(slug, r, locale as never, { signed: false }), limit: formatLimit(slug, r, locale as never) }
  if (r.verdict === 'better') return t('block.report.better', params)
  if (r.verdict === 'worse') return t('block.report.worse', params)
  if (r.verdict === 'within_noise') return t('block.report.noise', params)
  return t('block.report.unknown')
}
