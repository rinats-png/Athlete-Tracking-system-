import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Camera, Dumbbell, Footprints, Hourglass, Timer } from 'lucide-react'
import { openQuickTimer } from '@/lib/quickTimer'
import { PhotoTile } from '@/features/shared/PhotoTile'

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

/** Im Bereich Training stehen Lauf und Runden wie in der Vorlage als Bildkacheln vorn. */
const PHOTO: Record<string, string | undefined> = { run: 'run_5k', clock: 'combat_rounds' }

export default QuickStarts

/** `tiles` (Bereich «Entwickeln»): zwei Spalten mit Zeichen neben dem Wort statt fünf kleiner Felder. */
export function QuickStarts({ className = '', tiles = false }: { className?: string; tiles?: boolean }) {
  const { t } = useTranslation()
  const tile = tiles
    ? 'flex h-full min-h-[68px] w-full items-center gap-3 panel !rounded-[18px] px-3 py-2.5 text-left text-[15px] leading-tight font-semibold hyphens-auto [overflow-wrap:anywhere] max-[359px]:flex-col max-[359px]:items-start max-[359px]:gap-1.5'
    : 'flex min-h-[76px] w-full flex-col items-center justify-center gap-1.5 panel !rounded-[18px] px-1 py-2.5 text-center text-[12px] leading-tight font-semibold hyphens-auto [overflow-wrap:anywhere]'
  const mark = (Icon: typeof Timer) => tiles
    ? <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-accent-quiet text-accent-text"><Icon size={22} aria-hidden /></span>
    : <Icon size={20} aria-hidden className="text-accent-text" />
  return (
    <section aria-label={t('quickStart.title')} className={className} data-testid="quick-starts">
      <p className="section-title mb-2.5">{t('quickStart.title')}</p>
      {tiles && (
        <div className="mb-2 grid grid-cols-2 gap-2">
          {ITEMS.filter((i) => PHOTO[i.key]).map(({ key, to }) => (
            <PhotoTile key={key} to={to} testId={`quick-${key}`} image={PHOTO[key]!} title={t(`quickStart.${key}`)} className="min-h-[132px]" />
          ))}
        </div>
      )}
      <ul className={tiles ? 'grid grid-cols-2 gap-2 [&>li:last-child]:col-span-2' : 'grid grid-cols-5 gap-2 max-[359px]:grid-cols-6 max-[359px]:[&>li]:col-span-2 max-[359px]:[&>li:nth-child(n+4)]:col-span-3'}>
        {ITEMS.filter((i) => !tiles || !PHOTO[i.key]).map(({ key, to, icon: Icon }) => (
          <li key={key}>
            <Link to={to} data-testid={`quick-${key}`} className={tile}>
              {mark(Icon)}
              {t(`quickStart.${key}`)}
            </Link>
          </li>
        ))}
        <li>
          <button type="button" onClick={openQuickTimer} data-testid="quick-timer" className={tile}>
            {mark(Hourglass)}
            {t('quickStart.timer')}
          </button>
        </li>
      </ul>
    </section>
  )
}
