import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { KeyRound, RefreshCw, ShieldCheck } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'
import { generatePhrase, isCompletePhrase, normalizePhrase, type HealthKeys } from '@/lib/health/crypto'
import { createHealthKey, dropHealthOnServer, dropPending, forgetDrop, keyState, resetHealthKey, syncHealthOnce, unlockHealthKey, type HealthSyncReport, type KeyState } from '@/lib/supabase/healthSync'
import { allowHealth, readHealthProof, type HealthProof } from '@/lib/supabase/healthWithdrawal'
import { selfUnknown } from '@/lib/supabase/healthSelf'
import { readSyncState } from '@/lib/supabase/syncState'
import { retractShares } from '@/lib/supabase/shareRetraction'
import { cn } from '@/lib/utils'
import { MissingQuestion } from './MissingQuestion'
import { SelfQuestion, SelfStands } from './SelfQuestion'

/**
 * Schlüssel und Zweitschrift der Gesundheitsschicht.
 *
 * DIE PHRASE WIRD GENAU EINMAL GEZEIGT. Sie liegt danach nirgends — nicht
 * auf dem Server, nicht im Gerät, nicht in diesem Code. Nur der abgeleitete
 * Schlüssel liegt im Gerät, und der ist nicht auslesbar.
 *
 * WARUM DER BILDSCHIRM AUF DEN EXPORT DRÄNGT, bevor irgendetwas passiert:
 * Wer Phrase UND Gerät verliert, verliert die Zweitschrift. Der Export ist
 * die Kopie, die dem Nutzer gehört (§32) — und er ist Klartext, weil er
 * sonst dasselbe Problem hätte.
 *
 * DER WEG AUS DER SACKGASSE steht daneben: Solange das Gerät da ist, ist
 * nichts verloren. «Neue Phrase» verschlüsselt alles neu und ersetzt den
 * Serverstand. Ohne Gerät bleibt nur «Zweitschrift löschen» — ehrlicher als
 * ein Wiederherstellungsversprechen, das niemand einlösen kann.
 *
 * `existingOnly`: der Bereich ist zu. Wer schon eine Zweitschrift hat, führt sie
 * nach, damit Gelöschtes auch dort geht, oder löscht sie; neu entsteht keine.
 */
