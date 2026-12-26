import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { PhotoHero } from '@/components/ui/PhotoHero'
import { disciplineById } from '@/data/sportProfiles'
import { motivFuer } from '@/data/motive'
import { pick } from '@/i18n/pick'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { CheckedNumberInput } from '@/components/ui/CheckedNumberInput'
import { TapScale } from '@/components/ui/TapScale'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate, formatNumber, formatSigned } from '@/lib/format'
import { newId } from '@/lib/store/localStore'
import { useAppData } from '@/lib/store/AppDataProvider'
import { ageAllows, hasConsent, peakSummary, photosOfDay } from '@/domain/health'
import { PEAK_STAGES } from '@/lib/store/schema'
import type { StoredPeakDay, StoredPeakWeek } from '@/lib/store/localStore'
import { focusInvalid } from '@/lib/focusUnreadable'
import { cn } from '@/lib/utils'
import { localDay } from '@/domain/diary'

/**
 * Peak Week als PROTOKOLL.
 *
 * Was hier steht, ist beobachtet: Gewicht am Morgen, die eigene
 * Einschätzung des Aussehens, der Verdauungskomfort, die Posing-Minuten.
 *
 * WAS HIER NICHT STEHT, mit Absicht: Vorgaben für Wasser, Natrium oder
 * Kohlenhydrate. Sie wären eine Empfehlung (§81) — und anders als bei
 * Trainingsempfehlungen hätte eine falsche Wasser- oder Elektrolytvorgabe in
 * der Woche vor einem Wettkampf ein echtes gesundheitliches Risiko. Das
 * Coaching-System v4 hat sie ebenfalls nicht ausgegeben, und das war richtig.
 *
 * Der «Look» ist ausdrücklich eine Heuristik: eine Selbstangabe von 1 bis 10,
 * aus der die App nichts ableitet. Aus einer einzigen Peak Week lässt sich
 * kein Zusammenhang lesen, und die App behauptet auch keinen.
 */
export function PeakWeekScreen() {
  // Geöffnetes und Getipptes gehört der Person: beim Wechsel beginnt der Bildschirm neu.
  const { activeAthleteId } = useAppData()
  return <PeakWeeks key={activeAthleteId} />
}

/** Ohne die Stufe: was protokolliert ist, bleibt lesbar und löschbar. */
export function OwnPeakWeeks() {
  const { activeAthleteId, peakWeeks } = useAppData()
  return peakWeeks.length === 0 ? null : <PeakWeeks key={activeAthleteId} closed />
}

