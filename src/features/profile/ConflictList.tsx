import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useLocale } from '@/features/shared/useLocale'
import { areaLabel, describeRecord, differences } from '@/features/shared/describeRecord'
import { canKeepBoth, conflictKey, type Choice, type Conflict } from '@/domain/syncMerge'
import { mineOf } from '@/lib/supabase/sync'

/**
 * Zwei Fassungen desselben Eintrags nebeneinander. Überschrieben ist nichts:
 * hier steht noch die eigene, im Konto die andere. Gewählt wird je Eintrag.
 */
export function ConflictList({ conflicts, busy, onChoose }: { conflicts: Conflict[]; busy: boolean; onChoose: (c: Conflict, choice: Choice) => void }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { store } = useAppData()
  const several = store.athletes.length > 1

  return (
    <ul className="space-y-3" data-testid="conflict-list">
      {conflicts.map((c) => {
        const mine = mineOf(store, c)
        const { title } = describeRecord(c.area, (mine ?? c.theirs)!, t, locale)
        const older = c.held !== undefined && c.area !== 'person'
        // Hier nie dagewesen: Dann ist der Inhalt zu zeigen und zu fragen, ob er zu dieser Person gehört.
        const unknown = older && !mine && c.theirs != null && !store.athletes.find((a) => a.id === c.athleteId)?.deletions.some((m) => m.gone && m.area === c.area && m.id === c.id)
        const deleted = !unknown && (!mine || c.mineGone || !c.theirs)
        const { rows, more } = deleted ? { rows: [], more: false } : differences(c.area, mine, c.theirs, t, locale)
        const name = several && c.area !== 'person' ? store.athletes.find((a) => a.id === c.athleteId)?.name : null
        return (
          <li key={conflictKey(c)} className="rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-3 py-3" data-testid="conflict" data-area={c.area}>
            <p className="label-tag">{[areaLabel(c.area, t), name].filter(Boolean).join(' · ')}</p>
            <p className="font-medium">{title}</p>
            {older && !deleted && <p className="mt-1 text-ink-secondary" data-testid="conflict-older">{t(unknown ? 'syncAttention.olderUnknown' : 'syncAttention.olderBody')}</p>}
            {c.partly && <p className="mt-1 text-ink-secondary" data-testid="conflict-partly">{t('syncAttention.olderPartly')}</p>}
            {deleted ? (
              <p className="mt-1">{t(older ? 'syncAttention.olderGone' : c.mineGone || !mine ? 'sync.deletedHere' : 'sync.deletedThere')}</p>
            ) : (
              <table className="mt-2 w-full table-fixed text-left text-[13px]">
                <thead>
                  <tr className="text-ink-muted">
                    <th scope="col" className="w-[30%] py-1 pr-2 font-normal"><span className="sr-only">{t('sync.detail')}</span></th>
                    <th scope="col" className="py-1 pr-2 font-medium">{t('sync.mine')}</th>
                    <th scope="col" className="py-1 font-medium">{t(older ? 'syncAttention.older' : 'sync.theirs')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key} className="border-t border-line align-top">
                      <th scope="row" className="py-1.5 pr-2 font-normal break-words text-ink-secondary">{r.label}</th>
                      <td className="py-1.5 pr-2 break-words">{r.mine}</td>
                      <td className="py-1.5 break-words">{r.theirs}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {more && <p className="mt-1 text-ink-secondary">{t('sync.otherDiffer')}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" disabled={busy} data-testid="conflict-keep-local" onClick={() => onChoose(c, 'mine')}>
                {t(older ? 'syncAttention.drop' : 'sync.keepMine')}
              </Button>
              <Button type="button" size="sm" variant="outline" disabled={busy} data-testid="conflict-keep-server" onClick={() => onChoose(c, 'theirs')}>
                {t(older ? 'syncAttention.take' : 'sync.keepTheirs')}
              </Button>
              {canKeepBoth(c, mine) && (
                <Button type="button" size="sm" variant="outline" disabled={busy} data-testid="conflict-keep-both" onClick={() => onChoose(c, 'both')}>
                  {t('sync.keepBoth')}
                </Button>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
