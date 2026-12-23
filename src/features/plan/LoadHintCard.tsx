import { useTranslation } from 'react-i18next'
import type { LoadHint } from '@/domain/progression'
import { formatAmount } from '@/lib/format'
import { PainUnknownNote } from './PainUnknownNote'
import { useLocale } from '@/features/shared/useLocale'
import { builtInMethod } from '@/domain/builtInMethods'
import { MethodClassInfo } from '@/features/shared/MethodClassInfo'

/** Der eine Hinweis zur Last im Fokus des Satz-Logs (`domain/progression.ts`): Bedingung und Quelle, nie ein Betrag. */
export function LoadHintCard({ hint }: { hint: LoadHint }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const text = hint.kind === 'youth'
    ? { id: 'setlog-youth', title: t('setlog.youth.title'), why: t('setlog.youth.why'), source: t('setlog.youth.source') }
    : hint.kind === 'double'
      ? { id: 'setlog-double', title: t('setlog.double.title'), why: t(`setlog.double.${hint.state}`, { reps: hint.reps.join(' · '), kg: formatAmount(hint.weightKg, locale), target: hint.top, rir: hint.rule.minReserve }), source: t('setlog.double.source') }
      : { id: 'setlog-progression', title: t('setlog.progression.title'), why: t('setlog.progression.why', { n: hint.rule.consecutiveSessions, over: hint.rule.repsOverTarget, target: hint.target, reps: hint.recent.map((r) => r.reps).join(' · ') }), source: t('setlog.progression.source') }
  return (
    <div className="mt-3 rounded-xl border border-accent/50 bg-accent-quiet px-3 py-2 text-[13px]" data-testid={text.id} data-state={hint.kind === 'double' ? hint.state : undefined}>
      <p className="font-semibold">{text.title}</p>
      <p className="mt-0.5 text-ink-secondary">{text.why}</p>
      {(hint.kind === 'two_for_two' || (hint.kind === 'double' && (hint.state === 'raise' || hint.state === 'reserve'))) && <PainUnknownNote className="mt-1" />}
      <p className="mt-1 text-[11px] text-ink-muted">{text.source}</p>
      {hint.kind === 'double' && <MethodClassInfo name={t('method.builtIn.double_progression.name')} method={builtInMethod('double_progression')} testId="setlog-double-method" template={false} note={t('method.builtIn.double_progression.note')} className="mt-1" />}
    </div>
  )
}
