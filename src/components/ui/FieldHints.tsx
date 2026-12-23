import { useTranslation } from 'react-i18next'
import type { ValidationIssue } from '@/domain/validation'

/** Hinweise zu einem Eingabefeld: sie sperren das Speichern nicht und sehen deshalb nicht wie ein Fehler aus. */
export function FieldHints({ id, hints }: { id: string; hints: ValidationIssue[] }) {
  const { t } = useTranslation()
  if (hints.length === 0) return null
  return (
    <p id={id} role="status" className="mt-1 border-l-2 border-warning pl-2 text-[12px] leading-snug text-ink-secondary">
      {hints.map((issue) => t(issue.messageKey, issue.values)).join(' ')}
    </p>
  )
}
