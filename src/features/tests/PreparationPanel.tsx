import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { methodChoicesFor } from '@/data/protocolV1'
import { procedureFor } from '@/data/testProcedure'
import { statedMethod } from '@/domain/protocolMatch'
import type { TestDefinition } from '@/data/testCatalog'
import { describeTest } from '@/domain/testModel'
import { ratingContextOf } from '@/features/shared/profileContext'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { formatDate, formatDuration } from '@/lib/format'
import { localDay } from '@/domain/diary'
import { pick } from '@/i18n/pick'
import type { AppLocale } from '@/i18n/locales'
import { matchingReferences, possibleReferences, profileWouldHelp, withheldGap } from './preparation'

/** Die Kurzbeschreibung, falls sie nicht ohnehin als «Zweck» dasteht. */
export function ownSummary(test: TestDefinition, locale: AppLocale): string | undefined {
  const goal = procedureFor(test).procedure.goal
  const summary = pick(test.summary, locale)
  return goal && pick(goal, locale) !== summary ? summary : undefined
}

/**
 * Was man vor dem Test wissen muss. Sechs der sieben Angaben stehen hier, die
 * siebte (Abbruch) im Hinweiskasten.
 *
 * Alles stammt aus Katalog, Vorschrift und Referenztabelle. Wo nichts steht,
 * steht «nicht hinterlegt»: eine Lücke ist eine Auskunft, ein ausgefüllter
 * Platzhalter wäre eine Erfindung. Die Eignung ist heute bei keinem Test
 * hinterlegt.
 */
export function PreparationPanel({ test, measuredOn, part, inGuide = false }: {
  test: TestDefinition
  measuredOn?: string
  /** `short` steht immer offen, `more` in der Aufklappkarte. Die Abbruchhinweise
   *  trägt der Hinweiskasten (`SafetyNotice field`) — nichts steht doppelt. */
  part: 'short' | 'more'
  /** Die Anleitung steht gerade offen da. */
  inGuide?: boolean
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

  const purpose = pick(procedure.goal ?? test.summary, locale)
  const duration =
    test.protocol.durationSeconds != null
      ? formatDuration(test.protocol.durationSeconds)
      : pick(procedure.timeSpec, locale)
  // Ein Aufbau, der Material nennt, ersetzt die Kurzangabe des Katalogs:
  // beides untereinander stand doppelt da.
  const material = [pick(procedure.setup, locale) || pick(test.equipment, locale)].filter(Boolean)

  if (part === 'short') {
    return (
      <dl className="divide-y divide-line">
        <Field name="purpose">{purpose}</Field>
        <Field name="material">
          {material.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </Field>
        <Field name="duration">
          {/* Steht der Satz schon offen in der Anleitung, hier nur der Verweis. */}
          {inGuide && duration && pick(test.instructions, locale)?.includes(duration) ? t('prep.inInstructions') : duration}
        </Field>
        <Field name="suitability">{t('prep.notStored')}</Field>
      </dl>
    )
  }

  return (
    <div>
      <dl className="divide-y divide-line">
        <Field name="instructions">{pick(test.instructions, locale)}</Field>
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

function Field({ name, tag, children }: { name: string; tag?: string; children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="px-4 py-2.5" data-field={name}>
      <dt className="label-tag">
        {t(`prep.${name}`)}
        {tag && <span className="ml-2">({tag})</span>}
      </dt>
      <dd className="mt-1 text-[13px] leading-relaxed break-words text-ink-secondary">
        {children || t('prep.notStored')}
      </dd>
    </div>
  )
}
