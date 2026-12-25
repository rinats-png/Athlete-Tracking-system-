import { ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { useLocale } from '@/features/shared/useLocale'
import { procedureFor } from '@/data/testProcedure'
import type { Bilingual, TestProcedure } from '@/data/testProcedure'
import type { TestDefinition } from '@/data/testCatalog'
import { pick } from '@/i18n/pick'
import { cn } from '@/lib/utils'
import type { AppLocale } from '@/i18n/locales'
import { TestImage } from './TestImage'
import { heatSensitive, needsEffortConfirmation } from './preparation'

/**
 * Die Durchführungsvorschrift zu einem Test.
 *
 * Abschnitte in der Reihenfolge, in der sie gebraucht werden: erst die
 * Vorbereitung, dann die Versuche, dann die beiden Fragen, die während des
 * Tests aufkommen (zählt das? wann höre ich auf?), und zuletzt das, was
 * beim nächsten Mal wieder gleich sein muss.
 *
 * Eine aus dem Testmodus abgeleitete Vorschrift ist als solche
 * gekennzeichnet. Ohne diese Kennzeichnung läse sich ein allgemeiner
 * Hinweis wie ein geprüftes Protokoll.
 */
export function ProcedurePanel({ test, bare = false, stepsAbove = false, prepareAbove = false }: { test: TestDefinition; bare?: boolean; /** Die Schritte stehen schon offen darüber (`ProcedureSteps`). */ stepsAbove?: boolean; /** Aufwärmen steht als eigene Zeile darüber (`ProcedurePrepare`). */ prepareAbove?: boolean }) {
  // `bare`: in der Aufklappkarte. Die ausführliche Vorschrift bleibt darin noch
  // einmal zugeklappt — vor der ersten Messung steht die Karte offen, und Zweck,
  // Aufbau und Abbruch stehen schon darüber.
  const { t } = useTranslation()
  const { source } = procedureFor(test)
  const Frame = bare ? 'details' : Panel
  const header = (
    <PanelHeader
      title={t('procedure.title')}
      subtitle={t('procedure.intro')}
      action={source === 'generic' ? <span className="label-tag">{t('procedure.genericTag')}</span> : undefined}
    />
  )

  return (
    <Frame className={bare ? 'group/procedure' : undefined}>
      {bare ? (
        <summary className="flex min-h-11 cursor-pointer list-none items-start justify-between gap-2 pr-[18px] [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">{header}</span>
          <ChevronDown size={18} aria-hidden className="mt-4 shrink-0 text-accent-text transition-transform group-open/procedure:rotate-180" />
        </summary>
      ) : header}
      {source === 'generic' && (
        <p className="border-b border-line px-4 py-2 text-[12px] text-ink-muted">{t('procedure.genericHint')}</p>
      )}
      <ProcedureBody test={test} stepsAbove={stepsAbove} prepareAbove={prepareAbove} />
    </Frame>
  )
}

/**
 * Abbruchhinweise, Warnzeichen, Hitze und Eignungssatz — IMMER offen, nie
 * hinter einem Aufklappen: wer vor einem Test bestätigt, sie gelesen zu haben,
 * muss sie gesehen haben.
 *
 * `part` teilt sie auf der Detailseite: das Dringende (`urgent`) steht vor der
 * Starttaste, der Rest darunter.
 */
/** Beginnen zwei Sätze untereinander mit demselben Etikett («KYDON-Regel, …:»), steht es sichtbar nur einmal; vorgelesen wird es weiter. */
function ohneZweitesEtikett(satz: string, davor: string) {
  const kopf = satz.slice(0, satz.indexOf(':') + 1)
  return kopf && davor.startsWith(kopf) ? <><span className="sr-only">{kopf} </span>{satz.slice(kopf.length).trim()}</> : satz
}

export function SafetyNotice({ test, part, field = false, inGuide = false }: {
  test: TestDefinition
  part?: 'urgent' | 'rest'
  /** Durchführung: der Kasten IST die Angabe «abort» der Vorbereitung. */
  field?: boolean
  /** Die Anleitung steht gerade offen da: ihre Sätze nicht ein zweites Mal. */
  inGuide?: boolean
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { procedure, source } = procedureFor(test)
  const gated = needsEffortConfirmation(test)
  const hot = heatSensitive(test)
  const frame = 'rounded-[14px] bg-[var(--k-tone-note)] px-[18px] py-3 text-[13px] leading-relaxed break-words hyphens-auto text-[color:var(--k-tone-note-ink)]'
  // Braucht der Versuch eine zweite Person, steht das offen da — nicht nur in
  // der zugeklappten Anleitung. Die Sätze sind die des Katalogs.
  const fromGuide = inGuide ? undefined : test.instructions
  // Der Aufbau nennt den Spotter schon unter «Material»: hier nur der Verweis.
  const spotter = /spotter/i.test(procedure.setup?.en ?? '')
  const spotting = [
    /spotting/i.test(test.instructions.en) ? fromGuide : undefined,
  ].filter((item) => item != null)
  // Was vor oder beim Test zu beachten ist: Wettkampfnähe, Befestigen des
  // Judogi, Wind. Steht die Anleitung offen, ist es dort zu lesen.
  const notes = [
    /week before|secure the judogi|\bwind\b/i.test(test.instructions.en) ? fromGuide : undefined,
    ...procedure.standardise.filter((item) => /heat/i.test(item.en) && /\bwind\b/i.test(item.en)),
  ].filter((item) => item != null && !spotting.includes(item))
  const urgent = (
    <>
      {spotter && <p className="font-semibold">{t('prep.spotter')}</p>}
      {spotting.map((item) => <p key={item.de} className="font-semibold">{pick(item, locale)}</p>)}
      {gated && <p className="font-semibold">{t('prep.warningSigns')}</p>}
      {hot && <p className="mt-1.5">{gated ? ohneZweitesEtikett(t('prep.heat'), t('prep.warningSigns')) : t('prep.heat')}</p>}
    </>
  )

  if (part === 'urgent') {
    return (
      <div className={cn(frame, 'px-3 py-2 leading-snug [&_p+p]:mt-1')} data-testid="safety-urgent">
        {urgent}
      </div>
    )
  }

  const body = (
    <>
      {procedure.abort.length > 0 && (
        <ul className="mt-1 space-y-1">
          {procedure.abort.map((item) => (
            <li key={item.de}>{pick(item, locale)}</li>
          ))}
        </ul>
      )}
      {!part && (gated || hot || spotter || spotting.length > 0) && <div className="mt-2">{urgent}</div>}
      {notes.map((item) => <p key={item!.de} className="mt-2">{pick(item!, locale)}</p>)}
      <p className="mt-2">{t('prep.suitabilityNote')}</p>
    </>
  )

  const title = (
    <>
      {t('prep.abort')}
      {source === 'generic' && <span className="ml-1.5 text-[12px] font-normal">({t('procedure.genericTag')})</span>}
    </>
  )

  return (
    <div className={frame} data-testid="safety-notice" data-field={field ? 'abort' : undefined}>
      {field ? (
        // Liste aus einem Begriff und seiner Angabe, wie in der Vorbereitung.
        // Die Überschrift bleibt eine: in <dt> darf kein <h2> stehen.
        <dl>
          <dt><span role="heading" aria-level={2} className="block text-[15px] leading-snug font-bold">{title}</span></dt>
          <dd>{body}</dd>
        </dl>
      ) : (
        <>
          {(procedure.abort.length > 0 || gated || hot) && <h2 className="text-[15px] leading-snug font-bold">{title}</h2>}
          {body}
        </>
      )}
    </div>
  )
}

/** Hat eine Variante dieses Tests einen eigenen Ablauf, der von der Anleitung abweicht? */
export function useVariantSteps(test: TestDefinition): boolean {
  const { i18n } = useTranslation()
  return variantSteps(test, i18n)
}

const variantSteps = (test: TestDefinition, i18n: { exists: (key: string) => boolean }) =>
  test.fields.some((f) => f.choices?.some((c) => i18n.exists(`variantSteps.${f.key}.${c}`)))

/**
 * «So geht es»: die nummerierten Schritte offen auf der Vorbereitungsseite,
 * samt dem Vorbehalt, unter dem sie stehen. `null`, wo die Vorschrift keine
 * Schritte hat oder eine Variante ihren eigenen Ablauf führt: dann bleibt alles
 * in der Aufklappkarte.
 */
export function useOpenSteps(test: TestDefinition | undefined): Bilingual[] | null {
  const { i18n } = useTranslation()
  if (!test || variantSteps(test, i18n)) return null
  const { steps } = procedureFor(test).procedure
  return steps?.length ? steps : null
}

export function ProcedureSteps({ test, steps }: { test: TestDefinition; steps: Bilingual[] }) {
  const { t } = useTranslation()
  const locale = useLocale()
  return (
    <section data-testid="test-steps">
      <h2 className="section-title">{t('procedure.steps')}</h2>
      {procedureFor(test).source === 'generic' && <p className="mt-1 text-[12px] text-ink-muted">{t('procedure.genericHint')}</p>}
      <ol className="mt-2 divide-y divide-line border-y border-line">
        {steps.map((item, i) => (
          <li key={i} className="flex items-start gap-3 py-3 text-[15px] leading-snug">
            <span aria-hidden className="readout grid size-7 shrink-0 place-items-center rounded-pill bg-accent-quiet text-[13px] font-bold text-accent-text">{i + 1}</span>
            <span className="min-w-0 flex-1 pt-1 break-words hyphens-auto">{pick(item, locale)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-[12px] leading-relaxed text-ink-muted" data-testid="procedure-house-rule">
        {t('procedure.houseRule')}
      </p>
    </section>
  )
}

/** Aufwärmen und Vorbereitung aus der Vorschrift, als Inhalt einer eigenen Zeile. */
export function ProcedurePrepare({ test }: { test: TestDefinition }) {
  const locale = useLocale()
  return (
    <ul className="space-y-1.5 px-[18px] py-3 text-[13px] leading-relaxed text-ink-secondary">
      {procedureFor(test).procedure.prepare.map((item) => <li key={item.de}>{pick(item, locale)}</li>)}
    </ul>
  )
}

function ProcedureBody({ test, stepsAbove, prepareAbove }: { test: TestDefinition; stepsAbove: boolean; prepareAbove: boolean }) {
  const { procedure } = procedureFor(test)
  const locale = useLocale()
  const { t } = useTranslation()
  const ownSteps = useVariantSteps(test)
  return (
    <>
      {/* Der Ablauf einer Variante steht am Feld (`VariantFields`) und weicht von der Anleitung ab. */}
      {ownSteps && (
        <p className="border-t border-line px-4 py-3 text-[13px] leading-relaxed text-ink" data-testid="procedure-variant-rule">
          {t('procedure.variantRule')}
        </p>
      )}
      <ProcedureContent procedure={{ ...procedure, ...(stepsAbove && { steps: undefined }), ...(prepareAbove && { prepare: [] }) }} image={{ id: test.slug, name: pick(test.name, locale) }} />
      {!stepsAbove && (
        <p className="border-t border-line px-4 py-2 text-[12px] leading-relaxed text-ink-muted" data-testid="procedure-house-rule">
          {t('procedure.houseRule')}
        </p>
      )}
    </>
  )
}

/** Der Inhalt einer Vorschrift — für Tests und für Beobachtungswerte gleich. */
export function ProcedureContent({ procedure, image }: { procedure: TestProcedure; image?: { id: string; name: string } }) {
  const { t } = useTranslation()
  const locale = useLocale()

  return (
    <>
      {procedure.goal && (
        <p className="border-t border-line px-4 py-3 text-[13px] leading-relaxed text-ink-secondary">
          <span className="label-tag mr-2">{t('procedure.goal')}</span>
          {pick(procedure.goal, locale)}
        </p>
      )}
      {image && <TestImage id={image.id} name={image.name} />}
      <dl className="divide-y divide-line border-t border-line">
        {procedure.setup && <Block label={t('procedure.setup')} items={[procedure.setup]} locale={locale} />}
        {procedure.steps && procedure.steps.length > 0 && (
          <Steps label={t('procedure.steps')} items={procedure.steps} locale={locale} />
        )}
        {procedure.timeSpec && <Block label={t('procedure.time')} items={[procedure.timeSpec]} locale={locale} />}
        {procedure.distanceSpec && (
          <Block label={t('procedure.distance')} items={[procedure.distanceSpec]} locale={locale} />
        )}
        <Block label={t('procedure.prepare')} items={procedure.prepare} locale={locale} />
        <Block label={t('procedure.attempts')} items={procedure.attempts ? [procedure.attempts] : []} locale={locale} />
        <Block label={t('procedure.valid')} items={procedure.valid} locale={locale} />
        <Block label={t('procedure.abort')} items={procedure.abort} locale={locale} />
        <Block label={t('procedure.standardise')} items={procedure.standardise} locale={locale} />
        {procedure.scoring && (
          <Block
            label={t('procedure.scoring')}
            items={[procedure.scoring]}
            locale={locale}
            note={t('procedure.scoringNote')}
          />
        )}
      </dl>
      {procedure.origin && (
        <p className="border-t border-line px-4 py-2 text-[12px] text-ink-muted">
          {t('procedure.origin', { origin: procedure.origin })}
        </p>
      )}
    </>
  )
}

function Block({
  label,
  items,
  locale,
  note,
}: {
  label: string
  items: Bilingual[]
  locale: AppLocale
  note?: string
}) {
  // Ein leerer Block wäre eine Überschrift über nichts.
  if (items.length === 0) return null
  return (
    <div className="px-4 py-3">
      <dt className="label-tag">{label}</dt>
      <dd className="mt-1.5">
        <ul className="space-y-1.5 text-[13px] leading-relaxed text-ink-secondary">
          {items.map((item, i) => (
            <li key={i} className="flex gap-2">
              <span aria-hidden className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-[var(--line-strong)]" />
              <span>{pick(item, locale)}</span>
            </li>
          ))}
        </ul>
        {note && <p className="mt-2 text-[12px] text-ink-muted">{note}</p>}
      </dd>
    </div>
  )
}

function Steps({ label, items, locale }: { label: string; items: Bilingual[]; locale: AppLocale }) {
  return (
    <div className="px-4 py-3">
      <dt className="label-tag">{label}</dt>
      <dd className="mt-1.5">
        <ol className="list-decimal space-y-1.5 pl-5 text-[13px] leading-relaxed text-ink-secondary marker:text-ink-muted">
          {items.map((item, i) => (
            <li key={i}>{pick(item, locale)}</li>
          ))}
        </ol>
      </dd>
    </div>
  )
}
