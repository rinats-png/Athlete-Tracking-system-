import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckedNumberInput } from '@/components/ui/CheckedNumberInput'
import { Disclosure, RowGroup } from '@/components/ui/Row'
import { Sheet, SheetText } from '@/components/ui/Sheet'
import { DEFAULT_TEST_MAX_AGE_DAYS } from '@/data/coachSettings'
import { getTest } from '@/data/testCatalog'
import { GATE_MAX_AGE_DAYS } from '@/domain/planGate'
import { MAX_AGE_MAX_DAYS, MAX_AGE_MIN_DAYS, clampMaxAge, effectiveDefault, resolveMaxAge, withDefaultMaxAge, withTestMaxAge, type MaxAgeSettings } from '@/domain/testMaxAge'
import { pick } from '@/i18n/pick'
import { useLocale } from '@/features/shared/useLocale'

/**
 * Höchstalter der Messungen einstellen (KYDON-Coach): Standard für alle Tests
 * und je Pflichttest, jeweils zurücksetzbar. Grenzen und Auflösung rechnet
 * `domain/testMaxAge.ts`; gespeichert wird vom Aufrufer im Bestand (`saveCoachMaxAge`, ab Schema 48).
 */
export function CoachMaxAgeSheet({ open, onClose, settings, onChange, slugs }: {
  open: boolean
  onClose: () => void
  settings: MaxAgeSettings
  onChange: (next: MaxAgeSettings) => void
  /** Pflichttests des Profils. */
  slugs: string[]
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const testName = (slug: string) => pick(getTest(slug)?.name, locale) ?? slug
  const others = Object.keys(settings.perTest).filter((s) => !slugs.includes(s))
  const anySet = settings.defaultDays != null || Object.keys(settings.perTest).length > 0
  const def = effectiveDefault(settings)

  const testRow = (slug: string) => {
    const r = resolveMaxAge(slug, settings)
    return (
      <Disclosure key={slug} testId={`maxage-test-${slug}`} title={testName(slug)} sub={t(`coachMaxAge.source.${r.source}`)} value={t('coachMaxAge.days', { n: r.days })}>
        <DaysEditor key={`${r.days}-${r.source}`} testId={`maxage-test-${slug}`} days={r.days} own={r.source === 'test'} onCommit={(d) => onChange(withTestMaxAge(settings, slug, d))} />
      </Disclosure>
    )
  }

  return (
    <Sheet open={open} onClose={onClose} title={t('coachMaxAge.title')} testId="maxage-sheet">
      <SheetText>
        <p>{t('coachMaxAge.intro', { min: MAX_AGE_MIN_DAYS, max: MAX_AGE_MAX_DAYS })}</p>
      </SheetText>
      <RowGroup className="mt-4" title={t('coachMaxAge.defaultTitle')}>
        <Disclosure testId="maxage-default" title={t('coachMaxAge.allTests')} sub={settings.defaultDays != null ? t('coachMaxAge.ownDefault', { n: DEFAULT_TEST_MAX_AGE_DAYS }) : t('coachMaxAge.source.product')} value={t('coachMaxAge.days', { n: def })}>
          <DaysEditor key={`${def}-${settings.defaultDays != null}`} testId="maxage-default" days={def} own={settings.defaultDays != null} onCommit={(d) => onChange(withDefaultMaxAge(settings, d))} />
        </Disclosure>
      </RowGroup>
      {slugs.length > 0 && (
        <RowGroup className="mt-4" title={t('coachMaxAge.perTestTitle')}>
          {slugs.map(testRow)}
        </RowGroup>
      )}
      {others.length > 0 && (
        <RowGroup className="mt-4" title={t('coachMaxAge.otherTitle')}>
          {others.map(testRow)}
        </RowGroup>
      )}
      <p className="mt-4 text-[13px] text-ink-secondary">{t('coachMaxAge.gateNote', { gate: GATE_MAX_AGE_DAYS })}</p>
      {anySet && (
        <button type="button" data-testid="maxage-reset-all" onClick={() => onChange({ defaultDays: null, perTest: {} })} className="mt-3 inline-flex min-h-11 items-center text-[14px] text-accent-text underline underline-offset-2">
          {t('coachMaxAge.resetAll', { n: DEFAULT_TEST_MAX_AGE_DAYS })}
        </button>
      )}
    </Sheet>
  )
}

/** Tage eingeben: übernommen beim Verlassen des Felds oder mit Enter, auf die Grenzen gesetzt. */
function DaysEditor({ days, own, onCommit, testId }: { days: number; own: boolean; onCommit: (days: number | null) => void; testId: string }) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<number | null>(days)
  const commit = () => {
    // Unlesbares und Kommazahlen bleiben gemeldet stehen und gelten nicht.
    if (draft != null && !Number.isInteger(draft)) return
    const v = clampMaxAge(draft)
    if (v == null) return setDraft(days)
    setDraft(v)
    // Nur eine Änderung zählt: Feld antippen und verlassen legt keinen eigenen Wert an.
    if (v !== days) onCommit(v)
  }
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="text-[13px] text-ink-secondary">
        <span className="block">{t('coachMaxAge.inputLabel', { min: MAX_AGE_MIN_DAYS, max: MAX_AGE_MAX_DAYS })}</span>
        <CheckedNumberInput
          whole
          min={MAX_AGE_MIN_DAYS}
          max={MAX_AGE_MAX_DAYS}
          step={1}
          value={draft}
          data-testid={`${testId}-input`}
          onValue={setDraft}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit()
          }}
          className="mt-1 min-h-11 w-24 rounded-md border border-line bg-surface px-2 text-[16px] text-ink"
        />
      </label>
      {own && (
        <button type="button" data-testid={`${testId}-reset`} onClick={() => onCommit(null)} className="inline-flex min-h-11 items-center text-[14px] text-accent-text underline underline-offset-2">
          {t('coachMaxAge.reset')}
        </button>
      )}
    </div>
  )
}
