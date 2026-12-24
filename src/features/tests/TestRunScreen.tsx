import { focusUnreadable } from '@/lib/focusUnreadable'
import { useMemo, useRef, useState } from 'react'
import { metricLabelKey } from '@/domain/metricLabel'
import { isMetricShown } from '@/domain/retiredMetrics'
import { isEstimatedMax, variantFixesConditions } from '@/domain/protocolMatch'
import { lastDistance } from '@/domain/distancePrefill'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Check, Info } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { NumberField } from '@/components/ui/NumberField'
import { DurationField } from '@/components/ui/DurationField'
import { Timer } from './Timer'
import { AttemptTable } from './AttemptTable'
import { StageCounter } from './StageCounter'
import { ContextFields } from './ContextFields'
import { ProtocolFields } from './ProtocolFields'
import { VariantFields } from '@/features/shared/VariantFields'
import { MethodField } from '@/features/shared/MethodField'
import { methodChoicesFor, protocolSpecFor, protocolVersionFor } from '@/data/protocolTexts'
import { ProcedureDetails } from './ProcedurePanel'
import { PreparationPanel } from './PreparationPanel'
import { needsEffortConfirmation } from './preparation'
import { aggregateAttempts, attemptContextFor, defaultSelectionFor } from '@/domain/assessment'
import { hasStageLevel } from '@/domain/testModel'
import { getTest } from '@/data/testCatalog'
import { useAppData } from '@/lib/store/AppDataProvider'
import { consentStatus } from '@/domain/consent'
import { useBilling } from '@/features/billing/BillingProvider'
import { LimitNotice } from '@/features/billing/CoachPlanPanel'
import { deriveMetrics } from '@/lib/metrics/derive'
import { formatNumber } from '@/lib/format'
import { ageAt } from '@/domain/age'
import { ratingContextOf } from '@/domain/referenceSelection'
import { formulaFor } from '@/domain/formulaRegistry'
import { hasErrors } from '@/domain/validation'
import { issuesFor } from '@/domain/inputValidation'
import { checkEntry, resolveSplits, splitSegment, takesSplits } from '@/domain/flyingSplits'
import type { StoredResult } from '@/lib/store/localStore'
import type { AttemptSelection, ProtocolInfo, ValidatedContext } from '@/lib/store/schema'
import { pick } from '@/i18n/pick'
import { useLocale } from '@/features/shared/useLocale'
import { testImageUrl } from '@/data/testImages'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { PhotoCard } from '@/components/ui/PhotoCard'
import { ReactionRunner } from './ReactionRunner'
import { localDay } from '@/domain/diary'

/**
 * Geführte Testdurchführung.
 *
 * Ablauf: Protokoll lesen → Timer (wo das Protokoll einen vorgibt) →
 * Werte erfassen → speichern. Die abgeleiteten Metriken werden live
 * mitgerechnet und angezeigt, damit vor dem Speichern sichtbar ist, was aus
 * den Rohwerten entsteht.
 */