function PeakWeeks({ closed = false }: { closed?: boolean }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, peakWeeks, savePeakWeek, deletePeakWeek } = useAppData()
  const [openId, setOpenId] = useState<string | null>(peakWeeks[0]?.id ?? null)
  const [creating, setCreating] = useState(false)
  const sorted = [...peakWeeks].sort((a, b) => b.eventDate.localeCompare(a.eventDate))
  const open = sorted.find((w) => w.id === openId) ?? null
  // Schutzregel (KYDON, nicht wissenschaftlich geprüft): Neues nur ab 18; Vorhandenes bleibt lesbar und löschbar.
  const adult = ageAllows(data.profile.birthDate)
  const writable = adult && !closed
  const today = localDay()
  // Der nächste Termin trägt die Bildkarte.
  const next = [...peakWeeks].filter((w) => w.eventDate >= today).sort((a, b) => a.eventDate.localeCompare(b.eventDate))[0]
  const daysToNext = next ? peakSummary(next).daysToEvent : null

  const create = (name: string, eventDate: string) => {
    const at = new Date().toISOString()
    const week: StoredPeakWeek = { id: newId(), name: name.trim().slice(0, 80), eventDate, days: [], note: '', createdAt: at, updatedAt: at }
    savePeakWeek(week)
    setOpenId(week.id)
    setCreating(false)
  }

  return (
    <>
      <ScreenHeader eyebrow={t('v17.tb.compEyebrow')} title={t('v17.tb.compTitle')} intro={t('peak.intro')} />

      <PhotoHero
        className="mb-4"
        testId="comp-hero"
        motiv={motivFuer({ sport: data.profile.disciplineId ?? undefined, ansicht: 'held' })}
        chip={pick(disciplineById(data.profile.disciplineId)?.name, locale) ?? undefined}
        title={next ? next.name || t('peak.unnamed') : t('v17.tb.setDate')}
        sub={next && daysToNext != null ? `${formatDate(next.eventDate, locale)} · ${t('peak.inDays', { count: daysToNext })}` : t('v17.tb.countDays')}
        go={adult ? t('v17.tb.addEvent') : undefined}
        onGo={() => {
          setCreating(true)
          requestAnimationFrame(() => document.querySelector('[data-testid="peak-form"]')?.scrollIntoView({ block: 'center' }))
        }}
        goTestId="comp-hero-add"
      />

      {!adult && !closed && (
        <Panel className="mb-4" data-testid="peak-age">
          <div className="px-4 py-3 text-[13px] leading-relaxed">
            <p className="max-w-[62ch] text-ink-secondary">{t('peak.age')}</p>
            <Button asChild variant="outline" size="sm" className="mt-3">
              <Link to="/profil">{t('nav.profile')}</Link>
            </Button>
          </div>
        </Panel>
      )}

      <h2 className="section-title mt-4 mb-[11px]">{t('v17.tb.planning')}</h2>
      <MonthView today={today} events={peakWeeks.map((w) => w.eventDate)} />

      <Panel className="mt-4 mb-4">
        <PanelHeader
          title={t('peak.events')}
          subtitle={t('peak.eventsHint')}
          action={
            writable ? (
              <Button type="button" variant="primary" size="sm" onClick={() => setCreating((v) => !v)}>
                <Plus size={13} aria-hidden />
                {t('peak.new')}
              </Button>
            ) : undefined
          }
        />
        <div className="px-4 py-3">
          {writable && creating && <NewWeek onCreate={create} onCancel={() => setCreating(false)} />}
          {sorted.length === 0 && !creating && <p className="text-[13px] text-ink-secondary">{t('peak.empty')}</p>}
          <ul className="divide-y divide-line">
            {sorted.map((w) => {
              const s = peakSummary(w)
              return (
                <li key={w.id} className="flex flex-wrap items-baseline gap-x-2 py-2 text-[13px]" data-testid={`peak-${w.id}`}>
                  <button type="button" onClick={() => setOpenId(openId === w.id ? null : w.id)} className="text-left">
                    <span className="font-display font-semibold">{w.name || t('peak.unnamed')}</span>
                    <span className="ml-2 text-[12px] text-ink-muted">
                      {formatDate(w.eventDate, locale)}
                      {s.daysToEvent != null && s.daysToEvent >= 0 ? ` · ${t('peak.inDays', { count: s.daysToEvent })}` : ''}
                      {` · ${t('peak.dayCount', { count: s.days })}`}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={t('actions.delete')}
                    className="ml-auto text-ink-muted hover:text-warning"
                    onClick={() => {
                      deletePeakWeek(w.id)
                      if (openId === w.id) setOpenId(null)
                    }}
                  >
                    <Trash2 size={13} aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </Panel>

      {open && <WeekDetail key={open.id} week={open} writable={writable} />}

      <Button asChild variant="ghost" size="sm" className="mt-3 -ml-2">
        <Link to="/gesundheit">
          <ArrowLeft size={14} aria-hidden />
          {t('health.title')}
        </Link>
      </Button>
    </>
  )
}

/** Monatsblatt (Entwurf 078): heute gefüllt, Wettkampftage umrandet. Reine Anzeige. */
function MonthView({ today, events }: { today: string; events: string[] }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const [offset, setOffset] = useState(0)
  const first = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 + offset, 1, 12))
  const year = first.getUTCFullYear()
  const month = first.getUTCMonth()
  const lead = (first.getUTCDay() + 6) % 7
  const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const weekday = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'short' })
  const full = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <Panel className="px-3 py-2" data-testid="peak-month">
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="icon" aria-label={t('v17.tb.prevMonth')} onClick={() => setOffset(offset - 1)}>
          <ChevronLeft size={18} aria-hidden />
        </Button>
        <p className="k-h3 text-center" aria-live="polite">{new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(first)}</p>
        <Button type="button" variant="ghost" size="icon" aria-label={t('v17.tb.nextMonth')} onClick={() => setOffset(offset + 1)}>
          <ChevronRight size={18} aria-hidden />
        </Button>
      </div>
      <div className="grid grid-cols-7 text-center text-[12px] text-ink-secondary" aria-hidden>
        {Array.from({ length: 7 }, (_, i) => <span key={i} className="py-1">{weekday.format(new Date(Date.UTC(2026, 0, 5 + i, 12))).replace('.', '')}</span>)}
      </div>
      <ol className="grid grid-cols-7 pb-2 text-center text-[13px] tabular-nums">
        {Array.from({ length }, (_, i) => {
          const date = new Date(Date.UTC(year, month, i + 1, 12))
          const iso = date.toISOString().slice(0, 10)
          const event = events.includes(iso)
          return (
            <li key={iso} className="grid min-h-10 place-items-center" style={i === 0 ? { gridColumnStart: lead + 1 } : undefined} aria-current={iso === today ? 'date' : undefined}>
              <span aria-hidden className={cn('grid min-w-8 place-items-center rounded-pill py-1', iso === today && 'bg-[var(--k-pick)] font-bold text-[var(--k-pick-ink)]', event && 'border-2 border-accent font-bold')}>{i + 1}</span>
              <span className="sr-only">{full.format(date)}{event ? `, ${t('v17.competition')}` : ''}</span>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}

function NewWeek({ onCreate, onCancel }: { onCreate: (name: string, eventDate: string) => void; onCancel: () => void }) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [eventDate, setEventDate] = useState(localDay())
  return (
    <div className="mb-3 border border-dashed border-line-strong p-3" data-testid="peak-form">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-[13px]">
          <span className="label-tag">{t('peak.name')}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 min-h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]" />
        </label>
        <label className="block text-[13px]">
          <span className="label-tag">{t('peak.eventDate')}</span>
          <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} className="mt-1 min-h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]" />
        </label>
      </div>
      <div className="mt-3 flex gap-2">
        <Button type="button" variant="primary" size="sm" onClick={() => onCreate(name, eventDate)}>
          {t('actions.save')}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          {t('actions.cancel')}
        </Button>
      </div>
    </div>
  )
}

