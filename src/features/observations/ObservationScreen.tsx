import { useEffect, useMemo, useState, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Activity, Check, ChevronDown, HeartPulse, Moon, Pencil, Thermometer, Trash2, Wind } from 'lucide-react'
import { PhotoHero } from '@/components/ui/PhotoHero'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { InfoNote } from '@/components/ui/InfoNote'
import { IconTile, Row, RowGroup } from '@/components/ui/Row'
import { Button } from '@/components/ui/Button'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { isDay } from '@/domain/inputValidation'
import { useAppData } from '@/lib/store/AppDataProvider'
import { ACTIVE_OBSERVATIONS, observationByKey } from '@/data/observations'
import type { ObservationGroup } from '@/data/observations'
import { formatDate, formatNumber } from '@/lib/format'
import { ProcedureContent } from '@/features/tests/ProcedurePanel'
import type { LibraryProcedure } from '@/data/testProcedureLibrary'
import type { TestProcedure } from '@/data/testProcedure'
import { localDay } from '@/domain/diary'
import { ageAt } from '@/domain/age'
import { draftPerson, inputDraftKey, readInputDraft, writeInputDraft } from '@/features/tests/runDraft'

interface ObservationDraft { key: string; value: string; observedAt: string; device: string; note: string }

/** Die vier Kurzwege des Entwurfs 070; alle Werte stehen weiter in der Auswahl. */
const SHORTCUTS = [
  { key: 'resting_hr_bpm', icon: HeartPulse },
  { key: 'sleep_h', icon: Moon },
  { key: 'wbgt_c', icon: Thermometer },
  { key: 'mip_cm_h2o', icon: Wind },
]

const fieldBox = 'mt-1 w-full border-0 bg-transparent p-0 text-[16px] font-bold text-ink'

const GROUPS: ObservationGroup[] = ['recovery', 'load', 'environment', 'sensor', 'body', 'screening', 'skill']

/**
 * Beobachtungswerte erfassen und im Verlauf sehen.
 *
 * DIE ENTSCHEIDUNG, DIE DIESEN BILDSCHIRM PRÄGT: hier wird nichts bewertet.
 * Keine Stufe, keine Farbe, kein Vergleich mit anderen. Für keinen dieser
 * Werte liegt eine belastbare Norm vor. Studienwerte stehen nur zur
 * Orientierung dabei (`data/observationReferences.ts`), nie neben dem eigenen
 * Wert — und ausgerechnet bei einem
 * Laborwert eine erfundene Einordnung anzuzeigen, hätte nicht nur fachliche,
 * sondern gesundheitliche Folgen (§81, §82).
 *
 * Was der Bildschirm stattdessen leistet: er hält die Zahl mit Datum und
 * Gerät fest und zeigt, wie sie sich bei DIESEM Menschen bewegt.
 */
