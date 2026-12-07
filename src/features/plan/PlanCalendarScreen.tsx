import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, CalendarArrowDown, CalendarSync, Check, ChevronLeft, ChevronRight, MoveRight, Plus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Sheet } from '@/components/ui/Sheet'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { ReviewMark, useReviewState } from '@/features/plan/ReviewMark'
import { useAppData } from '@/lib/store/AppDataProvider'
import { planMode } from '@/domain/planMode'
import { calendarEvents, type CalendarEvent } from '@/domain/calendarEvents'
import { reminderSettingsOf } from '@/features/shared/profileContext'
import { addDays, blockEndDay, blockWeek, calendarDays, calendarWeek, missedOccurrences, mondayOf, moveOccurrence, moveWarnings, occurrences, overrideSession, resetOccurrence, weekdayOf, type CalendarDay, type Occurrence } from '@/domain/trainingBlock'
import { sessionName } from '@/features/plan/planText'
import { buildPlanIcs, type PlanIcsEvent } from '@/lib/export/ics'
import { exportPending, planEventUid, planExport } from '@/lib/export/icsSync'
import { readExportRecord, writeExportRecord } from '@/lib/calendarExport'
import { deviceTimeZone, localNow } from '@/lib/trainingReminders'
import { syncAssignedMoves } from '@/lib/assignSync'
import { newId, type StoredTrainingBlock } from '@/lib/store/localStore'
import type { ExternalTraining } from '@/lib/store/externalTrainingSchema'
import { downloadFile } from '@/lib/export/csv'
import { CalendarFeedPanel } from '@/features/plan/CalendarFeedPanel'
import { ExternalTrainingEditor } from '@/features/plan/ExternalTrainingEditor'
import { cn } from '@/lib/utils'
import { useLocale } from '@/features/shared/useLocale'
import './terra-planning.css'

/**
 * Plankalender: die Einheiten des Blocks mit echtem Datum — Woche, Monat, Phase.
 *
 * Verschieben ist frei: Termin antippen (oder ziehen) und einen Tag wählen,
 * auch über Wochengrenzen, bis zwei Wochen nach Blockende. Ein einzelner
 * Termin braucht keinen Grund — der Athlet plant seine Woche. Gesperrt sind
 * nur Erledigtes, die Vergangenheit und zwei Schlüsseleinheiten an einem Tag
 * (Planungsregel 1); alles andere steht als Hinweis da (harte Tage
 * hintereinander, Wettkampfnähe, voller Tag). Die ganze Serie auf einen
 * anderen Wochentag zu legen bleibt Coach Override mit Grund.
 */
const VIEWS = ['week', 'month', 'phase'] as const
type View = (typeof VIEWS)[number]
const dm = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`
const keyOf = (o: Pick<Occurrence, 'session' | 'planned'>) => `${o.session.id}|${o.planned}`
type ExternalEdit = { initial: ExternalTraining; expected: ExternalTraining | null; athleteId: string }

/** Ein Anlass neben den Einheiten: Wettkampf, Testtag, Diagnostiktermin, fällige Nachmessung. */
function EventChip({ e }: { e: CalendarEvent }) {
  const { t } = useTranslation()
  const labelKey = e.kind === 'benchmark_retest' ? 'benchmarkTraining.retest' :
    e.kind === 'pathway_retest' ? 'competitionLab.retestPlan' : `cal.ev.${e.kind}`
  const text = e.kind === 'retest' ? t(e.overdue ? 'cal.ev.retestOverdue' : 'cal.ev.retest', { n: e.count }) :
    [t(labelKey), e.label].filter(Boolean).join(' · ')
  const to = {
    test_day: `/trainer/testtag/${e.ref}`, assessment: `/diagnostik/${e.ref}`,
    retest: '/verlauf/erinnerungen', benchmark_retest: `/plan/benchmarks?benchmark=${encodeURIComponent(e.ref ?? '')}`,
    pathway_retest: `/plan/pfade#pathway-${encodeURIComponent(e.ref ?? '')}`, competition: null,
  }[e.kind]
  const cls = cn('inline-flex min-h-9 items-center rounded-pill border px-3 text-[12px]', e.kind === 'competition' ? 'border-warning text-warning' : e.overdue ? 'border-warning' : 'border-accent text-accent-text')
  return to ? <Link to={to} data-testid={`cal-ev-${e.kind}`} className={cls}>{text}</Link> : <span data-testid={`cal-ev-${e.kind}`} className={cls}>{text}</span>
}

