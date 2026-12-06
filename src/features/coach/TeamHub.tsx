import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight, ClipboardList, FileText, Grid2X2, Settings2, Users } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
import { ScreenHeader } from '@/features/shared/ScreenHeader'

/**
 * Team — die Gruppensicht des Trainers an einer Stelle (Produktdoktrin §6).
 *
 * Nur eine Ordnung: die Werkzeuge für Vergleich, Heatmap, Bericht und
 * Nachweis gab es schon; sie stehen jetzt nebeneinander statt verstreut.
 */
const TOOLS = [
  { key: 'heatmap', to: '/trainer/heatmap', icon: Grid2X2 },
  { key: 'compare', to: '/trainer/vergleich', icon: Users },
  { key: 'report', to: '/trainer/gruppenbericht', icon: FileText },
  { key: 'proof', to: '/trainer/nachweis', icon: ClipboardList },
] as const

export function TeamHub() {
  const { t } = useTranslation()
  return (
    <div data-testid="team-hub">
      <ScreenHeader eyebrow={t('teamHub.eyebrow')} title={t('teamHub.title')} intro={t('teamHub.intro')} />
      <div className="kydon-workbench items-start gap-4">
        <Panel>
          <ul className="divide-y divide-line">
            {TOOLS.map(({ key, to, icon: Icon }) => (
              <li key={key}>
                <Link to={to} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-surface-sunken">
                  <Icon size={20} aria-hidden className="shrink-0 text-accent-text" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold">{t(`teamHub.tool.${key}.title`)}</span>
                    <span className="mt-1 block text-[13px] text-ink-secondary">{t(`teamHub.tool.${key}.body`)}</span>
                  </span>
                  <ChevronRight size={16} aria-hidden className="shrink-0 text-ink-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel className="mineral-surface kydon-data">
          <Link to="/profil" className="flex min-h-14 items-center gap-3 px-4 py-3 text-[15px] font-semibold">
            <Settings2 size={20} aria-hidden className="shrink-0 text-accent-text" />
            <span className="min-w-0 flex-1">{t('teamHub.manage')}</span>
            <ChevronRight size={16} aria-hidden className="shrink-0 text-ink-muted" />
          </Link>
        </Panel>
      </div>
    </div>
  )
}
