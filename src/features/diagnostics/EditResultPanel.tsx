import { moveToDay, resultDay } from '@/domain/diary'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pencil } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'
import { testOf } from '@/data/testCatalog'
import { hasErrors } from '@/domain/validation'
import { issuesFor } from '@/domain/inputValidation'
import { FieldHints } from '@/components/ui/FieldHints'
import { checkEntry, enteredValues } from '@/domain/flyingSplits'
import { PRESET_METHODS, PROTOCOL_VERSION } from '@/data/protocolV1'
import { methodChoicesFor, protocolSpecFor } from '@/data/protocolTexts'
import { isEstimatedMax, statedMethod } from '@/domain/protocolMatch'
import { VariantFields } from '@/features/shared/VariantFields'
import { MethodField } from '@/features/shared/MethodField'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Einen Messwert korrigieren.
 *
 * WARUM ES DAS BRAUCHT: bis hierher liess sich ein Ergebnis nur löschen. Wer
 * sich vertippt hatte — 172,5 statt 127,5 —, musste den Eintrag wegwerfen und
 * neu erfassen und verlor dabei Datum, Bedingungen, Beleg und die Zuordnung
 * zum Termin. Der häufigste Handgriff überhaupt war der einzige, den die App
 * nicht konnte.
 *
 * ZUGEKLAPPT, BIS JEMAND IHN BRAUCHT: ein Formular, das über dem Ergebnis
 * steht, lädt zum Ändern ein. Ein Messwert soll aber die Regel sein und die
 * Korrektur die Ausnahme — sonst wird aus einer Messung eine Meinung.
 *
 * DIE ÄNDERUNG WIRD FESTGEHALTEN. Der Nachweis (§57) trägt ein, dass an
 * diesem Ergebnis etwas geändert wurde. Was vorher drinstand, steht dort
 * ausdrücklich nicht — ein Verlaufsspeicher aller alten Stände wäre ein
 * zweiter Datenbestand mit denselben personenbezogenen Daten (§50).
 */
