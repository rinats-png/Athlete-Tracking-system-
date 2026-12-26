import { latestStand } from '@/domain/protocolMatch'
import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Play } from 'lucide-react'
import { TestThumb } from './TestRows'
import { RatingWord } from './RatingScale'
import { useLocale } from './useLocale'
import { describeTest } from '@/domain/testModel'
import { assessQuality } from '@/domain/dataQuality'
import { rateResult, type RatingContext } from '@/domain/rating'
import { formatDate } from '@/lib/format'
import { formatResultValue } from '@/lib/resultView'
import { OutdatedMark } from '@/features/shared/OutdatedMark'
import { retestDue, type ReminderSettings } from '@/domain/reminders'
import type { StoredResult } from '@/lib/store/localStore'
import { cn } from '@/lib/utils'
import { pick } from '@/i18n/pick'

/** Nachgeladen: Der Hinweis braucht das Referenzarchiv, und die Karte gehört zum Startpaket. */
const RuleStatusNote = lazy(() => import('./RuleStatusNote').then((m) => ({ default: m.RuleStatusNote })))

export type TestStatus = 'open' | 'measured' | 'overdue' | 'questionable'

/**
 * Die standardisierte Testkarte (Konzept §11).
 *
 * Immer dieselben Felder in derselben Reihenfolge: Name, Kategorie, ein
 * Satz, letzter Wert mit Datum, Einordnung, Datenqualität, Status,
 * Evidenz. Was fehlt, steht als «noch nicht getestet» da und nicht als
 * leere Stelle — eine Karte, auf der ein Feld fehlt, sieht aus wie ein
 * Fehler.
 */
export function TestCard({
  slug,
  results,
  context,
  reminders,
  reason,
  asOf = new Date(),
  className,
  compact = false,
}: {
  /** Schmale Zeile des Entwurfs: Status, letztes Ergebnis, Start; Kategorie, Art und Evidenz stehen auf der Testseite. */
  compact?: boolean
  slug: string
  results: StoredResult[]
  context: RatingContext
  reminders: ReminderSettings
  /** Eine Zeile Begründung — warum dieser Test hier steht. */
  reason?: string | null
  asOf?: Date
  className?: string
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const model = describeTest(slug)
  if (!model) return null
  const { test } = model

  const latest = latestStand(results
    .filter((r) => r.testSlug === slug && r.score != null)
    .sort((a, b) => b.performedAt.localeCompare(a.performedAt)))
  const rating = latest ? rateResult(latest, context) : null
  const quality = latest ? assessQuality(latest, context) : null
  const status: TestStatus = !latest
    ? 'open'
    : quality && quality.status !== 'valid'
      ? 'questionable'
      : retestDue(latest, reminders, asOf)
        ? 'overdue'
        : 'measured'

  return (
    <article className={cn('flex min-w-0 items-center gap-3 border-b border-line py-3 hyphens-auto [overflow-wrap:anywhere]', className)}>
      <TestThumb slug={slug} category={test.category} />
      <Link to={`/tests/${slug}/details`} className="block min-h-11 min-w-0 flex-1">
        <h3 className="text-[16px] leading-snug font-semibold tracking-[-0.01em]">{pick(test.name, locale)}</h3>
        {/* Der Trennpunkt steht fest am Folgewort, nie lose am Zeilenende. */}
        <p className="text-[13px] leading-snug text-ink-secondary">
          <span
            className={cn(
              'font-semibold',
              status === 'measured' && 'text-accent-text',
              (status === 'overdue' || status === 'questionable') && 'text-warning',
            )}
          >
            {t(`testCard.status.${status}`)}
          </span>
          {!compact && <>{' '}{`·\u00a0${t(`categories.${test.category}`)} ·\u00a0${t(`testCard.mode.${model.mode}`)}`}</>}
        </p>
        {reason && <p className="mt-0.5 text-[13px] leading-snug text-ink-secondary">{reason}</p>}
        {latest && (
          <p className="mt-0.5 text-[13px] leading-snug text-ink-secondary">
            {t('testCard.lastValue')}: <span className="readout font-semibold text-ink">{formatResultValue(latest, locale)}</span>
            {` ·\u00a0${formatDate(latest.performedAt, locale)}`}
            <OutdatedMark result={latest} />
          </p>
        )}
        {(!compact || rating?.level) && (
          <p className="flex flex-wrap items-center gap-x-1.5 text-[12px] leading-snug text-ink-muted">
            {rating?.level && <RatingWord level={rating.level} />}
            {!compact && (
              <span>
                {rating?.level && '·\u00a0'}
                {model.evidence.quality ? t('testCard.evidence', { quality: model.evidence.quality }) : t('testCard.noEvidence')}
              </span>
            )}
          </p>
        )}
        {latest && rating?.level && <Suspense fallback={null}><RuleStatusNote result={latest} context={context} /></Suspense>}
      </Link>
      <Link
        to={`/tests/${slug}`}
        aria-label={`${t('testCard.run')}: ${pick(test.name, locale)}`}
        title={t('testCard.run')}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-pill bg-accent-quiet text-accent-text transition-[filter] hover:brightness-95"
      >
        <Play size={17} strokeWidth={2.5} aria-hidden />
      </Link>
    </article>
  )
}
