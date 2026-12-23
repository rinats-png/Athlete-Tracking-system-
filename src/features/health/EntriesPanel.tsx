import { useTranslation } from 'react-i18next'
import { Download, Trash2 } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { downloadFile } from '@/lib/export/csv'
import { useAppData } from '@/lib/store/AppDataProvider'
import { LIST_OF, entryCount } from '@/domain/health'
import { localDay } from '@/domain/diary'
import { HEALTH_CATEGORIES, type HealthCategory } from '@/lib/store/schema'
import type { StoredHealth } from '@/lib/store/localStore'
import { entryText, type AnyHealthEntry } from './entryText'

/**
 * Was eingetragen ist, Zeile für Zeile, mit Löschen. Keine Kurve, keine
 * Zusammenfassung: das bleibt den Abschnitten vorbehalten.
 *
 * Steht dort, wo der Bereich zu ist (`OwnHealth.tsx`), und im offenen für die
 * Kategorien, deren Abschnitt das Löschen einzelner Einträge nicht kennt.
 */
export function EntriesPanel({ only = HEALTH_CATEGORIES, takeAway = false }: { only?: readonly HealthCategory[]; takeAway?: boolean }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { health, updateHealth, exportJson, markExported } = useAppData()
  const filled = only.filter((c) => entryCount(health, c) > 0)
  if (filled.length === 0) return null

  /** Kennung, Tag, Text und bei Fotos das Bild. */
  const rowsOf = (category: HealthCategory): { id: string; day: string; text: string[]; note?: string; image?: string }[] =>
    (health[LIST_OF[category]] as AnyHealthEntry[]).map((e) => ({ id: e.id, day: 'from' in e ? e.from : e.day, text: entryText(category, e, t, locale), note: e.note, image: 'dataUrl' in e ? e.dataUrl : undefined }))
  const drop = (category: HealthCategory, id: string) =>
    updateHealth((h) => ({ ...h, [LIST_OF[category]]: (h[LIST_OF[category]] as { id: string }[]).filter((e) => e.id !== id) }) as StoredHealth)
  const download = () => {
    downloadFile(`kydon-export-${localDay()}.json`, exportJson(), 'application/json')
    markExported()
  }

  return (
    <Panel data-testid="health-entries">
      <PanelHeader title={t('health.entries.title')} subtitle={t(takeAway ? 'health.entries.closed' : 'health.entries.open')} />
      <div className="px-4 py-3 text-[13px] leading-relaxed">
        <div className="divide-y divide-line">
          {filled.map((category) => (
            <details key={category} data-testid={`entries-${category}`}>
              <summary className="flex min-h-11 cursor-pointer items-center gap-2">
                <span>{t(`health.categories.${category}`)}</span>
                <span className="readout text-ink-muted">{entryCount(health, category)}</span>
              </summary>
              <ul className="divide-y divide-line">
                {rowsOf(category)
                  .sort((a, b) => b.day.localeCompare(a.day))
                  .map((row) => (
                    <li key={row.id} className="flex flex-wrap items-center gap-x-2 py-1" data-entry={row.id}>
                      {row.image && <img src={row.image} alt="" className="w-[64px] border border-line" />}
                      <span className="text-[12px] text-ink-muted">{formatDate(row.day, locale)}</span>
                      <span>{row.text.filter(Boolean).join(' · ')}</span>
                      {row.note && <span className="text-[12px] text-ink-muted">{row.note}</span>}
                      <button type="button" aria-label={t('actions.delete')} className="ml-auto flex size-11 items-center justify-center text-ink-muted hover:text-warning" onClick={() => drop(category, row.id)}>
                        <Trash2 size={14} aria-hidden />
                      </button>
                    </li>
                  ))}
              </ul>
            </details>
          ))}
        </div>
        {takeAway && (
          <Button type="button" variant="outline" size="sm" className="mt-3" onClick={download}>
            <Download size={14} aria-hidden />
            {t('profile.export')}
          </Button>
        )}
      </div>
    </Panel>
  )
}
