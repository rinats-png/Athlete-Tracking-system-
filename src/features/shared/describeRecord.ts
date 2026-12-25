import { shownNote } from '@/domain/activeWorkout'
import type { TFunction } from 'i18next'
import { exerciseByKey } from '@/data/exercises'
import { testOf } from '@/data/testCatalog'
import { disciplineById } from '@/data/sportProfiles'
import { hashOf, type Entry } from '@/domain/syncRecords'
import type { RestoreArea } from '@/domain/restore'
import { axisLabel } from '@/data/profileAxes'
import { pick } from '@/i18n/pick'
import { formatAmount, formatDate } from '@/lib/format'
import type { AppLocale } from '@/types/domain'

/**
 * Einen Datensatz so beschreiben, dass ihn ein Mensch wiedererkennt — für die
 * Gegenüberstellung beim Abgleich und die Vorschau beim Zurückspielen.
 */
export interface RecordLine {
  key: string
  label: string
  value: string
}

const DATE = /^\d{4}-\d{2}-\d{2}($|T)/

/** Name eines Bereichs («Ergebnisse», «Tagebuch» …). */
export function areaLabel(area: RestoreArea, t: TFunction): string {
  const health = ['labs', 'symptoms', 'cycle', 'selfImage', 'meds', 'photos'].includes(area)
  return t(`storage.kind.${health ? 'health' : area === 'person' ? 'athlete' : area === 'athlete' ? 'settings' : area}`)
}

