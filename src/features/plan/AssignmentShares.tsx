import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { planAssignEnabled } from '@/lib/planAssign'
import { fetchMyAssignments, setAllShares, type Shares } from '@/lib/supabase/planAssign'
import { syncAssignedCompletions } from '@/lib/assignSync'
import type { StoredTrainingBlock } from '@/lib/store/localStore'
import { useAppData } from '@/lib/store/AppDataProvider'
import { isMinor } from '@/domain/minor'
import { cn } from '@/lib/utils'
import { localDay } from '@/domain/diary'

/** Freigaben des Athleten für einen zugewiesenen Block: jederzeit änderbar, Widerruf wirkt sofort. */
export function AssignmentShares({ block }: { block: StoredTrainingBlock }) {
  const { t } = useTranslation()
  const [shares, setLocal] = useState<Shares | null>(null)
  /** «Verschiebungen und Sätze an den Trainer melden» (Schema 47, Bereich 17). */
  const [details, setDetails] = useState(false)
  /** Aus der Vorauswahl stammend: gilt nicht, bis die Person geantwortet hat. */
  const [unclear, setUnclear] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const id = block.assignmentId
  const { data } = useAppData()
  const minor = isMinor(data.profile.birthDate, localDay())

  useEffect(() => {
    if (!planAssignEnabled() || !id) return
    let alive = true
    void fetchMyAssignments().then((r) => {
      if (!alive || !r.ok) return
      const a = r.value.find((x) => x.id === id && x.status === 'accepted')
      if (a) {
        setLocal({ done: a.shareDone, results: a.shareResults, hr: a.shareHr })
        setDetails(a.shareDetails)
        setUnclear(a.detailsUnclear)
      }
    })
    // Nachmelden, was ohne Netz liegen blieb.
    void syncAssignedCompletions(block)
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  if (!planAssignEnabled() || !id || !shares) return null

  const change = async (key: keyof Shares) => {
    const next = { ...shares, [key]: !shares[key] }
    if (!next.done) Object.assign(next, { done: false, results: false, hr: false })
    const r = await setAllShares(id, next, next.done ? (unclear ? null : details) : false)
    if (!r.ok || !r.value) return setMessage(t('offers.failed'))
    setMessage(null)
    setLocal(next)
    if (!next.done) {
      setDetails(false)
      setUnclear(false)
    }
    if (next.done) void syncAssignedCompletions(block)
  }

  const chooseDetails = async (on: boolean) => {
    const r = await setAllShares(id, shares, on)
    if (!r.ok || !r.value) return setMessage(t('offers.failed'))
    setMessage(null)
    setDetails(on)
    setUnclear(false)
    if (on) void syncAssignedCompletions(block)
  }

  return (
    <Panel className="mb-4" data-testid="assignment-shares">
      <PanelHeader title={t('offers.sharesTitle')} subtitle={t('offers.sharesSub')} />
      <div className="space-y-1 px-4 pb-4">
        {([['done', 'offers.shareDone'], ['results', 'offers.shareResults'], ['hr', 'offers.shareHr']] as const).map(([key, label]) => (
          <label key={key} className={cn('flex min-h-11 items-start gap-3 text-[14px]', ((key !== 'done' && !shares.done) || (key === 'hr' && minor)) && 'opacity-50')}>
            <input type="checkbox" checked={shares[key]} disabled={(key !== 'done' && !shares.done) || (key === 'hr' && minor)} onChange={() => void change(key)} data-testid={`share-${key}`} className="mt-1 h-5 w-5" />
            <span>{t(label)}</span>
          </label>
        ))}
        <label className={cn('flex min-h-11 items-start gap-3 text-[14px]', !shares.done && 'opacity-50')}>
          <input type="checkbox" checked={shares.done && details} disabled={!shares.done} onChange={() => void chooseDetails(!details)} data-testid="share-details" className="mt-1 h-5 w-5" />
          <span>{t('offers.shareDetails')}</span>
        </label>
        <p className="text-[12px] text-ink-secondary" data-testid="share-details-note">{t('offers.detailsNote')}</p>
        {unclear && shares.done && (
          <div role="group" aria-label={t('offers.unclear')} className="space-y-2 border border-line px-3 py-2.5" data-testid="share-details-unclear">
            <p className="text-[13px]">{t('offers.unclear')}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" data-testid="share-details-keep" onClick={() => void chooseDetails(true)} className="min-h-11 rounded-pill border border-line px-5 text-[13px]">{t('offers.unclearYes')}</button>
              <button type="button" data-testid="share-details-stop" onClick={() => void chooseDetails(false)} className="min-h-11 rounded-pill border border-line px-5 text-[13px]">{t('offers.unclearNo')}</button>
            </div>
          </div>
        )}
        {minor && <p className="text-[12px] text-accent-text" data-testid="shares-minor">{t('offers.minor')}</p>}
        <p className="text-[12px] text-ink-muted">{t('offers.revocable')}</p>
        <p className="text-[12px] text-ink-muted" data-testid="shares-basis">{t('offers.basis')}</p>
        {message && <p role="alert" className="text-[13px] text-accent-text" data-testid="shares-message">{message}</p>}
      </div>
    </Panel>
  )
}
