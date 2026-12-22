import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Upload, Video } from 'lucide-react'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { AREA_IMAGES } from '@/data/visuals'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { deviceTimeZone, isImplausible, parseActivityExport, possibleDuplicates, replacedActivities, type ActivitySport, type DecimalMark, type ImportReport } from '@/domain/activityImport'
import { ACTIVITY_FILE_MAX_BYTES, parseActivityFile, reportFromFiles, type ActivityFileError } from '@/domain/activityFiles'
import { formatDate, formatNumber } from '@/lib/format'
import { AnalysisTabs } from './AnalysisTabs'
import { RunsDashboard } from './RunsDashboard'

const SPORTS: ActivitySport[] = ['run', 'trail', 'bike', 'strength', 'hike', 'swim', 'other']

/**
 * Läufe (docs/laeufe.md): Stufe 1 — Import. Die Datei wird eingelesen, es wird
 * gezeigt, was erkannt wurde (Quelle, Zeitraum, Einheiten je Sportart, welche
 * Spalte wofür), und erst auf «Übernehmen» landet etwas im Bestand. Alles
 * bleibt auf dem Gerät.
 */
/** Je Athlet neu aufgebaut: Vorschau und Löschbestätigung gehen nie zum nächsten mit. */
export function RunsScreen() {
  const { activeAthleteId } = useAppData()
  return <Runs key={activeAthleteId} />
}

