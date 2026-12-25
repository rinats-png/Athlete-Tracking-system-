import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/features/shared/useLocale'
import { downloadFile } from '@/lib/export/csv'
import { formatDate } from '@/lib/format'
import { readBackup } from '@/lib/store/backup'
import { exportQuarantine } from '@/lib/store/quarantine'
import { useAppData } from '@/lib/store/AppDataProvider'
import { localDay } from '@/domain/diary'
import { areaName, LISTED, RepairedNotice, useRepaired } from './RepairedNotice'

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
  const { loadReport: report, foreign } = useAppData()
  // Was am Bestand eines anderen Kontos nicht zu lesen war, geht nur dieses an.
  const loadReport = foreign === 'store' ? { ...report, rejected: [] } : report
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

  const [confirmed, setConfirmed] = useState(false)
  const hasRepaired = useRepaired(loadReport.repaired).any && !confirmed

  if (!loadReport.migratedFrom && !loadReport.fromNewerVersion && !hasRejects && !hasRepaired) return null

  const critical = loadReport.fromNewerVersion || hasRejects || hasRepaired

  return (
    <div
      role="status"
      data-testid="data-load-notice"
      className={
        'mb-4 rounded-[14px] px-3.5 py-3 text-[13px] text-ink-secondary ' +
        (critical ? 'border-critical bg-critical/10' : 'border-accent bg-accent/10 print:hidden')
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
      {hasRepaired && <RepairedNotice entries={loadReport.repaired} onConfirm={() => setConfirmed(true)} />}
      {hasRejects && (
        <div data-testid="rejected-notice">
          {trimmed > 0 && <p>{t('storage.trimmed', { count: trimmed })}</p>}
          {missing.length > 0 && <p>{t('storage.rejected', { count: missing.length })}</p>}
          <ul className="mt-1 list-disc pl-4">
            {missing.slice(0, LISTED).map((entry, i) => (
              // Die Meldung der Datenprüfung ist englisch und technisch; sie steht in der Quarantänedatei.
              <li key={`${entry.kind}-${entry.id}-${i}`} className="break-all">
                {areaName(entry.kind, t)} · {entry.id}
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
