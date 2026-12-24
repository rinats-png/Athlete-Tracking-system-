import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { SensitiveConsentSetting } from '@/features/shared/SensitiveConsent'
import { onSensitiveConsentChange, readSensitiveConsent } from '@/lib/sensitiveConsent'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useAthleteNames } from '@/features/coach/useAthleteNames'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { cancelOffer, offerPerson, previewMove, readMoves, requestPerson, withdrawRequest, type Move, type MovePreview, type MoveProblem } from '@/lib/supabase/personMove'
import { storedUser } from '@/lib/supabase/session'
import { readSyncState } from '@/lib/supabase/syncState'
import { syncOnce } from '@/lib/supabase/sync'

/**
 * Eine Person zieht ins richtige Konto (Entscheidungen vom 24.12.): Das eine Konto gibt einen Code, das andere sieht den Namen und
 * beantragt. Es entscheidet der Betreiber; bis dahin ändert sich nichts, und beide Seiten können zurückziehen.
 */
export function PersonMove() {
  const { t } = useTranslation()
  const [open, setOpen] = useState<'offer' | 'request' | null>(null)
  const [moves, setMoves] = useState<Move[] | null>(null)
  const load = useCallback(() => void readMoves().catch(() => null).then(setMoves), [])
  useEffect(load, [load])
  // Im Bestand eines anderen Teams gehört niemand hier diesem Konto.
  const { pool } = readSyncState()
  if (pool != null && pool !== storedUser()?.id) return null
  return (
    <div className="space-y-3 border-t border-line pt-3" data-testid="person-move">
      <p className="text-ink-secondary">{t('personMove.intro')}</p>
      <div className="flex flex-wrap gap-2">
        {(['offer', 'request'] as const).map((way) => (
          <Button key={way} size="sm" variant="outline" aria-expanded={open === way} onClick={() => setOpen(open === way ? null : way)}>
            {t(`personMove.${way}Title`)}
          </Button>
        ))}
      </div>
      {open === 'offer' && <Offer changed={load} />}
      {open === 'request' && <Request changed={load} />}
      {moves != null && moves.length > 0 && <Moves moves={moves} changed={load} />}
    </div>
  )
}

/** Was aus den Anträgen wurde. Einen Namen gibt es nur für Personen, die hier stehen. */
function Moves({ moves, changed }: { moves: Move[]; changed: () => void }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { athletes } = useAppData()
  const nameOf = useAthleteNames()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<MoveProblem | null>(null)
  const take = async (m: Move) => {
    setBusy(true)
    setProblem(null)
    const r = await (m.mine ? cancelOffer(m.athleteId) : withdrawRequest(m.id)).catch(() => ({ ok: false as const, reason: 'failed' as const }))
    if (!r.ok && r.reason !== 'same') setProblem(r.reason)
    setBusy(false)
    changed()
  }
  return (
    <div className="space-y-2">
      <p className="label-tag">{t('personMove.status')}</p>
      <ul className="divide-y divide-line border border-line" data-testid="person-moves">
        {moves.map((m) => {
          const here = athletes.find((a) => a.uid === m.personUid)
          return (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <span>
                {here ? nameOf(here.id) : t('personMove.someone')}
                <span className="ml-2 text-[12px] text-ink-muted">{t(`personMove.state.${m.state}`, { date: formatDate(m.until, locale) })}</span>
              </span>
              {(m.state === 'waiting' || m.state === 'offered') && (
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => void take(m)}>{t('personMove.takeBack')}</Button>
              )}
            </li>
          )
        })}
      </ul>
      <Problem reason={problem} />
    </div>
  )
}

function Problem({ reason }: { reason: MoveProblem | 'sync' | null }) {
  const { t } = useTranslation()
  return reason && <p role="alert" className="text-[12px] text-warning">{t(`personMove.problem.${reason}`)}</p>
}

const FIELD = 'min-h-11 w-full border border-line bg-surface-sunken px-3 text-[16px]'

