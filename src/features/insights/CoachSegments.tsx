import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

/**
 * Segmentleiste des persönlichen Coachs (Vorlage 63461/63462, rechte Ansicht):
 * vier Wege, auf Woche, Ernährung und Hinweisen oben, damit der Rückweg zum aktiven Segment sichtbar
 * bleibt. Reine Navigation, keine Logik.
 */
const SEGMENTS = [
  ['segWeek', '/woche'],
  ['segNutrition', '/ernaehrung'],
  ['segTraining', '/plan'],
  ['segInsights', '/hinweise'],
] as const

export function CoachSegments({ active }: { active: '/woche' | '/ernaehrung' | '/hinweise' }) {
  const { t } = useTranslation()
  return (
    <nav aria-label={t('week.title')} className="mb-4 -mt-1" data-testid="coach-segments">
      <ul className="flex w-full max-w-[520px] rounded-pill bg-[var(--segment-track)] p-1">
        {SEGMENTS.map(([k, to]) => (
          <li key={k} className="min-w-0 flex-auto">
            <Link
              to={to}
              aria-current={to === active ? 'page' : undefined}
              className={
                to === active
                  ? 'flex h-11 items-center justify-center rounded-pill bg-[var(--segment-on)] px-2 text-[clamp(12px,3.5vw,14px)] font-semibold whitespace-nowrap text-[var(--segment-on-ink)] shadow-[var(--elev-1)]'
                  : 'flex h-11 items-center justify-center rounded-pill px-2 text-[clamp(12px,3.5vw,14px)] font-medium whitespace-nowrap text-ink-secondary hover:text-ink'
              }
            >
              {t(`week.coach.${k}`)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