function Card({ o, picked, missed, onPick }: { o: Occurrence; picked: boolean; missed: boolean; onPick: () => void }) {
  const { t } = useTranslation()
  const s = o.session
  return (
    <button
      type="button"
      draggable={!o.done}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', keyOf(o))
      }}
      onClick={onPick}
      aria-pressed={picked}
      data-testid={`cal-session-${s.id}`}
      data-planned={o.planned}
      className={cn('min-h-11 w-full rounded-md border px-3 py-2 text-left', picked ? 'border-accent bg-accent-quiet' : 'border-line bg-surface-raised', o.done && 'opacity-70', missed && 'border-dashed border-warning')}
    >
      <span className="flex items-center gap-2 font-display text-[14px] font-bold">
        {o.done && <Check size={14} aria-label={t('cal.done')} />}
        {o.time && <span className="readout text-accent-text" data-testid={`cal-time-${s.id}`}>{o.time}</span>}
        {sessionName(s, t)}
      </span>
      <span className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-ink-secondary">
        {s.plannedDurationMin != null && <span>{t('cal.minutes', { n: s.plannedDurationMin })}</span>}
        {s.highIntensity && <span>{t('cal.key')}</span>}
        {o.moved && <span className="text-accent-text" data-testid={`cal-moved-${s.id}`}>{t('cal.movedFrom', { date: dm(o.planned) })}</span>}
        {missed && <span className="text-warning">{t('cal.missed')}</span>}
        <span>{s.kind === 'own' ? t('own.tag') : s.evidenceStrength ? t('plan.evidence.strength', { level: t(`plan.strength.${s.evidenceStrength}`) }) : !o.done && !missed ? t('cal.open') : ''}</span>
      </span>
    </button>
  )
}

