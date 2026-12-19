import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

/**
 * Segmentleiste des persönlichen Coachs (Vorlage 63461/63462, rechte Ansicht):
 * dieselben vier Wege wie im Wochenrückblick (`/woche`). Auf Ernährung und
 * Hinweisen steht sie oben, damit der Rückweg zum aktiven Segment sichtbar
 * bleibt. Reine Navigation, keine Logik.
 */
const SEGMENTS = [
  ['segWeek', '/woche'],
  ['segNutrition', '/ernaehrung'],
  ['segTraining', '/plan'],
  ['segInsights', '/hinweise'],
] as const

export function CoachSegments({ active }: { active: '/ernaehrung' | '/hinweise' }) {
  const { t } = useTranslation()
  return (
    <nav aria-label={t('week.title')} className="mb-4 -mt-1" data-testid="coach-segments">
      <ul className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-pill border border-glass-border bg-[var(--k-track)] p-1">
        {SEGMENTS.map(([k, to]) => (
          <li key={k}>
            <Link
              to={to}
              aria-current={to === active ? 'page' : undefined}
              className={
                to === active
                  ? 'flex h-11 items-center rounded-pill bg-[var(--k-sand)] px-4 text-[14px] font-medium whitespace-nowrap text-[var(--k-ink)] shadow-[var(--elev-1)]'
                  : 'flex h-11 items-center rounded-pill px-3.5 text-[14px] font-medium whitespace-nowrap text-ink-secondary hover:text-ink'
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
