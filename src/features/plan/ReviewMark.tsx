import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle } from 'lucide-react'
import type { EvidenceRule } from '@/domain/trainingTypes'
import { blockReviewState, sessionReviewState, type ReviewState } from '@/domain/planReview'
import type { ProgramIndex } from '@/domain/libraryTypes'
import type { StoredPlannedSession, StoredTrainingBlock } from '@/lib/store/localStore'
import { nachladen } from '@/lib/nachladen'
import { cn } from '@/lib/utils'

/**
 * Prüfstand von Block oder Einheit, mit dem Bibliotheksindex, sobald er
 * geladen ist. Bis dahin — und ohne Bibliotheksplan — gilt die sichere
 * Vorgabe aus `planReview.ts`: ungeprüft.
 */
export function useReviewState(
  block: Pick<StoredTrainingBlock, 'sessions' | 'libraryPlanId' | 'libraryVersion'> | null,
  session?: Pick<StoredPlannedSession, 'kind' | 'ruleId'> | null,
): ReviewState | null {
  // Regelregister, Bibliotheksindex und -prüfung werden nachgeladen: «Heute»
  // liegt im Startpaket, sie nicht (Grenze 1100 KB, tests/loading.spec.ts).
  const [deps, setDeps] = useState<{ rules: readonly EvidenceRule[]; libraryBlockReviewed: typeof import('@/domain/library').libraryBlockReviewed; index: ProgramIndex | null } | null>(null)
  const needsIndex = block?.libraryPlanId != null
  useEffect(() => {
    if (!block) return
    let live = true
    // Fehlt ein Teil, fehlte sonst still der Hinweis «noch nicht geprüft» (Regel 11).
    void nachladen(() =>
      Promise.all([
        import('@/data/trainingRules'),
        import('@/domain/library'),
        needsIndex ? import('@/data/library').then((m) => m.loadProgramIndex()) : Promise.resolve(null),
      ]),
    ).then(([r, l, index]) => {
      if (live) setDeps({ rules: r.TRAINING_RULES, libraryBlockReviewed: l.libraryBlockReviewed, index })
    })
    return () => {
      live = false
    }
  }, [block, needsIndex])
  if (!block || !deps) return null
  const index = deps.index
  const libraryReviewed = (planId: string) => {
    const plan = index?.plans.find((p) => p.plan_id === planId)
    return plan && index ? deps.libraryBlockReviewed(plan, block.libraryVersion, index.methodRules) : false
  }
  return session
    ? sessionReviewState(session, deps.rules, block.libraryPlanId, libraryReviewed)
    : blockReviewState(block, deps.rules, libraryReviewed)
}

/**
 * «Fachlich noch nicht geprüft» — überall, wo ein Plan benutzt wird, nicht
 * nur in der Bibliothek (Regel 11). Auf Fotokarten und dunklem Grund in der
 * hellen Fassung (`onImage`).
 */
export function ReviewMark({ state, onImage = false, testId = 'review-mark' }: { state: ReviewState | null; onImage?: boolean; testId?: string }) {
  const { t } = useTranslation()
  if (state !== 'unreviewed') return null
  return (
    <span
      data-testid={testId}
      title={t('lib.unreviewed')}
      className={cn(
        'inline-flex w-fit items-center gap-1 rounded-pill border px-2 py-0.5 text-[11px] font-medium',
        onImage ? 'border-[color-mix(in_oklab,var(--k-signal-note)_70%,transparent)] bg-[color-mix(in_oklab,var(--k-image-ink)_14%,transparent)] text-[var(--k-image-ink)] [&_svg]:text-[var(--k-signal-note)]' : 'border-warning text-warning',
      )}
    >
      <AlertTriangle size={12} aria-hidden className="shrink-0" />
      {t('plan.review.unreviewed')}
    </span>
  )
}

/** Hook und Kennzeichen in einem — für Bildschirme im Startpaket, die es nachladen (Heute). */
export function ReviewChip({
  block,
  session,
  onImage,
  testId,
}: {
  block: Pick<StoredTrainingBlock, 'sessions' | 'libraryPlanId' | 'libraryVersion'> | null
  session?: Pick<StoredPlannedSession, 'kind' | 'ruleId'> | null
  onImage?: boolean
  testId?: string
}) {
  return <ReviewMark state={useReviewState(block, session)} onImage={onImage} testId={testId} />
}
