import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { IconTile } from '@/components/ui/Row'
import { cn } from '@/lib/utils'
import type { TFunction } from 'i18next'
import { methodChoicesFor } from '@/data/protocolTexts'
import { procedureFor } from '@/data/testProcedure'
import { statedMethod } from '@/domain/protocolMatch'
import type { TestDefinition } from '@/data/testCatalog'
import { describeTest } from '@/domain/testModel'
import { disciplineById } from '@/data/sportProfiles'
import { suitabilityOf, timeNeeded, type Suitability, type TimeNeeded } from '@/domain/testPreparation'
import { showSpan, timeSummary } from './timeText'
import { ratingContextOf } from '@/features/shared/profileContext'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { formatDate } from '@/lib/format'
import { localDay } from '@/domain/diary'
import { pick } from '@/i18n/pick'
import { useVariantSteps } from './ProcedurePanel'
import type { AppLocale } from '@/i18n/locales'
import { matchingReferences, possibleReferences, profileWouldHelp, withheldGap } from './preparation'

/** Die Kurzbeschreibung, falls sie nicht ohnehin als «Zweck» dasteht. */
export function ownSummary(test: TestDefinition, locale: AppLocale): string | undefined {
  const goal = procedureFor(test).procedure.goal
  const summary = pick(test.summary, locale)
  return goal && pick(goal, locale) !== summary ? summary : undefined
}

/**
 * Was man vor dem Test wissen muss: bis zu sieben Angaben. Den Abbruch trägt
 * der Hinweiskasten, ebenso den allgemeinen Satz zur Eignung.
 *
 * Alles stammt aus Katalog, Vorschrift und Referenztabelle. Dauer und Eignung
 * leitet `domain/testPreparation` aus der Anleitung ab; gibt sie nichts her,
 * entfällt die Zeile. Ein ausgefüllter Platzhalter wäre eine Erfindung.
 */
