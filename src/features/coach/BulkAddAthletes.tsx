import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { MAX_BULK_NAMES, parseNameList } from '@/domain/coach'
import { SPORT_CATEGORIES, disciplinesFor } from '@/data/sportProfiles'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import { useAppData } from '@/lib/store/AppDataProvider'

/** Mehrere Personen in einem Zug: ein Name je Zeile, mit Vorschau vor dem Anlegen. */
export function BulkAddAthletes() {
  const { t } = useTranslation()
  const { athletes, addAthletes } = useAppData()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  /** Wie viele angelegt sind. `null`: der Bestand hat sie nicht angenommen. */
  const [added, setAdded] = useState<number | null | undefined>()
  // Eine Gruppe bekommt ihre Sportart gleich mit; sonst wäre sie je Person nachzutragen.
  const [discipline, setDiscipline] = useState('')
  const locale = useLocale()

  const { names, dropped } = parseNameList(text)
  // Gleiche Namen sind erlaubt — sie bekommen überall eine Kennung.
  const known = new Set(athletes.map((a) => a.name.trim().toLocaleLowerCase()))
  const duplicates = names.filter((name, i) => {
    const key = name.toLocaleLowerCase()
    return known.has(key) || names.findIndex((n) => n.toLocaleLowerCase() === key) !== i
  }).length

  const add = () => {
    const count = addAthletes(names, discipline || null)
    setAdded(count)
    if (count != null) setText('')
  }

  return (
    <div className="mt-2">
      <Button variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen((v) => !v)} data-testid="bulk-toggle">
        {t('coach.bulk.open')}
      </Button>
      {open && (
        <div className="mt-1 border border-line px-3 py-3">
          <label className="block">
            <span className="label-tag">{t('coach.bulk.label')}</span>
            <textarea
              rows={5}
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                setAdded(undefined)
              }}
              className="mt-1 w-full border border-line bg-surface-sunken px-2.5 py-2 text-[16px]"
            />
          </label>
          <label className="mt-2 block">
            <span className="label-tag">{t('coach.filter.sport')}</span>
            <select
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value)}
              className="mt-1 min-h-11 w-full border border-line bg-surface px-2 text-[14px]"
              data-testid="bulk-sport"
            >
              <option value="">{t('coach.filter.noSport')}</option>
              {SPORT_CATEGORIES.map((c) => (
                <optgroup key={c.id} label={pick(c.name, locale)}>
                  {disciplinesFor(c.id).map((d) => (
                    <option key={d.id} value={d.id}>{pick(d.name, locale)}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          {names.length > 0 && (
            <div className="text-[12px] text-ink-secondary" data-testid="bulk-preview">
              <p>
                {names.slice(0, 8).join(', ')}
                {names.length > 8 && ` · ${t('csvImport.andMore', { count: names.length - 8 })}`}
              </p>
              {duplicates > 0 && <p className="mt-1">{t('coach.bulk.duplicates', { count: duplicates })}</p>}
              {dropped > 0 && <p className="mt-1 text-warning">{t('coach.bulk.limit', { max: MAX_BULK_NAMES, count: dropped })}</p>}
            </div>
          )}
          <Button variant="outline" size="sm" className="mt-2" disabled={names.length === 0} onClick={add}>
            {t('coach.bulk.add', { count: names.length })}
          </Button>
          {added !== undefined && (
            <p role="status" className="mt-2 text-[12px] text-good">
              {added == null ? t('runs.notTaken') : t('coach.bulk.done', { count: added })}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
