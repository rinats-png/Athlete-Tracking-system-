import { useTranslation } from 'react-i18next'
import { referencedChoices, type SubjectContext } from '@/domain/referenceSelection'
import { statedVariants, variantFieldsOf } from '@/domain/testVariants'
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
  onChange: (key: string, value: number | null) => void
  /** Die Messung davor: ein Wechsel wird vor dem Speichern gesagt. */
  last?: Measured | null
  /** Für wen gemessen wird: vorgeschlagen wird nur, was zur Person passt. */
  person?: SubjectContext
}) {
  const { t } = useTranslation()
  const fields = variantFieldsOf(slug)
  if (fields.length === 0) return null
  const before = new Map(last ? statedVariants(last).map((v) => [v.key, v.value]) : [])
  const changed = fields.some(({ key }) => values[key] != null && before.has(key) && before.get(key) !== values[key])
  // Die Vormessung nennt keine Ausführung: mit der ersten Angabe beginnt eine neue Reihe.
  const firstStated = !changed && last != null && fields.some(({ key }) => values[key] != null && !before.has(key))

  return (
    <div className="space-y-3" data-testid="variant-fields">
      {fields.map(({ key, choices = [] }) => {
        const suggested = referencedChoices(slug, key, person)
        return (
          <label key={key} className="block">
            <span className="label-tag">{t(`fields.${key}`)}</span>
            <select
              value={values[key] ?? ''}
              onChange={(e) => onChange(key, e.target.value === '' ? null : Number(e.target.value))}
              className="mt-1.5 h-11 w-full rounded-[var(--radius-sm)] border border-line bg-surface-sunken px-3 text-[16px]"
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
          </label>
        )
      })}
      <p className="text-[12px] leading-snug text-ink-muted">{t('variants.hint')}</p>
      {changed && (
        <p className="border-l-2 border-line px-3 text-[12px] leading-snug text-ink-secondary" data-testid="variant-changed">
          {t('variants.changed')}
        </p>
      )}
      {firstStated && (
        <p className="border-l-2 border-line px-3 text-[12px] leading-snug text-ink-secondary" data-testid="variant-first-stated">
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
  const fields = variantFieldsOf(result.testSlug)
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
