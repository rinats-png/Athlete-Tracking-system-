import { useTranslation } from 'react-i18next'
import { ChartColumn, Grid3x3, UserPlus } from 'lucide-react'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { PhotoTile } from '@/features/shared/PhotoTile'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useBoth } from '@/features/auth/useBoth'
import { isOwnProfile } from '@/domain/athleteName'
import { useAppData } from '@/lib/store/AppDataProvider'

/**
 * Team — die Gruppensicht des Trainers an einer Stelle (Produktdoktrin §6).
 *
 * Nur eine Ordnung: die Werkzeuge für Vergleich, Heatmap, Bericht und
 * Nachweis gab es schon; sie stehen jetzt nebeneinander statt verstreut.
 * Oben die Personen selbst, dann zwei Bildkacheln, darunter die Auswertungen.
 */
const TILES = [
  { key: 'compare', to: '/trainer/vergleich', image: 'sprint_30m' },
  { key: 'report', to: '/trainer/gruppenbericht', image: 'countermovement_jump' },
] as const

const ROWS = [
  { key: 'heatmap', to: '/trainer/heatmap', Icon: Grid3x3 },
  { key: 'proof', to: '/trainer/nachweis', Icon: ChartColumn },
] as const

export function TeamHub() {
  const { t } = useTranslation()
  const { athletes } = useAppData()
  const both = useBoth()
  const count = athletes.filter((a) => !a.archived && !(both && isOwnProfile(a))).length
  return (
    <div data-testid="team-hub" className="mx-auto w-full max-w-[720px]">
      <ScreenHeader eyebrow={t('teamHub.eyebrow')} title={t('teamHub.title')} intro={t('teamHub.intro')} />
      <PhotoTile to="/trainer" image="repeated_sprint_bike" chip={`${t('coach.athletes')}: ${count}`} title={t('coachDash.title')} className="min-h-[168px] p-5" />
      <div className="mt-3 grid grid-cols-2 gap-3">
        {TILES.map((tool) => (
          <PhotoTile key={tool.key} to={tool.to} image={tool.image} title={t(`teamHub.tool.${tool.key}.title`)} className="min-h-[132px]" />
        ))}
      </div>
      <RowGroup className="mt-4">
        {ROWS.map(({ key, to, Icon }) => (
          <Row key={key} to={to} lead={<RowThumb><Icon aria-hidden /></RowThumb>} title={t(`teamHub.tool.${key}.title`)} sub={t(`teamHub.tool.${key}.body`)} />
        ))}
        <Row to="/profil#betreute-athleten" lead={<RowThumb><UserPlus aria-hidden /></RowThumb>} title={t('teamHub.manage')} />
      </RowGroup>
    </div>
  )
}
