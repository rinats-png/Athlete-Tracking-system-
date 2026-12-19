import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Camera, Dumbbell, Footprints, Hourglass, Timer } from 'lucide-react'
import { openQuickTimer } from '@/lib/quickTimer'

/**
 * Sofort los — ohne Plan (Mockup Variante A): Kraft frei, Lauf, Runden,
 * Kamera und der Timer für überall (Countdown, Stoppuhr). Ein Tipp öffnet den jeweiligen Zähler. Liegt auf «Heute» und im
 * Bereich Training. Ein Abschnitt, keine Navigation: die Hauptnavigation ist
 * die Leiste. Auf «Heute» nachgeladen (Startpaket, Grenze 1100 KB).
 */
const ITEMS = [
  { key: 'strength', to: '/plan/frei/neu', icon: Dumbbell },
  { key: 'run', to: '/plan/lauf', icon: Footprints },
  { key: 'clock', to: '/plan/uhr', icon: Timer },
  { key: 'camera', to: '/plan/kamera', icon: Camera },
] as const

export default QuickStarts

export function QuickStarts({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  return (
    <section aria-label={t('quickStart.title')} className={className} data-testid="quick-starts">
      <p className="label-tag mb-2">{t('quickStart.title')}</p>
      <ul className="grid grid-cols-5 gap-2">
        {ITEMS.map(({ key, to, icon: Icon }) => (
          <li key={key}>
            <Link to={to} data-testid={`quick-${key}`} className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-glass-border bg-glass-strong px-1 py-2.5 text-center text-[12px] leading-tight font-semibold shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-1)]">
              <Icon size={20} aria-hidden className="text-accent-text" />
              {t(`quickStart.${key}`)}
            </Link>
          </li>
        ))}
        <li>
          <button type="button" onClick={openQuickTimer} data-testid="quick-timer" className="flex min-h-[76px] w-full flex-col items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-glass-border bg-glass-strong px-1 py-2.5 text-center text-[12px] leading-tight font-semibold shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-1)]">
            <Hourglass size={20} aria-hidden className="text-accent-text" />
            {t('quickStart.timer')}
          </button>
        </li>
      </ul>
    </section>
  )
}
