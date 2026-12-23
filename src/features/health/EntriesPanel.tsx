import { useTranslation } from 'react-i18next'
import { Download, Trash2 } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate, formatNumber } from '@/lib/format'
import { downloadFile } from '@/lib/export/csv'
import { useAppData } from '@/lib/store/AppDataProvider'
import { LIST_OF, entryCount } from '@/domain/health'
import { localDay } from '@/domain/diary'
import { HEALTH_CATEGORIES, type HealthCategory } from '@/lib/store/schema'
import type { StoredHealth } from '@/lib/store/localStore'
import { labMarkerByKey } from '@/data/labMarkers'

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
  const rowsOf = (category: HealthCategory): { id: string; day: string; text: string[]; note?: string; image?: string }[] => {
    switch (category) {
      case 'lab':
        return health.labs.map((e) => ({ id: e.id, day: e.day, text: [labMarkerByKey(e.marker) ? t(`health.markers.${e.marker}`) : e.marker, `${formatNumber(e.value, locale, 2)} ${e.unit}`, e.lab], note: e.note }))
      case 'symptoms':
        return health.symptoms.map((e) => ({ id: e.id, day: e.day, text: e.items.map((i) => `${t(`health.symptomNames.${i.key}`)} ${i.severity}`), note: e.note }))
      case 'cycle':
        return health.cycle.map((e) => ({ id: e.id, day: e.day, text: [t(`health.cyclePhases.${e.phase}`), e.bleeding != null ? t('health.cycle.bleedingShort', { value: e.bleeding }) : ''], note: e.note }))
      case 'selfImage':
        return health.selfImage.map((e) => ({ id: e.id, day: e.day, text: [t('health.selfImage.row', { body: e.bodyImage ?? '—', libido: e.libido ?? '—' })], note: e.note }))
      case 'meds':
        return health.meds.map((e) => ({ id: e.id, day: e.from, text: [e.name, e.dose, e.to ? `– ${formatDate(e.to, locale)}` : ''], note: e.note }))
      case 'photos':
        return health.photos.map((e) => ({ id: e.id, day: e.day, text: [t(`health.poses.${e.pose}`)], note: e.note, image: e.dataUrl }))
    }
  }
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