export function KeyPanel({ existingOnly = false }: { existingOnly?: boolean }) {
  const { t, i18n } = useTranslation()
  const { syncTarget, mergeHealthRecords, activeAthleteId } = useAppData()
  const [state, setState] = useState<KeyState | null>(null)
  const [phrase, setPhrase] = useState<string | null>(null)
  const [noted, setNoted] = useState(false)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [report, setReport] = useState<HealthSyncReport | null>(null)
  const [proof, setProof] = useState<HealthProof | null>(null)
  const [asking, setAsking] = useState<'reset' | 'drop' | null>(null)
  const [pending, setPending] = useState(false)

  const refresh = () => {
    void keyState().then(setState)
    void readHealthProof().then(setProof).catch(() => setProof(null))
    setPending(dropPending())
  }
  // Was beim letzten Mal nicht bis zum Server kam, geht jetzt.
  useEffect(() => void (dropPending() ? dropHealthOnServer().catch(() => false) : Promise.resolve(true)).then(refresh), [])

  const withdrawn = proof?.at ?? null
  if (existingOnly && !withdrawn && state?.state !== 'locked' && state?.state !== 'unlocked') return null

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    await fn()
    setBusy(false)
  }

  const sync = (key: HealthKeys) =>
    run(async () => {
      const r = await syncHealthOnce(syncTarget.read, key, mergeHealthRecords)
      setReport(r)
      // Was der Abgleich an Freigaben beanstandet, geht gleich mit.
      void retractShares(syncTarget.read)
      if (r.reason === 'locked' || r.reason === 'withdrawn') refresh()
      // Dass er ruht, steht schon da.
      else if (!r.ok && r.reason && r.reason !== 'self_unknown') say(r.reason)
    })

  const say = (reason: string) => setError(reason === 'other_account' ? t('syncAttention.otherAccount') : reason === 'update_required' ? t('syncAttention.updateRequired') : reason === 'person_waits' ? t('health.key.personWaits') : reason === 'person_other' ? t('health.key.personOther') : t(`health.key.${reason === 'wrong_phrase' ? 'wrongPhrase' : reason === 'not_signed_in' ? 'signedOut' : reason === 'unavailable' ? 'unavailable' : 'failed'}`))

  return (
    <Panel ticked data-testid="health-key">
      <PanelHeader title={t('health.key.title')} subtitle={t('health.key.subtitle')} />
      <div className="space-y-2 px-4 py-3 text-[13px] leading-relaxed">
        {state == null && <p className="text-ink-muted">{t('health.key.checking')}</p>}
        {state?.state === 'unavailable' && <p className="text-ink-secondary">{t('health.key.unavailable')}</p>}
        {state?.state === 'not_signed_in' && <p className="text-ink-secondary">{t('health.key.signedOut')}</p>}

        {pending && <p role="status" data-testid="health-drop-pending" className="border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px]">{t('health.key.dropPending')}</p>}

        {withdrawn && proof && (
          <div role="status" className="space-y-2 border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px]" data-testid="health-withdrawn">
            <p>{t('health.key.withdrawn', { date: new Date(withdrawn).toLocaleString(i18n.language) })}</p>
            <p>{proof.live + proof.shares === 0 ? t('health.key.withdrawnEmpty') : t('health.key.withdrawnLeft', { count: proof.live + proof.shares })}</p>
            {proof.markers > 0 && <p>{t('health.key.withdrawnMarkers', { count: proof.markers })}</p>}
            {!existingOnly && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => run(async () => {
                  if (await allowHealth(withdrawn)) {
                    forgetDrop()
                    refresh()
                  } else {
                    refresh()
                    say('failed')
                  }
                })}
              >
                {t('health.key.allow')}
              </Button>
            )}
          </div>
        )}

        {state?.state === 'none' && !withdrawn && (
          <>
            <p className="text-ink-secondary">{t('health.key.none')}</p>
            <p className="text-[12px] text-ink-muted">{t('health.key.noneHint')}</p>
            {phrase == null ? (
              <Button type="button" variant="primary" size="sm" onClick={() => setPhrase(generatePhrase())}>
                <KeyRound size={13} aria-hidden />
                {t('health.key.generate')}
              </Button>
            ) : (
              <>
                <p className="label-tag mt-2">{t('health.key.phraseLabel')}</p>
                <p className="readout border border-line-strong bg-surface-sunken px-3 py-2 text-[18px]" data-testid="health-phrase">
                  {phrase}
                </p>
                <p role="alert" className="rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-3 py-2 text-[12px]">
                  {t('health.key.phraseWarn')}
                </p>
                <label className="flex items-start gap-2 text-[13px]">
                  <input type="checkbox" checked={noted} onChange={(e) => setNoted(e.target.checked)} className="mt-1 size-4" />
                  <span>{t('health.key.noted')}</span>
                </label>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={!noted || busy}
                  onClick={() =>
                    run(async () => {
                      const r = await createHealthKey(phrase)
                      if (r.ok) {
                        setPhrase(null)
                        setNoted(false)
                        refresh()
                      } else say(r.reason)
                    })
                  }
                >
                  {t('health.key.create')}
                </Button>
              </>
            )}
          </>
        )}

        {state?.state === 'locked' && (
          <>
            <p className="text-ink-secondary">{t('health.key.locked')}</p>
            <p className="text-[12px] text-ink-muted">{t('health.key.lockedHint')}</p>
            <label className="block">
              <span className="label-tag">{t('health.key.phraseInput')}</span>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                className="readout mt-1 min-h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]"
              />
            </label>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy || !isCompletePhrase(input)}
              onClick={() =>
                run(async () => {
                  const r = await unlockHealthKey(normalizePhrase(input))
                  if (r.ok) {
                    setInput('')
                    refresh()
                  } else say(r.reason)
                })
              }
            >
              {t('health.key.unlock')}
            </Button>
            <LostPath />
          </>
        )}

        {state?.state === 'unlocked' && (
          <>
            {!selfUnknown() || readSyncState().selfWrong ? <SelfStands busy={busy} changed={refresh} /> : (
              <>
                <p role="status" className="border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px]" data-testid="health-self-unknown">
                  {t('health.key.selfUnknown')}
                </p>
                <SelfQuestion busy={busy} answered={() => void sync(state.key)} />
              </>
            )}
            <p className="flex items-center gap-2 text-ink">
              <ShieldCheck size={15} className="text-accent-text" aria-hidden />
              {t('health.key.unlocked')}
            </p>
            <p className="text-[12px] text-ink-muted">{t('health.key.unlockedHint')}</p>
            <MissingQuestion key={activeAthleteId} keys={state.key} busy={busy} answered={() => void sync(state.key)} />
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy || withdrawn != null}
                onClick={() => void sync(state.key)}
              >
                <RefreshCw size={13} aria-hidden />
                {busy ? t('health.key.syncing') : t('health.key.syncNow')}
              </Button>
            </div>
            {report?.ok && (
              <p role="status" className="text-[12px] text-ink-secondary">
                {t('health.key.result', { pushed: report.pushed, pulled: report.pulled })}
                {report.unreadable > 0 ? ` · ${t('health.key.unreadable', { count: report.unreadable })}` : ''}
                {report.kept > 0 && <span className="mt-1 block text-warning" data-testid="health-kept">{t('health.key.kept', { count: report.kept })}</span>}
              </p>
            )}
            <LostPath />
          </>
        )}

        {error && (
          <p role="alert" className="text-[12px] text-warning">
            {error}
          </p>
        )}
      </div>
    </Panel>
  )

  function LostPath() {
    return (
      <div className={cn('mt-2 border-t border-line pt-2')}>
        <p className="text-[12px] text-ink-muted">{t('health.key.lostHint')}</p>
        <div className="mt-1 flex flex-wrap gap-2">
          <Button type="button" variant="ghost" size="sm" className="-ml-3" onClick={() => setAsking(asking === 'reset' ? null : 'reset')}>
            {t('health.key.reset')}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setAsking(asking === 'drop' ? null : 'drop')}>
            {t('health.key.drop')}
          </Button>
        </div>
        {asking === 'reset' && (
          <div role="alert" className="mt-2 rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-3 py-2 text-[12px]">
            <p>{t('health.key.resetConfirm')}</p>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="mt-2"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const next = generatePhrase()
                  const r = await resetHealthKey(next)
                  setAsking(null)
                  if (r.ok) {
                    setPhrase(next)
                    setState(null)
                    refresh()
                  } else say(r.reason)
                })
              }
            >
              {t('health.key.resetYes')}
            </Button>
          </div>
        )}
        {asking === 'drop' && (
          <div role="alert" className="mt-2 rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-3 py-2 text-[12px]">
            <p>{t('health.key.dropConfirm')}</p>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="mt-2"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const ok = await dropHealthOnServer()
                  setAsking(null)
                  refresh()
                  if (!ok) say('failed')
                })
              }
            >
              {t('health.key.dropYes')}
            </Button>
          </div>
        )}
      </div>
    )
  }
}
