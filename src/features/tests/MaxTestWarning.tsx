import { useTranslation } from 'react-i18next'
import type { TestDefinition } from '@/data/testCatalog'
import { heatSensitive, needsEffortConfirmation } from './preparation'

/**
 * Sicherheitshinweis, wo andere testen (Gruppentest, Kiosk). Nur Anzeige:
 * kein Häkchen, keine Sperre (mitten am Testtag wird nie gesperrt), nichts
 * wird gespeichert — es wäre eine Gesundheitsangabe.
 */
export function MaxTestWarning({ test }: { test: TestDefinition | undefined }) {
  const { t } = useTranslation()
  if (!test) return null
  const max = needsEffortConfirmation(test)
  const hot = heatSensitive(test)
  if (!max && !hot) return null
  return (
    <p role="note" className="mb-3 rounded-[var(--radius-md)] border border-line-strong px-4 py-3 text-[13px] leading-relaxed text-warning max-[359px]:mb-2 max-[359px]:px-2.5 max-[359px]:py-2" data-testid="group-warning">
      {max && <span className="block">{t('prep.groupWarning')}</span>}
      {hot && <span className="mt-1 block">{t('prep.heat')}</span>}
    </p>
  )
}
