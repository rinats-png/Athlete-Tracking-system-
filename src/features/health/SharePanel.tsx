import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Share2, ShieldOff } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { useAppData } from '@/lib/store/AppDataProvider'
import { hasConsent } from '@/domain/health'
import { sharePayload, staleShares } from '@/lib/health/share'
import { differs } from '@/lib/health/shareNotes'
import { keyState } from '@/lib/supabase/healthSync'
import { ensureEnvelope, myCoaches, ownShares, revokeShare, shareCategory, type CoachRow, type OwnShare } from '@/lib/supabase/healthShare'
import { dismissEnded, endedShares, goneShares, withdrawalsOf } from '@/lib/supabase/retractionQueue'
import { retractShares } from '@/lib/supabase/shareRetraction'
import { HEALTH_CATEGORIES, type HealthCategory } from '@/lib/store/schema'

/** Was nicht mehr läuft und wovon der Mensch noch nichts weiss. */
const noLonger = () => [...endedShares().map((e) => ({ ...e, unsure: false })), ...goneShares().map((e) => ({ ...e, unsure: true }))]

/**
 * Freigabe an einen Trainer, je Kategorie.
 *
 * DREI SÄTZE, DIE DIESER BILDSCHIRM SAGEN MUSS, weil sie sonst niemand
 * sagt — und weil eine Freigabe von Art.-9-Daten keine Kleinigkeit ist:
 *
 *   1. **Es ist eine Abschrift, kein Fenster.** Der Trainer sieht den Stand
 *      vom Tag der Freigabe. Neue Einträge sieht er erst nach dem
 *      Auffrischen — deshalb steht das Datum an jeder Freigabe und ein
 *      Hinweis, wo sich seitdem etwas geändert hat. Nur Gelöschtes geht von
 *      selbst auch dort weg.
 *   2. **Der Entzug löscht die Abschrift, nicht die Erinnerung.** Was der
 *      andere gelesen hat, holt keine App zurück. Das steht da, bevor man
 *      freigibt, nicht danach.
 *   3. **Nur was eingewilligt ist.** Eine Kategorie ohne Einwilligung lässt
 *      sich nicht freigeben. Eine Freigabe, die noch läuft, steht trotzdem
 *      da: was ein anderer lesen kann, lässt sich hier immer zurückziehen,
 *      auch das einer Person, die es auf diesem Gerät nicht mehr gibt.
 *
 * OHNE PHRASE KEINE FREIGABE: sie braucht den privaten Schlüssel dieses
 * Kontos, und der liegt in der Phrase eingewickelt. Der Entzug braucht sie
 * nicht. `revokeOnly`: der Bereich ist zu (Stufe, Alter), es bleibt der Entzug.
 *
 * Hat die App eine Freigabe von sich aus beendet, steht das hier, bis der Mensch
 * es gesehen hat: auch ohne Netz und auch, wenn der Bereich zu ist. Der Vermerk
 * liegt auf dem Gerät, der Name des Trainers nicht: solange er nicht geladen
 * ist, heisst es «ein Trainerkonto».
 */
