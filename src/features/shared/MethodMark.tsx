import { useTranslation } from 'react-i18next'
import { methodChoicesFor } from '@/data/protocolTexts'
import { isPresetMethod, statedMethod } from '@/domain/protocolMatch'
import type { StoredResult } from '@/lib/store/localStore'

type Measured = Pick<StoredResult, 'testSlug' | 'protocol' | 'values'>

/** Das angegebene Messverfahren in Kurzform, wo es zählt; sonst nichts. */
export function MethodMark({ result }: { result: Measured }) {
  const { t } = useTranslation()
  const method = methodChoicesFor(result.testSlug).length > 0 ? statedMethod(result) : null
  return method ? <> · {t(`protocol.methods.${method}`)}</> : null
}

/** Dasselbe als ganze Zeile am Ergebnis — hier steht auch, wenn die Angabe fehlt. */
export function MethodLine({ result }: { result: Measured }) {
  const { t } = useTranslation()
  if (methodChoicesFor(result.testSlug).length === 0) return null
  const method = statedMethod(result)
  return (
    <p data-testid="result-method">
      {method
        ? `${t('protocol.method')}: ${t(`protocol.methods.${method}`)}`
        : isPresetMethod(result)
          ? t('protocol.methodPreset', { method: t(`protocol.methods.${result.protocol.method}`) })
          : t('protocol.methodUnknown')}
    </p>
  )
}
