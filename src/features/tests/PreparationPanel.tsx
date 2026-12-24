import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { methodChoicesFor } from '@/data/protocolTexts'
import { procedureFor } from '@/data/testProcedure'
import { statedMethod } from '@/domain/protocolMatch'
import type { TestDefinition } from '@/data/testCatalog'
import { describeTest } from '@/domain/testModel'
import { disciplineById } from '@/data/sportProfiles'
import { suitabilityOf, timeNeeded, type Suitability, type TimeNeeded, type TimeSpan } from '@/domain/testPreparation'
import { ratingContextOf } from '@/features/shared/profileContext'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { formatDate } from '@/lib/format'
import { localDay } from '@/domain/diary'
import { pick } from '@/i18n/pick'
import { useVariantSteps } from './ProcedurePanel'
import { heatSensitive, matchingReferences, needsEffortConfirmation, possibleReferences, profileWouldHelp, withheldGap } from './preparation'

/**
 * Was man vor dem Test wissen muss — bis zu sieben Angaben.
 *
 * Alles stammt aus Katalog, Vorschrift und Referenztabelle. Dauer und Eignung
 * leitet `domain/testPreparation` aus der Anleitung ab; gibt sie nichts her,
 * entfällt die Zeile. Ein ausgefüllter Platzhalter wäre eine Erfindung.
 */
export function PreparationPanel({ test, measuredOn }: { test: TestDefinition; measuredOn?: string }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const { procedure, source } = procedureFor(test)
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
  const purpose = pick(procedure.goal ?? test.summary, locale)
  const time = timeNeeded(test.slug)
  const fit = suitabilityOf(test)
  // Ohne ableitbare Dauer bleibt die Zeitvorgabe der Vorschrift, zum Beispiel «15 s je Versuch».
  const timeSpec = time ? null : pick(procedure.timeSpec, locale)
  const material = [pick(test.equipment, locale), pick(procedure.setup, locale)].filter(Boolean)

  return (
    <div data-testid="preparation">
      <dl className="divide-y divide-line">
        <Field name="purpose">{purpose}</Field>
        <Field name="material">
          {material.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </Field>
        {time && (
          <Field name="duration">
            <TimeLines time={time} />
          </Field>
        )}
        {timeSpec && <Field name="duration">{timeSpec}</Field>}
        <Field name="instructions">
          {/* Offen und vor der Kurzanleitung: Wer erst nach dem Messen wählt, hat nach dem falschen Ablauf gemessen. */}
          {ownSteps && (
            <span className="mb-1.5 block text-ink" data-testid="preparation-variant-rule">
              {t('procedure.variantFirst')}
            </span>
          )}
          {pick(test.instructions, locale)}
        </Field>
        {fit && (
          <Field name="suitability">
            {suitabilityLines(fit, t, locale).map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </Field>
        )}
        <Field name="abort" tag={source === 'generic' ? t('procedure.genericTag') : undefined}>
          {procedure.abort.map((item) => (
            <span key={item.de} className="block">
              {pick(item, locale)}
            </span>
          ))}
          {needsEffortConfirmation(test) && <span className="mt-1 block font-semibold text-warning">{t('prep.warningSigns')}</span>}
          {heatSensitive(test) && <span className="mt-1 block text-warning">{t('prep.heat')}</span>}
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
      {/* Gilt für jeden Test, auch ohne Zeile «Eignung». */}
      <p className="border-t border-line px-4 py-2.5 text-[12px] text-ink-muted" data-testid="preparation-note">{t('prep.suitabilityNote')}</p>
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

const showSpan = ({ lo, hi, unit }: TimeSpan, t: TFunction) =>
  lo == null ? t('prep.time.upTo', { time: `${hi} ${unit}` }) : `${lo === hi ? hi : `${lo}–${hi}`} ${unit}`

/** «Etwa 10–15 min + deine Zeit über die Strecke», darunter die Teile der Summe. */
function TimeLines({ time }: { time: TimeNeeded }) {
  const { t } = useTranslation()
  const sum = [
    ...(time.total ? [time.total.lo == null ? showSpan(time.total, t) : t(time.atLeast ? 'prep.time.atLeast' : 'prep.time.about', { time: showSpan(time.total, t) })] : []),
    ...(time.own ? [t(`prep.time.own.${time.own}`)] : []),
    ...time.extra.map((key) => t(`prep.time.extra.${key}`)),
  ].join(' + ')
  const parts = time.parts.map(({ key, span }) => t(`prep.time.part.${key}`, { time: showSpan(span, t) }))
  return (
    <>
      <span className="block">{sum.charAt(0).toLocaleUpperCase() + sum.slice(1)}</span>
      {time.noWarmup && <span className="block">{t('prep.time.noWarmup')}</span>}
      {parts.length > 0 && <span className="block text-[12px]">{parts.join(' · ')}</span>}
      <span className="block text-[12px] text-ink-muted">{t('prep.time.note')}</span>
    </>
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

function Field({ name, tag, children }: { name: string; tag?: string; children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="px-4 py-2.5" data-field={name}>
      <dt className="label-tag">
        {t(`prep.${name}`)}
        {tag && <span className="ml-2">({tag})</span>}
      </dt>
      <dd className="mt-1 text-[13px] leading-relaxed break-words text-ink-secondary">
        {children}
      </dd>
    </div>
  )
}
