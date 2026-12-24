import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ReviewChip } from '@/features/plan/ReviewMark'
import { usePlanReader } from '@/features/plan/usePlanReader'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { useAppData } from '@/lib/store/AppDataProvider'
import { planAssignEnabled } from '@/lib/planAssign'
import { fetchMyAssignments, respondAssignment, setAllShares, type Assignment, type Shares } from '@/lib/supabase/planAssign'
import type { StoredTrainingBlock } from '@/lib/store/localStore'
import { isMinor } from '@/domain/minor'
import { cn } from '@/lib/utils'
import { localDay } from '@/domain/diary'
import { PlanSuspectNote } from '@/features/plan/PlanSuspectNote'

/**
 * Angebote des Trainers (Trainingsbereich Etappe 10). Der Athlet entscheidet:
 * annehmen oder ablehnen, und mit vier getrennten, ausgeschalteten Freigaben,
 * was der Trainer vom Fortschritt sehen darf. Ein Plan wird nie ungefragt zum
 * Block und nie über einen aktiven Block gelegt.
 */
export function PlanOffersPanel() {
  const { t } = useTranslation()
  const { data, trainingBlocks, saveTrainingBlock, foreign } = useAppData()
  const [offers, setOffers] = useState<Assignment[]>([])
  const [openId, setOpenId] = useState<string | null>(null)
  const [shares, setShares] = useState<Shares>({ done: false, results: false, hr: false })
  const [message, setMessage] = useState<string | null>(null)
  /** «Verschiebungen und Sätze»: wie die anderen aus, wirkt nur mit «erledigt». */
  const [details, setDetails] = useState(false)
  /** Der geöffnete Plan, wie er ankäme — für den Prüfstand vor der Annahme (Regel 11). */
  const [preview, setPreview] = useState<{ id: string; block: StoredTrainingBlock; emptyUnits: number } | null>(null)
  const read = usePlanReader()
  const hasActive = trainingBlocks.some((b) => b.status === 'active')
  const minor = isMinor(data.profile.birthDate, localDay())

  useEffect(() => {
    if (!planAssignEnabled()) return
    let alive = true
    void fetchMyAssignments().then((r) => alive && r.ok && setOffers(r.value.filter((a) => a.status === 'offered')))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    const a = offers.find((x) => x.id === openId)
    if (!a) return
    let alive = true
    void read(JSON.stringify(a.payload ?? null), a.id).then((r) => alive && r.ok && setPreview({ id: a.id, block: r.block, emptyUnits: r.report.unknownRules }))
    return () => {
      alive = false
    }
    // `read` entsteht bei jedem Rendern neu; neu gelesen wird nur beim Öffnen eines anderen Angebots.
  }, [openId, offers])

  if (!planAssignEnabled() || offers.length === 0) return null

  const decide = async (a: Assignment, accept: boolean) => {
    setMessage(null)
    if (!accept) {
      const r = await respondAssignment(a.id, false, { done: false, results: false, hr: false })
      if (!r.ok || !r.value) return setMessage(t('offers.failed'))
      setOffers((o) => o.filter((x) => x.id !== a.id))
      return
    }
    // Erst prüfen, ob der Plan lesbar ist: angenommen wird nichts, was die App nicht öffnen kann.
    const imported = await read(JSON.stringify(a.payload ?? null), a.id)
    if (!imported.ok) return setMessage(['newer', 'library', 'unreviewed', 'withheld'].includes(imported.error) ? t(`file.err.${imported.error}`) : t('offers.unreadable'))
    // Regeln, die für diese Person nicht gelten, kämen als leere Einheiten an (Regel 11).
    if (imported.report.unknownRules > 0) return setMessage(t('offers.emptyUnits', { count: imported.report.unknownRules }))
    const block = { ...imported.block, name: a.name || imported.block.name }
    // Vor dem Bestand eines anderen Kontos wird nichts zugesagt, was hier nicht gespeichert wird: der Plan
    // liegt als Sicherung da, ohne Bindung an die Zuweisung, und das Angebot bleibt offen.
    if (foreign) return saveTrainingBlock({ ...block, assignmentId: null })
    const r = await respondAssignment(a.id, true, shares)
    if (!r.ok || !r.value) return setMessage(t('offers.failed'))
    saveTrainingBlock(block)
    setOffers((o) => o.filter((x) => x.id !== a.id))
    setOpenId(null)
    // Die Wahl samt «Sätze» ausdrücklich festhalten (Nachweis); ein Server mit alter Vorgabe «an» wird so auch ausgeschaltet.
    const d = await setAllShares(a.id, shares, shares.done && details)
    if (!d.ok || !d.value) setMessage(t('offers.detailsFailed'))
  }

  const toggle = (key: keyof Shares) =>
    setShares((s) => {
      const next = { ...s, [key]: !s[key] }
      if (!next.done) return { done: false, results: false, hr: false }
      return next
    })

  // «Erledigt» aus nimmt den Haken bei «Sätze» mit: er soll nicht still wieder gelten.
  const toggleDone = () => {
    if (shares.done) setDetails(false)
    toggle('done')
  }

  return (
    <Panel className="mb-4" data-testid="plan-offers">
      <PanelHeader title={t('offers.title')} note={t('offers.sub')} />
      <ul>
        {offers.map((a) => (
          <li key={a.id} className="border-t border-line px-4 py-3 first:border-t-0" data-testid={`offer-${a.id}`}>
            <p className="font-display text-[15px] font-semibold">{a.name || t('offers.unnamed')}</p>
            {openId !== a.id ? (
              <button type="button" data-testid={`offer-open-${a.id}`} onClick={() => { setOpenId(a.id); setShares({ done: false, results: false, hr: false }); setDetails(false) }} className="mt-1 min-h-11 text-[13px] text-accent-text underline underline-offset-2">{t('offers.decide')}</button>
            ) : (
              <div className="mt-2 space-y-3">
                <p className="text-[13px] text-ink-secondary">{t('offers.consent')}</p>
                {([['done', 'offers.shareDone'], ['results', 'offers.shareResults'], ['hr', 'offers.shareHr']] as const).map(([key, label]) => (
                  <label key={key} className={cn('flex min-h-11 items-start gap-3 text-[14px]', ((key !== 'done' && !shares.done) || (key === 'hr' && minor)) && 'opacity-50')}>
                    <input type="checkbox" checked={shares[key]} disabled={(key !== 'done' && !shares.done) || (key === 'hr' && minor)} onChange={() => (key === 'done' ? toggleDone() : toggle(key))} data-testid={`offer-share-${key}`} className="mt-1 h-5 w-5" />
                    <span>{t(label)}</span>
                  </label>
                ))}
                <label className={cn('flex min-h-11 items-start gap-3 text-[14px]', !shares.done && 'opacity-50')}>
                  <input type="checkbox" checked={shares.done && details} disabled={!shares.done} onChange={() => setDetails((v) => !v)} data-testid="offer-share-details" className="mt-1 h-5 w-5" />
                  <span>{t('offers.shareDetails')}</span>
                </label>
                <p className="text-[12px] text-ink-secondary" data-testid="offer-details-note">{t('offers.detailsNote')}</p>
                {minor && <p className="text-[12px] text-accent-text" data-testid="offer-minor">{t('offers.minor')}</p>}
                <p className="text-[12px] text-ink-muted">{t('offers.revocable')}</p>
                <p className="text-[12px] text-ink-muted" data-testid="offer-basis">{t('offers.basis')}</p>
                <ReviewChip block={preview?.id === a.id ? preview.block : null} testId="offer-unreviewed" />
                <PlanSuspectNote plan={a.payload} testId="offer-suspect" />
                {preview?.id === a.id && preview.emptyUnits > 0 && <p role="note" className="text-[13px] text-accent-text" data-testid="offer-empty">{t('offers.emptyUnits', { count: preview.emptyUnits })}</p>}
                {hasActive && <p className="text-[12px] text-accent-text" data-testid="offer-blocked">{t('offers.activeBlock')}</p>}
                <div className="flex flex-wrap gap-2">
                  <button type="button" data-testid={`offer-accept-${a.id}`} disabled={hasActive || (preview?.id === a.id && preview.emptyUnits > 0)} onClick={() => void decide(a, true)} className="k-action min-h-11 px-5 text-[13px] font-semibold disabled:opacity-45">{t('offers.accept')}</button>
                  <button type="button" data-testid={`offer-decline-${a.id}`} onClick={() => void decide(a, false)} className="min-h-11 rounded-pill border border-line px-5 text-[13px]">{t('offers.decline')}</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {message && <p role="alert" className="px-4 pb-3 text-[13px] text-accent-text" data-testid="offers-message">{message}</p>}
    </Panel>
  )
}