export function SharePanel({ revokeOnly = false }: { revokeOnly?: boolean }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { activeAthleteId, athletes, health, store, syncTarget, mode } = useAppData()
  const [ready, setReady] = useState<'checking' | 'locked' | 'ready' | 'off'>('checking')
  /** `null`: noch unterwegs oder nicht zu holen. */
  const [linked, setLinked] = useState<CoachRow[] | null>(null)
  const [shares, setShares] = useState<OwnShare[]>([])
  const [busy, setBusy] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [ended, setEnded] = useState(noLonger)

  const athleteId = activeAthleteId
  const granted = revokeOnly ? [] : HEALTH_CATEGORIES.filter((c) => hasConsent(health, c))

  const load = async () => {
    const state = await keyState()
    if (state.state === 'unavailable' || state.state === 'not_signed_in') {
      setReady('off')
      return
    }
    // Das Schlüsselpaar wird hier angelegt, falls es noch keines gibt —
    // beim ersten Mal, wo es gebraucht wird, nicht auf Vorrat.
    const envelope = state.state === 'unlocked' && !revokeOnly ? await ensureEnvelope(state.key) : null
    const answer = await myCoaches()
    known.current = answer != null
    setLinked(answer)
    await refresh()
    setReady(envelope ? 'ready' : 'locked')
  }
  const refresh = async () => {
    setShares(await ownShares())
    setEnded(noLonger())
  }
  const known = useRef(false)
  useEffect(() => {
    void load()
    const back = () => {
      if (!known.current) void load()
    }
    window.addEventListener('online', back)
    return () => window.removeEventListener('online', back)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // Nach einem Widerruf oder einer Löschung geht die Freigabe von selbst; die Liste zeigt, was danach noch läuft.
  const withdrawals = useMemo(() => withdrawalsOf(store), [store])
  useEffect(() => {
    if (mode !== 'demo') void retractShares(syncTarget.read).then(refresh)
  }, [withdrawals, mode, syncTarget])

  const running = useMemo(() => shares.filter((s) => s.athleteId === athleteId), [shares, athleteId])
  /** Wo eine neue Abschrift etwas anderes enthielte. Ohne Vermerk zum Inhalt entscheidet die Zeit. */
  const stale = useMemo(
    () => new Set(running.filter((s) => differs(s.note, sharePayload(health, s.category, '').entries) ?? staleShares(health, [{ category: s.category, takenAt: s.updatedAt }]).length > 0)),
    [running, health],
  )

  const coaches = linked ?? []
  const elsewhere = shares.filter((s) => s.athleteId !== athleteId)
  const notes = ended.filter((e) => e.athleteId === athleteId)
  /** Zu zeigen ist höchstens, was die App beendet hat. */
  const notesOnly = ready === 'off' || (revokeOnly && shares.length === 0)
  if (notesOnly && notes.length === 0) return null

  const shareOf = (coachId: string, category: HealthCategory) =>
    running.find((s) => s.coachId === coachId && s.category === category)

  /** Freigegeben, aber nicht mehr verbunden: der Entzug bleibt möglich. */
  const unlisted: CoachRow[] = [...new Set(running.map((s) => s.coachId))].filter((id) => !coaches.some((c) => c.coachId === id)).map((coachId) => ({ coachId, displayName: '', hasEnvelope: false }))

  const give = async (coachId: string, category: HealthCategory) => {
    setBusy(`${coachId}:${category}`)
    setError(null)
    const outcome = await shareCategory(athleteId, category, health, coachId)
    if (!outcome.ok) setError(t(`health.share.error.${outcome.reason}`))
    // Währenddessen gelöscht und noch nicht daraus entfernt: gleich noch einmal.
    await retractShares(syncTarget.read)
    await refresh()
    setBusy('')
  }

  const take = async (share: OwnShare) => {
    setBusy(`${share.coachId}:${share.category}`)
    setError(null)
    if (!(await revokeShare(share.athleteId, share.category, share.coachId))) setError(t('health.share.error.failed'))
    else await refresh()
    setBusy('')
  }
  /** «Ohne Namen» nur, wenn die Antwort da ist und keiner darin steht. */
  const coachName = (id: string) => {
    const coach = coaches.find((c) => c.coachId === id)
    return coach ? coach.displayName || t('health.share.unnamedCoach') : t('health.share.someCoach')
  }

  return (
    <Panel data-testid="health-share">
      <PanelHeader title={t('health.share.title')} subtitle={t('health.share.subtitle')} />
      <div className="px-4 py-3 text-[13px] leading-relaxed">
        {!notesOnly && <p className="max-w-[62ch] text-ink-secondary">{t('health.share.intro')}</p>}

        {notes.map((e) => (
          <div key={`${e.coachId}:${e.category}`} role="status" className="mt-3 border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px]" data-testid={`share-ended-${e.category}`}>
            <p className="max-w-[62ch]">
              {t(e.unsure ? 'health.share.endedUnsure' : e.why === 'entry' ? 'health.share.endedEntry' : 'health.share.ended', { category: t(`health.categories.${e.category}`), coach: coachName(e.coachId) })}
              {!revokeOnly && ` ${t('health.share.endedAgain')}`}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={() => {
                dismissEnded(e.athleteId, e.category, e.coachId)
                setEnded(noLonger())
              }}
            >
              {t('health.share.endedSeen')}
            </Button>
          </div>
        ))}

        {ready === 'checking' && !notesOnly && <p className="mt-3 text-ink-muted">{t('health.share.checking')}</p>}

        {ready === 'locked' && !revokeOnly && <p className="mt-3 text-ink-secondary" data-testid="share-locked">{t('health.share.locked')}</p>}

        {ready === 'ready' && linked?.length === 0 && (
          <p className="mt-3 text-ink-secondary" data-testid="share-no-coach">{t('health.share.noCoach')}</p>
        )}

        {ready === 'ready' && granted.length === 0 && coaches.length > 0 && (
          <p className="mt-3 text-ink-secondary">{t('health.share.noConsent')}</p>
        )}

        {ready !== 'checking' &&
          !notesOnly &&
          [...coaches, ...unlisted].map((coach) => {
            const rows = HEALTH_CATEGORIES.filter((c) => shareOf(coach.coachId, c) || (ready === 'ready' && coach.hasEnvelope && granted.includes(c)))
            if (ready === 'locked' && rows.length === 0) return null
            return (
            <div key={coach.coachId} className="mt-4 border-t border-line pt-3 first:border-t-0" data-testid={`share-coach-${coach.coachId}`}>
              <p className="label-tag first-letter:uppercase">{coachName(coach.coachId)}</p>

              {!coach.hasEnvelope && rows.length === 0 ? (
                <p className="mt-1 text-[12px] text-ink-muted">{t('health.share.coachHasNoKey')}</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {rows.map((category) => {
                    const share = shareOf(coach.coachId, category)
                    const key = `${coach.coachId}:${category}`
                    const mayGive = ready === 'ready' && coach.hasEnvelope && granted.includes(category)
                    return (
                      <li key={category} className="flex flex-wrap items-center gap-x-3 gap-y-1" data-testid={`share-row-${category}`}>
                        <span className="min-w-[12rem]">{t(`health.categories.${category}`)}</span>
                        {share ? (
                          <>
                            <span className="text-[12px] text-ink-muted">{t('health.share.since', { date: formatDate(share.note?.at ?? share.updatedAt, locale) })}</span>
                            {mayGive && stale.has(share) && (
                              <span className="text-[12px] text-warning" data-testid={`share-stale-${category}`}>
                                {t('health.share.stale')}
                              </span>
                            )}
                            {mayGive && (
                              <Button type="button" variant="outline" size="sm" disabled={busy === key} onClick={() => void give(coach.coachId, category)}>
                                {t('health.share.refresh')}
                              </Button>
                            )}
                            <Revoke disabled={busy === key} onRevoke={() => take(share)} />
                          </>
                        ) : (
                          <Button type="button" variant="primary" size="sm" disabled={busy === key} onClick={() => void give(coach.coachId, category)}>
                            <Share2 size={14} aria-hidden />
                            {t('health.share.give')}
                          </Button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
            )
          })}

        {!notesOnly && elsewhere.length > 0 && (
          <div className="mt-4 border-t border-line pt-3" data-testid="share-elsewhere">
            <p className="label-tag">{t('health.share.elsewhere')}</p>
            <ul className="mt-2 space-y-2">
              {elsewhere.map((share) => (
                <li key={`${share.athleteId}:${share.coachId}:${share.category}`} className="flex flex-wrap items-center gap-x-3 gap-y-1" data-testid={`share-row-${share.category}`}>
                  <span className="min-w-[12rem]">{t(`health.categories.${share.category}`)}</span>
                  <span className="text-[12px] text-ink-muted">
                    {[athletes.find((a) => a.id === share.athleteId)?.name || t('health.share.unknownPerson'), coachName(share.coachId), t('health.share.since', { date: formatDate(share.note?.at ?? share.updatedAt, locale) })].join(' · ')}
                  </span>
                  <Revoke disabled={busy === `${share.coachId}:${share.category}`} onRevoke={() => take(share)} />
                </li>
              ))}
            </ul>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-3 text-[12px] text-warning">
            {error}
          </p>
        )}

        {!notesOnly && (
          <p role="note" className="mt-3 border-l-2 border-line-strong px-3 py-2 text-[12px] leading-relaxed text-ink-secondary" data-testid="share-nature">
            {t('health.share.nature')}
          </p>
        )}
      </div>
    </Panel>
  )
}

/** Zurückziehen, mit der Rückfrage davor. */
function Revoke({ disabled, onRevoke }: { disabled: boolean; onRevoke: () => Promise<void> }) {
  const { t } = useTranslation()
  const [asking, setAsking] = useState(false)
  return (
    <>
      <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={() => setAsking(true)}>
        <ShieldOff size={14} aria-hidden />
        {t('health.share.revoke')}
      </Button>
      {asking && (
        <div role="alert" className="w-full border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px] leading-relaxed">
          <p className="max-w-[62ch]">{t('health.share.revokeWarning')}</p>
          <Button type="button" variant="primary" size="sm" className="mt-2" onClick={() => void onRevoke().then(() => setAsking(false))}>
            {t('health.share.revokeYes')}
          </Button>
          <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => setAsking(false)}>
            {t('actions.cancel')}
          </Button>
        </div>
      )}
    </>
  )
}