export function describeRecord(area: RestoreArea, entry: Entry, t: TFunction, locale: AppLocale): { title: string; lines: RecordLine[] } {
  const show = (v: unknown): string => {
    if (v == null || v === '') return '—'
    if (typeof v === 'number') return formatAmount(v, locale)
    if (typeof v === 'boolean') return t(v ? 'actions.yes' : 'actions.no')
    if (Array.isArray(v)) return v.length === 0 ? '—' : String(v.length)
    if (typeof v === 'object') return hashOf(v) === '' ? '—' : '…'
    return DATE.test(String(v)) ? date(String(v)) : String(v)
  }
  const date = (v: unknown) => (typeof v === 'string' && v ? formatDate(v.length === 10 ? `${v}T12:00:00Z` : v, locale) : '')
  const lines: RecordLine[] = []
  const put = (key: string, value: unknown, label = t(`record.field.${key}`)) => lines.push({ key, label, value: show(value) })
  const e = entry as Record<string, never> & Entry
  const list = (v: unknown) => (Array.isArray(v) ? (v as Entry[]) : [])
  const join = (...parts: unknown[]) => parts.filter(Boolean).join(' · ')

  switch (area) {
    case 'results': {
      const test = testOf(String(e.testSlug), e.values as Record<string, number> | undefined)
      put('date', e.performedAt)
      for (const [key, value] of Object.entries((e.values ?? {}) as Record<string, number>)) put(key, value, t(`fields.${key}`, { defaultValue: key }))
      put('score', e.score == null ? null : `${formatAmount(Number(e.score), locale)}${test?.primaryUnit ? ` ${test.primaryUnit}` : ''}`)
      put('note', e.notes)
      return { title: join(pick(test?.name, locale) ?? e.testSlug, date(e.performedAt)), lines }
    }
    case 'observations': {
      put('value', e.value)
      put('note', e.note)
      return { title: join(t(`observation.keys.${String(e.key)}`, { defaultValue: String(e.key) }), date(e.observedAt)), lines }
    }
    case 'biometrics':
      put('weight', e.bodyWeightKg)
      put('bodyFat', e.bodyFatPercent)
      put('restingHr', e.restingHr)
      return { title: date(e.measuredOn), lines }
    case 'diary':
      for (const key of ['weightKg', 'sleepHours', 'sleepQuality', 'energy', 'stress', 'soreness', 'steps', 'adherence']) put(key, e[key], t(`diary.fields.${key}`))
      for (const s of list(e.sessions)) put(`s:${String(s.id)}`, join(t(`diary.sessions.kinds.${String(s.kind)}`, { defaultValue: '' }), `${String(s.durationMin)} min`, s.rpe != null && `RPE ${String(s.rpe)}`, shownNote(String(s.note ?? ''))), t('record.field.session'))
      put('note', e.note)
      return { title: date(e.day), lines }
    case 'workouts':
      put('title', e.title)
      put('date', e.day)
      put('duration', e.durationMin)
      put('rpe', e.rpe)
      for (const [i, x] of list(e.exercises).entries()) {
        put(`x:${i}`, list(x.sets).map((s) => `${show(s.weightKg)}×${show(s.reps)}`).join(', '), String(x.customName || pick(exerciseByKey(String(x.exerciseKey))?.name, locale) || String(x.exerciseKey)))
      }
      put('note', e.note)
      return { title: join(e.title, date(e.day)), lines }
    case 'trainingBlocks':
      put('name', e.name)
      put('status', t(`record.status.${String(e.status)}`))
      put('date', e.startDay)
      put('weeks', e.weeks)
      put('sessions', list(e.sessions).filter((s) => !s.removed).length)
      put('completions', list(e.completions).length)
      return { title: join(e.name || t(`plan.phase.${String(e.phase)}`), date(e.startDay)), lines }
    case 'meals':
      put('date', e.day)
      put('items', list(e.items).map((i) => `${String(i.name)} (${show(i.grams)} g)`).join(', '))
      put('note', e.note)
      return { title: join(date(e.day), list(e.items)[0]?.name), lines }
    case 'decisions':
      for (const key of ['decision', 'observation', 'expected', 'actual']) put(key, e[key])
      put('date', e.reviewOn, t('record.field.reviewOn'))
      return { title: join(e.decision, date(e.decidedOn)), lines }
    case 'profile':
      put('firstName', e.firstName)
      put('lastName', e.lastName)
      put('birthDate', e.birthDate)
      put('height', e.heightCm)
      put('restingHr', e.restingHr)
      put('maxHr', e.maxHr)
      put('sport', pick(disciplineById(String(e.disciplineId ?? ''))?.name, locale) ?? e.sport)
      put('goal', e.goal)
      put('sessionsPerWeek', e.sessionsPerWeek)
      put('competition', e.competition ? join((e.competition as Entry).name, date((e.competition as Entry).on)) : null)
      for (const [key, label] of [['testGoals', 'goal.title'], ['reminderIntervalDays', 'reminders.interval']] as const)
        for (const [slug, own] of Object.entries((e[key] ?? {}) as Record<string, number>)) put(`${key}:${slug}`, own, join(t(label), pick(testOf(slug, undefined)?.name, locale) ?? slug))
      return { title: areaLabel(area, t), lines }
    case 'athlete':
      put('name', e.name)
      put('note', e.notes)
      put('archived', e.archived)
      return { title: areaLabel(area, t), lines }
    case 'person':
      put('name', e.name || (e.profile as Entry | undefined)?.firstName)
      return { title: String(e.name || (e.profile as Entry | undefined)?.firstName || t('storage.kind.athlete')), lines }
    case 'focuses':
      put('note', e.note)
      put('date', e.reviewAt, t('record.field.reviewOn'))
      return { title: join(axisLabel(String(e.axisId), t, locale), date(e.createdAt)), lines }
    default: {
      // Alles Übrige: Name oder Tag genügt zum Wiedererkennen.
      const when = date(e.day ?? e.performedOn ?? e.plannedOn ?? e.eventDate ?? e.measuredAt ?? e.startedAt ?? e.from ?? e.createdAt)
      const name = e.title ?? e.name ?? e.marker
      put('name', name)
      if (when) lines.push({ key: 'date', label: t('record.field.date'), value: when })
      put('note', e.note ?? e.notes)
      return { title: join(name, when) || areaLabel(area, t), lines }
    }
  }
}

/** Zeilen, in denen sich zwei Fassungen unterscheiden. `more`: sie unterscheiden sich auch dort, wo keine Zeile steht. */
export function differences(area: RestoreArea, mine: Entry | null | undefined, theirs: Entry | null | undefined, t: TFunction, locale: AppLocale): { rows: { key: string; label: string; mine: string; theirs: string }[]; more: boolean } {
  const a = mine ? describeRecord(area, mine, t, locale).lines : []
  const b = theirs ? describeRecord(area, theirs, t, locale).lines : []
  const rows = [...new Set([...a, ...b].map((l) => l.key))].flatMap((key) => {
    const x = a.find((l) => l.key === key)
    const y = b.find((l) => l.key === key)
    return (x?.value ?? '—') === (y?.value ?? '—') ? [] : [{ key, label: (x ?? y)!.label, mine: x?.value ?? '—', theirs: y?.value ?? '—' }]
  })
  return { rows, more: rows.length === 0 }
}
