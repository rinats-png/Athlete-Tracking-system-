import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { OPERATOR } from '@/data/operator'
import { storedUser } from '@/lib/supabase/session'

/**
 * Eine falsche Personenzuordnung melden (Entscheidung vom 24.12., 19:00): Berichtigt wird sie nur vom Betreiber, der Identität und
 * Berechtigung prüft. Die Meldung nennt zwei technische Kennungen, keinen Namen und nichts Gesundheitliches; abgeschickt wird sie vom Menschen.
 */
export function ReportMapping({ personUid }: { personUid: string | null }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const text = [t('wrongPerson.subject'), t('wrongPerson.account', { id: storedUser()?.id ?? '—' }), t('wrongPerson.person', { id: personUid ?? '—' })].join('\n')
  return (
    <div className="space-y-2" data-testid="report-mapping">
      <p className="text-ink-secondary">{t('wrongPerson.report')}</p>
      <pre className="readout border border-line bg-surface-sunken px-2 py-1 text-[12px] whitespace-pre-wrap break-all">{text}</pre>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="outline" onClick={() => void navigator.clipboard?.writeText(text).then(() => setCopied(true), () => setCopied(false))}>
          {t('wrongPerson.copy')}
        </Button>
        {OPERATOR.email ? (
          <a className="inline-flex min-h-11 items-center underline" href={`mailto:${OPERATOR.email}?subject=${encodeURIComponent(t('wrongPerson.subject'))}&body=${encodeURIComponent(text)}`}>{t('wrongPerson.mail')}</a>
        ) : (
          <Link className="inline-flex min-h-11 items-center underline" to="/impressum">{t('wrongPerson.contact')}</Link>
        )}
      </div>
      <p role="status" className={copied ? 'text-[12px] text-good' : 'sr-only'}>{copied ? t('wrongPerson.copied') : ''}</p>
    </div>
  )
}
