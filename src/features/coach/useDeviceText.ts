import { useTranslation } from 'react-i18next'
import { variantFieldsOf } from '@/domain/testVariants'
import type { DraftMeta } from './groupDraft'

/** Gerät und Variante eines Entwurfs als Zeile; leer, wenn nichts angegeben ist. */
export function useDeviceText() {
  const { t } = useTranslation()
  const labelled = (label: string, value: string) => t('group.labelled', { label, value, interpolation: { escapeValue: false } })
  return (slug: string, meta: DraftMeta) =>
    [
      ...(meta.method ? [labelled(t('protocol.method'), t(`protocol.methods.${meta.method}`))] : []),
      ...variantFieldsOf(slug).flatMap((f) => (meta.variant[f.key] == null ? [] : [labelled(t(`fields.${f.key}`), t(`variants.${f.key}.${meta.variant[f.key]}`))])),
    ].join(' · ')
}
