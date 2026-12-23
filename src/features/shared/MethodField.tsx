import { useTranslation } from 'react-i18next'
import { methodChoicesFor, methodNoteFor } from '@/data/protocolTexts'
import { statedMethod } from '@/domain/protocolMatch'
import { pick } from '@/i18n/pick'
import { useLocale } from '@/features/shared/useLocale'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Das Messverfahren, wo es die Vergleichbarkeit ändert (`METHOD_CHOICES`).
 *
 * Ohne Vorbelegung: eine Vorgabe, die niemand bestätigt, wäre geraten. Wer
 * nichts wählt, kann trotzdem speichern — das Ergebnis trägt dann «nicht
 * angegeben». Tests ohne Auswahl zeigen nichts.
 */
export function MethodField({
  slug,
  value,
  onChange,
  last,
}: {
  slug: string
  value: string | null
  onChange: (method: string | null) => void
  /** Die Messung davor: ein Wechsel des Verfahrens wird vor dem Speichern gesagt. */
  last?: StoredResult | null
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const choices = methodChoicesFor(slug)
  if (choices.length === 0) return null
  const note = methodNoteFor(slug, value)
  const before = last ? statedMethod(last) : null

  return (
    <div data-testid="method-field">
      <label className="block">
        <span className="label-tag">{t('protocol.method')}</span>
        <select
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value || null)}
          className="mt-1.5 h-11 w-full field-box rounded-[14px] border bg-surface-raised px-3 text-[16px]"
        >
          <option value="">{t('protocol.methodUnstated')}</option>
          {choices.map((m) => (
            <option key={m} value={m}>
              {t(`protocol.methods.${m}`)}
            </option>
          ))}
        </select>
      </label>
      <p className="mt-1.5 text-[12px] leading-snug text-ink-muted">{t('protocol.methodHint')}</p>
      {value != null && before != null && before !== value && (
        <p className="mt-1.5 rounded-[12px] bg-surface-sunken px-3 py-2 text-[12px] leading-snug text-ink-secondary" data-testid="method-changed">
          {t('protocol.methodChanged', { method: t(`protocol.methods.${before}`) })}
        </p>
      )}
      {note && <p className="mt-1.5 rounded-[12px] bg-surface-sunken px-3 py-2 text-[12px] leading-snug text-ink-secondary">{pick(note, locale)}</p>}
    </div>
  )
}
