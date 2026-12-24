import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckedNumberInput } from '@/components/ui/CheckedNumberInput'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { applyAdjustment, INTENT_STEPS, reviewFeedback, shownReview, canRevert, revertLast, SESSION_PART, type IntentPct } from '@/domain/adaptation'
import { cleanBounds, ownPositions, proposeOwnAdjustment, type OwnBounds, type OwnField } from '@/domain/ownAdaptation'
import { TRAINING_RULES } from '@/data/trainingRules'
import { useAppData } from '@/lib/store/AppDataProvider'
import { newId, type StoredTrainingBlock } from '@/lib/store/localStore'
import { blockText, sessionName } from '@/features/plan/planText'
import { PainUnknownNote, painKnownHere } from '@/features/plan/PainUnknownNote'
import { cn } from '@/lib/utils'
import { localDay, resultDay } from '@/domain/diary'
import { isMinor } from '@/domain/minor'
import { adviceMode } from '@/lib/adviceMode'
import { useLockBlocks } from '@/features/plan/useLockBlocks'

const finiteOrNull = (v: number | undefined) => (v != null && Number.isFinite(v) ? v : null)

/**
 * «Training anpassen» für eigene und berechnete Pläne (Bereich 9): dieselbe
 * Mechanik wie bei Bibliotheksplänen, aber die Grenzen kommen von der Regel
 * der Einheit (berechnet), vom Menschen (eigene Grenzen) oder aus der
 * Kappung ohne Regel. Kein Vorschlag wird ohne «Übernehmen» wirksam.
 */