function WeekDetail({ week, writable }: { week: StoredPeakWeek; writable: boolean }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { savePeakWeek } = useAppData()
  const s = peakSummary(week)
  const [adding, setAdding] = useState(false)
  const days = [...week.days].sort((a, b) => a.day.localeCompare(b.day))

  const saveDay = (day: StoredPeakDay) => {
    savePeakWeek({ ...week, days: [...week.days.filter((d) => d.id !== day.id), day], updatedAt: new Date().toISOString() })
  }
  const removeDay = (id: string) => {
    savePeakWeek({ ...week, days: week.days.filter((d) => d.id !== id), updatedAt: new Date().toISOString() })
  }

  return (
    <div className="space-y-4">
      <Panel ticked data-testid="peak-summary">
        <PanelHeader title={week.name || t('peak.unnamed')} subtitle={t('peak.summarySubtitle')} />
        <div className="grid grid-cols-2 divide-x divide-y divide-line">
          <div className="px-4 py-3">
            <p className="label-tag">{t('peak.weightFrom')}</p>
            <p className="readout mt-1 text-[22px] tabular-nums">{s.weightFrom != null ? `${formatNumber(s.weightFrom, locale, 1)} kg` : '—'}</p>
          </div>
          <div className="px-4 py-3">
            <p className="label-tag">{t('peak.weightTo')}</p>
            <p className="readout mt-1 text-[22px] tabular-nums">{s.weightTo != null ? `${formatNumber(s.weightTo, locale, 1)} kg` : '—'}</p>
          </div>
          <div className="px-4 py-3">
            <p className="label-tag">{t('peak.delta')}</p>
            <p className="readout mt-1 text-[22px] tabular-nums">{s.weightDelta != null ? `${formatSigned(s.weightDelta, locale, 1)} kg` : '—'}</p>
            <p className="mt-1 text-[12px] text-ink-muted">{t('peak.deltaHint')}</p>
          </div>
          <div className="px-4 py-3">
            <p className="label-tag">{t('peak.weighed')}</p>
            <p className="readout mt-1 text-[22px] tabular-nums">{s.weighed}</p>
            <p className="mt-1 text-[12px] text-ink-muted">{t('peak.ofDays', { count: s.days })}</p>
          </div>
        </div>
        <p className="px-4 py-3 text-[13px] leading-snug text-ink-muted">{t('peak.noPrescription')}</p>
      </Panel>

      <Panel>
        <PanelHeader
          title={t('peak.days')}
          subtitle={t('peak.daysHint')}
          action={
            writable ? (
              <Button type="button" variant="primary" size="sm" onClick={() => setAdding((v) => !v)}>
                <Plus size={13} aria-hidden />
                {t('peak.addDay')}
              </Button>
            ) : undefined
          }
        />
        <div className="px-4 py-3">
          {writable && adding && <DayForm week={week} onSave={saveDay} onDone={() => setAdding(false)} />}
          {days.length === 0 && !adding && <p className="text-[13px] text-ink-secondary">{t('peak.noDays')}</p>}
          <ul className="divide-y divide-line">
            {days.map((d) => (
              <li key={d.id} className="py-2 text-[13px]" data-testid={`peak-day-${d.day}`}>
                <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="label-tag">{t(`peak.stages.${d.stage}`)}</span>
                <span>{formatDate(d.day, locale)}</span>
                {d.weightKg != null && <span className="readout tabular-nums">{formatNumber(d.weightKg, locale, 1)} kg</span>}
                {d.lookIndex != null && <span className="text-[12px] text-ink-muted">{t('peak.lookShort', { value: d.lookIndex })}</span>}
                {d.giComfort != null && <span className="text-[12px] text-ink-muted">{t('peak.giShort', { value: d.giComfort })}</span>}
                {d.posingMin != null && <span className="text-[12px] text-ink-muted">{t('peak.posingShort', { value: d.posingMin })}</span>}
                {d.note && <span className="text-[12px] text-ink-muted">{d.note}</span>}
                <button type="button" aria-label={t('actions.delete')} className="ml-auto text-ink-muted hover:text-warning" onClick={() => removeDay(d.id)}>
                  <Trash2 size={13} aria-hidden />
                </button>
                </div>
                <DayPhotos day={d.day} />
              </li>
            ))}
          </ul>
        </div>
      </Panel>
    </div>
  )
}

