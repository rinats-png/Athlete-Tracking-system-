import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Upload } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { exerciseByKey } from '@/data/exercises'
import { parseWorkoutExport, type WorkoutImportReport } from '@/domain/workoutImport'
import { formatDate, formatNumber } from '@/lib/format'
import { pick } from '@/i18n/pick'
import { importFileTooBig } from '@/domain/fileLimits'

/**
 * Trainingslog aus Strong oder Hevy übernehmen (`domain/workoutImport.ts`).
 * Wie beim Läufe-Import: lesen, zeigen, was erkannt wurde, erst auf
 * Bestätigung übernehmen. Die Zuordnung der Übungen steht offen da, damit
 * niemand eine Historie bekommt, die nach Daten aussieht und keine ist.
 */
export function WorkoutImportPanel() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { importWorkouts } = useAppData()
  const [report, setReport] = useState<WorkoutImportReport | null>(null)
  const [error, setError] = useState(false)
  /** Wie viele neu sind. `null`: der Bestand hat sie nicht angenommen. */
  const [added, setAdded] = useState<number | null | undefined>()

  const read = (file: File) => {
    setAdded(undefined)
    if (importFileTooBig(file.size)) {
      setReport(null)
      setError(true)
      return
    }
    void file.text().then((text) => {
      const r = parseWorkoutExport(text)
      setError(!r || r.workouts.length === 0)
      setReport(r && r.workouts.length > 0 ? r : null)
    })
  }
  const day = (d: string) => formatDate(`${d}T12:00:00Z`, locale)

  return (
    <Panel data-testid="workout-import">
      <PanelHeader title={t('training.import.title')} note={t('training.import.why')} />
      <div className="px-4 py-3">
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill border border-line bg-glass px-4 py-2 text-[13px] hover:bg-glass-strong">
          <Upload size={16} aria-hidden />
          {t('training.import.choose')}
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            data-testid="workout-import-file"
            onChange={(e) => {
              if (e.target.files?.[0]) read(e.target.files[0])
              e.target.value = ''
            }}
          />
        </label>
        <p className="mt-2 text-[12px] text-ink-muted">{t('training.import.formats')}</p>
        {error && (
          <p className="mt-3 text-[13px] text-warning" role="alert" data-testid="workout-import-error">
            {t('training.import.unreadable')}
          </p>
        )}
      </div>

      {report && (
        <div className="border-t border-line px-4 py-3 text-[13px]" data-testid="workout-import-preview">
          <span className="label-tag">{t('runs.preview.title')}</span>
          <p className="mt-1.5" data-testid="workout-import-summary">
            {t('training.import.summary', {
              source: t(`training.import.source.${report.source}`),
              n: formatNumber(report.workouts.length, locale, 0),
              sets: formatNumber(report.setCount, locale, 0),
              from: day(report.firstDay!),
              to: day(report.lastDay!),
            })}
          </p>
          {report.fromPounds && <p className="mt-1 text-[12px] text-ink-muted">{t('training.import.pounds')}</p>}
          {report.matched.length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer text-[12px] text-ink-secondary" data-testid="workout-import-matched">
                {t('training.import.matched', { count: report.matched.length })}
              </summary>
              <ul className="mt-1 text-[12px] text-ink-secondary">
                {report.matched.map((m) => {
                  const def = exerciseByKey(m.key)
                  return <li key={m.name}>{`«${m.name}» → ${def ? pick(def.name, locale) : m.key}`}</li>
                })}
              </ul>
            </details>
          )}
          {report.unmatched.length > 0 && (
            <details className="mt-1">
              <summary className="cursor-pointer text-[12px] text-ink-secondary" data-testid="workout-import-unmatched">
                {t('training.import.unmatched', { count: report.unmatched.length })}
              </summary>
              <p className="mt-1 text-[12px] text-ink-muted">{report.unmatched.join(' · ')}</p>
            </details>
          )}
          {report.skippedNoReps > 0 && <p className="mt-1 text-[12px] text-ink-muted">{t('training.import.noReps', { count: report.skippedNoReps })}</p>}
          {report.skippedInvalid > 0 && <p className="mt-1 text-[12px] text-ink-muted">{t('training.import.invalid', { count: report.skippedInvalid })}</p>}
          {report.trimmed > 0 && <p className="mt-1 text-[12px] text-ink-muted">{t('training.import.trimmed', { count: report.trimmed })}</p>}
          <div className="mt-3 flex gap-2">
            <Button
              variant="primary"
              size="sm"
              data-testid="workout-import-apply"
              onClick={() => {
                setAdded(importWorkouts(report.workouts))
                setReport(null)
              }}
            >
              {t('runs.preview.apply')}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setReport(null)}>
              {t('actions.cancel')}
            </Button>
          </div>
        </div>
      )}
      {added !== undefined && (
        <p className="border-t border-line px-4 py-3 text-[13px]" role="status" data-testid="workout-import-added">
          {added == null ? t('runs.notTaken') : added > 0 ? t('training.import.added', { count: added }) : t('training.import.addedNone')}
        </p>
      )}
    </Panel>
  )
}