export function EditResultPanel({ result }: { result: StoredResult }) {
  const { t } = useTranslation()
  const { data, editResult } = useAppData()
  const [open, setOpen] = useState(false)
  const [saved, setSaved] = useState(false)
  const test = testOf(result.testSlug, result.values)

  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(enteredValues(result.values)).map(([k, v]) => [k, String(v)])),
  )
  const [day, setDay] = useState(() => resultDay(result.performedAt))

  // Wer noch weiss, wie gemessen wurde, kann es nachtragen; die App rät nicht.
  const [method, setMethod] = useState(() => statedMethod(result))

  if (!test) return null

  if (!open) {
    return (
      <div className="no-print flex flex-wrap items-center gap-3">
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(true)}>
          <Pencil size={14} aria-hidden />
          {t('editResult.open')}
        </Button>
        {/*
          Die Bestätigung steht HIER und nicht im Formular. Sie stand dort, und
          weil das Formular beim Speichern zuklappt, verschwand sie im selben
          Augenblick — die Korrektur wurde gespeichert und niemand erfuhr es.
        */}
        {saved && (
          <span role="status" className="text-[12px] text-accent-text">
            {t('editResult.saved')}
          </span>
        )}
      </div>
    )
  }

  const parsed: Record<string, number> = {}
  let unreadable = false
  for (const field of test.fields) {
    const raw = values[field.key]
    if (raw == null || raw.trim() === '') continue
    const num = Number(raw.replace(',', '.'))
    if (Number.isFinite(num)) parsed[field.key] = num
    else unreadable = true
  }
  // Dieselben Grenzen wie beim Erfassen. Die Geräteangabe steht nicht in
  // diesem Formular und darf eine Korrektur nicht sperren.
  const entry = checkEntry(test, parsed, { performedOn: day, stored: result.values })
  const issues = entry.issues.filter((i) => i.field !== 'equipment')
  const blocked = unreadable || hasErrors(issues)

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (blocked) return
    /*
     * Die Uhrzeit des ursprünglichen Eintrags bleibt erhalten, ausser der neue
     * Tag hat schon eine Messung: zwei gleiche Zeiten hätten keine Reihenfolge.
     */
    // Mit der ausdrücklichen Angabe endet die stille Vorgabe von Protokoll v1.0.
    const stated = PRESET_METHODS[result.testSlug]?.since
    // Die Wiederholungen wurden auf eine berichtigt: die Schätzung von vorher gilt nicht mehr.
    const lifted = isEstimatedMax(result) && !isEstimatedMax({ testSlug: result.testSlug, values: parsed }) && method === 'estimated_e1rm'
    const protocol = lifted
      ? { method: protocolSpecFor(result.testSlug) ? 'direct_1rm' : null }
      : method === statedMethod(result)
        ? undefined
        : { method, ...(stated && result.protocol.version === PROTOCOL_VERSION ? { version: stated } : {}) }
    // Was eine neuere App-Fassung festgehalten hat und diese nicht kennt, bleibt stehen.
    const known = new Set(test.fields.map((f) => f.key))
    const unknown = Object.fromEntries(Object.entries(result.values).filter(([key]) => !known.has(key)))
    editResult(result.id, { values: { ...unknown, ...entry.values }, performedAt: moveToDay(result.performedAt, day, data.results.filter((r) => r.id !== result.id)), protocol })
    setSaved(true)
    setOpen(false)
  }

  return (
    <Panel className="no-print">
      <PanelHeader title={t('editResult.title')} note={t('editResult.hint')} />
      <form className="space-y-3 px-4 py-4" onSubmit={submit}>
        <VariantFields
          slug={result.testSlug}
          values={entry.values}
          onChange={(changed) => setValues((s) => ({ ...s, ...Object.fromEntries(Object.entries(changed).map(([key, v]) => [key, v == null ? '' : String(v)])) }))}
        />
        {test.fields.filter((f) => f.type !== 'choice').map((field) => (
          <label key={field.key} className="block">
            <span className="label-tag">
              {t(`fields.${field.labelKey ?? field.key}`)}
              {field.unit ? ` (${field.unit})` : ''}
            </span>
            <input
              className="w-full field-box rounded-[14px] border bg-surface-raised px-3 py-2 text-[16px]"
              inputMode="decimal"
              value={values[field.key] ?? ''}
              onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
              aria-invalid={hasErrors(issuesFor(issues, field.key)) || undefined}
            />
            <FieldHints id={`edit-${field.key}-hint`} hints={issuesFor(issues, field.key).filter((i) => i.severity === 'warning')} />
            {issuesFor(issues, field.key).filter((i) => i.severity === 'error').map((issue) => (
              <span key={issue.messageKey} role="alert" className="mt-1 block text-[12px] text-critical">
                {t(issue.messageKey, issue.values)}
              </span>
            ))}
          </label>
        ))}

        <label className="block">
          <span className="label-tag">{t('editResult.day')}</span>
          <input
            className="w-full field-box rounded-[14px] border bg-surface-raised px-3 py-2 text-[16px]"
            type="date"
            value={day}
            onChange={(e) => setDay(e.target.value)}
            aria-invalid={issuesFor(issues, 'performedOn').length > 0 || undefined}
          />
          {issuesFor(issues, 'performedOn').map((issue) => (
            <span key={issue.messageKey} role="alert" className="mt-1 block text-[12px] text-critical">
              {t(issue.messageKey, issue.values)}
            </span>
          ))}
        </label>

        {methodChoicesFor(result.testSlug).length > 0 && <MethodField slug={result.testSlug} value={method} onChange={setMethod} />}

        <p className="text-[12px] leading-relaxed text-ink-muted">{t('editResult.recalculates')}</p>

        <div className="flex gap-2">
          <Button type="submit" size="sm" variant="primary" disabled={blocked}>
            {t('editResult.save')}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
            {t('editResult.cancel')}
          </Button>
        </div>
      </form>
    </Panel>
  )
}
