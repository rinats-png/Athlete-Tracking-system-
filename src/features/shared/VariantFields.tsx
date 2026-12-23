import { useTranslation } from 'react-i18next'
import { referencedChoices, type SubjectContext } from '@/domain/referenceSelection'
import { variantFieldsOf } from '@/domain/testVariants'
import { askedVariantFields, statedVariants, variantChange } from '@/domain/testVariantEntry'
import { VARIANT_NOT_SEPARATING } from '@/data/testVariants'
import type { StoredResult } from '@/lib/store/localStore'

type Measured = Pick<StoredResult, 'testSlug' | 'values'>

/**
 * Die Messvariante, wo ein Test mehrere untersuchte Durchführungen hat.
 *
 * Wie beim Messverfahren ohne Vorbelegung. Gibt es zu einer Variante belegte
 * Vergleichswerte, steht das an der Auswahl und als Vorschlag darunter.
 */
export function VariantFields({
  slug,
  values,
  onChange,
  last,
  person,
}: {
  slug: string
  values: Record<string, number | null | undefined>
  /** Die geänderten Angaben; eine Antwort kann andere mit leeren. */
  onChange: (changed: Record<string, number | null>) => void
  /** Die Messung davor: ein Wechsel wird vor dem Speichern gesagt. */
  last?: Measured | null
  /**
   * Für wen gleich gemessen wird: vorgeschlagen wird nur, was zur Person passt.
   * Ohne Person kein Vorschlag — in der Gruppe passt er nicht allen, und beim
   * Korrigieren zählt, wie gemessen wurde, nicht, was sich vergleichen liesse.
   */
  person?: SubjectContext
}) {
  const { t, i18n } = useTranslation()
  const fields = variantFieldsOf(slug)
  if (fields.length === 0) return null
  const before = new Map(last ? statedVariants(last).map((v) => [v.key, v.value]) : [])
  const differs = last != null && fields.some(({ key }) => !VARIANT_NOT_SEPARATING.has(key) && values[key] != null && before.get(key) !== values[key])
  // Nennt die Vormessung gar keine Ausführung, beginnt mit der ersten Angabe eine neue Reihe; das ist ein eigener Grund.
  const changed = differs && before.size > 0
  const firstStated = differs && before.size === 0

  return (
    <div className="space-y-3" data-testid="variant-fields">
      {askedVariantFields(slug, values).map(({ key, choices = [] }) => {
        const suggested = person ? referencedChoices(slug, key, person) : []
        return (
          <label key={key} className="block">
            <span className="label-tag">{t(`fields.${key}`)}</span>
            <select
              value={values[key] ?? ''}
              onChange={(e) => onChange(variantChange(slug, values, key, e.target.value === '' ? null : Number(e.target.value)))}
              className="mt-1.5 h-11 w-full field-box rounded-[14px] border bg-surface-raised px-3 text-[16px]"
              data-testid={`variant-${key}`}
            >
              <option value="">{t('protocol.methodUnstated')}</option>
              {choices.map((c) => (
                <option key={c} value={c}>
                  {t(`variants.${key}.${c}`)}
                  {suggested.includes(c) ? ` · ${t('variants.withReference')}` : ''}
                </option>
              ))}
            </select>
            {suggested.length > 0 && !suggested.includes(values[key] ?? NaN) && (
              <span className="mt-1.5 block text-[12px] leading-snug text-ink-secondary" data-testid={`variant-suggestion-${key}`}>
                {t('variants.suggestion', { variant: suggested.map((c) => t(`variants.${key}.${c}`)).join(', ') })}
              </span>
            )}
            {values[key] != null && i18n.exists(`variantSteps.${key}.${values[key]}`) && (
              <span className="mt-1.5 block text-[12px] leading-snug text-ink-secondary" data-testid={`variant-steps-${key}`}>
                {t(`variantSteps.${key}.${values[key]}`)}
              </span>
            )}
          </label>
        )
      })}
      <p className="text-[12px] leading-snug text-ink-muted">{t('variants.hint')}</p>
      {changed && (
        <p className="rounded-[12px] bg-surface-sunken px-3 py-2 text-[12px] leading-snug text-ink-secondary" data-testid="variant-changed">
          {t('variants.changed')}
        </p>
      )}
      {firstStated && (
        <p className="rounded-[12px] bg-surface-sunken px-3 py-2 text-[12px] leading-snug text-ink-secondary" data-testid="variant-first-stated">
          {t('variants.firstStated')}
        </p>
      )}
    </div>
  )
}

/** Die angegebene Variante in Kurzform, wo es eine gibt; sonst nichts. */
export function VariantMark({ result }: { result: Measured }) {
  const { t } = useTranslation()
  return statedVariants(result).map(({ key, value }) => ` · ${t(`variants.${key}.${value}`)}`)
}

/** Als ganze Zeile am Ergebnis — hier steht auch, was nicht angegeben ist. */
export function VariantLine({ result }: { result: Measured }) {
  const { t } = useTranslation()
  const fields = askedVariantFields(result.testSlug, result.values)
  if (fields.length === 0) return null
  const stated = new Map(statedVariants(result).map((v) => [v.key, v.value]))
  return (
    <p data-testid="result-variant">
      {fields
        .map(({ key }) => `${t(`fields.${key}`)}: ${stated.has(key) ? t(`variants.${key}.${stated.get(key)}`) : t('protocol.methodUnstated')}`)
        .join(' · ')}
    </p>
  )
}
