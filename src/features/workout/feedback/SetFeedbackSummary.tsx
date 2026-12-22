import { useTranslation } from 'react-i18next'
import { Check } from 'lucide-react'
import type { SetSummary } from '@/domain/feedback'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useLocale } from '@/features/shared/useLocale'
import { hintDetail, hintText, referenceSummaryLines, rejectedReasonText, signed, tempoLineText, unitSymbol } from './hintText'

/**
 * Zusammenfassung nach dem Satz (R12.8, docs/r12/technikfeedback.md):
 * die Wiederholungen im Vergleich (Dauer, Umfang, Tempo gegen den
 * Satzbeginn, jeweils nur über dem Messfehler markiert), Tempo und Umfang
 * getrennt gegen den Satzbeginn (R12.19c), die Hinweise des Satzes und — wenn frühere Sätze übergeben
 * werden — der Vergleich mit früheren Einheiten.
 *
 * Messwerte aus dem Kamerabild, Schätzung; kein Urteil «gut/schlecht».
 * «Übernehmen» trägt die Wiederholungszahl ins Satz-Log wie bisher «Satz
 * fertig»; gespeichert wird sonst nichts.
 */
export function SetFeedbackSummary({ summary, name, count, criterionNote = false, onDone }: { summary: SetSummary; name: string; count: number; criterionNote?: boolean; onDone: () => void }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const unit = unitSymbol(summary.unit)
  const fmt1 = (v: number) => formatNumber(v, locale, 1)
  const mark = (m: string | null) => (m ? <span className={cn('ml-1 text-[11.5px]', m === 'within' ? 'text-ink-secondary' : 'text-[var(--k-signal-note)]')}>{t(`feedback.sum.${m}`)}</span> : null)
  // Tempo und Umfang getrennt (R12.19c) statt «Tempoverlust» aus Grad/s.
  const pace = tempoLineText(summary.tempo, t, locale, summary.unit)
  // Gegen die eigenen Referenzwiederholungen der Kalibrierung (R12.19c); fehlt ohne passende Referenz.
  const refLines = referenceSummaryLines(summary.reference ?? null, t, locale, summary.unit)
  const fmt2 = (v: number | null) => (v == null ? '—' : formatNumber(v, locale, 2))
  const fmt0 = (v: number | null) => (v == null ? '—' : formatNumber(v, locale, 0))
  // Gründe wie im Zähler (`CameraCounter`): nicht bewertbar bzw. passt nicht zur Übung, je mit Anzahl.
  const reasons = [
    ...Object.entries(summary.notCounted.unassessable).map(([r, n]) => `${t('motionModel.unassessable', { why: t(`motionModel.reason.${r}`) })} × ${n}`),
    ...Object.entries(summary.notCounted.rejectedBy).map(([r, n]) => `${rejectedReasonText(r, t)} × ${n}`),
  ]
  const history = summary.history

  return (
    <div role="dialog" aria-modal="true" aria-label={t('feedback.sum.title')} data-testid="feedback-summary" className="scope-dark fixed inset-0 z-[61] flex flex-col overflow-y-auto text-ink">
      <div className="mx-auto w-full max-w-lg flex-1 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-[13px] font-medium text-ink-secondary">{name}</p>
          <span className="shrink-0 text-[13px] font-medium text-[var(--warning)]">{t('feedback.sum.estimate')}</span>
        </div>
        <h2 className="mt-1 text-[22px] font-semibold">{t('feedback.sum.title')}</h2>
        <p className="text-[14px] text-ink-secondary" data-testid="feedback-summary-count">
          {/* Von Hand korrigiert (±): beide Zahlen nennen, damit Zeile und Knopf nicht widersprechen. */}
          {count !== summary.count ? t('feedback.sum.countAdjusted', { camera: summary.count, count }) : t('feedback.sum.count', { count: summary.count })}
        </p>

        {summary.rows.length > 0 && (
          <div className="mt-3 rounded-[var(--radius-card)] border border-glass-border bg-[var(--k-cover)] px-3 py-2">
            <table className="w-full text-[13px] tabular-nums" data-testid="feedback-summary-reps">
              <thead>
                <tr className="text-left text-[12px] text-ink-secondary">
                  <th className="py-1 font-medium">{t('feedback.sum.rep')}</th>
                  <th className="py-1 font-medium">{t('feedback.sum.duration')}</th>
                  <th className="py-1 font-medium">{t('feedback.sum.rom')}</th>
                  <th className="py-1 font-medium">{t('feedback.sum.tempo')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {summary.rows.map((r) => (
                  <tr key={r.index} data-testid={`feedback-row-${r.index}`}>
                    <td className="py-1.5">
                      {r.index}
                      {r.reference && <span className="ml-1 text-[11.5px] text-ink-secondary">{t('feedback.sum.reference')}</span>}
                    </td>
                    <td className="py-1.5">{r.durationS != null ? `${fmt1(r.durationS)} s` : <span className="text-ink-secondary">{t('feedback.sum.notTimed')}</span>}</td>
                    <td className="py-1.5">
                      {r.rom}
                      {unit}
                      {mark(r.romVsStart)}
                    </td>
                    <td className="py-1.5">
                      {r.tempoPct != null ? `${r.tempoPct} %` : '—'}
                      {mark(r.tempoVsStart)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[12px] text-ink-secondary" data-testid="feedback-summary-rom">
              {summary.romReference && summary.romU != null
                ? t('feedback.sum.romError', { reps: summary.romReference.reps.join(', '), u: formatNumber(summary.romU, locale, Number.isInteger(summary.romU) ? 0 : 1), unit })
                : t('feedback.sum.romUnknown')}
            </p>
            <p className="mt-1 text-[12px] text-ink-secondary">{t('feedback.sum.tempoNote')}</p>
          </div>
        )}

        {summary.rows.length > 0 && (
          <div className="mt-3 rounded-[var(--radius-card)] border border-glass-border bg-[var(--k-cover)] px-3 py-2" data-testid="feedback-summary-pace">
            <p className="text-[14px] font-medium" data-testid="feedback-summary-loss">{pace.text}</p>
            {pace.detail && <p className="text-[12px] text-ink-secondary" data-testid="feedback-summary-pace-detail">{pace.detail}</p>}
            <table className="mt-2 w-full text-[13px] tabular-nums" data-testid="feedback-summary-tempo">
              <thead>
                <tr className="text-left text-[12px] text-ink-secondary">
                  <th className="py-1 font-medium">{t('feedback.sum.rep')}</th>
                  <th className="py-1 font-medium">{t('feedback.sum.pace.con')}</th>
                  <th className="py-1 font-medium">{t('feedback.sum.pace.ecc')}</th>
                  <th className="py-1 font-medium">{t('feedback.sum.pace.mean', { unit })}</th>
                  <th className="py-1 font-medium">{t('feedback.sum.pace.peak', { unit })}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {summary.tempo.rows.map((r) => (
                  <tr key={r.index} data-testid={`feedback-tempo-row-${r.index}`}>
                    <td className="py-1.5">{r.index}</td>
                    <td className="py-1.5">{fmt2(r.concentricS)}</td>
                    <td className="py-1.5">{fmt2(r.eccentricS)}</td>
                    <td className="py-1.5">{fmt0(r.meanVel)}</td>
                    <td className="py-1.5">{fmt0(r.peakVel)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[12px] text-ink-secondary">{t('feedback.sum.pace.note')}</p>
          </div>
        )}

        {refLines.length > 0 && (
          <div className="mt-3 rounded-[var(--radius-card)] border border-glass-border bg-[var(--k-cover)] px-3 py-2" data-testid="feedback-summary-reference">
            <p className="text-[14px] font-medium">{t('feedback.sum.ref.title')}</p>
            {refLines.map((l) => (
              <p key={l.id} className="text-[13px]" data-testid={`feedback-reference-${l.id}`}>{l.text}</p>
            ))}
            <p className="mt-1 text-[12px] text-ink-secondary">{t('feedback.sum.ref.basis')}</p>
          </div>
        )}

        <h3 className="mt-4 text-[15px] font-semibold">{t('feedback.sum.hints')}</h3>
        {criterionNote && <p className="mt-1 text-[12px] text-ink-secondary" data-testid="feedback-summary-criterion-note">{t('workout.camera.criterionNote')}</p>}
        {summary.hints.length === 0 ? (
          <p className="mt-1 text-[14px] text-ink-secondary" data-testid="feedback-summary-nohints">{t('feedback.sum.noHints')}</p>
        ) : (
          <ul className="mt-1 space-y-2" data-testid="feedback-summary-hints">
            {summary.hints.map((h) => {
              const detail = hintDetail(t, h, summary.unit, locale)
              return (
                <li key={h.id} data-testid={`feedback-summary-hint-${h.id}`} className="rounded-[var(--radius-card)] border border-glass-border border-l-4 border-l-[var(--k-signal-note)] bg-[var(--k-cover)] px-3 py-2 text-[14px]">
                  {hintText(t, h, locale)}
                  {h.unreviewed && <span className="ml-1.5 text-[12px] text-[var(--warning)]">{t('workout.camera.unreviewed')}</span>}
                  {detail && <span className="mt-0.5 block text-[12px] text-ink-secondary">{detail}</span>}
                </li>
              )
            })}
          </ul>
        )}
        <p className="mt-2 text-[12px] text-ink-secondary" data-testid="feedback-summary-rulenote">{t('feedback.sum.ruleNote')}</p>
        {(summary.notCounted.rejectedBy.partialRep ?? 0) > 0 && (
          <p className="mt-3 text-[13px] text-ink-secondary" data-testid="feedback-summary-maybe">
            {t('feedback.sum.maybePartial', { count, maybe: summary.notCounted.rejectedBy.partialRep })}
          </p>
        )}
        {summary.notCounted.total > 0 && (
          <p className="mt-3 text-[13px] text-ink-secondary" data-testid="feedback-summary-notcounted">
            {t('feedback.sum.notCounted', { count: summary.notCounted.total })}
            {reasons.length > 0 && ` · ${reasons.join(' · ')}`}
          </p>
        )}

        {history && (
          <div className="mt-4" data-testid="feedback-summary-history">
            <h3 className="text-[15px] font-semibold">{t('feedback.sum.history')}</h3>
            {history.sets === 0 ? (
              <p className="mt-1 text-[14px] text-ink-secondary">{t('feedback.sum.historyFirst')}</p>
            ) : (
              <ul className="mt-1 space-y-1 text-[13px]">
                {history.lines.map((l) => (
                  <li key={l.metric}>
                    <span className="font-medium">{t(`feedback.sum.metric.${l.metric}`)}</span>
                    {': '}
                    {t(`feedback.sum.verdict.${l.verdict}`)}
                    {l.changePercent != null && l.detectablePercent != null && <span className="text-ink-secondary"> · {t('feedback.detail.history', { percent: signed(l.changePercent, locale, 1), band: formatNumber(l.detectablePercent, locale, 1) })}</span>}
                    {l.verdict === 'unknown_error' && l.missing > 0 && <span className="block text-[12px] text-ink-secondary">{t('feedback.sum.historyMissing', { count: l.missing })}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <div className="sticky bottom-0 mx-auto w-full max-w-lg px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button type="button" onClick={onDone} data-testid="feedback-summary-done" className="k-action flex min-h-14 w-full items-center justify-center gap-2 text-[17px] font-semibold">
          <Check size={20} aria-hidden />
          {t('feedback.sum.done', { count })}
        </button>
      </div>
    </div>
  )
}
