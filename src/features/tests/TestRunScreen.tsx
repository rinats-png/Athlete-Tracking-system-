import { flushSync } from 'react-dom'
import { focusUnreadable } from '@/lib/focusUnreadable'
import { useEffect, useMemo, useRef, useState } from 'react'
import { metricLabelKey } from '@/domain/metricLabel'
import { isMetricShown } from '@/domain/retiredMetrics'
import { isEstimatedMax, variantFixesConditions } from '@/domain/protocolMatch'
import { lastDistance } from '@/domain/distancePrefill'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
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
import { ProcedurePanel, SafetyNotice } from './ProcedurePanel'
import { ownSummary, PreparationPanel } from './PreparationPanel'
import { PhotoHero } from '@/components/ui/PhotoHero'
import { motivFuer } from '@/data/motive'
import { timeSummary } from './timeText'
import { timeNeeded } from '@/domain/testPreparation'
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
import { formatMetric } from '@/features/shared/metricUnit'
import { clearRunDrafts, draftAccount, draftPerson, readRunDraft, runDraftKey, writeRunDraft } from './runDraft'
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
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { Fold } from './Fold'
import { Sheet } from '@/components/ui/Sheet'
import { ReactionRunner } from './ReactionRunner'
import { localDay, measuredAt, resultDay } from '@/domain/diary'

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
  const [searchParams] = useSearchParams()
  // Nach dem Wechsel weg ein neues Formular: Lädt der nächste Bildschirm noch,
  // behält React diesen unsichtbar samt «Gespeichert», und «Zurück» holte ihn
  // gesperrt wieder hervor.
  const [round, setRound] = useState(0)
  // Anderer Test, anderer Termin: neuer Bildschirm. Sonst blieben Werte stehen
  // und gingen an den Falschen. Für eine andere Person sorgt der Rahmen
  // (routes/screenKey.ts): Weicht nur der leere Platzhalter eines frischen
  // Geräts, bleibt stehen, was schon getippt ist. Ein eigener Schlüssel je
  // Person nähme es ohne Hinweis mit.
  const key = `${slug}|${searchParams.get('diagnostik') ?? ''}|${round}`
  return <TestRun key={key} onLeave={() => setRound((r) => r + 1)} />
}