/**
 * Die Fotos dieses Tages, falls es welche gibt.
 *
 * Aufgenommen werden sie in der Gesundheitsschicht, nicht hier — ein
 * zweiter Aufnahmeweg hiesse ein zweiter Ort, an dem die Einwilligung
 * geprueft werden muss. Hier stehen sie nur, weil der Tag vor dem
 * Wettkampf der Tag ist, an dem man sie ansieht. Ohne Einwilligung fuer
 * die Kategorie erscheint nichts.
 */
function DayPhotos({ day }: { day: string }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { health } = useAppData()
  if (!hasConsent(health, 'photos')) return null
  const photos = photosOfDay(health.photos, day)
  if (photos.length === 0) return null
  return (
    <div className="mt-2 flex flex-wrap gap-2" data-testid={`peak-photos-${day}`}>
      {photos.map((photo) => (
        <figure key={photo.id} className="w-[96px]">
          <img src={photo.dataUrl} alt={t('health.photos.alt', { pose: t(`health.poses.${photo.pose}`), date: formatDate(day, locale) })} className="w-full border border-line" />
          <figcaption className="mt-1 text-[12px] text-ink-muted">{t(`health.poses.${photo.pose}`)}</figcaption>
        </figure>
      ))}
    </div>
  )
}

/** Gemerkt wird nur, was geändert wurde; alles andere zeigt den Eintrag des gewählten Tages. */
function DayForm({ week, onSave, onDone }: { week: StoredPeakWeek; onSave: (day: StoredPeakDay) => void; onDone: () => void }) {
  const { t } = useTranslation()
  const [day, setDay] = useState(localDay)
  const [input, setInput] = useState<{ stage?: (typeof PEAK_STAGES)[number]; weight?: number | null; look?: number | null; gi?: number | null; posing?: number | null; note?: string }>({})
  const existing = week.days.find((d) => d.day === day)
  const stage = input.stage ?? existing?.stage ?? 'peak'
  const weight = input.weight !== undefined ? input.weight : (existing?.weightKg ?? null)
  const look = input.look !== undefined ? input.look : (existing?.lookIndex ?? null)
  const gi = input.gi !== undefined ? input.gi : (existing?.giComfort ?? null)
  const posing = input.posing !== undefined ? input.posing : (existing?.posingMin ?? null)
  const note = input.note ?? existing?.note ?? ''
  const set = (patch: typeof input) => setInput((cur) => ({ ...cur, ...patch }))

  const form = useRef<HTMLDivElement>(null)

  return (
    <div ref={form} className="mb-3 border border-dashed border-line-strong p-3" data-testid="peak-day-form">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-[13px]">
          <span className="label-tag">{t('health.day')}</span>
          <input type="date" value={day} onChange={(e) => setDay(e.target.value)} className="mt-1 min-h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]" />
        </label>
        <label className="block text-[13px]">
          <span className="label-tag">{t('peak.weight')}</span>
          <CheckedNumberInput key={day} strict unit="kg" min={20} max={400} value={weight} onValue={(x) => set({ weight: x })} className="readout mt-1 min-h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]" />
        </label>
        <label className="block text-[13px]">
          <span className="label-tag">{t('peak.posing')}</span>
          <CheckedNumberInput key={day} strict whole unit="min" min={0} max={600} value={posing} onValue={(x) => set({ posing: x })} className="readout mt-1 min-h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]" />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t('peak.stage')}>
        {PEAK_STAGES.map((st) => (
          <button
            key={st}
            type="button"
            aria-pressed={stage === st}
            onClick={() => set({ stage: st })}
            className={cn('min-h-11 rounded-pill border px-3 text-[12px]', stage === st ? 'border-accent bg-accent-quiet text-ink' : 'border-line text-ink-muted')}
          >
            {t(`peak.stages.${st}`)}
          </button>
        ))}
      </div>
      <TapScale className="mt-3" label={t('peak.look')} value={look} onChange={(v) => set({ look: v })} min={1} max={10} />
      <p className="mt-1 text-[12px] text-ink-muted">{t('peak.lookHint')}</p>
      <TapScale className="mt-3" label={t('peak.gi')} value={gi} onChange={(v) => set({ gi: v })} min={0} max={3} lowLabel={t('peak.giLow')} highLabel={t('peak.giHigh')} />
      <label className="mt-3 block text-[13px]">
        <span className="label-tag">{t('health.note')}</span>
        <input value={note} onChange={(e) => set({ note: e.target.value })} className="mt-1 min-h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]" />
      </label>
      <div className="mt-3 flex gap-2">
        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={!day}
          onClick={() => {
            if (focusInvalid(form.current)) return
            const at = new Date().toISOString()
            onSave({
              id: existing?.id ?? newId(),
              day,
              stage,
              weightKg: weight,
              lookIndex: look,
              giComfort: gi,
              posingMin: posing,
              note: note.trim().slice(0, 400),
              createdAt: existing?.createdAt ?? at,
              updatedAt: at,
            })
            onDone()
          }}
        >
          {t('actions.save')}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          {t('actions.cancel')}
        </Button>
      </div>
    </div>
  )
}
