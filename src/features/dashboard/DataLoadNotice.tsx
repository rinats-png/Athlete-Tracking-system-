import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/features/shared/useLocale'
import { downloadFile } from '@/lib/export/csv'
import { formatDate } from '@/lib/format'
import { readBackup } from '@/lib/store/backup'
import { confirmRepaired, exportQuarantine } from '@/lib/store/quarantine'
import { useAppData } from '@/lib/store/AppDataProvider'
import { localDay } from '@/domain/diary'

/** So viele abgewiesene Einträge werden einzeln genannt, der Rest gezählt. */
const LISTED = 5

/**
 * Meldung über den Zustand des geladenen Bestands.
 *
 * Eine Migration oder ein abgewiesener Datensatz darf nicht unsichtbar
 * bleiben: wer nicht erfährt, dass ein Eintrag nicht gelesen werden konnte,
 * merkt den Verlust erst Monate später beim Vergleich. Die Meldung nennt
 * deshalb Zahl und Bereich der betroffenen Datensätze statt einer Floskel —
 * und sagt, was mit ihnen geschehen ist (aufbewahrt, nicht gelöscht) und ob
 * eine Sicherung auf dem Gerät liegt.
 */
export function DataLoadNotice() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { loadReport, testDays, athletes } = useAppData()
  const [confirmed, setConfirmed] = useState(false)
  const [backupAt, setBackupAt] = useState<string | null | undefined>(undefined)

  const hasRejects = loadReport.rejected.length > 0
  // Gekürzte Testtage sind noch da: sie zählen nicht als «fehlt».
  const trimmed = loadReport.rejected.filter((e) => e.reason === 'participants_trimmed').length
  const missing = loadReport.rejected.filter((e) => e.reason !== 'participants_trimmed')

  useEffect(() => {
    if (!hasRejects) return
    let gone = false
    void readBackup().then((record) => {
      if (!gone) setBackupAt(record?.savedAt ?? null)
    })
    return () => {
      gone = true
    }
  }, [hasRejects])

  /*
   * Ohne ihre unmögliche Temperatur übernommene Einträge. Ist die Angabe
   * nachgetragen oder der Eintrag gelöscht, hat sich die Meldung erledigt.
   */
  const repaired = confirmed ? [] : loadReport.repaired
  const idOf = (id: string) => id.slice(id.lastIndexOf('/') + 1)
  const days = repaired.flatMap((e) => {
    const day = e.kind === 'testDays' ? testDays.find((d) => d.id === idOf(e.id)) : undefined
    const value = (e.raw as { conditions?: { temperatureC?: unknown } } | null)?.conditions?.temperatureC
    return day && day.conditions.temperatureC == null ? [{ day, value: String(value) }] : []
  })
  const results = repaired.flatMap((e) => {
    const owner = e.kind === 'results' ? athletes.find((a) => a.id === e.id.slice(0, e.id.lastIndexOf('/'))) : undefined
    const value = (e.raw as { context?: { temperatureC?: unknown } } | null)?.context?.temperatureC
    return owner?.results.some((r) => r.id === idOf(e.id) && r.context.temperatureC == null) ? [String(value)] : []
  })
  const hasRepaired = days.length > 0 || results.length > 0

  if (!loadReport.migratedFrom && !loadReport.fromNewerVersion && !hasRejects && !hasRepaired) return null

  const critical = loadReport.fromNewerVersion || hasRejects || hasRepaired
  // Der Bereich ist das erste Glied der Art: «health.labs» gehört zu «health».
  const area = (kind: string) => {
    const head = kind.split('.')[0]
    return t(`storage.kind.${head}`, { defaultValue: t('storage.kind.other') })
  }

  return (
    <div
      role="status"
      data-testid="data-load-notice"
      className={
        'mb-4 border-l-2 px-3 py-2 text-[13px] text-ink-secondary ' +
        (critical ? 'border-critical bg-critical/10' : 'border-accent bg-accent/10')
      }
    >
      {loadReport.migratedFrom != null && (
        <p>{t('storage.migrated', { from: loadReport.migratedFrom })}</p>
      )}
      {loadReport.fromNewerVersion && (
        <div data-testid="newer-version-notice">
          <p className="font-medium text-ink">{t('storage.newerTitle')}</p>
          <p className="mt-1">{t('storage.newerVersion')}</p>
          <Button className="mt-2" variant="primary" size="sm" onClick={() => window.location.reload()}>
            {t('storage.reload')}
          </Button>
        </div>
      )}
      {hasRepaired && (
        <div data-testid="repaired-notice">
          {days.map(({ day, value }) => (
            <p key={day.id} className="break-words">
              {t('storage.repairedDay', { name: day.title || formatDate(day.plannedOn, locale), value })}
            </p>
          ))}
          {results.length > 0 && <p>{t('storage.repairedResults', { count: results.length, value: [...new Set(results)].join(' / ') })}</p>}
          <Button
            className="mt-2"
            variant="ghost"
            size="sm"
            onClick={() => {
              confirmRepaired()
              setConfirmed(true)
            }}
          >
            {t('whatsNew.close')}
          </Button>
        </div>
      )}
      {hasRejects && (
        <div data-testid="rejected-notice">
          {trimmed > 0 && <p>{t('storage.trimmed', { count: trimmed })}</p>}
          {missing.length > 0 && <p>{t('storage.rejected', { count: missing.length })}</p>}
          <ul className="mt-1 list-disc pl-4">
            {missing.slice(0, LISTED).map((entry, i) => (
              // Die Meldung der Datenprüfung ist englisch und technisch; sie steht in der Quarantänedatei.
              <li key={`${entry.kind}-${entry.id}-${i}`} className="break-all">
                {area(entry.kind)} · {entry.id}
              </li>
            ))}
          </ul>
          {missing.length > LISTED && (
            <p className="mt-1">{t('storage.more', { count: missing.length - LISTED })}</p>
          )}
          {missing.length > 0 && <p className="mt-2">{t('storage.kept')}</p>}
          <p className="mt-1">{t('storage.quarantined')}</p>
          {loadReport.rejected.some((e) => e.kind.includes('activities')) && (
            <p className="mt-1" data-testid="reimport-runs">{t('storage.reimportRuns')}</p>
          )}
          {backupAt !== undefined && (
            <p className="mt-1" data-testid="backup-state">
              {backupAt ? t('storage.backup', { date: formatDate(backupAt, locale) }) : t('storage.noBackup')}
            </p>
          )}
          <Button
            className="mt-2"
            variant="ghost"
            size="sm"
            onClick={() =>
              downloadFile(`kydon-quarantaene-${localDay()}.json`, exportQuarantine(), 'application/json')
            }
          >
            {t('storage.saveQuarantine')}
          </Button>
        </div>
      )}
    </div>
  )
}
