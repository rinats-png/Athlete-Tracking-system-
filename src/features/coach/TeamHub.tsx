import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ChevronRight } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { testImageUrl } from '@/data/testImages'

/**
 * Team — die Gruppensicht des Trainers an einer Stelle (Produktdoktrin §6).
 *
 * Nur eine Ordnung: die Werkzeuge für Vergleich, Heatmap, Bericht und
 * Nachweis gab es schon; sie stehen jetzt nebeneinander statt verstreut.
 */
const TOOLS = [
  { key: 'heatmap', to: '/trainer/heatmap', image: 'repeated_sprint_bike' },
  { key: 'compare', to: '/trainer/vergleich', image: 'sprint_30m' },
  { key: 'report', to: '/trainer/gruppenbericht', image: 'countermovement_jump' },
  { key: 'proof', to: '/trainer/nachweis', image: 'shuttle_5_10_5' },
] as const

export function TeamHub() {
  const { t } = useTranslation()
  const [hero, ...rest] = TOOLS
  return (
    <div data-testid="team-hub">
      <ScreenHeader eyebrow={t('teamHub.eyebrow')} title={t('teamHub.title')} intro={t('teamHub.intro')} />
      {/* Ein Blickfang (Heatmap als Fotofläche), die übrigen Werkzeuge als gerade Zeilen — keine Kachelwand. */}
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-4">
        <Link to={hero.to} className="photo-card block min-h-[190px] p-5">
          <img src={testImageUrl(hero.image) ?? undefined} alt="" loading="lazy" decoding="async" className="photo-card__img object-[70%_center]" />
          <span className="block max-w-[75%] text-[24px] leading-tight font-semibold text-white">{t(`teamHub.tool.${hero.key}.title`)}</span>
          <span className="mt-1 block max-w-[34ch] pr-12 text-[14px] text-white/85">{t(`teamHub.tool.${hero.key}.body`)}</span>
          <span aria-hidden className="absolute right-4 bottom-4 grid size-11 place-items-center rounded-full bg-white/90 text-[var(--k-ink)]"><ArrowRight size={20} /></span>
        </Link>
        <RowGroup>
          {rest.map((tool) => (
            <Row key={tool.key} to={tool.to} lead={<RowThumb image={testImageUrl(tool.image)} />} title={t(`teamHub.tool.${tool.key}.title`)} sub={t(`teamHub.tool.${tool.key}.body`)} />
          ))}
        </RowGroup>
      </div>
      <Panel className="mt-4">
        <Link to="/profil" className="flex min-h-14 items-center gap-3 px-4 text-[14px]">
          <span className="flex-1">{t('teamHub.manage')}</span>
          <ChevronRight size={16} aria-hidden className="text-ink-muted" />
        </Link>
      </Panel>
    </div>
  )
}
