import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FUEL_SOURCES, type FuelEvidence, type SportSpecificity } from '@/data/fuelRules'
import { transferOf } from '@/domain/evidence'
import { Sheet } from './Sheet'

/**
 * Evidence Drawer (Produktdoktrin §12): zu einer Empfehlung die Grundlage
 * auf einen Blick — Stärke, Art, Spezifität, Übertragung auf die Disziplin,
 * Quellen. Zeigt die Evidence Confidence der AUSSAGE; die Datenlage der
 * Person steht woanders und wird nicht eingerechnet.
 */
export function EvidenceDrawer({
  recommendation,
  evidence,
  specificity,
  appliedTo,
}: {
  recommendation: string
  evidence: FuelEvidence
  specificity: SportSpecificity
  appliedTo: string
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const row = (label: string, value: string, id: string) => (
    <div className="flex justify-between gap-4 border-t border-line py-2 first:border-t-0" data-testid={id}>
      <dt className="text-ink-secondary">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  )

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid="evidence-open"
        onClick={() => setOpen(true)}
        className="mt-2 inline-flex min-h-11 items-center rounded-pill border border-line px-4 text-[12px] hover:bg-surface-sunken"
      >
        {t('evidence.drawer.open')}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('evidence.drawer.title')} testId="evidence-drawer" placement="side">
        <dl className="mt-2 text-[14px]">
          {row(t('evidence.drawer.recommendation'), recommendation, 'evidence-recommendation')}
          {row(t('evidence.drawer.strength'), t(`fueling.rule.evidence.strength.${evidence.strength}`), 'evidence-strength')}
          {row(t('evidence.drawer.type'), t(`fueling.rule.evidence.type.${evidence.type}`), 'evidence-type')}
          {row(t('evidence.drawer.specificity'), t(`fueling.rule.evidence.specificity.${specificity}`), 'evidence-specificity')}
          {row(t('evidence.drawer.appliedTo'), appliedTo, 'evidence-applied')}
          {row(t('evidence.drawer.transfer'), t(`evidence.drawer.transferValue.${transferOf(specificity)}`), 'evidence-transfer')}
          {row(t('evidence.drawer.verification'), t(`fueling.rule.evidence.verification.${evidence.verification}`), 'evidence-verification')}
          {row(t('evidence.drawer.version'), t('fueling.rule.version', { version: evidence.ruleVersion, date: evidence.reviewed }), 'evidence-version')}
        </dl>
        <h3 className="mt-3 text-[12px] font-semibold uppercase tracking-wide text-ink-muted">{t('evidence.drawer.sources')}</h3>
        <ul className="mt-1 space-y-1 text-[12px] leading-relaxed text-ink-secondary" data-testid="evidence-sources">
          {evidence.sourceIds.map((id) => {
            const src = FUEL_SOURCES[id]
            if (!src) return null
            return (
              <li key={id}>
                {src.url ? (
                  <a href={src.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">
                    {src.citation}
                  </a>
                ) : (
                  src.citation
                )}
              </li>
            )
          })}
        </ul>
        <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">{t('evidence.drawer.note')}</p>
      </Sheet>
    </>
  )
}