export function PlanCalendarScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { activeAthleteId, trainingBlocks, saveTrainingBlock: saveLocal, testDays, data, benchmarks, competitionLab,
    externalTraining, saveExternalTraining, removeExternalTraining } = useAppData()
  // Zugewiesener Block: Verschiebungen dem Trainer melden, wenn der Athlet es freigegeben hat (Bereich 17).
  const saveTrainingBlock = (b: StoredTrainingBlock) => {
    saveLocal(b)
    if (b.assignmentId) void syncAssignedMoves(b).catch(() => undefined)
  }
  const block = trainingBlocks.find((b) => b.status === 'active') ?? null
  const review = useReviewState(block)
  const today = localNow().slice(0, 10)
  const timeZone = deviceTimeZone()
  const [view, setView] = useState<View>('week')
  const [anchor, setAnchor] = useState<string | null>(null)
  const [pickedKey, setPickedKey] = useState<string | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  const [series, setSeries] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  /** Uhrzeit für den gewählten Termin: `undefined` = unverändert, '' = ohne Uhrzeit. */
  const [timeDraft, setTimeDraft] = useState<string | undefined>(undefined)
  /** Gerade exportiert (Hinweis «Datei öffnen»); zugleich Anlass, den Merkzettel neu zu lesen. */
  const [exported, setExported] = useState<{ changed: number; cancelled: number } | null>(null)
  const [externalEdit, setExternalEdit] = useState<ExternalEdit | null>(null)
  const [externalUndo, setExternalUndo] = useState<{ entry: ExternalTraining; athleteId: string } | null>(null)
  const [externalError, setExternalError] = useState(false)

  if (planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'off') return <EmptyState title={t('plan.title')} body={t('plan.off')} />

  const end = block ? blockEndDay(block) : today
  const shown = anchor ?? (block && today < block.startDay ? block.startDay : today > end ? end : today)
  const all = block ? occurrences(block, today) : []
  const edit = externalEdit?.athleteId === activeAthleteId ? externalEdit : null
  const undo = externalUndo?.athleteId === activeAthleteId ? externalUndo.entry : null
  const openExternal = (entry?: ExternalTraining) => {
    reset()
    setExternalEdit({ athleteId: activeAthleteId, expected: entry ?? null, initial: entry ?? {
      id: newId(), title: '', date: shown, time: null, durationMin: null, skipped: false,
    } })
  }
  const scheduledExternal = externalTraining.filter((entry) => !entry.skipped)
  const externalOn = (day: string) => externalTraining.filter((entry) => entry.date === day)
    .sort((a, b) => (a.time ?? '24:00').localeCompare(b.time ?? '24:00'))
  const picked = all.find((o) => keyOf(o) === pickedKey) ?? null
  const missed = block ? missedOccurrences(block, today) : []
  const isMissed = (o: Occurrence) => !o.done && o.date < today
  const recurring = picked != null && picked.session.weekFrom !== picked.session.weekTo

  const reset = () => {
    setPickedKey(null)
    setTarget(null)
    setSeries(false)
    setReason('')
    setError(null)
    setTimeDraft(undefined)
  }
  const choose = (o: Occurrence) => {
    if (keyOf(o) === pickedKey) return reset()
    reset()
    if (o.done) return setError(t('cal.err.done'))
    setPickedKey(keyOf(o))
  }
  const pickTarget = (date: string) => {
    setTarget(date)
    setError(null)
  }
  const timeValue = timeDraft === undefined ? undefined : timeDraft === '' ? null : timeDraft
  const timeChanged = picked != null && timeValue !== undefined && timeValue !== picked.time
  const confirm = () => {
    if (!block || !picked || (target == null && !timeChanged)) return
    const now = new Date().toISOString()
    if (target == null) {
      // Nur die Uhrzeit dieses Termins.
      const r = moveOccurrence(block, picked.session.id, picked.planned, picked.date, today, now, timeValue)
      if (!r.ok) return setError(t(`cal.err.${r.error}`))
      saveTrainingBlock(r.block)
      return reset()
    }
    if (series) {
      const r = overrideSession(block, picked.session.id, { day: weekdayOf(target) }, reason, now)
      if (!r.ok) return setError(t(`cal.err.${r.error}`))
      saveTrainingBlock(r.block)
    } else {
      const r = moveOccurrence(block, picked.session.id, picked.planned, target, today, now, timeValue)
      if (!r.ok) return setError(t(`cal.err.${r.error}`))
      saveTrainingBlock(r.block)
    }
    setAnchor(target)
    reset()
  }
  const catchUp = (o: Occurrence) => {
    if (!block) return
    const r = moveOccurrence(block, o.session.id, o.planned, today, today, new Date().toISOString())
    if (!r.ok) return setError(t(`cal.err.${r.error}`))
    saveTrainingBlock(r.block)
    setAnchor(today)
  }
  const unmove = () => {
    if (!block || !picked) return
    saveTrainingBlock(resetOccurrence(block, picked.session.id, picked.planned, new Date().toISOString()))
    reset()
  }
  const dropOn = (date: string, key: string) => {
    const o = all.find((x) => keyOf(x) === key)
    if (!o || o.date === date) return
    // Das Bedienfeld öffnet sich erst nach dem Loslassen. Beim Ziehen bleiben die Tagesflächen an ihrer Position.
    reset()
    setPickedKey(key)
    pickTarget(date)
  }
  // Kalenderdatei (Schema 47: Uhrzeit als Wanduhrzeit mit TZID der Gerätezeitzone, Alarm nach der Erinnerung des Blocks).
  // Feste UID je Termin, SEQUENCE/LAST-MODIFIED aus dem Merkzettel des letzten Exports (lib/export/icsSync.ts).
  const uidOf = (o: Occurrence) => planEventUid(block?.id ?? '', o.session.id, o.planned, o.week, block?.rotation === true)
  const alarm = block?.reminder ? { minutesBefore: block.reminder.leadMin, dayAt: block.reminder.dayAt } : null
  const icsEvents: PlanIcsEvent[] = all.filter((o) => !o.done && o.date >= today).map((o) => ({ uid: uidOf(o), date: o.date, title: sessionName(o.session, t), description: [t(`plan.intent.${o.session.primaryIntent}`), o.session.plannedDurationMin != null ? t('cal.minutes', { n: o.session.plannedDurationMin }) : ''].filter(Boolean).join(' · '), time: o.time ?? null, durationMin: o.session.plannedDurationMin, alarm }))
  const keepUids = new Set(all.map(uidOf))
  const lastExport = readExportRecord()
  const pending = exportPending(icsEvents, keepUids, lastExport, today)
  const exportIcs = () => {
    const now = new Date()
    const plan = planExport(icsEvents, keepUids, readExportRecord(), today, now.toISOString())
    downloadFile('kydon-trainingsplan.ics', buildPlanIcs(plan.events, now, timeZone), 'text/calendar')
    writeExportRecord(plan.record)
    setExported({ changed: plan.changed, cancelled: plan.cancelled })
  }

  const monday = mondayOf(shown)
  const eventSources = {
    competition: data.profile.competition, testDays, assessments: data.assessments, results: data.results,
    settings: reminderSettingsOf(data.profile),
    benchmarkRetests: benchmarks.flatMap((entry) => entry.retestOn ? [{ id: entry.id, date: entry.retestOn, title: entry.title }] : []),
    pathwayRetests: competitionLab?.pathways.flatMap((entry) => entry.retestOn && !entry.retestedOn ?
      [{ id: entry.id, date: entry.retestOn, title: entry.title }] : []),
  }
  const week = block ? blockWeek(block, monday) : null
  const weekLabel = typeof week === 'number' && block ? t('cal.weekOf', { n: week, of: block.weeks }) : week == null ? t('cal.v.week') : week === 'before' ? t('cal.beforeBlock') : t('cal.afterBlock')
  const warnings = block && picked && !series && (target != null || timeChanged)
    ? moveWarnings(block, picked.session.id, picked.planned, target ?? picked.date, timeValue, scheduledExternal)
    : []

  const dayCell = (c: CalendarDay) => {
    const dayEvents = events.get(c.date) ?? []
    const external = externalOn(c.date)
    return (
      <li
        key={c.date}
        data-testid={`cal-day-${c.weekday}`}
        data-date={c.date}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => dropOn(c.date, e.dataTransfer.getData('text/plain'))}
        className={cn('planning-calendar-day', target === c.date && 'bg-accent-quiet')}
        aria-current={c.date === today ? 'date' : undefined}
      >
        <div className="planning-calendar-date">
          <time dateTime={c.date} className="readout text-base font-semibold">{dm(c.date)}</time>
          <span className="text-xs text-ink-secondary">{t(`plan.day.${c.weekday}`)}</span>
          {c.date === today && <span className="font-semibold text-accent-text">{t('cal.today')}</span>}
          {block?.eventDay === c.date && <span className="text-warning" data-testid="cal-event">{t('cal.event')}</span>}
        </div>
        <div className="min-w-0 space-y-2">
          {picked && picked.date !== c.date && c.date >= today && (
            <button type="button" data-testid={`cal-move-${c.weekday}`} aria-pressed={target === c.date} onClick={() => pickTarget(c.date)} className={cn('min-h-11 rounded-md border px-3 text-[12px]', target === c.date ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line')}>
              {t('cal.moveHere')}
            </button>
          )}
          {dayEvents.length > 0 && (
            <div className="flex flex-wrap gap-1.5" data-testid={`cal-events-${c.date}`}>
              {dayEvents.map((e) => <EventChip key={`${e.kind}${e.ref ?? ''}`} e={e} />)}
            </div>
          )}
          {block && c.items.length === 0 && dayEvents.length === 0 && !external.some((entry) => !entry.skipped) && <p className="text-xs text-ink-muted">{t('cal.rest')}</p>}
          {c.items.map((o) => <Card key={keyOf(o)} o={o} picked={keyOf(o) === pickedKey} missed={isMissed(o)} onPick={() => choose(o)} />)}
          {external.map((entry) => <button type="button" className={cn('block min-h-11 w-full rounded-md border border-line px-3 py-2 text-left', entry.skipped ? 'border-dashed text-ink-secondary' : 'bg-surface-raised')} key={entry.id}
            data-testid="cal-external-entry" onClick={() => openExternal(entry)}>
            <span className="block break-words text-sm font-semibold">{entry.time && <span className="readout mr-2 text-accent-text">{entry.time}</span>}{entry.title}</span>
            <span className="mt-1 block text-xs text-ink-secondary">{[t('cal.external.title'), entry.durationMin != null ? t('cal.minutes', { n: entry.durationMin }) : null, entry.skipped ? t('cal.external.skipped') : null].filter(Boolean).join(' · ')}</span>
          </button>)}
        </div>
      </li>
    )
  }

  const monthFirst = `${shown.slice(0, 7)}-01`
  const monthStart = mondayOf(monthFirst)
  const nextMonth = (() => {
    const d = new Date(`${monthFirst}T00:00:00Z`)
    d.setUTCMonth(d.getUTCMonth() + 1)
    return d.toISOString().slice(0, 10)
  })()
  const prevMonth = (() => {
    const d = new Date(`${monthFirst}T00:00:00Z`)
    d.setUTCMonth(d.getUTCMonth() - 1)
    return d.toISOString().slice(0, 10)
  })()
  const days = (from: string, count: number) => block ? calendarDays(block, from, count, today) : Array.from({ length: count }, (_, i): CalendarDay => {
    const date = addDays(from, i)
    return { date, weekday: weekdayOf(date), items: [] }
  })
  const monthDays = days(monthStart, Math.ceil((Date.parse(`${nextMonth}T00:00:00Z`) - Date.parse(`${monthStart}T00:00:00Z`)) / 86_400_000 / 7) * 7)

  const rangeFrom = view === 'month' ? monthStart : monday
  const rangeTo = view === 'month' ? addDays(monthStart, monthDays.length - 1) : addDays(monday, 6)
  const events = calendarEvents(eventSources, rangeFrom, rangeTo, today, block?.eventDay)

  return (
    <div className="planning-layout" data-testid="plan-calendar">
      <ScreenHeader eyebrow={t('planHub.eyebrow')} title={t('cal.title')} intro={t('cal.intro')} />
      {timeZone && <p className="mb-3 text-xs text-ink-secondary" data-testid="cal-time-zone">{t('cal.time.zone', { zone: timeZone })}</p>}
      {block ? <div className="mb-3"><ReviewMark state={review} testId="cal-unreviewed" /></div> : (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3" data-testid="cal-no-block">
          <p className="text-sm text-ink-secondary">{t('cal.noBlock')}</p>
          <Link to="/plan/waehlen" className="inline-flex min-h-11 items-center text-sm font-semibold text-accent-text">{t('planHub.empty.cta')}</Link>
        </div>
      )}
      <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label={t('cal.view')}>
        {VIEWS.filter((v) => block || v !== 'phase').map((v) => (
          <button key={v} type="button" aria-pressed={view === v} data-testid={`cal-view-${v}`} onClick={() => setView(v)} className={cn('min-h-11 rounded-pill border px-4 text-[13px]', view === v ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line')}>
            {t(`cal.v.${v}`)}
          </button>
        ))}
        <button type="button" onClick={() => setAnchor(today)} data-testid="cal-today" className="min-h-11 rounded-pill border border-line px-4 text-[13px]">{t('cal.today')}</button>
        <Button type="button" variant="outline" data-testid="cal-external-new" onClick={() => openExternal()}><Plus size={16} aria-hidden />{t('cal.external.add')}</Button>
        {block && <button type="button" onClick={exportIcs} data-testid="cal-ics" className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-pill border border-line px-4 text-[13px]"><CalendarArrowDown size={16} aria-hidden />{t('cal.ics')}</button>}
      </div>
      {undo && <div className="panel mb-3 flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm" data-testid="cal-external-undo">
        <p role="status">{t('cal.external.removed', { title: undo.title })}</p>
        <Button type="button" variant="outline" onClick={() => {
          if (!saveExternalTraining(undo, null)) return setExternalError(true)
          setExternalUndo(null)
        }}>{t('terraPlanning.undo')}</Button>
        {externalError && <p role="alert" className="text-warning">{t('cal.external.saveError')}</p>}
      </div>}
      <Sheet open={edit != null} onClose={() => setExternalEdit(null)} title={t('cal.external.title')} testId="cal-external-editor">
        {edit && <ExternalTrainingEditor key={edit.initial.id} initial={edit.initial} existing={edit.expected != null} scheduled={[
          ...scheduledExternal.filter((entry) => entry.id !== edit.initial.id),
          ...all.filter((entry) => !entry.done).map((entry) => ({
            date: entry.date, time: entry.time, durationMin: entry.session.plannedDurationMin, title: sessionName(entry.session, t),
          })),
        ]} onSave={(entry) => {
          if (!saveExternalTraining(entry, edit.expected)) return false
          setAnchor(entry.date)
          setView('week')
          setExternalEdit(null)
          return true
        }} onCopy={(entry) => setExternalEdit({ athleteId: activeAthleteId, expected: null, initial: { ...entry, id: newId(), skipped: false } })}
        onRemove={() => {
          if (!edit.expected || !removeExternalTraining(edit.expected)) return false
          setExternalError(false)
          setExternalUndo({ entry: edit.expected, athleteId: activeAthleteId })
          setExternalEdit(null)
          return true
        }} />}
      </Sheet>

      {pending && (
        <Panel className="mb-3 border-accent" data-testid="cal-sync">
          <PanelHeader title={t('cal.sync.title')} />
          <div className="px-4 pb-4">
            <p className="mb-3 text-[13px] text-ink-secondary">{t('cal.sync.note')}</p>
            <button type="button" onClick={exportIcs} data-testid="cal-sync-update" className="inline-flex min-h-11 items-center gap-1.5 rounded-pill bg-accent px-5 text-[13px] font-semibold text-accent-ink"><CalendarSync size={16} aria-hidden />{t('cal.sync.update')}</button>
          </div>
        </Panel>
      )}
      {exported && !pending && (
        <p role="status" className="mb-3 text-[12px] text-ink-secondary" data-testid="cal-sync-done">
          {t('cal.sync.done')}{exported.cancelled > 0 ? ` ${t('cal.sync.cancelled', { count: exported.cancelled })}` : ''}
        </p>
      )}

      {missed.length > 0 && (
        <Panel className="mb-3 border-warning" data-testid="cal-missed">
          <PanelHeader title={t('cal.missedTitle', { n: missed.length })} note={t('cal.missedNote')} />
          <ul className="px-4 pb-3">
            {missed.slice(0, 6).map((o) => (
              <li key={keyOf(o)} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2 first:border-t-0">
                <span className="text-[13px]"><span className="font-semibold">{sessionName(o.session, t)}</span> · {t(`plan.day.${weekdayOf(o.date)}`)} {dm(o.date)}</span>
                <span className="flex gap-2">
                  <button type="button" onClick={() => catchUp(o)} data-testid={`cal-catchup-${o.session.id}`} className="min-h-11 rounded-pill bg-accent px-4 text-[12px] font-semibold text-accent-ink">{t('cal.catchUpToday')}</button>
                  <button type="button" onClick={() => { choose(o); setAnchor(today); setView('week') }} data-testid={`cal-catchpick-${o.session.id}`} className="min-h-11 rounded-pill border border-line px-4 text-[12px]">{t('cal.pickDay')}</button>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {view === 'week' && (
        <>
          <div className="mb-3 flex items-center justify-between">
            <button type="button" aria-label={t('cal.prev')} onClick={() => setAnchor(addDays(monday, -7))} data-testid="cal-prev" className="min-h-11 min-w-11"><ChevronLeft size={20} /></button>
            <p className="text-center font-display text-[16px] font-bold" data-testid="cal-week">{weekLabel}<span className="block text-[12px] font-normal text-ink-secondary">{dm(monday)}–{dm(addDays(monday, 6))}</span></p>
            <button type="button" aria-label={t('cal.next')} onClick={() => setAnchor(addDays(monday, 7))} data-testid="cal-next" className="min-h-11 min-w-11"><ChevronRight size={20} /></button>
          </div>
          <ul className="planning-calendar-agenda panel">{days(monday, 7).map(dayCell)}</ul>
        </>
      )}

      {view === 'month' && (
        <div data-testid="cal-month">
          <div className="mb-3 flex items-center justify-between">
            <button type="button" aria-label={t('cal.prevMonth')} onClick={() => setAnchor(prevMonth)} data-testid="cal-prev-month" className="min-h-11 min-w-11"><ChevronLeft size={20} /></button>
            <p className="font-display text-[16px] font-bold" data-testid="cal-month-label">{new Date(`${monthFirst}T00:00:00Z`).toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })}</p>
            <button type="button" aria-label={t('cal.nextMonth')} onClick={() => setAnchor(nextMonth)} data-testid="cal-next-month" className="min-h-11 min-w-11"><ChevronRight size={20} /></button>
          </div>
          <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[11px] text-ink-secondary">{[1, 2, 3, 4, 5, 6, 7].map((d) => <span key={d}>{t(`plan.day.${d}`)}</span>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {monthDays.map((c) => {
              const inMonth = c.date.slice(0, 7) === monthFirst.slice(0, 7)
              const canTarget = picked != null && picked.date !== c.date && c.date >= today
              const external = externalOn(c.date)
              return (
                <button
                  key={c.date}
                  type="button"
                  data-testid={`cal-mday-${c.date}`}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => dropOn(c.date, e.dataTransfer.getData('text/plain'))}
                  onClick={() => (canTarget ? pickTarget(c.date) : (setAnchor(c.date), setView('week')))}
                  aria-current={c.date === today ? 'date' : undefined}
                  aria-label={`${t(`plan.day.${c.weekday}`)} ${c.date}${c.items.length ? ` · ${c.items.length}` : ''}${(events.get(c.date) ?? []).map((e) => ` · ${t(`cal.ev.${e.kind}`)}`).join('')}${external.length ? ` · ${t('cal.external.title')}` : ''}`}
                  className={cn('flex min-h-14 flex-col items-center justify-between rounded-md border p-1 text-[11px]', c.date === today ? 'border-accent' : 'border-line', !inMonth && 'opacity-40', target === c.date && 'bg-accent-quiet', canTarget && 'border-dashed')}
                >
                  <span className={cn(block?.eventDay === c.date && 'font-bold text-warning')}>{c.date.slice(8, 10)}</span>
                  {(events.get(c.date) ?? []).length > 0 && <span className="flex gap-0.5" data-testid={`cal-mev-${c.date}`}>{(events.get(c.date) ?? []).map((e) => <span key={`${e.kind}${e.ref ?? ''}`} className={cn('h-1.5 w-1.5', e.kind === 'competition' ? 'bg-warning' : 'bg-accent')} aria-hidden />)}</span>}
                  <span className="flex flex-wrap justify-center gap-0.5">
                    {c.items.map((o) => <span key={keyOf(o)} className={cn('h-2 w-2 rounded-full', o.done ? 'bg-accent' : isMissed(o) ? 'border border-warning' : 'border border-accent', o.session.highIntensity && !o.done && 'bg-accent/40')} />)}
                    {external.map((entry) => <span key={entry.id} className={cn('size-2 border border-accent', !entry.skipped && 'bg-accent')} aria-hidden />)}
                  </span>
                </button>
              )
            })}
          </div>
          <p className="mt-2 text-[11px] text-ink-muted">{t('cal.monthHint')}</p>
        </div>
      )}

      {view === 'phase' && block && (
        <Panel data-testid="cal-phase">
          <PanelHeader title={t(`plan.phase.${block.phase}`)} />
          <ul>
            {Array.from({ length: block.weeks }, (_, i) => i + 1).map((w) => {
              const list = calendarWeek(block, w).flatMap((c) => c.sessions)
              return (
                <li key={w} className="border-t border-line px-4 py-2 first:border-t-0">
                  <button type="button" onClick={() => { setAnchor(addDays(block.startDay, (w - 1) * 7)); setView('week') }} className="w-full text-left" data-testid={`cal-phase-week-${w}`}>
                    <span className="font-display text-[14px] font-bold">{t('cal.weekShort', { n: w })}</span>
                    <span className="ml-2 text-[12px] text-ink-secondary">{t('cal.count', { done: list.filter((x) => x.done).length, total: list.length })}</span>
                    <span className="block text-[12px] text-ink-muted">{[...new Set(list.map((x) => t(`plan.intent.${x.session.primaryIntent}`)))].join(' · ')}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </Panel>
      )}

      {/* Kalender-Abo (webcal): eine Richtung, braucht Konto und Netz. */}
      {block && <CalendarFeedPanel block={block} />}

      {/*
        Das Verschiebe-Feld klebt knapp über der Navigationsleiste (am Desktop,
        ohne Leiste, knapp über dem Rand). Der Abstand ist kleiner als der
        Leerraum, den die Hülle unter dem Inhalt freihält — ganz unten liegt das
        Feld deshalb unter dem Kalender, nicht darauf. Auf niedrigen Bildschirmen
        (Telefon quer) klebt es gar nicht: Leiste und Feld liessen dort kaum
        Platz für den Kalender. Das Kleben macht
        der Rahmen, nicht das Panel: `float` setzt `position: relative`, und
        zusammen mit `bottom-24` schob das das Feld fest um 96 px nach oben —
        über die letzte Monatszeile, genau die Tage, die man antippen will.
      */}
      {block && (picked || error) && (
        <div className="sticky bottom-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom)+0.5rem)] z-10 mt-4 lg:bottom-4 [@media(max-height:560px)]:static" data-testid="cal-move-frame">
        <Panel float className="border-accent" data-testid="cal-move">
          <div className="space-y-2 px-4 py-4">
            {picked && (
              <p className="text-[14px]">
                {target == null
                  ? t(block.rotation ? 'cal.pickTarget' : 'cal.time.pickTarget', { intent: sessionName(picked.session, t) })
                  : series
                    ? t('cal.moveSeriesTo', { intent: sessionName(picked.session, t), day: t(`plan.day.${weekdayOf(target)}`) })
                    : <><span className="font-semibold">{sessionName(picked.session, t)}</span> {dm(picked.date)} <MoveRight size={14} aria-hidden className="inline" /> {t(`plan.day.${weekdayOf(target)}`)} {dm(target)}</>}
              </p>
            )}
            {picked && recurring && (
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('cal.mode')}>
                <button type="button" role="radio" aria-checked={!series} onClick={() => setSeries(false)} data-testid="cal-mode-single" className={cn('min-h-11 rounded-pill border px-4 text-[12px]', !series ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line')}>{t('cal.modeSingle')}</button>
                <button type="button" role="radio" aria-checked={series} onClick={() => setSeries(true)} data-testid="cal-mode-series" className={cn('min-h-11 rounded-pill border px-4 text-[12px]', series ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line')}>{t('cal.modeSeries')}</button>
              </div>
            )}
            {warnings.length > 0 && (
              <ul className="space-y-1 text-[13px]" data-testid="cal-warnings" aria-live="polite">
                {warnings.map((w) => <li key={w} className="flex items-start gap-2"><AlertTriangle size={14} aria-hidden className="mt-0.5 shrink-0 text-warning" />{t(`cal.warn.${w}`)}</li>)}
              </ul>
            )}
            {picked && !picked.done && !series && !block.rotation && (
              <label className="flex flex-wrap items-center gap-2 text-[13px]">
                <span className="label-tag">{t('cal.time.occurrence')}</span>
                <input type="time" value={timeDraft ?? picked.time ?? ''} onChange={(e) => { setTimeDraft(e.target.value); setError(null) }} data-testid="cal-time-input" className="min-h-11 rounded-md border border-line bg-surface px-3 text-[16px]" />
                {(timeDraft ?? picked.time ?? '') !== '' && <button type="button" onClick={() => setTimeDraft('')} data-testid="cal-time-clear" className="min-h-11 px-2 text-[12px] text-ink-secondary underline underline-offset-2">{t('cal.time.clear')}</button>}
              </label>
            )}
            {picked && target != null && series && (
              <label className="block text-[13px]">
                <span className="label-tag">{t('block.reason')}</span>
                <input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} data-testid="cal-reason" className="mt-1.5 block min-h-11 w-full rounded-md border border-line bg-surface px-3 text-[16px]" />
              </label>
            )}
            <div className="flex flex-wrap gap-2">
              {picked && (target != null || timeChanged) && <button type="button" data-testid="cal-confirm" onClick={confirm} className="min-h-11 rounded-pill bg-accent px-5 text-[13px] font-semibold text-accent-ink">{t('cal.confirm')}</button>}
              {picked && !picked.done && <Link to={`/plan/heute?s=${encodeURIComponent(picked.session.id)}&d=${picked.planned}`} data-testid="cal-do-now" className="inline-flex min-h-11 items-center rounded-pill border border-accent px-4 text-[13px] font-semibold text-accent-text">{t('start.doNow')}</Link>}
              {picked && !series && (block.moves ?? []).some((m) => m.sessionId === picked.session.id && m.from === picked.planned) && <button type="button" data-testid="cal-unmove" onClick={unmove} className="min-h-11 rounded-pill border border-line px-4 text-[13px]">{t('cal.unmove', { date: dm(picked.planned) })}</button>}
              <button type="button" onClick={reset} data-testid="cal-cancel" className="min-h-11 px-3 text-[13px] text-ink-secondary underline underline-offset-2">{t('cal.cancel')}</button>
            </div>
            {error && <p role="alert" className="text-[13px] text-accent-text" data-testid="cal-error">{error}</p>}
            <p className="text-[11px] text-ink-muted">{series ? t('cal.seriesNote') : t('cal.singleNote')}</p>
          </div>
        </Panel>
        </div>
      )}
    </div>
  )
}