export function PreparationPanel({ test, measuredOn, part, inGuide = false, rows }: {
  test: TestDefinition
  measuredOn?: string
  /** `short` steht immer offen, `more` in der Aufklappkarte. Die Abbruchhinweise
   *  trägt der Hinweiskasten (`SafetyNotice field`) — nichts steht doppelt. */
  part: 'short' | 'more'
  /** Die Anleitung steht gerade offen da (beide Teile). */
  inGuide?: boolean
  /** Vorbereitungsseite (nur `short`): Angaben als Zeilen mit Zeichen, in Gruppen verteilbar. */
  rows?: Rows
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const { procedure } = procedureFor(test)
  const references = describeTest(test.slug)?.references ?? []
  const person = ratingContextOf(data.profile)
  const day = measuredOn ?? localDay()
  const names = (entries: typeof references) => {
    const groups = [...new Set(entries.map((entry) => pick(entry.cohortLabel, locale)))]
    return groups.length > 3 ? `${groups.slice(0, 3).join(' · ')} (+${groups.length - 3})` : groups.join(' · ')
  }
  const groups = names(matchingReferences(references, person, day))
  const possible = names(possibleReferences(references, person, day))
  const withheld = !groups && !possible ? withheldGap(test, person, day) : null
  const profileMissing = profileWouldHelp(references, person, day)
  const last = data.results
    .filter((r) => r.testSlug === test.slug)
    .sort((a, b) => b.performedAt.localeCompare(a.performedAt))[0]

  const lastMethod = last ? statedMethod(last) : null
  const asksMethod = methodChoicesFor(test.slug).length > 0

  const ownSteps = useVariantSteps(test)
  // Steht die Anleitung offen, führt der Satz sie an; sonst steht er in der Kurzfassung.
  const variantRule = ownSteps && (
    <span className="mb-1.5 block text-ink" data-testid="preparation-variant-rule">
      {t('procedure.variantFirst')}
    </span>
  )
  const purpose = pick(procedure.goal ?? test.summary, locale)
  const time = timeNeeded(test.slug)
  const fit = suitabilityOf(test)
  // Ohne ableitbare Dauer bleibt die Zeitvorgabe der Vorschrift, zum Beispiel «15 s je Versuch».
  const timeSpec = time ? null : pick(procedure.timeSpec, locale)
  // Ein Aufbau, der Material nennt, ersetzt die Kurzangabe des Katalogs:
  // beides untereinander stand doppelt da.
  const material = [pick(procedure.setup, locale) || pick(test.equipment, locale)].filter(Boolean)

  if (part === 'short') {
    const show = (name: RowName) => !rows || rows.only.includes(name)
    const row = (name: RowName) => ({ name, icon: rows?.icons[name], label: rows?.labels?.[name] })
    return (
      <dl className="divide-y divide-line">
        {/* Offen und vor allem anderen: Wer erst nach dem Messen wählt, hat nach dem falschen Ablauf gemessen. */}
        {variantRule && !inGuide && show('purpose') && <div className="px-4 pt-2.5 pb-1 text-[13px] leading-relaxed">{variantRule}</div>}
        {show('purpose') && <Field {...row('purpose')}>{rows?.purposeHead}<span className="block">{purpose}</span>{rows?.purposeTail}</Field>}
        {show('material') && (
          <Field {...row('material')} to={rows?.materialTo}>
            {material.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </Field>
        )}
        {time && show('duration') && (
          <Field {...row('duration')}>
            {rows ? <TimeFold time={time} /> : <TimeLines time={time} />}
          </Field>
        )}
        {timeSpec && show('duration') && (
          <Field {...row('duration')}>
            {/* Steht der Satz schon offen in der Anleitung, hier nur der Verweis. */}
            {inGuide && pick(test.instructions, locale)?.includes(timeSpec) ? t('prep.inInstructions') : timeSpec}
          </Field>
        )}
        {fit && show('suitability') && (
          <Field {...row('suitability')}>
            {suitabilityLines(fit, t, locale).map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </Field>
        )}
      </dl>
    )
  }

  return (
    <div>
      <dl className="divide-y divide-line">
        <Field name="instructions">
          {inGuide && variantRule}
          {pick(test.instructions, locale)}
        </Field>
        <Field name="context">
          <span className="block">
            {groups
              ? t('prep.compare', { groups })
              : possible
                ? t('prep.compareIf', { groups: possible })
              : withheld
                ? t(`rating.gap.${withheld}`)
              : references.length === 0
                ? t('prep.selfNoReference')
                : t('prep.selfNoMatch')}
          </span>
          {profileMissing && <span className="block text-[12px] text-ink-muted">{t('prep.profileMissing')}</span>}
        </Field>
      </dl>
      {last && (
        <p className="border-t border-line px-4 py-3 text-[13px] text-ink-secondary" data-testid="preparation-last">
          {t('prep.lastMeasured', {
            date: formatDate(last.performedAt, locale),
            protocol: lastMethod ? t(`protocol.methods.${lastMethod}`) : t(asksMethod ? 'prep.noMethod' : 'prep.noProtocol'),
          })}
        </p>
      )}
    </div>
  )
}

/** «Etwa 10–15 min + deine Zeit über die Strecke», darunter die Teile der Summe. */
function TimeLines({ time }: { time: TimeNeeded }) {
  const { t } = useTranslation()
  const parts = time.parts.map(({ key, span }) => t(`prep.time.part.${key}`, { time: showSpan(span, t) }))
  return (
    <>
      <span className="block">{timeSummary(time, t)}</span>
      {time.noWarmup && <span className="block">{t('prep.time.noWarmup')}</span>}
      {parts.length > 0 && <span className="block text-[12px]">{parts.join(' · ')}</span>}
      <span className="block text-[12px] text-ink-muted">{t('prep.time.note')}</span>
    </>
  )
}

/** Vorbereitungsseite: eine Zeile mit den Teilen neben der Testdauer; Summe und Herkunft klappen auf. */
function TimeFold({ time }: { time: TimeNeeded }) {
  const { t } = useTranslation()
  const kurz = time.parts.filter((p) => p.key !== 'test').map(({ key, span }) => t(`prep.time.part.${key}`, { time: showSpan(span, t) }))
  return (
    <details className="group">
      <summary className="list-none after:absolute after:inset-0 [&::-webkit-details-marker]:hidden">
        {kurz.length > 0 ? kurz.join(' · ') : timeSummary(time, t)}
        <ChevronRight size={18} aria-hidden className="absolute top-1/2 right-0 -translate-y-1/2 text-ink-muted group-open:top-5 group-open:rotate-90" />
      </summary>
      <div className="mt-1.5">
        <TimeLines time={time} />
      </div>
    </details>
  )
}

/** Für wen der Test gedacht ist, dann, wann er nicht passt. */
function suitabilityLines(fit: Suitability, t: TFunction, locale: ReturnType<typeof useLocale>): string[] {
  const sports = (fit.sports ?? []).map((id) => pick(disciplineById(id)?.name, locale)).filter(Boolean)
  return [
    ...(sports.length ? [t('prep.fit.sports', { sports: sports.join(', ') })] : []),
    ...(fit.only ? [t(`prep.fit.${fit.only}`)] : []),
    ...(fit.lab ? [t('prep.fit.lab')] : []),
    ...(fit.notWhen ? [t(`prep.fit.${fit.notWhen}`)] : []),
    // Nie ohne den Schutzhinweis: Der Satz allein läse sich wie eine Entwarnung.
    ...(fit.submaximal ? [t('prep.fit.submaximal'), t('prep.notToday')] : []),
  ]
}

type RowName = 'purpose' | 'material' | 'duration' | 'suitability'
interface Rows {
  only: RowName[]
  icons: Partial<Record<RowName, ReactNode>>
  labels?: Partial<Record<RowName, string>>
  /** Die ganze Materialzeile führt dorthin. */
  materialTo?: string
  /** Über und unter dem Zweck: Messgrösse und Kurzbeschreibung. */
  purposeHead?: ReactNode
  purposeTail?: ReactNode
}

function Field({ name, icon, label, to, children }: { name: string; icon?: ReactNode; label?: string; to?: string; children: ReactNode }) {
  const { t } = useTranslation()
  // In <dl> darf neben <dt> und <dd> nichts stehen: das Zeichen sitzt darum im Begriff.
  return (
    <div className={icon ? 'relative min-h-[58px] py-2 pr-6 pl-[54px] max-[359px]:pl-0' : 'px-4 py-2.5'} data-field={name}>
      <dt className={icon ? 'text-[0.9375rem] leading-snug font-bold hyphens-auto [overflow-wrap:anywhere]' : 'label-tag'}>
        {icon && <span aria-hidden className="absolute top-2 left-0 max-[359px]:hidden"><IconTile>{icon}</IconTile></span>}
        {to ? <Link to={to} className="after:absolute after:inset-0">{label ?? t(`prep.${name}`)}</Link> : label ?? t(`prep.${name}`)}
        {to && <ChevronRight size={18} aria-hidden className="absolute top-1/2 right-0 -translate-y-1/2 text-ink-muted" />}
      </dt>
      <dd className={cn('mt-1 break-words hyphens-auto text-ink-secondary', icon ? 'text-[0.75rem] leading-snug' : 'text-[13px] leading-relaxed')}>{children}</dd>
    </div>
  )
}
