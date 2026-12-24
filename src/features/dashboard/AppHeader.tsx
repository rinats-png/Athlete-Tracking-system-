import { useEffect, useState } from 'react'
import { BrandMark } from '@/components/kydon/BrandMark'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Search, User } from 'lucide-react'
import { AthleteSwitcher } from '@/features/coach/AthleteSwitcher'
import { NAV_ITEMS, type NavItem, type NavKey } from './BottomNav'
import { ActionOrb } from '@/components/signature/ActionOrb'
import { cn } from '@/lib/utils'
import { useAppData } from '@/lib/store/AppDataProvider'

/**
 * Kopfzeile der App-Hülle. Bleibt beim Scrollen stehen, weil die
 * Moduswahl darunter ständig gebraucht wird.
 *
 * Sprache und Erscheinungsbild stehen bewusst NICHT hier, sondern im Profil.
 * Beides wird einmal eingestellt und danach jahrelang nicht mehr angefasst —
 * eine Einstellung, die auf jedem Bildschirm dauerhaft Platz belegt, obwohl
 * sie einmal im Jahr gebraucht wird, ist Ballast. Die Kopfzeile trägt jetzt
 * nur noch, was zur Arbeit mit den Daten gehört: Marke, Navigation, Athlet
 * und der Hinweis, in welchem Modus die App läuft.
 */
export function AppHeader({
  mode,
  active = 'athleteToday',
  onNavigate,
  items = NAV_ITEMS,
  profile = null,
}: {
  /** 'own' = eigener Bestand, mit dem Konto abgeglichen; 'demo' = mitgelieferter Beispielsatz. */
  mode: 'own' | 'demo'
  active?: NavKey
  onNavigate?: (key: NavKey) => void
  items?: readonly NavItem[]
  /** Profilknopf rechts; `inDock`: unter lg trägt ihn schon die Leiste (Trainer, ohne Trainingsbereich). */
  profile?: { path: string; active: boolean; inDock: boolean } | null
}) {
  const { t } = useTranslation()
  // Kürzel im Profilknopf (Vorschau 17B); ohne Namen das Symbol.
  const { data } = useAppData()
  const kuerzel = [data.profile.firstName, data.profile.lastName].map((n) => [...(n?.trim() ?? '')][0] ?? '').join('').toLocaleUpperCase()
  // Oben liegt die Kopfzeile durchsichtig über der Landschaft (Vorlage);
  // erst beim Scrollen bekommt sie einen gedeckten Grund.
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Sichere Bereiche: als installierte App läuft die Seite unter die
  // Statusleiste und — im Querformat — unter die abgerundeten Ecken und die
  // Kameraaussparung. Ohne diese Abstände sitzt die Marke unter der Uhrzeit
  // und der Athletenumschalter halb hinter der Notch.
  return (
    <header
      data-scrolled={scrolled || undefined}
      className={cn('sticky top-0 z-20 pt-[env(safe-area-inset-top)] transition-[background-color,box-shadow] duration-[var(--motion-fast)]', scrolled ? 'bg-[color-mix(in_oklab,var(--plane)_86%,transparent)] shadow-[0_1px_0_var(--line)] backdrop-blur-md' : 'bg-transparent')}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 lg:flex-nowrap py-2.5 lg:border-b lg:border-line lg:py-4 max-[359px]:gap-2 pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] max-[359px]:pl-[max(0.75rem,env(safe-area-inset-left))] max-[359px]:pr-[max(0.5rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))]">
        {/* Eine Marke für App und Einstieg: src/components/kydon/BrandMark.tsx.
            Beim Trainer weicht der Schriftzug unter 360 px dem Athletenwechsel. */}
        <BrandMark size={30} eng={items.some((i) => i.key === 'coachToday')} />
        <div className="hidden min-w-0 flex-1 lg:block">

          {/* Ab lg übernimmt die Kopfzeile die Navigation von der Leiste.
              Unterhalb bleibt die Leiste zuständig — so gibt es auf jeder
              Breite genau eine sichtbare Navigation. */}
          <nav aria-label={t('nav.primary')} className="hidden lg:block">
            <ul className="flex flex-wrap items-center justify-center gap-1">
              {items.map(({ key }) => (
                <li key={key}>
                  <button
                    type="button"
                    onClick={() => onNavigate?.(key)}
                    aria-current={active === key ? 'page' : undefined}
                    className={cn(
                      'flex min-h-11 items-center rounded-pill px-3.5 text-[15px] transition-colors',
                      active === key
                        ? 'font-bold text-accent-text'
                        : 'text-ink hover:text-accent-text',
                    )}
                  >
                    {t(`nav.${key}`)}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        {/* Tasten und Kürzel in px: die Schrift hier ist es auch, und bei doppelter
            Grundschrift (rem) schöbe die Reihe sonst jede Seite über den Rand. */}
        {/* Grundbreite in rem: umbrochen wird bei grosser Schrift, nicht wegen eines langen Namens. */}
        {/* Trainer: die Reihe trägt den Namen der aktiven Person; bei grösserer Schrift bekommt sie eine eigene Zeile. */}
        <div className={cn('ml-auto flex min-w-0 flex-1 items-center justify-end gap-1.5 sm:gap-2.5 max-[359px]:gap-1 lg:flex-none', items.some((i) => i.key === 'coachToday') ? 'basis-[13rem]' : 'basis-[10rem]')}>
          {/* Suche: Sportart, Test, Training oder Ziel — von jedem Bildschirm aus. */}
          <Link
            to="/suche"
            aria-label={t('search.open')}
            title={t('search.open')}
            data-testid="header-search"
            className="header-orb inline-flex size-[44px] shrink-0 items-center justify-center rounded-pill"
          >
            <Search size={21} aria-hidden />
          </Link>
          <AthleteSwitcher />
          {/* Schnellaktionen: auf jeder Breite im Kopf (17B: die Leiste trägt nur die Bereiche). */}
          <ActionOrb />
          {profile && (
            <Link
              to={profile.path}
              aria-label={t('nav.short.dockProfile')}
              title={t('nav.short.dockProfile')}
              aria-current={profile.active ? 'page' : undefined}
              data-testid="header-profile"
              className={cn('inline-flex size-[44px] shrink-0 items-center justify-center rounded-pill', profile.inDock && 'max-lg:hidden')}
            >
              <span aria-hidden className={cn('grid size-[42px] place-items-center rounded-pill border-2 border-[var(--avatar-ring)] bg-[var(--k-deep)] text-[13px] font-bold text-[var(--k-deep-ink)] shadow-[var(--elev-1)]', profile.active && 'ring-2 ring-[var(--focus)] ring-offset-2 ring-offset-[var(--plane)]')}>
                {kuerzel || <User size={18} />}
              </span>
            </Link>
          )}
          <span
            className="hidden rounded-pill border border-line px-2.5 py-1 text-[12px] font-medium text-ink-secondary xl:inline-block"
            title={t(mode === 'demo' ? 'badges.demoHint' : 'badges.ownHint')}
          >
            {t(mode === 'demo' ? 'badges.demo' : 'badges.own')}
          </span>
        </div>
      </div>
    </header>
  )
}