export function TestRunScreen() {
  const { slug = '' } = useParams()
  const { t } = useTranslation()
  const locale = useLocale()
  const navigate = useNavigate()
  const { data, recordResult, bodyWeightAt, role, athletes, activeAthleteId } = useAppData()
  const [searchParams] = useSearchParams()

  // Läuft dieser Test innerhalb einer Diagnostik? Dann gehört das Ergebnis
  // dem Termin, und der Rückweg führt dorthin und nicht in den Verlauf.
  const assessmentId = searchParams.get('diagnostik')
  const namedAssessment = assessmentId
    ? (data.assessments.find((a) => a.id === assessmentId) ?? null)
    : null

  /**
   * EIN WEG ZU MESSEN.
   *
   * Bisher gab es zwei: innerhalb eines Termins, und als Einzeltest daneben.
   * Wer eine Batterie laufen hatte und den Test aus dem Katalog startete,
   * bekam ein Ergebnis, das nirgends dazugehörte — der Termin blieb offen,
   * obwohl gemessen worden war. Deshalb schlägt die App den laufenden Termin
   * vor, wenn er diesen Test überhaupt vorsieht. Sichtbar und abwählbar: die
   * Zuordnung ist eine Entscheidung, keine stille Rechnung.
   */
  const openAssessment =
    namedAssessment == null
      ? (data.assessments.find(
          (a) => a.status === 'in_progress' && a.plannedTestSlugs.includes(slug),
        ) ?? null)
      : null
  const [useOpen, setUseOpen] = useState(true)
  const assessment = namedAssessment ?? (useOpen ? openAssessment : null)

  const test = getTest(slug)
  const [values, setValues] = useState<Record<string, number | null>>({})
  const [performedOn, setPerformedOn] = useState(() =>
    assessment ? assessment.performedOn : localDay(),
  )
  const [attempts, setAttempts] = useState<Record<string, number>[]>([])
  const [selection, setSelection] = useState<AttemptSelection>(() => defaultSelectionFor(slug))
  const [notes, setNotes] = useState('')
  const [measurementContext, setMeasurementContext] = useState<Partial<ValidatedContext>>({})
  const [saved, setSaved] = useState(false)
  /** Bestätigung vor einem Maximaltest: je Test und Person, nie gespeichert. */
  const [confirmedFor, setConfirmedFor] = useState<string | null>(null)
  const protocolSpec = protocolSpecFor(slug)
  const asksMethod = methodChoicesFor(slug).length > 0
  const lastResult = data.results
    .filter((r) => r.testSlug === slug)
    .reduce<StoredResult | null>((a, r) => (a == null || r.performedAt > a.performedAt ? r : a), null)
  const [protocol, setProtocol] = useState<Partial<ProtocolInfo>>({})
  /** Index des Versuchs -> Grund, warum er nicht zählt. */
  const [invalid, setInvalid] = useState<Record<number, string>>({})

  const attemptContext = attemptContextFor(slug)
  // Der Zähler erscheint nur, wo wirklich Stufen gezählt werden — nicht bei
  // einem Rampentest, dessen Ergebnis das Ergometer ausgibt.
  const stageField =
    test && hasStageLevel(test)
      ? (test.fields.find((f) => f.key === test.primaryMetric) ?? null)
      : null

  /**
   * Aus den Versuchen wird der gewertete Datensatz. Er überschreibt die
   * Einzeleingabe des Leistungsfelds — sonst stünden zwei Wahrheiten
   * nebeneinander und niemand wüsste, welche gespeichert wird.
   */
  const aggregated = useMemo(() => {
    if (!attemptContext || attempts.length === 0) return null
    // Ungültige Versuche bleiben stehen, werden aber nicht gewertet.
    return aggregateAttempts(
      attempts.filter((_, i) => invalid[i] == null),
      selection,
      attemptContext,
    )
  }, [attempts, selection, attemptContext, invalid])

  // Die Strecke der letzten Messung steht vorbelegt da; wer sie leert, behält sie leer.
  const fixedDistance = variantFixesConditions({ testSlug: slug, values: values as Record<string, number> })
  const prefill = 'distanceM' in values || fixedDistance ? null : lastDistance(data.results, slug, values)

  const rawValues = useMemo(() => {
    const manual = Object.fromEntries(
      Object.entries(prefill == null ? values : { ...values, distanceM: prefill }).filter(([, v]) => v != null && Number.isFinite(v)),
    ) as Record<string, number>
    return aggregated ? { ...manual, ...aggregated } : manual
  }, [values, aggregated, prefill])

  // Aus zwei Zwischenzeiten wird die Zeit der Messstrecke (`domain/flyingSplits.ts`).
  const numericValues = useMemo(() => (test ? resolveSplits(test, rawValues).values : rawValues), [test, rawValues])

  const preview = useMemo(() => {
    if (!test) return {}
    return deriveMetrics(test, numericValues, {
      bodyWeightKg: bodyWeightAt(performedOn),
      // Alter am Messtag, nicht heute (nachgetragene Ergebnisse).
      ageYears: ageAt(data.profile.birthDate, performedOn),
      sex: data.profile.sex,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [test, numericValues, performedOn, data.profile.birthDate, data.profile.sex])

  if (!test) {
    return (
      <Panel className="p-6">
        <p className="text-ink-secondary">{t('tests.notFound')}</p>
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link to="/tests">{t('actions.backToCatalog')}</Link>
        </Button>
      </Panel>
    )
  }

  const gated = needsEffortConfirmation(test)
  const effortKey = `${slug}:${activeAthleteId}`
  const locked = gated && confirmedFor !== effortKey

  // Eine Quelle für alle Regeln: dieselbe Funktion prüft auch beim Korrigieren.
  const splitTime = splitSegment(rawValues)
  const { issues } = checkEntry(test, rawValues, {
    bodyWeightKg: bodyWeightAt(performedOn),
    performedOn,
    equipment: measurementContext.equipment,
  })
  const dayIssues = issuesFor(issues, 'performedOn')
  // Ohne Einwilligung werden im Trainermodus keine fremden Messwerte
  // erfasst. Im Einzelmodus misst jemand sich selbst — dort wäre die Frage
  // nach einer Einwilligung an sich selbst albern.
  const activeAthlete = athletes.find((a) => a.id === activeAthleteId) ?? null
  const consent = activeAthlete ? consentStatus(activeAthlete) : null
  const consentMissing = role === 'coach' && consent != null && !consent.mayRecord
  const consentWarn = role === 'coach' && consent != null && consent.warn && consent.mayRecord
  // Stufe überschritten und Frist vorbei: ein Athlet, der im laufenden
  // Abojahr noch nicht gemessen wurde, erst nach dem Wechsel. Wer schon
  // gezählt ist, bleibt messbar (src/domain/upgrade.ts).
  const billing = useBilling()
  const overLimit = role === 'coach' && activeAthlete != null && !billing.mayMeasure(activeAthlete)
  const blocked = hasErrors(issues) || consentMissing || overLimit

  /**
   * Doppeltes Tippen (R11.6): `saved` sperrt den Knopf erst nach dem nächsten
   * Rendern. Zwei Auslösungen davor — ein prellender Finger, ein Doppelklick
   * in derselben Aufgabe — legten das Ergebnis zweimal an. Die Referenz
   * sperrt sofort.
   */
  const savingRef = useRef(false)
  const save = () => {
    if (blocked || savingRef.current || focusUnreadable()) return
    const performedAt = new Date(`${performedOn}T12:00:00`).toISOString()
    savingRef.current = true
    // Gespeichert werden nur ausgefüllte Versuche; die Markierung der
    // ungültigen folgt ihrem neuen Index.
    const kept = attempts
      .map((attempt, index) => ({ attempt, index }))
      .filter(({ attempt }) => Object.keys(attempt).length > 0)
    const invalidAttempts = aggregated
      ? kept.flatMap((k, i) => (invalid[k.index] != null ? [{ index: i, reason: invalid[k.index] }] : []))
      : []
    const result = recordResult({
      testSlug: test.slug,
      performedAt,
      values: numericValues,
      assessmentId: assessment?.id ?? null,
      attempts: aggregated ? kept.map((k) => k.attempt) : [],
      attemptSelection: aggregated ? selection : null,
      measurementContext,
      protocol: protocolSpec
        ? {
            version: protocolVersionFor(slug),
            // Wo das Verfahren zählt, gibt es keine Vorgabe: ohne Wahl bleibt es offen.
            method: isEstimatedMax({ testSlug: slug, values: numericValues }) ? 'estimated_e1rm' : (protocol.method ?? (asksMethod ? null : protocolSpec.methods[0])),
            tester: protocol.tester?.trim() ?? '',
            deviation: protocol.deviation?.trim() ?? '',
            abortReason: protocol.abortReason?.trim() ?? '',
            invalidAttempts,
          }
        : // Auch ohne dokumentiertes Protokoll bleibt die Markierung
          // erhalten (wie im Kiosk) — sonst stünde ein ungültiger Versuch
          // später ununterscheidbar zwischen den gültigen.
          { invalidAttempts, method: protocol.method ?? null },
      notes: notes.trim() || undefined,
    })
    if (!result) savingRef.current = false
    if (result) {
      setSaved(true)
      // Kurz die Bestätigung zeigen, dann weiter: innerhalb eines Termins
      // zurück zum Termin, sonst direkt in die Auswertung (Konzept §14:
      // «Speichern & auswerten»).
      const target = assessment ? `/diagnostik/${assessment.id}` : `/ergebnis/${result.id}`
      window.setTimeout(() => navigate(target), 700)
    }
  }

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to={assessment ? `/diagnostik/${assessment.id}` : '/tests'}>
          <ArrowLeft size={14} aria-hidden />
          {assessment ? t('assessments.backToAssessment') : t('actions.backToCatalog')}
        </Link>
      </Button>

      {openAssessment && (
        <label className="mb-3 flex items-start gap-3 rounded-[var(--radius-sm)] bg-accent-quiet px-3 py-2 text-[13px] text-ink-secondary">
          <input
            type="checkbox"
            className="mt-0.5 size-5 shrink-0"
            checked={useOpen}
            onChange={(e) => setUseOpen(e.target.checked)}
          />
          <span>
            {t('tests.attachToOpen', {
              title: openAssessment.title ?? openAssessment.performedOn,
            })}
          </span>
        </label>
      )}

      {namedAssessment && (
        <p className="mb-3 rounded-[var(--radius-sm)] bg-accent-quiet px-3 py-2 text-[13px] text-ink-secondary">
          {t('assessments.partOf', { title: namedAssessment.title ?? namedAssessment.performedOn })}
        </p>
      )}

      <ScreenHeader eyebrow={t(`dimensions.${test.dimension}`)} title={pick(test.name, locale) ?? test.slug} intro={pick(test.summary, locale)} />

      {/* Der Test als Blickfang (Fotokarte der Vorlage); darunter Protokoll
          und Messreihe gerade untereinander. */}
      {testImageUrl(test.slug) && (
        <PhotoCard image={testImageUrl(test.slug)} className="mb-4 min-h-[176px] gap-1 p-5" data-testid="test-run-hero">
          <span className="text-[13px] opacity-85">{pick(test.equipment, locale)}</span>
          <span className="line-clamp-3 max-w-[30ch] text-[17px] leading-snug font-semibold">{pick(test.summary, locale)}</span>
        </PhotoCard>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-3">
          <PanelHeader title={t('prep.title')} />
          <PreparationPanel test={test} measuredOn={performedOn || undefined} />

          <ProcedureDetails test={test} />

          <p className="border-t border-line px-4 py-3 text-[13px] text-ink-secondary">
            <span className="font-semibold">{t('prep.measuredQuestion')}</span>{' '}
            <a href="#ergebnis-erfassen" className="inline-flex min-h-11 items-center underline underline-offset-2"
              onClick={(e) => {
                // Kein Ankersprung: die App routet selbst.
                e.preventDefault()
                document.getElementById('ergebnis-erfassen')?.scrollIntoView({ block: 'start' })
                document.getElementById('messdatum')?.focus({ preventScroll: true })
              }}
            >
              {t('prep.measuredHint')}
            </a>
          </p>

          {gated && (
            <div className="border-t border-line px-4 py-3" data-testid="effort-gate">
              <p className="mb-2 text-[13px] leading-relaxed text-warning">{t('prep.notToday')}</p>
              <label className="flex min-h-11 items-start gap-3 text-[13px] leading-snug">
                <input
                  type="checkbox"
                  className="mt-0.5 size-6 shrink-0"
                  checked={!locked}
                  onChange={(e) => setConfirmedFor(e.target.checked ? effortKey : null)}
                />
                <span>{t('prep.confirm')}</span>
              </label>
              <p className="mt-1.5 text-[12px] text-ink-muted" aria-live="polite">
                {locked ? t('prep.confirmNeeded') : t('prep.confirmed')}
              </p>
            </div>
          )}

          {/* Reaktionszeit: der Ablauf am Bildschirm füllt die Werte und die Geräteangabe. */}
          {(test.slug === 'reaction_simple_tap' || test.slug === 'reaction_choice_tap') && (
            <ReactionRunner
              mode={test.slug === 'reaction_choice_tap' ? 'choice' : 'simple'}
              slug={test.slug}
              results={data.results}
              onResult={(o) => {
                setValues((current) => ({ ...current, ...o.values }))
                setMeasurementContext((c) => ({ ...c, equipment: o.device }))
              }}
            />
          )}

          {(test.protocol.mode === 'countdown' || test.protocol.mode === 'amrap') &&
            test.protocol.durationSeconds != null && (
              <div className="border-t border-line px-4 py-4">
                <Timer seconds={test.protocol.durationSeconds} phases={test.protocol.phases} locked={locked} />
              </div>
            )}

          {/* Stufentests zählen mit, statt die Endstufe erst hinterher
              abzufragen. Das Feld im Formular bleibt: wer den Wert schon
              kennt, trägt ihn dort ein. */}
          {stageField && (
            <StageCounter
              value={values[stageField.key] ?? null}
              step={stageField.step ?? 1}
              min={stageField.min ?? 1}
              max={stageField.max ?? 99}
              label={t(`fields.${stageField.key}`)}
              locked={locked}
              onChange={(next) => setValues((current) => ({ ...current, [stageField.key]: next }))}
            />
          )}
        </Panel>

        <Panel className="lg:col-span-2" id="ergebnis-erfassen">
          <PanelHeader title={t('tests.enterResult')} />
          <div className="space-y-4 px-4 py-4">
            <label className="block">
              <span className="label-tag">{t('tests.performedOn')}</span>
              <input
                id="messdatum"
                type="date"
                value={performedOn}
                max={localDay()}
                aria-invalid={dayIssues.length > 0 || undefined}
                aria-describedby={dayIssues.length > 0 ? 'messdatum-fehler' : undefined}
                onChange={(e) => setPerformedOn(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-[var(--radius-sm)] border border-line bg-surface-sunken px-3 text-[16px]"
              />
              {dayIssues.length > 0 && (
                <span id="messdatum-fehler" role="alert" className="mt-1 block text-[11px] text-critical">
                  {dayIssues.map((issue) => t(issue.messageKey, issue.values)).join(' · ')}
                </span>
              )}
            </label>

            <VariantFields
              slug={slug}
              values={{ ...values, ...numericValues }}
              onChange={(changed) => setValues((s) => ({ ...s, ...changed }))}
              last={lastResult}
              person={{ ...ratingContextOf(data.profile), ageYears: ageAt(data.profile.birthDate, performedOn) }}
            />

            {takesSplits(test) && <p className="text-[12px] leading-snug text-ink-secondary">{t('tests.splitHint')}</p>}

            {test.fields.filter((f) => f.type !== 'choice').map((field) =>
              field.type === 'duration' ? (
                <DurationField
                  key={field.key}
                  label={t(`fields.${field.labelKey ?? field.key}`)}
                  value={values[field.key] ?? null}
                  onChange={(v) => setValues((s) => ({ ...s, [field.key]: v }))}
                  required={field.required}
                  issues={issuesFor(issues, field.key)}
                />
              ) : (
                <div key={field.key}>
                <NumberField
                  label={t(`fields.${field.labelKey ?? field.key}`)}
                  unit={field.unit}
                  value={values[field.key] ?? (field.key === 'distanceM' ? prefill : null)}
                  onChange={(v) => setValues((s) => ({ ...s, [field.key]: v }))}
                  min={field.min}
                  max={field.max}
                  step={field.step ?? (field.type === 'integer' ? 1 : 0.1)}
                  // Die feste Vorschrift nennt die Strecke schon.
                  required={field.required && !(fixedDistance && field.key === 'distanceM')}
                  issues={issuesFor(issues, field.key)}
                />
                  {field.key === 'distanceM' && prefill != null && <p className="mt-1 text-[12px] text-ink-muted" data-testid="distance-prefilled">{t('tests.fromLast')}</p>}
                </div>
              ),
            )}

            {/* Mehrfachversuche nur, wo das Protokoll sie vorsieht. Bei einem
                Cooper-Test gibt es keinen zweiten Versuch. */}
            {test.protocol.mode === 'attempts' && attemptContext && (
              <AttemptTable
                attempts={attempts}
                onChange={setAttempts}
                invalid={invalid}
                onInvalidChange={setInvalid}
                selection={selection}
                onSelectionChange={setSelection}
                valueKey={attemptContext.key}
                otherKey={attemptContext.other}
                unit={test.fields.find((f) => f.key === attemptContext.key)?.unit ?? null}
              />
            )}

            {/* Hinweise, die den ganzen Datensatz betreffen. Warnungen
                blockieren nicht — sie sagen nur, wie belastbar der Wert ist. */}
            {issuesFor(issues, '*').map((issue) => (
              <p
                key={issue.messageKey}
                className="flex gap-2 border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px] leading-snug text-ink-secondary"
              >
                <Info size={14} className="mt-px shrink-0" aria-hidden />
                <span>
                  {t(issue.messageKey, issue.values)}{' '}
                  {issue.messageKey === 'validation.noBodyWeight' && (
                    <Link to="/profil" className="underline">
                      {t('tests.addBodyWeight')}
                    </Link>
                  )}
                </span>
              </p>
            ))}

            {splitTime != null && (
              <p className="text-[12px] leading-snug text-ink-secondary" data-testid="split-time">
                {t('tests.splitTime', { time: formatNumber(splitTime, locale, 2) })}
              </p>
            )}

            {test.derivedMetrics.some((key) => isMetricShown(key) && preview[key] != null) && (
              <div className="border-t border-line pt-3">
                <span className="label-tag">{t('tests.derived')}</span>
                <ul className="mt-2 space-y-1">
                  {test.derivedMetrics
                    .filter((key) => isMetricShown(key) && preview[key] != null)
                    .map((key) => (
                      <li key={key} className="flex justify-between gap-3 text-[13px]">
                        <span className="text-ink-secondary">
                          {t(metricLabelKey(test.slug, key))}
                          {/* Kennzeichnet Werte, deren Formel diese App
                              festgelegt hat und die noch durch eine belegte
                              zu ersetzen ist (§81). Ohne die Kennzeichnung
                              sähe eine gesetzte Zahl aus wie eine belegte. */}
                          {formulaFor(key)?.source === 'provisional' ? (
                            <span
                              title={t('tests.provisionalHint')}
                              className="ml-1.5 align-middle text-[10px] tracking-wide text-ink-muted"
                            >
                              {t('tests.provisional')}
                            </span>
                          ) : null}
                        </span>
                        <span className="readout">{formatNumber(preview[key], locale, 2)}</span>
                      </li>
                    ))}
                </ul>
              </div>
            )}

            {!protocolSpec && asksMethod && (
              <div className="border-t border-line pt-3">
                <MethodField
                  slug={slug}
                  value={protocol.method ?? null}
                  onChange={(method) => setProtocol({ method })}
                  last={lastResult}
                />
              </div>
            )}

            {protocolSpec && (
              <ProtocolFields
                slug={slug}
                last={lastResult}
                spec={protocolSpec}
                // Mehrere Wiederholungen: die Auswahl zeigt, was gespeichert wird.
                value={isEstimatedMax({ testSlug: slug, values: numericValues }) ? { ...protocol, method: 'estimated_e1rm' } : protocol}
                onChange={(patch) => setProtocol((p) => ({ ...p, ...patch }))}
              />
            )}

            <ContextFields
              value={measurementContext}
              onChange={(patch) => setMeasurementContext((c) => ({ ...c, ...patch }))}
            />

            <label className="block border-t border-line pt-3">
              <span className="label-tag">{t('tests.notes')}</span>
              <textarea
                value={notes}
                maxLength={2000}
                rows={3}
                placeholder={t('tests.notesHint')}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1.5 w-full resize-y rounded-[var(--radius-sm)] border border-line bg-surface-sunken px-3 py-2 text-[16px]"
              />
            </label>

            {overLimit && billing.limit && (
              <div className="mb-2">
                <LimitNotice limit={billing.limit} compact />
              </div>
            )}
            {consentMissing && (
              <p className="mb-2 border-l-2 border-critical bg-critical/10 px-3 py-2 text-[13px] leading-snug text-ink-secondary">
                {t('consent.blocked', {
                  name: activeAthlete?.name || activeAthlete?.profile.firstName || '',
                })}
              </p>
            )}
            {consentWarn && (
              <p className="mb-2 border-l-2 border-line px-3 py-2 text-[12px] leading-snug text-ink-secondary">
                {t('consent.warn', {
                  name: activeAthlete?.name || activeAthlete?.profile.firstName || '',
                })}
              </p>
            )}

            <Button
              variant="primary"
              size="md"
              className="w-full"
              disabled={blocked || saved}
              onClick={save}
            >
              <Check size={15} strokeWidth={2.5} aria-hidden />
              {saved ? t('tests.saved') : t('tests.save')}
            </Button>
            {blocked && (
              <p className="text-center text-[12px] text-ink-muted" role="status">
                {t('tests.fixErrors')}
              </p>
            )}
          </div>
        </Panel>
      </div>
    </>
  )
}
