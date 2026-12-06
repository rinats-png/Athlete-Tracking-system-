import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { AthleteSwitcher } from '@/features/coach/AthleteSwitcher'
import { NAV_ITEMS, Navigation, type NavItem, type NavKey } from './BottomNav'
import { ActionOrb } from '@/components/signature/ActionOrb'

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
  hasActiveWorkout = false,
}: {
  /** 'own' = eigener Bestand, mit dem Konto abgeglichen; 'demo' = mitgelieferter Beispielsatz. */
  mode: 'own' | 'demo'
  active?: NavKey
  onNavigate?: (key: NavKey) => void
  items?: readonly NavItem[]
  hasActiveWorkout?: boolean
}) {
  const { t } = useTranslation()

  // Sichere Bereiche: als installierte App läuft die Seite unter die
  // Statusleiste und — im Querformat — unter die abgerundeten Ecken und die
  // Kameraaussparung. Ohne diese Abstände sitzt die Marke unter der Uhrzeit
  // und der Athletenumschalter halb hinter der Notch.
  return (
    <header className="kydon-header">
      <div className="kydon-header__content">
        <Link to="/" className="inline-flex min-h-11 items-center rounded-soft" aria-label="KYDON">
          <Wordmark />
        </Link>
        <Navigation items={items} active={active} onNavigate={onNavigate} desktop />
        <div className="ml-auto flex items-center gap-2">
          {/* Suche: Sportart, Test, Training oder Ziel — von jedem Bildschirm aus. */}
          <Link
            to="/suche"
            aria-label={t('search.open')}
            title={t('search.open')}
            data-testid="header-search"
            className="kydon-button size-11 text-ink-secondary hover:bg-surface"
          >
            <Search size={20} aria-hidden />
          </Link>
          <AthleteSwitcher />
          <ActionOrb hasActiveWorkout={hasActiveWorkout} />
          <span
            className="hidden rounded-soft bg-surface px-2 py-1 text-[12px] font-medium text-ink-secondary sm:inline-block"
            title={t(mode === 'demo' ? 'badges.demoHint' : 'badges.ownHint')}
          >
            {t(mode === 'demo' ? 'badges.demo' : 'badges.own')}
          </span>
        </div>
      </div>
    </header>
  )
}

function Wordmark() {
  return (
    <div className="flex items-center gap-2">
      {/* Die Marke ist eine Messkurve: Grundlinie, Ausschlag, neue Grundlinie. */}
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden className="shrink-0">
        <rect width="32" height="32" rx="2" fill="var(--ink)" />
        <path
          d="M5 21h4l4-11 4 16 4-13 2 8h4"
          fill="none"
          /* Die Welle ist aus der Kachel AUSGESCHNITTEN: sie trägt die Farbe
             des Seitengrunds. Vorher stand hier der Akzent — mit Deep Brown
             als Akzentfläche im hellen Thema war die Welle auf der ebenso
             dunklen Kachel unsichtbar. */
          stroke="var(--plane)"
          strokeWidth="2.2"
          strokeLinecap="square"
        />
      </svg>
      <span className="font-display text-[24px] leading-none font-bold tracking-[0.12em]">KYDON</span>
    </div>
  )
}