function TestRun({ onLeave }: { onLeave: () => void }) {
  const { slug = '' } = useParams()
  const { t } = useTranslation()
  const locale = useLocale()
  const navigate = useNavigate()
  const { data, recordResult, bodyWeightAt, role, athletes, activeAthleteId, storageBlocked, switchAthlete, gone } = useAppData()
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
  // Der Entwurf hängt am Termin aus der Adresse, nie am vorgeschlagenen (runDraft.ts).
  // Beim Öffnen festgehalten: endet die Sitzung, bleibt es derselbe Entwurf.
  // Nur die Person kann eine neue Kennung bekommen haben; der Entwurf zieht mit (lib/draftMove.ts).
  const [draftOwner] = useState(draftAccount)
  const [draftDate] = useState(namedAssessment?.id ?? null)
  const draftKey = runDraftKey(draftPerson(gone, activeAthleteId), slug, draftDate, draftOwner)
  const [draft] = useState(() => {
    const stored = readRunDraft(draftKey)
    if (!stored?.recorded || !data.results.some((r) => r.id === stored.recorded!.resultId)) return stored
    // Schon im Bestand und gesichert: der Entwurf ist erledigt.
    if (storageBlocked) return stored
    writeRunDraft(draftKey, null)
    return null
  })
  // Aufgezeichnet, aber nicht gesichert: gesperrt anzeigen, nur noch sichern.
  const recorded = draft?.recorded && data.results.some((r) => r.id === draft.recorded!.resultId) ? draft.recorded : null
  // Für einen anderen Termin begonnen: nicht still dem jetzigen zuschlagen.
  const otherAppointment =
    namedAssessment == null && draft?.openId != null && openAssessment != null && draft.openId !== openAssessment.id
  const [useOpen, setUseOpen] = useState(otherAppointment ? false : (draft?.useOpen ?? true))
  const assessment = namedAssessment ?? (useOpen ? openAssessment : null)

  const test = getTest(slug)
  const [restored, setRestored] = useState(draft != null)
  const [defaultDay, setDefaultDay] = useState(() => (assessment ? assessment.performedOn : localDay()))
  const [values, setValues] = useState<Record<string, number | null>>(draft?.values ?? {})
  const [performedOn, setPerformedOn] = useState(draft?.performedOn ?? defaultDay)
  const [attempts, setAttempts] = useState<Record<string, number>[]>(draft?.attempts ?? [])
  const [selection, setSelection] = useState<AttemptSelection>(() => draft?.selection ?? defaultSelectionFor(slug))
  const [notes, setNotes] = useState(draft?.notes ?? '')
  const [measurementContext, setMeasurementContext] = useState<Partial<ValidatedContext>>(draft?.measurementContext ?? {})
  /** Aufgezeichnet: wohin danach, und zu welchem Termin. */
  const [saved, setSaved] = useState<{ resultId: string; to: string; assessmentId: string } | null>(recorded)
  /** Jemand hat den Hinweis aufs fehlende Gerät angetippt. */
  const [showDevice, setShowDevice] = useState(0)
  const [askDiscard, setAskDiscard] = useState(false)
  const [guideOpen, setGuideOpen] = useState(() => !data.results.some((r) => r.testSlug === slug))
  /** Bestätigung vor einem Maximaltest: je Test und Person, nie gespeichert. */
  const [confirmedFor, setConfirmedFor] = useState<string | null>(null)
  const protocolSpec = protocolSpecFor(slug)
  const asksMethod = methodChoicesFor(slug).length > 0
  const lastResult = data.results
    .filter((r) => r.testSlug === slug)
    .reduce<StoredResult | null>((a, r) => (a == null || r.performedAt > a.performedAt ? r : a), null)
  const [protocol, setProtocol] = useState<Partial<ProtocolInfo>>(draft?.protocol ?? {})
  /** Index des Versuchs -> Grund, warum er nicht zählt. */
  const [invalid, setInvalid] = useState<Record<number, string>>(draft?.invalid ?? {})

  // Was getippt ist, sichern; ein leeres Formular braucht keinen Entwurf.
  const touched =
    Object.values(values).some((v) => v != null) ||
    attempts.length > 0 ||
    notes !== '' ||
    performedOn !== defaultDay ||
    Object.values(measurementContext).some(Boolean) ||
    Object.values(protocol).some(Boolean)
  const openId = useOpen
    ? (openAssessment?.id ?? draft?.openId ?? null)
    : (draft?.openId ?? openAssessment?.id ?? null)
  const entryDraft = { values, attempts, invalid, selection, notes, performedOn, measurementContext, protocol, useOpen, openId }
  useEffect(() => {
    // Nach dem Speichern räumt der Effekt darunter auf.
    if (saved) return
    writeRunDraft(draftKey, touched ? entryDraft : null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, touched, saved, values, attempts, invalid, selection, notes, performedOn, measurementContext, protocol, useOpen, openId])

  // Erst weiter, wenn der Bestand wirklich geschrieben ist: `recordResult`
  // liefert auch bei vollem Speicher ein Ergebnis. Dann bleibt der Entwurf,
  // und der Bildschirm sagt es. Wer in der Zwischenzeit selbst weggeht, wird
  // nicht zurückgeholt (Abbau löscht den Zeitgeber).
  useEffect(() => {
    if (!saved || storageBlocked) return
    const open = new Set(data.assessments.filter((a) => a.status === 'in_progress').map((a) => a.id))
    const entry = (d: { values?: Record<string, number | null>; attempts?: Record<string, number>[] }) =>
      JSON.stringify([Object.entries(d.values ?? {}).filter(([, v]) => v != null).sort(), d.attempts ?? []])
    const mine = entry({ values, attempts })
    clearRunDrafts(draftKey, (other, d) =>
      other !== '' && other !== saved.assessmentId && open.has(other) && entry(d) !== mine)
    // Kurz die Bestätigung zeigen, dann weiter — ausser die Adresse ist schon
    // eine andere (dann selbst weggegangen).
    const here = window.location.pathname
    const timer = window.setTimeout(() => {
      const stayed = window.location.pathname === here
      flushSync(onLeave)
      if (stayed) navigate(saved.to)
    }, 700)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved, storageBlocked])

  const discard = () => {
    setValues({})
    setAttempts([])
    setInvalid({})
    setSelection(defaultSelectionFor(slug))
    setNotes('')
    // Der Haken ist wieder an: dann gilt auch wieder das Datum des Termins.
    const day = (namedAssessment ?? openAssessment)?.performedOn ?? localDay()
    setDefaultDay(day)
    setPerformedOn(day)
    setMeasurementContext({})
    setProtocol({})
    setUseOpen(true)
    setRestored(false)
  }
  const confirmDiscard = () => {
    setAskDiscard(false)
    discard()
    // Die Taste «Verwerfen» gibt es danach nicht mehr.
    requestAnimationFrame(() => document.getElementById('messdatum')?.focus())
  }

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

  // «Vorhandenes Ergebnis eintragen» führt direkt zur Erfassung.
  const { hash } = useLocation()
  useEffect(() => {
    if (hash !== '#ergebnis-erfassen') return
    // Ein Bild später: ein Zurücksetzen der Rollposition beim Seitenwechsel
    // liefe sonst danach und nähme den Sprung wieder zurück.
    const frame = requestAnimationFrame(() => {
      document.getElementById('ergebnis-erfassen')?.scrollIntoView({ block: 'start' })
      document.getElementById('messdatum')?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [hash])

  if (!test) {
    return (
      <Panel className="p-6">
        <h1 className="section-title">{t('tests.notFound')}</h1>
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link to="/tests">{t('actions.backToCatalog')}</Link>
        </Button>
      </Panel>
    )
  }

  const gated = needsEffortConfirmation(test)
  const time = timeNeeded(test.slug)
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
  const deviceIssue = issues.find((issue) => issue.field === 'equipment' && issue.severity === 'error')

  /**
   * Doppeltes Tippen (R11.6): `saved` sperrt den Knopf erst nach dem nächsten
   * Rendern. Zwei Auslösungen davor — ein prellender Finger, ein Doppelklick
   * in derselben Aufgabe — legten das Ergebnis zweimal an. Die Referenz
   * sperrt sofort.
   */
  const savingRef = useRef(false)
  const save = () => {
    if (saved) {
      // Nicht noch einmal aufzeichnen: den Bestand erneut schreiben. Der Wechsel
      // auf die aktive Person ändert nichts und sichert alles.
      switchAthlete(activeAthleteId)
      return
    }
    if (blocked || savingRef.current || focusUnreadable()) return
    // Noch einmal gespeichert für jemanden, den es hier nicht mehr gibt: derselbe Wert behält seinen Zeitpunkt, sonst läge er doppelt in der Sicherung.
    const again = gone.shown == null ? undefined : data.results.find((r) => r.testSlug === test.slug && resultDay(r.performedAt) === performedOn && JSON.stringify(r.values) === JSON.stringify(numericValues))
    const performedAt = again?.performedAt ?? measuredAt(performedOn, data.results)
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
      // Innerhalb eines Termins zurück zum Termin, sonst direkt in die
      // Auswertung (Konzept §14: «Speichern & auswerten»).
      const done = {
        resultId: result.id,
        to: assessment ? `/diagnostik/${assessment.id}` : `/ergebnis/${result.id}`,
        assessmentId: assessment?.id ?? '',
      }
      // Sofort vermerken: ein zweites Aufzeichnen darf es nicht geben.
      writeRunDraft(draftKey, { ...entryDraft, recorded: done })
      setSaved(done)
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
            disabled={saved != null}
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

      {otherAppointment && (
        <p className="mb-3 rounded-[var(--radius-sm)] bg-[var(--k-tone-note)] px-3 py-2 text-[13px] text-[color:var(--k-tone-note-ink)]" data-testid="draft-other-appointment">
          {t('entryDraft.otherAppointment')}
        </p>
      )}

      {namedAssessment && (
        <p className="mb-3 rounded-[var(--radius-sm)] bg-accent-quiet px-3 py-2 text-[13px] text-ink-secondary">
          {t('assessments.partOf', { title: namedAssessment.title ?? namedAssessment.performedOn })}
        </p>
      )}

      <ScreenHeader eyebrow={[t(`dimensions.${test.dimension}`), pick(test.equipment, locale)].filter((x) => x && x.length < 32).join(' / ')} title={pick(test.name, locale) ?? test.slug} intro={ownSummary(test, locale)} />

      <PhotoHero
        short
        className="mb-3 lg:max-w-3xl"
        testId="test-run-hero"
        motiv={motivFuer({ bewegung: test.slug, ansicht: 'held' })}
        motivName={pick(test.name, locale)}
        // Kurz: was ohne Zeitangabe dazukommt, steht ausgeschrieben gleich darunter.
        chip={time?.total ? timeSummary({ ...time, own: null, extra: [] }, t) + (time.own || time.extra.length > 0 ? ' + …' : '') : undefined}
        // Ohne Geräteangabe in Klammern: sie steht in der Kennung und im Titel.
        title={t('messen.measureTitle', { test: pick(test.name, locale)?.replace(/\s*\([^)]*\)$/, '') })}
      />

      <div className="grid items-start gap-3 lg:grid-cols-5 [&>*]:min-w-0">
        <div className="space-y-3 lg:col-span-3" data-testid="preparation">
          <Panel>
            <PreparationPanel test={test} part="short" inGuide={guideOpen} />
          </Panel>

          {/* Vor der ersten Messung offen: wer den Test nicht kennt, soll nichts suchen. */}
          <Fold
            key={slug}
            title={t('testDetail.guide')}
            hint={t('testDetail.guideHint')}
            open={t('testDetail.guideOpen')}
            defaultOpen={guideOpen}
            onToggle={setGuideOpen}
            testId="test-guide"
          >
            <PreparationPanel test={test} measuredOn={performedOn || undefined} part="more" inGuide={guideOpen} />
            <div className="border-t border-line">
              <ProcedurePanel test={test} bare />
            </div>
          </Fold>

          <Panel>
          <p className="px-[18px] py-3 text-[13px] text-ink-secondary">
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

          {/* Direkt über dem Haken bzw. über Start und Eingabe. */}
          <div className="border-t border-line p-3">
            <SafetyNotice test={test} field inGuide={guideOpen} />
          </div>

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
                if (saved) return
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
              // Stufe und Shuttle sind getrennte Felder: die Taste zählt ganze
              // Stufen, halbe bleiben von Hand möglich.
              step={1}
              min={stageField.min ?? 1}
              max={stageField.max ?? 99}
              label={t(`fields.${stageField.key}`)}
              locked={locked || saved != null}
              // «Zurücksetzen» (null) nimmt auch das Shuttle mit.
              onChange={(next) => setValues((current) => ({
                ...current,
                [stageField.key]: next,
                ...(next == null && test.fields.some((f) => f.key === 'shuttle') ? { shuttle: null } : {}),
              }))}
            />
          )}
          </Panel>
        </div>

        <Panel className="scroll-mt-20 lg:col-span-2" id="ergebnis-erfassen">
          <PanelHeader title={t('tests.enterResult')} />
          <div className="space-y-4 px-[18px] pb-[18px] [&_input.readout]:h-14 [&_input.readout]:text-[22px]">
            {restored && (
              <div className="flex flex-wrap items-center justify-between gap-x-3 rounded-[14px] bg-[var(--k-tone-note)] px-3 py-1 text-[13px] text-[color:var(--k-tone-note-ink)]">
                <span role="status" className="py-1.5">{t('entryDraft.restored')}</span>
                <button type="button" className="min-h-11 font-semibold underline underline-offset-2" onClick={() => setAskDiscard(true)}>
                  {t('entryDraft.discard')}
                </button>
              </div>
            )}
            {/* Nach dem Aufzeichnen gesperrt: eine Änderung ginge still verloren. */}
            <fieldset disabled={saved != null} className="min-w-0 space-y-4">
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
                className="mt-1.5 h-11 w-full field-box rounded-[14px] border bg-surface-raised px-3 text-[16px]"
              />
              {dayIssues.length > 0 && (
                <span id="messdatum-fehler" role="alert" className="mt-1 block text-[12px] text-critical">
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
                  // Aus Versuchen berechnet: angezeigt wird, was gespeichert wird.
                  value={aggregated?.[field.key] ?? values[field.key] ?? null}
                  readOnly={aggregated?.[field.key] != null}
                  note={aggregated?.[field.key] != null ? t('tests.fromAttempts') : undefined}
                  onChange={(v) => setValues((s) => ({ ...s, [field.key]: v }))}
                  required={field.required}
                  issues={issuesFor(issues, field.key)}
                />
              ) : (
                <div key={field.key}>
                <NumberField
                  label={t(`fields.${field.labelKey ?? field.key}`)}
                  unit={field.unit}
                  value={aggregated?.[field.key] ?? values[field.key] ?? (field.key === 'distanceM' ? prefill : null)}
                  readOnly={aggregated?.[field.key] != null}
                  note={aggregated?.[field.key] != null ? t('tests.fromAttempts') : undefined}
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
                className="flex gap-2 rounded-[14px] bg-[var(--k-tone-note)] px-3 py-2 text-[12px] leading-snug text-[color:var(--k-tone-note-ink)]"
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
                      <li key={key} className="flex flex-wrap justify-between gap-x-3 text-[13px]">
                        <span className="text-ink-secondary">
                          {t(metricLabelKey(test.slug, key))}
                          {/* Kennzeichnet Werte, deren Formel diese App
                              festgelegt hat und die noch durch eine belegte
                              zu ersetzen ist (§81). Ohne die Kennzeichnung
                              sähe eine gesetzte Zahl aus wie eine belegte. */}
                          {formulaFor(key)?.source === 'provisional' ? (
                            <span
                              title={t('tests.provisionalHint')}
                              className="ml-1.5 align-middle text-[12px] tracking-wide text-ink-muted"
                            >
                              {t('tests.provisional')}
                            </span>
                          ) : null}
                        </span>
                        <span className="readout text-right">{formatMetric(test, key, preview[key], locale)}</span>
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
              deviceError={deviceIssue && (touched || showDevice > 0) ? 'messgeraet-fehler' : undefined}
              jump={showDevice}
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
                className="mt-1.5 w-full resize-y field-box rounded-[14px] border bg-surface-raised px-3 py-2 text-[16px]"
              />
            </label>

            </fieldset>

            {overLimit && billing.limit && (
              <div className="mb-2">
                <LimitNotice limit={billing.limit} compact />
              </div>
            )}
            {consentMissing && (
              <p className="mb-2 rounded-[14px] bg-[var(--k-tone-note)] px-3 py-2 text-[13px] leading-snug text-[color:var(--k-tone-note-ink)]">
                {t('consent.blocked', {
                  name: activeAthlete?.name || activeAthlete?.profile.firstName || '',
                })}
              </p>
            )}
            {consentWarn && (
              <p className="mb-2 rounded-[14px] bg-[var(--k-tone-note)] px-3 py-2 text-[12px] leading-snug text-[color:var(--k-tone-note-ink)]">
                {t('consent.warn', {
                  name: activeAthlete?.name || activeAthlete?.profile.firstName || '',
                })}
              </p>
            )}

            <Button
              variant="primary"
              size="lg"
              className="min-h-[52px] w-full"
              disabled={saved ? !storageBlocked : blocked}
              onClick={save}
            >
              <Check size={15} strokeWidth={2.5} aria-hidden />
              {saved && !storageBlocked ? t('tests.saved') : t('tests.save')}
            </Button>
            {saved && storageBlocked && (
              <p role="alert" data-testid="entry-unsaved" className="rounded-[12px] bg-critical/10 px-3 py-2 text-[13px] text-ink-secondary">
                {t('storage.blocked')}
              </p>
            )}
            {blocked && !saved && deviceIssue && (
              <button type="button" id="messgeraet-fehler" className="min-h-11 w-full text-center text-[12px] text-critical underline underline-offset-2" onClick={() => setShowDevice((n) => n + 1)}>
                {t(deviceIssue.messageKey)}
              </button>
            )}
            {blocked && !saved && (!deviceIssue || issues.some((i) => i.severity === 'error' && i !== deviceIssue)) && (
              <p className="text-center text-[12px] text-ink-muted" role="status">
                {t('tests.fixErrors')}
              </p>
            )}
          </div>
        </Panel>
      </div>

      <Sheet open={askDiscard} onClose={() => setAskDiscard(false)} title={t('entryDraft.discard')}>
        <p className="text-[14px] leading-relaxed">{t('entryDraft.discardQuestion')}</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => setAskDiscard(false)}>{t('actions.cancel')}</Button>
          <Button variant="primary" onClick={confirmDiscard}>{t('entryDraft.discard')}</Button>
        </div>
      </Sheet>
    </>
  )
}