export function ObservationScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, observations, addObservation, deleteObservation, activeAthleteId, gone } = useAppData()

  // Begonnene Eingabe überlebt das Neuladen (je Konto und Person, nur dieser Tab).
  const draftKey = inputDraftKey('observation', draftPerson(gone, activeAthleteId))
  const [draft] = useState(() => {
    const stored = readInputDraft<ObservationDraft>(draftKey)
    return stored && ACTIVE_OBSERVATIONS.some((o) => o.key === stored.key) ? stored : null
  })
  const [key, setKey] = useState(draft?.key ?? ACTIVE_OBSERVATIONS[0].key)
  const [value, setValue] = useState(draft?.value ?? '')
  const [observedAt, setObservedAt] = useState(() => (draft?.value ? draft.observedAt : localDay()))
  const [device, setDevice] = useState(draft?.device ?? '')
  const [note, setNote] = useState(draft?.note ?? '')
  const touched = value !== '' || device !== '' || note !== '' || key !== ACTIVE_OBSERVATIONS[0].key
  useEffect(() => {
    writeInputDraft(draftKey, touched ? { key, value, observedAt, device, note } : null)
  }, [draftKey, touched, key, value, observedAt, device, note])

  const definition = observationByKey(key)
  const [more, setMore] = useState(() => device !== '' || note !== '' || observedAt !== localDay())
  const form = useRef<HTMLDivElement>(null)

  // Die Durchführungsbeschreibungen liegen im nachgeladenen Teil; sie gehören
  // nicht ins Startpaket und werden erst gebraucht, wenn ein Wert gewählt ist.
  const [procedures, setProcedures] = useState<Record<string, LibraryProcedure> | null>(null)
  useEffect(() => {
    let alive = true
    void import('@/data/testProcedureLibrary').then((m) => {
      if (alive) setProcedures(m.OBSERVATION_PROCEDURES)
    })
    return () => {
      alive = false
    }
  }, [])
  const procedure = procedures?.[key]

  const [references, setReferences] = useState<typeof import('@/data/observationReferences') | null>(null)
  useEffect(() => {
    let alive = true
    void import('@/data/observationReferences').then((m) => {
      if (alive) setReferences(m)
    })
    return () => {
      alive = false
    }
  }, [])
  const orientation = references?.orientationFor(key, data.profile.sex, ageAt(data.profile.birthDate, observedAt)) ?? []
  const byKey = useMemo(() => {
    const map = new Map<string, typeof observations>()
    for (const entry of observations) {
      map.set(entry.key, [...(map.get(entry.key) ?? []), entry])
    }
    for (const list of map.values()) list.sort((a, b) => b.observedAt.localeCompare(a.observedAt))
    return map
  }, [observations])

  const numeric = Number(value.replace(',', '.'))
  const valid =
    isDay(observedAt) &&
    definition != null &&
    value.trim() !== '' &&
    Number.isFinite(numeric) &&
    numeric >= definition.min &&
    numeric <= definition.max

  // Sperrt sofort: zwei Auslösungen vor dem nächsten Rendern legten den Wert
  // zweimal an. Frei wird sie, sobald das Feld sich ändert.
  const saving = useRef(false)
  useEffect(() => {
    saving.current = false
  }, [value, key])
  const save = () => {
    if (!valid || !definition || saving.current) return
    saving.current = true
    addObservation({
      key,
      observedAt: new Date(`${observedAt}T12:00:00`).toISOString(),
      value: numeric,
      device: device.trim(),
      note: note.trim(),
    })
    setValue('')
    setNote('')
  }

  return (
    <>
      <ScreenHeader
        eyebrow={t('diary.title')}
        title={t('observation.title')}
        intro={t('observation.intro')}
      />

      <PhotoHero short className="mb-3" testId="hrv-link" to="/hrv-messung" chip={t('v17.tb.restValues')} title={t('v17.tb.hrvBelt')} />

      <div className="mb-4 space-y-3" ref={form}>
        {/* Die betonte Frage zuerst: welcher Wert, wie hoch. */}
        <div className="space-y-3" data-testid="observation-focus">
          <label className="panel block px-[17px] py-3 focus-within:outline-2 focus-within:outline-[var(--focus)]">
            <span className="k-small block">{t('observation.title')}</span>
            <select
              aria-label={t('observation.title')}
              value={key}
              onChange={(e) => setKey(e.target.value)}
              className={`${fieldBox} min-h-9`}
            >
              {GROUPS.map((group) => (
                <optgroup key={group} label={t(`observation.groups.${group}`)}>
                  {ACTIVE_OBSERVATIONS.filter((o) => o.group === group).map((o) => (
                    <option key={o.key} value={o.key}>
                      {t(`observation.keys.${o.key}`)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          <label className="panel relative block px-[17px] py-3 focus-within:outline-2 focus-within:outline-[var(--focus)]">
            <span className="k-small block">
              {t('observation.value')}
              {definition ? ` (${definition.unit})` : ''}
            </span>
            <input
              type="text"
              inputMode="decimal"
              aria-label={t('observation.value')}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className={`${fieldBox} readout min-h-11 pr-7 !text-[22px]`}
            />
            <Pencil size={17} aria-hidden className="pointer-events-none absolute right-4 bottom-6" />
          </label>
        </div>

        {/* Datum, Gerät und Notiz: eine Ebene tiefer; offen, sobald etwas darin steht. */}
        <details className="group panel px-[17px]" open={more} onToggle={(e) => setMore(e.currentTarget.open)} data-testid="observation-more">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-[14px] font-semibold [&::-webkit-details-marker]:hidden">
            {`${t('observation.date')} · ${t('observation.device')} · ${t('observation.note')}`}
            <ChevronDown size={18} aria-hidden className="shrink-0 text-accent-text transition-transform group-open:rotate-180" />
          </summary>
          <div className="grid gap-3 pb-4 sm:grid-cols-2">
          <label className="text-[13px]">
            <span className="font-semibold text-ink-secondary">{t('observation.date')}</span>
            <input
              type="date"
              aria-label={t('observation.date')}
              value={observedAt}
              onChange={(e) => setObservedAt(e.target.value)}
              className="mt-1 min-h-11 w-full field-box rounded-[14px] border bg-surface-raised px-3 text-[16px]"
            />
            {!isDay(observedAt) && <span role="alert" className="mt-1 block text-[12px] text-critical">{t('validation.date')}</span>}
          </label>

          <label className="text-[13px]">
            <span className="font-semibold text-ink-secondary">{t('observation.device')}</span>
            <input
              type="text"
              maxLength={80}
              aria-label={t('observation.device')}
              value={device}
              onChange={(e) => setDevice(e.target.value)}
              className="mt-1 min-h-11 w-full field-box rounded-[14px] border bg-surface-raised px-3 text-[16px]"
            />
          </label>

          <label className="text-[13px] sm:col-span-2">
            <span className="font-semibold text-ink-secondary">{t('observation.note')}</span>
            <input
              type="text"
              maxLength={500}
              aria-label={t('observation.note')}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1 min-h-11 w-full field-box rounded-[14px] border bg-surface-raised px-3 text-[16px]"
            />
          </label>
          </div>
        </details>

        <Button variant="primary" size="lg" className="min-h-12 w-full" disabled={!valid} onClick={save}>
          {t('observation.add')}
          <Check size={17} aria-hidden />
        </Button>
      </div>

      <h2 className="section-title mb-[11px]">{t('v17.tb.moreMetrics')}</h2>
      <RowGroup className="mb-4">
        {SHORTCUTS.map(({ key: shortcut, icon: Icon }) => (
          <Row
            key={shortcut}
            testId={`observation-shortcut-${shortcut}`}
            lead={<IconTile><Icon aria-hidden /></IconTile>}
            title={t(`observation.keys.${shortcut}`)}
            onClick={() => {
              setKey(shortcut)
              form.current?.scrollIntoView({ block: 'start' })
              form.current?.querySelector('input')?.focus({ preventScroll: true })
            }}
          />
        ))}
      </RowGroup>

      <Panel className="mb-4 p-[18px]">
        <div className="flex items-center justify-between gap-2">
          <p className="k-h3 flex min-w-0 items-center gap-2"><Activity size={18} aria-hidden className="shrink-0" /><span className="min-w-0 hyphens-auto [overflow-wrap:anywhere]">{t(`observation.keys.${key}`)}</span></p>
          <InfoNote text={t('observation.why')} title={t('observation.add')} />
        </div>

        {definition && (
          <div className="mt-3">
            <p className="text-[13px] leading-snug text-ink-secondary">
              {t(`observation.meaning.${definition.key}`)}
            </p>
            <p className="mt-1 text-[12px] text-ink-muted">
              {t(`observation.sources.${definition.source}`)}
            </p>
            <p className="mt-1 text-[12px] text-ink-muted">{t('observation.deviceHint')}</p>
          </div>
        )}

        {orientation.length > 0 && (
          <div className="border-t border-line px-4 py-3" data-testid="observation-orientation">
            <p className="text-[13px] font-semibold">{t('observation.orientation.title')}</p>
            <ul className="mt-2 space-y-2">
              {orientation.map((r) => (
                <li key={r.id} className="text-[12px] leading-relaxed text-ink-secondary">
                  <span className="block text-ink">{t('observation.orientation.median', { median: formatNumber(r.median, locale, 0), max: definition?.max, n: r.n })}</span>
                  {t(`observation.orientation.${r.id}`)}{' '}
                  <a href={`https://doi.org/${r.doi}`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                    {t('observation.orientation.source', { source: r.source })}
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[12px] text-ink-muted">{t('observation.orientation.note')}</p>
          </div>
        )}

        {procedure && (
          <details className="group -mx-[18px] mt-3 border-y border-line" data-testid="observation-procedure">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-[18px] text-[15px] font-semibold [&::-webkit-details-marker]:hidden">
              {t('procedure.title')}
              <ChevronDown size={18} aria-hidden className="shrink-0 text-accent-text transition-transform group-open:rotate-180" />
            </summary>
            <ProcedureContent
              procedure={procedure as TestProcedure}
              image={{ id: key, name: t(`observation.keys.${key}`) }}
            />
          </details>
        )}

        <p className="mt-3 text-[12px] leading-relaxed text-ink-muted">
          {t('observation.noMedical')}
        </p>
      </Panel>
      {observations.length === 0 ? (
        <Panel>
          <p className="px-4 py-4 text-[13px] text-ink-secondary">{t('observation.empty')}</p>
        </Panel>
      ) : (
        <div className="space-y-4">
          {[...byKey.entries()].map(([entryKey, list]) => {
            const def = observationByKey(entryKey)
            return (
              <Panel key={entryKey}>
                <PanelHeader
                  title={t(`observation.keys.${entryKey}`)}
                  subtitle={t('observation.history')}
                />
                <ul className="divide-y divide-line">
                  {list.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5"
                    >
                      <div>
                        <p className="text-[14px]">
                          {/* Eine Skala ist keine Einheit: «6 von 10», nicht «6,0 1–10». */}
                          {def && /^\d+–\d+$/.test(def.unit) ? (
                            <span className="readout">
                              {t('observation.ofMax', { value: formatNumber(entry.value, locale, Number.isInteger(entry.value) ? 0 : 1), max: def.unit.split('–')[1] })}
                            </span>
                          ) : (
                            <>
                          <span className="readout">{formatNumber(entry.value, locale, 1)}</span>
                          {def ? ` ${def.unit}` : ''}
                            </>
                          )}
                        </p>
                        <p className="text-[12px] text-ink-muted">
                          {formatDate(entry.observedAt, locale)}
                          {entry.device ? ` · ${entry.device}` : ''}
                          {entry.note ? ` · ${entry.note}` : ''}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`${t('observation.delete')}: ${t(`observation.keys.${entryKey}`)}`}
                        onClick={() => deleteObservation(entry.id)}
                      >
                        <Trash2 size={14} aria-hidden />
                      </Button>
                    </li>
                  ))}
                </ul>
              </Panel>
            )
          })}
        </div>
      )}
    </>
  )
}