export function OwnAdjustPanel({ block }: { block: StoredTrainingBlock }) {
  const { t } = useTranslation()
  const { data, trainingBlocks, saveTrainingBlock, saveOwnBounds } = useAppData()
  // Für die Sperren: samt noch nicht gespeicherter Beschwerden.
  const lockBlocks = useLockBlocks()
  const today = localDay()
  // Ausserhalb der Vorschau weder Steigerungs- noch Entlastungsvorschlag; der eigene Wunsch bleibt.
  const review = useMemo(() => shownReview(reviewFeedback(lockBlocks.find((b) => b.id === block.id) ?? block, today, painKnownHere(), lockBlocks, isMinor(data.profile.birthDate, today)), adviceMode()), [block, today, trainingBlocks, lockBlocks, data.profile.birthDate])
  // Eigene Grenzen liegen ab Schema 48 am Block (`ownBounds`). Hier lokal
  // gehalten, damit eine halb eingetippte Spanne nicht verschwindet; gespeichert
  // wird bereinigt (`cleanBounds` in `saveOwnBounds`).
  const [bounds, setBounds] = useState<OwnBounds>(() => cleanBounds(block.ownBounds ?? {}))
  const [pct, setPct] = useState<IntentPct | null>(null)
  const [source, setSource] = useState<'feedback' | 'manual'>('manual')
  const proposal = useMemo(() => (pct != null ? proposeOwnAdjustment(block, pct, { today, bounds, rules: TRAINING_RULES, blocks: lockBlocks }) : null), [pct, block, today, bounds, lockBlocks])
  const positions = useMemo(() => ownPositions(block, today), [block, today])

  const label = (sessionId: string, part: number) => {
    const s = block.sessions.find((x) => x.id === sessionId)
    if (!s) return ''
    const p = part === SESSION_PART ? null : s.blocks[part]
    return `${sessionName(s, t)}${p ? ` · ${p.type === 'exercise' ? p.name : blockText(p, t)}` : ''}`
  }
  const setBound = (key: string, field: OwnField, i: 0 | 1, value: number | null) => {
    const next: OwnBounds = { ...bounds, [key]: { ...(bounds[key] ?? {}) } }
    const cur = next[key][field] ?? [Number.NaN, Number.NaN]
    const v = value ?? Number.NaN
    const r: [number, number] = i === 0 ? [v, cur[1]] : [cur[0], v]
    if (Number.isNaN(r[0]) && Number.isNaN(r[1])) delete next[key][field]
    else next[key][field] = r
    setBounds(next)
    saveOwnBounds(block.id, next)
  }
  const accept = () => {
    if (!proposal || proposal.changes.length === 0) return
    saveTrainingBlock(applyAdjustment(block, proposal, { id: newId(), now: new Date().toISOString(), source }))
    setPct(null)
  }

  return (
    <Panel className="mb-4" data-testid="own-adjust-panel">
      <PanelHeader title={t('adapt.title')} subtitle={t('adapt.version', { n: block.planVersion })} />
      <div className="space-y-3 px-4 pb-4">
        <p className="rounded-md border border-line bg-surface-sunken px-3 py-2 text-[12px] text-ink-secondary" data-testid="own-adjust-mark">{t('ownAdapt.mark')}</p>
        <PainUnknownNote />
        {review && <p className="text-[13px] text-ink-secondary" data-testid="own-adjust-review">{t(`adapt.review.${review.reason}`, { n: review.feedbackCount })}</p>}
        {review?.suggestedPct != null && (
          <button type="button" onClick={() => { setPct(review.suggestedPct!); setSource('feedback') }} data-testid="own-adjust-suggested" className="min-h-11 rounded-pill border border-accent px-4 text-[13px] text-accent-text">
            {t('adapt.useSuggestion', { pct: review.suggestedPct > 0 ? `+${review.suggestedPct}` : review.suggestedPct })}
          </button>
        )}
        <div>
          <span className="label-tag">{t('adapt.manual')}</span>
          <div className="mt-1.5 grid grid-cols-3 gap-2 sm:grid-cols-6" role="group" aria-label={t('adapt.manual')}>
            {INTENT_STEPS.map((p) => (
              <button key={p} type="button" aria-pressed={pct === p && source === 'manual'} onClick={() => { setPct(p); setSource('manual') }} data-testid={`own-adjust-${p}`} className={cn('min-h-11 rounded-md border text-[13px]', pct === p ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line')}>
                {p > 0 ? `+${p}` : p} %
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[12px] text-ink-secondary">{t('ownAdapt.manualNote')}</p>
        </div>

        {positions.length > 0 && (
          <details className="rounded-md border border-line" data-testid="own-bounds">
            <summary className="min-h-11 cursor-pointer px-3 py-3 text-[13px] font-semibold">{t('ownAdapt.boundsTitle')}</summary>
            <p className="px-3 pb-2 text-[12px] text-ink-secondary">{t('ownAdapt.boundsNote', { pct: 30 })}</p>
            <ul className="max-h-72 overflow-y-auto">
              {positions.map((pos) => (
                <li key={pos.key} className="border-t border-line px-3 py-2" data-testid={`own-bound-${pos.key}`}>
                  <p className="text-[13px]">{label(pos.sessionId, pos.part)}</p>
                  {pos.fields.map((f) => (
                    <div key={f.field} className="mt-1 flex flex-wrap items-center gap-2 text-[12px]">
                      <span className="w-28 text-ink-secondary">{t(`adapt.field.${f.field}`)} ({f.value})</span>
                      <label className="flex items-center gap-1">{t('ownAdapt.min')}
                        <CheckedNumberInput whole strict min={1} className="min-h-11 w-16 rounded-[12px] border border-line-strong bg-surface-raised px-2 text-[16px]" data-testid={`own-bound-${pos.key}-${f.field}-min`} value={finiteOrNull(bounds[pos.key]?.[f.field]?.[0])} onValue={(v) => setBound(pos.key, f.field, 0, v)} />
                      </label>
                      <label className="flex items-center gap-1">{t('ownAdapt.max')}
                        <CheckedNumberInput whole strict min={1} className="min-h-11 w-16 rounded-[12px] border border-line-strong bg-surface-raised px-2 text-[16px]" data-testid={`own-bound-${pos.key}-${f.field}-max`} value={finiteOrNull(bounds[pos.key]?.[f.field]?.[1])} onValue={(v) => setBound(pos.key, f.field, 1, v)} />
                      </label>
                    </div>
                  ))}
                </li>
              ))}
            </ul>
          </details>
        )}

        {proposal && (
          <div className="rounded-md border border-line bg-surface-sunken px-3 py-3" data-testid="own-adjust-preview">
            {proposal.blocked ? (
              <p className="text-[13px]" data-testid="own-adjust-blocked">{t('adapt.blocked')}</p>
            ) : proposal.changes.length === 0 ? (
              <p className="text-[13px]" data-testid="own-adjust-none">{t('ownAdapt.none', { n: proposal.atLimit, open: proposal.noRuleRange })}</p>
            ) : (
              <>
                <p className="mb-2 text-[13px]">{t('ownAdapt.preview', { n: proposal.changes.length, limit: proposal.atLimit })}</p>
                <ul className="max-h-56 space-y-1 overflow-y-auto text-[12px]" data-testid="own-adjust-changes">
                  {proposal.changes.slice(0, 40).map((c, i) => {
                    const b = proposal.bounds[i]
                    return (
                      <li key={i} data-source={b.source}>
                        {label(c.sessionId, c.part)}: {t(`adapt.field.${c.field}`)} {c.from} → <strong>{c.to}</strong>{' '}
                        <span className="text-ink-muted">({t(`ownAdapt.bound.${b.source}`, { min: b.range[0], max: b.range[1], rule: b.ruleId ? t(`plan.rules.${b.ruleId}.title`) : '' })})</span>
                      </li>
                    )
                  })}
                </ul>
                {proposal.noRuleRange > 0 && <p className="mt-1 text-[12px] text-ink-secondary">{t('ownAdapt.noRuleRange', { n: proposal.noRuleRange })}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={accept} data-testid="own-adjust-accept" className="k-action min-h-11 px-5 text-[13px] font-semibold">{t('adapt.accept')}</button>
                  <button type="button" onClick={() => setPct(null)} data-testid="own-adjust-reject" className="min-h-11 rounded-pill border border-line px-5 text-[13px]">{t('adapt.reject')}</button>
                </div>
              </>
            )}
          </div>
        )}

        {block.adjustments.length > 0 && (
          <div data-testid="own-adjust-history">
            <span className="label-tag">{t('adapt.history')}</span>
            <ul className="mt-1 space-y-1 text-[12px] text-ink-secondary">
              {[...block.adjustments].reverse().slice(0, 5).map((a) => (
                <li key={a.id}>{t('adapt.historyRow', { from: a.fromVersion, to: a.toVersion, pct: a.intentPct > 0 ? `+${a.intentPct}` : a.intentPct, n: a.changes.length, date: resultDay(a.at) })}</li>
              ))}
            </ul>
            {canRevert(block) && (
              <button type="button" onClick={() => saveTrainingBlock(revertLast(block, { now: new Date().toISOString() }))} data-testid="own-adjust-revert" className="mt-1 min-h-11 text-[13px] text-accent-text underline underline-offset-2">{t('adapt.revert')}</button>
            )}
          </div>
        )}
      </div>
    </Panel>
  )
}
