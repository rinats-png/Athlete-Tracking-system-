import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Upload, FileSpreadsheet } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { Button } from '@/components/ui/Button'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { ImportTarget, useImportBlocked } from '@/features/coach/ImportTarget'
import { TEST_CATALOG, getTest } from '@/data/testCatalog'
import {
  parseCsv,
  previewImport,
  suggestRoles,
  type ColumnRole,
  type CsvTable,
} from '@/lib/csvImport'
import { pick } from '@/i18n/pick'
import { importFileTooBig } from '@/domain/fileLimits'
import { measuredAt } from '@/domain/diary'
import { ScrollRegion } from '@/components/ui/ScrollRegion'

/**
 * Werte aus einer Tabelle übernehmen (Excel-Export als CSV).
 *
 * Der Ablauf ist bewusst dreistufig — Datei, Zuordnung, Vorschau — und
 * schreibt erst nach der Vorschau. Eine falsch zugeordnete Spalte erzeugt
 * sonst eine Historie, die aussieht wie Daten und keine ist; das fällt erst
 * Monate später auf, wenn niemand mehr weiss, woher die Zahlen kamen.
 */
export function CsvImportScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const navigate = useNavigate()
  const { data, recordResult, activeAthleteId } = useAppData()
  const blocked = useImportBlocked()

  const [table, setTable] = useState<CsvTable | null>(null)
  const [roles, setRoles] = useState<ColumnRole[]>([])
  const [error, setError] = useState<string | null>(null)
  // Je Zielperson: nach einem Wechsel darf dieselbe Datei für die nächste übernommen werden.
  const [writtenFor, setWrittenFor] = useState<Record<string, number>>({})
  const written = writtenFor[activeAthleteId] ?? null

  const read = (file: File) => {
    if (importFileTooBig(file.size)) {
      setTable(null)
      setError('file.err.too_big')
      return
    }
    void file.text().then((text) => {
      const parsed = parseCsv(text)
      if (!parsed) {
        setTable(null)
        setError('csvImport.unreadable')
        return
      }
      setError(null)
      setTable(parsed)
      setRoles(suggestRoles(parsed.headers))
      setWrittenFor({})
    })
  }

  const preview = table ? previewImport(table, roles) : null

  const apply = () => {
    if (!preview || blocked) return
    let count = 0
    // Auch die eben geschriebenen Zeilen zählen: gleicher Tag, spätere Zeit.
    const taken = [...data.results]
    for (const row of preview.rows) {
      const test = getTest(row.testSlug)
      if (!test) continue
      const result = recordResult({
        testSlug: row.testSlug,
        performedAt: measuredAt(row.day, taken),
        values: { ...row.variants, [row.metric ?? test.primaryMetric]: row.value },
        notes: row.note ?? t('csvImport.noteMarker'),
        // Nach welcher Anleitung die Datei gemessen wurde, ist unbekannt.
        protocol: { version: null, ...(row.method ? { method: row.method } : {}) },
      })
      if (result) {
        taken.push(result)
        count++
      }
    }
    setWrittenFor((current) => ({ ...current, [activeAthleteId]: count }))
  }

  const setRole = (index: number, role: ColumnRole) =>
    setRoles((current) => current.map((r, i) => (i === index ? role : r)))

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to="/profil">
          <ArrowLeft size={14} aria-hidden />
          {t('nav.profile')}
        </Link>
      </Button>
      <ScreenHeader
        eyebrow={t('nav.profile')}
        title={t('csvImport.title')}
        intro={t('csvImport.intro')}
      />

      <ImportTarget />

      <section className="panel p-[18px]">
        <RowThumb><FileSpreadsheet aria-hidden /></RowThumb>
        <h2 className="mt-3 text-[19px] leading-snug font-bold tracking-[-0.02em]">{t('csvImport.step1')}</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">{t('csvImport.step1Hint')}</p>
        <label className="k-action mt-3 flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-pill [background:var(--k-action)] px-5 text-[15px] font-bold text-[color:var(--k-action-ink)] shadow-[inset_0_1px_0_var(--k-action-edge),var(--elev-1)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus)]">
          <span>{t('csvImport.choose')}</span>
          <Upload size={16} aria-hidden />
          <input
            type="file"
            accept=".csv,text/csv,text/plain"
            aria-label={t('csvImport.choose')}
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) read(file)
            }}
          />
        </label>
        {error && (
          <p role="alert" className="mt-2 text-[13px] text-critical">
            {t(error)}
          </p>
        )}
      </section>

      {!table && (
        <RowGroup title={t('csvImport.next')} className="mt-4">
          {[t('csvImport.step2'), t('csvImport.step3'), t('csvImport.apply')].map((label, i) => (
            <Row key={i} lead={<span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-accent-quiet text-[14px] font-bold text-accent-text" aria-hidden>{i + 1}</span>} title={label.replace(/^\d\.\s*/, '')} />
          ))}
        </RowGroup>
      )}

      {table && (
        <Panel className="mt-4">
          <PanelHeader title={t('csvImport.step2')} note={t('csvImport.step2Hint')} />
          <ul className="divide-y divide-line">
            {table.headers.map((header, index) => (
              <li key={`${header}-${index}`} className="grid grid-cols-1 gap-2 px-4 py-3 sm:grid-cols-2 sm:items-center">
                <span className="min-w-0 text-[14px] font-medium [overflow-wrap:anywhere]">
                  {header || t('csvImport.unnamedColumn')}
                  <span className="block text-[13px] font-normal text-ink-secondary">
                    {table.rows[0]?.[index] ?? ''}
                  </span>
                </span>
                <label className="block min-w-0">
                  <span className="sr-only">{t('csvImport.roleOf', { column: header })}</span>
                  <select
                    className="h-12 w-full min-w-0 rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]"
                    value={
                      roles[index]?.kind === 'test'
                        ? (roles[index] as { slug: string }).slug
                        : (roles[index]?.kind ?? 'ignore')
                    }
                    onChange={(e) => {
                      const value = e.target.value
                      setRole(
                        index,
                        value === 'ignore' || value === 'date' || value === 'testColumn' || value === 'value' || value === 'note'
                          ? { kind: value }
                          : { kind: 'test', slug: value },
                      )
                    }}
                  >
                    <option value="ignore">{t('csvImport.roleIgnore')}</option>
                    <option value="date">{t('csvImport.roleDate')}</option>
                    <option value="testColumn">{t('csvImport.roleTestColumn')}</option>
                    <option value="value">{t('csvImport.roleValue')}</option>
                    <option value="note">{t('csvImport.roleNote')}</option>
                    {TEST_CATALOG.map((test) => (
                      <option key={test.slug} value={test.slug}>
                        {pick(test.name, locale)}
                      </option>
                    ))}
                  </select>
                </label>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {preview && (
        <Panel className="mt-4">
          <PanelHeader title={t('csvImport.step3')} subtitle={t('csvImport.step3Hint')} />
          <div className="px-4 py-4">
            <p className="text-[14px]">
              {t('csvImport.willImport', { count: preview.rows.length })}
            </p>
            {preview.skipped.length > 0 && (
              <p className="mt-1 text-[13px] text-ink-secondary">
                {t('csvImport.willSkip', { count: preview.skipped.length })}
              </p>
            )}
            {preview.unclear.length > 0 && (
              <p className="mt-2 text-[13px] text-warning" data-testid="csv-unclear">
                {t('csvImport.unclear', { count: preview.unclear.length, tests: [...new Set(preview.unclear.map((row) => pick(getTest(row.testSlug)?.name, locale)))].join(', ') })}
              </p>
            )}
            {preview.outside.length > 0 && (
              <div className="mt-2 text-[13px] text-warning" data-testid="csv-outside">
                <p>{t('csvImport.outside', { count: preview.outside.length })}</p>
                <ul className="mt-1 text-ink-secondary">
                  {preview.outside.slice(0, 8).map((row, i) => (
                    <li key={`${row.line}-${row.testSlug}-${i}`}>
                      {row.day} · {pick(getTest(row.testSlug)?.name, locale)} · {row.value}
                    </li>
                  ))}
                </ul>
                {preview.outside.length > 8 && <p>{t('csvImport.andMore', { count: preview.outside.length - 8 })}</p>}
              </div>
            )}
            {!roles.some((r) => r.kind === 'date') && (
              <p className="mt-2 text-[13px] text-warning">{t('csvImport.needDate')}</p>
            )}

            {preview.rows.length > 0 && (
              <ScrollRegion label={t('csvImport.title')} className="mt-3">
                <table className="w-full min-w-[420px] text-[13px]">
                  <thead>
                    <tr className="border-b border-line text-left text-ink-muted">
                      <th scope="col" className="py-1.5 pr-3 font-medium">
                        {t('csvImport.day')}
                      </th>
                      <th scope="col" className="py-1.5 pr-3 font-medium">
                        {t('table.test')}
                      </th>
                      <th scope="col" className="py-1.5 font-medium">
                        {t('csvImport.value')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.slice(0, 8).map((row, i) => (
                      <tr key={`${row.line}-${row.testSlug}-${i}`} className="border-b border-line last:border-b-0">
                        <td className="readout py-1.5 pr-3 tabular-nums">{row.day}</td>
                        <td className="py-1.5 pr-3">{pick(getTest(row.testSlug)?.name, locale)}</td>
                        <td className="readout py-1.5 tabular-nums">{row.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {preview.rows.length > 8 && (
                  <p className="mt-1 text-[12px] text-ink-muted">
                    {t('csvImport.andMore', { count: preview.rows.length - 8 })}
                  </p>
                )}
              </ScrollRegion>
            )}

            {written == null ? (
              <Button className="mt-4" onClick={apply} disabled={preview.rows.length === 0 || blocked}>
                {t('csvImport.apply')}
              </Button>
            ) : (
              <div className="mt-4">
                <p role="status" className="text-[14px] text-good">
                  {t('csvImport.done', { count: written })}
                </p>
                <Button variant="outline" size="sm" className="mt-2" onClick={() => navigate('/verlauf')}>
                  {t('nav.history')}
                </Button>
              </div>
            )}
          </div>
        </Panel>
      )}
    </>
  )
}
