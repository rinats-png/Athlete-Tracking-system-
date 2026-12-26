import { resultDay } from '@/domain/diary'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { downloadFile } from '@/lib/export/csv'
import { isVersionCopy } from '@/lib/health/bothVersions'
import { dayOf, healthRecords } from '@/lib/health/sync'
import { exportData } from '@/lib/store/localStore'
import { dropUnsent, onUnsentChange, readUnsent, unsentData, type UnsentCopy } from '@/lib/store/unsent'

/**
 * Einträge, die nur auf diesem Gerät standen, als der Bestand wechselte, ein anderes
 * Gerät den Athleten löschte oder sie im Konto fehlten: als Datei speichern oder verwerfen.
 */
export function UnsentCopies() {
  const { t } = useTranslation()
  const locale = useLocale()
  const [copies, setCopies] = useState(() => readUnsent())
  const [asking, setAsking] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => onUnsentChange(() => setCopies(readUnsent())), [])
  // Der Tag steht nur im Inhalt der Sicherung: mit einem Widerruf geht er mit.
  const [days, setDays] = useState<Record<string, string[]>>({})
  useEffect(() => {
    let gone = false
    void Promise.all(copies.filter(isVersionCopy).map(async (c) => [c.at, [...new Set((await unsentData(c.at))?.athletes.flatMap(healthRecords).map((r) => dayOf(r.data)).filter(Boolean) ?? [])].sort()] as const)).then((found) => {
      if (!gone) setDays(Object.fromEntries(found))
    })
    return () => {
      gone = true
    }
  }, [copies])

  const save = async (c: UnsentCopy) => {
    const data = await unsentData(c.at)
    setFailed(data == null)
    if (data) downloadFile(`kydon-ungesendet-${resultDay(c.at)}.json`, exportData(data, undefined, c.owner), 'application/json')
  }

  return copies.map((c) => (
    <div key={c.at} className="space-y-2 rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-3 py-2" data-testid="sync-unsent" data-count={c.count}>
      <p className="text-ink-secondary">
        {c.deleted
          ? t('sync.unsentDeleted', { count: c.count, date: formatDate(c.at, locale), name: c.deleted.name || t('coach.unnamed') })
          : isVersionCopy(c)
            ? t('sync.unsentHealth', { date: formatDate(c.at, locale), days: (days[c.at] ?? []).map((day) => formatDate(day, locale)).join(', ') || '–' })
            : t(c.kind === 'store' ? 'sync.unsentStore' : c.kind === 'entered' ? 'sync.unsentEntered' : c.kind === 'gone' ? 'sync.unsentGone' : c.print ? 'sync.unsentMissing' : c.owner ? 'sync.unsent' : 'sync.unsentUnknown', { count: c.count, date: formatDate(c.at, locale) })}
      </p>
      {!c.deleted && c.who && (
        <p className="font-medium" data-testid="sync-unsent-who">
          {c.who.more > 0 ? t('sync.unsentForMore', { names: c.who.names.join(', '), count: c.who.more }) : t('sync.unsentFor', { names: c.who.names.join(', ') })}
        </p>
      )}
      {asking === c.at && <p className="font-medium">{t('sync.unsentAsk')}</p>}
      {failed && <p role="alert" className="text-critical">{t('sync.unsentFailed')}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" data-testid="sync-unsent-save" onClick={() => void save(c)}>
          {t('sync.unsentSave')}
        </Button>
        {asking === c.at ? (
          <>
            <Button type="button" size="sm" variant="ghost" data-testid="sync-unsent-drop" onClick={() => void dropUnsent(c.at)}>
              {t('sync.unsentDropNow')}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setAsking(null)}>
              {t('actions.cancel')}
            </Button>
          </>
        ) : (
          <Button type="button" size="sm" variant="ghost" data-testid="sync-unsent-ask" onClick={() => setAsking(c.at)}>
            {t('sync.unsentDrop')}
          </Button>
        )}
      </div>
    </div>
  ))
}