function Runs() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { activities, importActivities, clearActivities } = useAppData()
  const [report, setReport] = useState<ImportReport | null>(null)
  const [error, setError] = useState(false)
  const [failed, setFailed] = useState<{ name: string; error: ActivityFileError }[]>([])
  const [added, setAdded] = useState<number | null>(null)
  /** Text der CSV, solange nach dem Dezimalzeichen gefragt wird. */
  const [csvText, setCsvText] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)

  const show = (r: ImportReport | null) => {
    setAdded(null)
    if (!r || r.activities.length === 0) {
      setReport(null)
      setError(true)
      return
    }
    setError(false)
    setReport(r)
  }

  /** Eine CSV-Liste wie bisher, oder eine bis viele Uhrdateien (FIT, GPX, TCX). */
  const read = (list: FileList) => {
    const files = [...list]
    const csv = files.find((f) => /\.csv$/i.test(f.name) || f.type === 'text/csv')
    if (csv) {
      setFailed([])
      void csv.text().then((text) => {
        const parsed = parseActivityExport(text, deviceTimeZone())
        setCsvText(parsed?.ambiguousNumber ? text : null)
        show(parsed)
      })
      return
    }
    const tz = deviceTimeZone()
    void Promise.all(
      files.slice(0, 500).map(async (f) =>
        f.size > ACTIVITY_FILE_MAX_BYTES
          ? { name: f.name, result: { ok: false as const, error: 'too_large' as const } }
          : { name: f.name, result: parseActivityFile(f.name, new Uint8Array(await f.arrayBuffer()), tz) },
      ),
    ).then((results) => {
      const { report: r, failed: bad } = reportFromFiles(results, tz)
      setFailed(bad)
      show(r)
    })
  }

  const stored = useMemo(() => {
    if (activities.length === 0) return null
    const counts = Object.fromEntries(SPORTS.map((s) => [s, 0])) as Record<ActivitySport, number>
    for (const a of activities) counts[a.sport]++
    return { counts, first: activities[0].day, last: activities[activities.length - 1].day, withoutHr: activities.filter((a) => a.avgHr == null).length }
  }, [activities])

  const sportLine = (counts: Record<ActivitySport, number>) =>
    SPORTS.filter((s) => counts[s] > 0)
      .map((s) => `${formatNumber(counts[s], locale, 0)} ${t(`runs.sport.${s}`)}`)
      .join(' · ')
  const choose = (mark: DecimalMark) => csvText != null && show(parseActivityExport(csvText, deviceTimeZone(), mark))
  const replaced = useMemo(() => (report ? replacedActivities(activities, report.activities).length : 0), [report, activities])
  const doubles = useMemo(() => (report ? possibleDuplicates(activities, report.activities).length : 0), [report, activities])
  const suspicious = useMemo(() => activities.filter(isImplausible).length, [activities])
  const day = (d: string) => formatDate(`${d}T12:00:00Z`, locale)

  return (
    <>
      <ScreenHeader eyebrow={t('runs.eyebrow')} title={t('runs.title')} intro={t('runs.intro')} image={AREA_IMAGES.runs} />
      <AnalysisTabs active="runs" />

      <RunsDashboard activities={activities} />

      {/* Laufform aus einem Video (docs/laufanalyse-app.md) */}
      <RowGroup testId="runs-gait-link" className="mb-4">
        <Row to="/training/laufanalyse" title={t('gait.entry.title')} sub={t('gait.entry.sub')} lead={<RowThumb><Video aria-hidden /></RowThumb>} />
      </RowGroup>

      <Panel className="mb-4" data-testid="runs-import">
        <PanelHeader title={t('runs.import.title')} subtitle={t('runs.import.why')} />
        <div className="px-4 py-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-pill border border-line bg-glass px-4 py-2 text-[13px] hover:bg-glass-strong">
            <Upload size={16} aria-hidden />
            {t('runs.import.choose')}
            <input
              type="file"
              multiple
              accept=".csv,text/csv,.fit,.gpx,.tcx,application/gpx+xml,application/vnd.garmin.tcx+xml"
              className="sr-only"
              data-testid="runs-file"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) read(e.target.files)
                e.target.value = ''
              }}
            />
          </label>
          <p className="mt-2 text-[11px] text-ink-muted">{t('runs.import.formats')}</p>
          {error && <p className="mt-3 text-[13px] text-warning" role="alert" data-testid="runs-error">{t('runs.import.unreadable')}</p>}
          {failed.length > 0 && (
            <ul className="mt-3 text-[12px] text-warning" data-testid="runs-failed">
              {failed.slice(0, 8).map((f) => (
                <li key={f.name}>{t('runs.import.fileFailed', { name: f.name, reason: t(`runs.fileError.${f.error}`) })}</li>
              ))}
              {failed.length > 8 && <li>{t('runs.import.moreFailed', { count: failed.length - 8 })}</li>}
            </ul>
          )}
        </div>

        {report && (
          <div className="border-t border-line px-4 py-3 text-[13px]" data-testid="runs-preview">
            <span className="label-tag">{t('runs.preview.title')}</span>
            <p className="mt-1.5" data-testid="runs-source">
              {t('runs.preview.source', { source: t(`runs.source.${report.source}`), tz: report.timeZone })}
            </p>
            <p data-testid="runs-period">{t('runs.preview.period', { from: day(report.firstDay!), to: day(report.lastDay!), n: formatNumber(report.activities.length, locale, 0) })}</p>
            <p data-testid="runs-sports">{sportLine(report.countsBySport)}</p>
            {report.columns.length > 0 && (
              <p className="mt-2 text-[12px] text-ink-secondary" data-testid="runs-columns">
                {report.columns.map((c) => `${t(`runs.role.${c.role}`)}: «${c.header}»${c.note ? ` (${c.note})` : ''}`).join(' · ')}
              </p>
            )}
            {report.withoutHr > 0 && <p className="mt-1 text-[12px] text-ink-muted">{t('runs.preview.noHr', { n: formatNumber(report.withoutHr, locale, 0) })}</p>}
            {report.skipped > 0 && <p className="mt-1 text-[12px] text-ink-muted">{t('runs.preview.skipped', { n: formatNumber(report.skipped, locale, 0) })}</p>}
            {report.ambiguousNumber && (
              <div className="mt-3" role="alert">
                <p className="text-[13px] text-warning">{t('runs.preview.ambiguous', { sample: report.ambiguousNumber })}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" data-testid="runs-decimal-comma" onClick={() => choose(',')}>
                    {t('runs.preview.commaDecimal')}
                  </Button>
                  <Button variant="outline" size="sm" data-testid="runs-decimal-dot" onClick={() => choose('.')}>
                    {t('runs.preview.dotDecimal')}
                  </Button>
                </div>
              </div>
            )}
            {!report.ambiguousNumber && report.implausible > 0 && (
              <p className="mt-2 text-[13px] text-warning" role="alert" data-testid="runs-implausible">{t('runs.preview.implausible', { count: report.implausible })}</p>
            )}
            {!report.ambiguousNumber && replaced > 0 && (
              <p className="mt-2 text-[13px]" data-testid="runs-replaced">{t('runs.preview.replaced', { count: replaced })}</p>
            )}
            {!report.ambiguousNumber && doubles > 0 && (
              <p className="mt-2 text-[13px] text-warning" data-testid="runs-duplicates">{t('runs.preview.duplicates', { count: doubles })}</p>
            )}
            <div className="mt-3 flex gap-2">
              <Button
                disabled={report.ambiguousNumber != null}
                variant="primary"
                size="sm"
                data-testid="runs-apply"
                onClick={() => {
                  setAdded(importActivities(report.activities))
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
        {added != null && (
          <p className="border-t border-line px-4 py-3 text-[13px]" role="status" data-testid="runs-added">
            {added > 0 ? t('runs.added', { count: added }) : t('runs.addedNone')}
          </p>
        )}
      </Panel>

      <Panel className="mb-4" data-testid="runs-stored">
        <PanelHeader title={t('runs.stored.title')} subtitle={stored ? t('runs.stored.period', { from: day(stored.first), to: day(stored.last), n: formatNumber(activities.length, locale, 0) }) : t('runs.stored.empty')} />
        {suspicious > 0 && (
          <p className="border-t border-line px-4 py-3 text-[13px] text-warning" data-testid="runs-suspicious">{t('runs.stored.implausible', { count: suspicious })}</p>
        )}
        {stored && (
          <div className="px-4 py-3 text-[13px]">
            <p data-testid="runs-stored-sports">{sportLine(stored.counts)}</p>
            {stored.withoutHr > 0 && <p className="mt-1 text-[12px] text-ink-muted">{t('runs.preview.noHr', { n: formatNumber(stored.withoutHr, locale, 0) })}</p>}
            <p className="mt-2 text-[11px] text-ink-muted">{t('runs.stored.local')}</p>
            <div className="mt-3">
              {confirmClear ? (
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" data-testid="runs-clear-confirm" onClick={() => { clearActivities(); setConfirmClear(false) }}>
                    {t('runs.stored.clearConfirm')}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmClear(false)}>
                    {t('actions.cancel')}
                  </Button>
                </div>
              ) : (
                <Button variant="ghost" size="sm" data-testid="runs-clear" onClick={() => setConfirmClear(true)}>
                  {t('runs.stored.clear')}
                </Button>
              )}
            </div>
          </div>
        )}
      </Panel>
    </>
  )
}
