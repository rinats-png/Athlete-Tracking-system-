import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { EQUIPMENT, type EquipmentId } from '@/data/equipment'
import type { AppLocale } from '@/types/domain'
import { pick } from '@/i18n/pick'

const STORAGE_KEY = 'kydon.equipment'

/**
 * Was jemand an Ausrüstung hat.
 *
 * Bewusst neben dem Datenbestand gehalten und nicht im Athletenprofil: es
 * ist eine Eigenschaft des Ortes, nicht des Menschen. Wer im Verein misst
 * und zu Hause noch einmal, hat zwei Ausstattungen und dasselbe Profil.
 * Ausserdem ist es keine personenbezogene Angabe (§50) — sie gehört nicht
 * in eine Ausleitung des Athleten.
 */
export function readOwnedEquipment(): Set<EquipmentId> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return new Set()
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return new Set()
    const known = new Set(EQUIPMENT.map((item) => item.id))
    return new Set(parsed.filter((id): id is EquipmentId => known.has(id as EquipmentId)))
  } catch {
    // Kein Speicher, kein Filter — der Katalog bleibt vollständig.
    return new Set()
  }
}

interface EquipmentFilterProps {
  owned: Set<EquipmentId>
  onChange: (owned: Set<EquipmentId>) => void
  onUnspecify: () => void
  locale: AppLocale
  expanded?: boolean
  known: boolean
}

export function EquipmentFilter({ owned, onChange, onUnspecify, locale, expanded = false, known }: EquipmentFilterProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(expanded)
  const [query, setQuery] = useState('')
  const normalize = (value: string) => value.toLocaleLowerCase(locale).normalize('NFD').replace(/\p{Diacritic}/gu, '')
  const terms = normalize(query.trim()).split(/\s+/).filter(Boolean)
  const visible = EQUIPMENT.filter((item) => {
    const text = normalize([pick(item.name, locale), item.name.de, item.name.en, ...item.keywords].join(' '))
    return terms.every((term) => text.includes(term))
  })

  const toggle = (id: EquipmentId) => {
    const next = new Set(owned)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    onChange(next)
  }

  return (
    <Panel className="mb-4 scroll-mt-24" id="test-equipment">
      <PanelHeader
        title={t('tests.equipmentFilter')}
        note={t('tests.equipmentFilterHint')}
        action={
          <Button variant="ghost" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            {open ? t('tests.equipmentHide') : t('tests.equipmentShow')}
          </Button>
        }
      />
      <div className="px-4 py-3">
        <p className="text-[12px] text-ink-muted">
          {t('tests.equipmentSelected', { count: owned.size, total: EQUIPMENT.length })}
        </p>
        {open && (
          <>
            <label className="mt-3 block text-sm font-medium">
              {t('atmosphere.context.equipmentSearch')}
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="mt-1 block min-h-11 w-full rounded-md border border-line-strong bg-surface-sunken px-3 text-base"
              />
            </label>
            <ul className="mt-3 grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((item) => (
                <li key={item.id} className="min-w-0">
                  <label className="flex min-h-11 items-center gap-2 text-[13px]">
                    <input
                      type="checkbox"
                      className="size-4 shrink-0"
                      checked={owned.has(item.id)}
                      onChange={() => toggle(item.id)}
                    />
                    <span className="min-w-0">{pick(item.name, locale)}</span>
                  </label>
                </li>
              ))}
            </ul>
            {visible.length === 0 && <p role="status" className="text-sm text-ink-secondary">{t('atmosphere.context.equipmentNoMatch')}</p>}
            {(!known || owned.size > 0) && (
              <Button variant="ghost" className="mt-2" onClick={() => onChange(new Set())}>
                {t('atmosphere.context.noEquipment')}
              </Button>
            )}
            {known && <Button variant="ghost" className="mt-2" onClick={onUnspecify}>{t('atmosphere.context.unspecified')}</Button>}
          </>
        )}
      </div>
    </Panel>
  )
}
