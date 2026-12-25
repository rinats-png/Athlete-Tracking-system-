import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { trainerDeleted, type DeletedItem, type Piece } from '@/domain/trainerDeleted'
import { areaLabel, describeRecord, differences } from '@/features/shared/describeRecord'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { readSensitiveConsent } from '@/lib/sensitiveConsent'
import { useAppData } from '@/lib/store/AppDataProvider'
import { syncOnce } from '@/lib/supabase/sync'
import { decideTrainerDeleted, readTrainerDeleted, type TrainerDeleted } from '@/lib/supabase/trainerDeleted'
import { useAthleteNames } from './useAthleteNames'

const KEEP_DAYS = 90
const AT_ONCE = 20

/**
 * Was Trainer gelöscht haben, für den Inhaber: zurückholen oder endgültig löschen, einzeln oder je Person. Zurückgeholt wird am
 * Server; danach gleicht dieses Gerät ab. Steht nichts da, ist hier auch nichts zu sehen.
 */
export function TeamDeleted() {
  const { t } = useTranslation()
  const { store, syncTarget } = useAppData()
  const nameOf = useAthleteNames()
  const [found, setFound] = useState<TrainerDeleted | null | 'failed'>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  /** Wozu gerade nachgefragt wird: ein Eintrag oder, ohne Schlüssel, alles zu einer Person. */
  const [asking, setAsking] = useState<string | null>(null)

  const load = useCallback(() => readTrainerDeleted().catch(() => 'failed' as const).then(setFound), [])
  useEffect(() => void load(), [load])
  const people = useMemo(
    () => (found && found !== 'failed' ? [...trainerDeleted(found.rows, found.parts, store.athletes, readSensitiveConsent().state === 'granted')] : []),
    [found, store.athletes],
  )

  const decide = async (action: 'restore' | 'finalize', athleteId: string, item: DeletedItem | null) => {
    setBusy(true)
    setNote(null)
    const answer = await decideTrainerDeleted(action, athleteId, item && { rows: item.row ? [item.row] : [], parts: item.part ? [item.part] : [] }).catch(() => 'failed' as const)
    if (action === 'restore' && answer === 'ok') await syncOnce(syncTarget).catch(() => null)
    await load()
    setAsking(null)
    setNote({ ok: answer === 'ok', text: t(`team.deleted.${answer === 'ok' ? (action === 'restore' ? 'restored' : 'finalized') : answer}`) })
    setBusy(false)
  }

  if (found !== 'failed' && people.length === 0 && !note) return null
  return (
    <div className="space-y-3 border-t border-line pt-4" data-testid="team-deleted">
      <p className="label-tag">{t('team.deleted.title')}</p>
      <p className="text-ink-secondary">{t('team.deleted.hint', { count: KEEP_DAYS })}</p>
      <p role="status" className={note ? (note.ok ? 'text-good' : 'text-warning') : 'sr-only'}>{note?.text}</p>
      {found === 'failed' && (
        <div className="space-y-2">
          <p className="text-warning">{t('team.deleted.unread')}</p>
          <Button size="sm" variant="outline" onClick={() => void load()}>{t('team.deleted.retry')}</Button>
        </div>
      )}
      {people.map(([athleteId, items]) => (
        <section key={athleteId} className="space-y-2 border border-line p-3" aria-label={nameOf(athleteId)}>
          <p className="font-medium">{nameOf(athleteId)}</p>
          <ul className="divide-y divide-line">
            {items.slice(0, AT_ONCE).map((item) => (
              <li key={item.key} className="space-y-2 py-2" data-testid="team-deleted-item">
                <Content item={item} />
                <Decide label={titleless(t, item)} busy={busy} blocked={item.waits} asking={asking === `${athleteId}|${item.key}`} onAsk={(on) => setAsking(on ? `${athleteId}|${item.key}` : null)} onDecide={(action) => void decide(action, athleteId, item)} />
              </li>
            ))}
          </ul>
          {items.length > AT_ONCE && <p className="text-[12px] text-ink-muted">{t('team.deleted.more', { count: items.length - AT_ONCE })}</p>}
          {items.length > 1 && (
            <div className="border-t border-line pt-3">
              <Decide all label={nameOf(athleteId)} busy={busy} blocked={false} asking={asking === `${athleteId}|`} onAsk={(on) => setAsking(on ? `${athleteId}|` : null)} onDecide={(action) => void decide(action, athleteId, null)} />
            </div>
          )}
        </section>
      ))}
      {found && found !== 'failed' && found.more && <p className="text-[12px] text-ink-muted">{t('team.deleted.pages')}</p>}
    </div>
  )
}