function Offer({ changed }: { changed: () => void }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { athletes, syncTarget } = useAppData()
  const nameOf = useAthleteNames()
  const [picked, setPicked] = useState('')
  const [drop, setDrop] = useState(false)
  const [busy, setBusy] = useState(false)
  const [offer, setOffer] = useState<{ code: string; expires_at: string } | null>(null)
  const [problem, setProblem] = useState<MoveProblem | 'sync' | null>(null)
  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setProblem(null)
    await work().catch(() => setProblem('failed'))
    setBusy(false)
  }
  return (
    <div className="space-y-2 border-t border-line pt-3">
      <select className={FIELD} aria-label={t('personMove.pick')} value={picked} disabled={busy || offer != null} onChange={(e) => setPicked(e.target.value)}>
        <option value="">{t('personMove.pick')}</option>
        {athletes.map((a) => <option key={a.id} value={a.id}>{nameOf(a.id)}</option>)}
      </select>
      <p className="text-[12px] text-ink-muted">{t('personMove.health')}</p>
      <label className="flex min-h-11 items-start gap-2 py-1">
        <input type="checkbox" className="mt-1" checked={drop} disabled={busy || offer != null} onChange={(e) => setDrop(e.target.checked)} />
        <span>{t('personMove.dropHealth')}</span>
      </label>
      {offer ? (
        <>
          <p className="readout break-all border border-line-strong bg-surface-sunken px-3 py-2 text-[15px]" data-testid="person-move-code">{offer.code}</p>
          <p className="text-[12px] text-ink-muted">{t('personMove.codeHint', { date: new Date(offer.expires_at).toLocaleString(locale) })}</p>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(async () => {
            const r = await cancelOffer(picked)
            if (r.ok || r.reason === 'same') setOffer(null)
            else setProblem(r.reason)
            changed()
          })}>
            {t('personMove.cancel')}
          </Button>
        </>
      ) : (
        <Button size="sm" variant="outline" disabled={busy || !picked} onClick={() => void run(async () => {
          // Es zieht um, was am Server steht: erst muss alles von hier dort sein.
          if (!(await syncOnce(syncTarget)).ok) return setProblem('sync')
          const r = await offerPerson(picked, drop)
          if (r.ok) setOffer(r)
          else setProblem(r.reason)
          changed()
        })}>
          {t('personMove.offer')}
        </Button>
      )}
      <Problem reason={problem} />
    </div>
  )
}

function Request({ changed }: { changed: () => void }) {
  const { t } = useTranslation()
  const [code, setCode] = useState('')
  const [found, setFound] = useState<MovePreview | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<MoveProblem | null>(null)
  const [consent, setConsent] = useState(readSensitiveConsent)
  useEffect(() => onSensitiveConsentChange(() => setConsent(readSensitiveConsent())), [])
  // Erst die Zusage, und sie muss beim Server sein: Er verlangt sie, auch wenn hier nie gefragt wurde.
  const asks = found?.sensitive === true && (consent.state !== 'granted' || consent.pending === true)
  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setProblem(null)
    await work().catch(() => setProblem('failed'))
    setBusy(false)
  }
  return (
    <div className="space-y-2 border-t border-line pt-3">
      <input
        className={FIELD}
        aria-label={t('personMove.code')}
        placeholder={t('personMove.code')}
        autoComplete="off"
        spellCheck={false}
        value={code}
        disabled={busy}
        onChange={(e) => {
          setCode(e.target.value)
          setFound(null)
          setDone(null)
        }}
      />
      {!found && (
        <Button size="sm" variant="outline" disabled={busy || !code.trim()} onClick={() => void run(async () => {
          const r = await previewMove(code)
          if (r.ok) setFound(r)
          else setProblem(r.reason)
        })}>
          {t('personMove.look')}
        </Button>
      )}
      {found && (
        <div role="alertdialog" aria-label={t('personMove.requestTitle')} className="space-y-2 border border-line-strong p-3">
          <p>{t('personMove.found', { name: found.name || '—', count: found.series })}</p>
          <p className="text-[12px] text-ink-muted">{t('personMove.onlyHere')}</p>
          {asks && (
            <div className="space-y-2 border-l-2 border-warning bg-warning/10 p-3" data-testid="person-move-consent">
              <p>{t('personMove.sensitive')}</p>
              <SensitiveConsentSetting />
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" disabled={busy || asks} onClick={() => void run(async () => {
              const r = await requestPerson(code)
              if (!r.ok) return setProblem(r.reason)
              setDone(found.name || '—')
              setFound(null)
              setCode('')
              changed()
            })}>
              {t('personMove.request')}
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setFound(null)}>{t('actions.cancel')}</Button>
          </div>
        </div>
      )}
      {done && <p role="status" data-testid="person-move-done">{t('personMove.done', { name: done })}</p>}
      <Problem reason={problem} />
    </div>
  )
}