const titleless = (t: (key: string) => string, item: DeletedItem) => item.pieces.map((p) => areaLabel(p.area, t as never))[0] ?? t('team.deleted.entry')

function Decide({ all = false, label, busy, blocked, asking, onAsk, onDecide }: { all?: boolean; label: string; busy: boolean; blocked: boolean; asking: boolean; onAsk: (on: boolean) => void; onDecide: (action: 'restore' | 'finalize') => void }) {
  const { t } = useTranslation()
  if (asking)
    return (
      <div className="space-y-2 border border-critical p-3" role="alertdialog" aria-label={`${t('team.deleted.finalize')}: ${label}`}>
        <p>{t(all ? 'team.deleted.askAll' : 'team.deleted.ask')}</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => onDecide('finalize')}>{t('coach.deleteConfirm')}</Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => onAsk(false)}>{t('actions.cancel')}</Button>
        </div>
      </div>
    )
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" disabled={busy || blocked} onClick={() => onDecide('restore')}>{t(all ? 'team.deleted.restoreAll' : 'team.deleted.restore')}</Button>
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => onAsk(true)}>{t(all ? 'team.deleted.finalizeAll' : 'team.deleted.finalize')}</Button>
    </div>
  )
}

function Content({ item }: { item: DeletedItem }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const until = new Date(Date.parse(item.at) + KEEP_DAYS * 86_400_000).toISOString()
  /** Was in der Datenbank steht, kommt von beliebigen Fassungen: Lässt es sich nicht beschreiben, bleibt der Bereich. */
  const describe = (p: Piece): { title: string; lines: { key: string; label: string; value: string }[] } => {
    try {
      const { title, lines } = describeRecord(p.area, p.after, t, locale)
      if (!p.before) return { title, lines: lines.filter((l) => l.value !== '—') }
      return { title, lines: differences(p.area, p.before, p.after, t, locale).rows.map((r) => ({ key: r.key, label: r.label, value: r.theirs })) }
    } catch {
      return { title: areaLabel(p.area, t), lines: [] }
    }
  }
  return (
    <div className="space-y-1">
      {item.pieces.map((p, i) => {
        const { title, lines } = describe(p)
        return (
          <div key={i}>
            <p>
              <span className="text-ink-muted">{areaLabel(p.area, t)}</span>
              {title && title !== areaLabel(p.area, t) && <span className="ml-2">{title}</span>}
            </p>
            {lines.length > 0 && (
              <dl className="grid grid-cols-[30%_1fr] gap-x-2 text-[13px]">
                {lines.map((l) => (
                  <div key={l.key} className="contents">
                    <dt className="break-words text-ink-secondary">{l.label}</dt>
                    <dd className="break-words">{l.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        )
      })}
      {item.pieces.length === 0 && <p>{t('team.deleted.entry')}</p>}
      {item.hidden && <p className="text-ink-secondary">{t('team.deleted.hidden')}</p>}
      {item.waits && <p className="text-ink-secondary">{t('team.deleted.waits')}</p>}
      <p className="text-[12px] text-ink-muted">{t('team.deleted.dates', { from: formatDate(item.at, locale), until: formatDate(until, locale) })}</p>
    </div>
  )
}
