import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { AthleteSwitcher } from '@/features/coach/AthleteSwitcher'
import { NAV_ITEMS, type NavItem, type NavKey } from './BottomNav'
import { ActionOrb } from '@/components/signature/ActionOrb'
import { cn } from '@/lib/utils'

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
}: {
  /** 'own' = eigener Bestand, mit dem Konto abgeglichen; 'demo' = mitgelieferter Beispielsatz. */
  mode: 'own' | 'demo'
  active?: NavKey
  onNavigate?: (key: NavKey) => void
  items?: readonly NavItem[]
}) {
  const { t } = useTranslation()

  // Sichere Bereiche: als installierte App läuft die Seite unter die
  // Statusleiste und — im Querformat — unter die abgerundeten Ecken und die
  // Kameraaussparung. Ohne diese Abstände sitzt die Marke unter der Uhrzeit
  // und der Athletenumschalter halb hinter der Notch.
  return (
    <header
      className="sticky top-0 z-20 border-b border-line bg-plane/92 pt-[env(safe-area-inset-top)] backdrop-blur-sm"
    >
      <div className="mx-auto flex max-w-6xl items-center gap-3 py-3 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))]">
        <Wordmark />
        <div className="hidden min-w-0 flex-1 sm:block">

          {/* Ab lg übernimmt die Kopfzeile die Navigation von der Leiste.
              Unterhalb bleibt die Leiste zuständig — so gibt es auf jeder
              Breite genau eine sichtbare Navigation. */}
          <nav aria-label={t('nav.primary')} className="hidden lg:block">
            <ul className="flex items-center gap-1">
              {items.map(({ key }) => (
                <li key={key}>
                  <button
                    type="button"
                    onClick={() => onNavigate?.(key)}
                    aria-current={active === key ? 'page' : undefined}
                    className={cn(
                      'flex min-h-11 items-center rounded-[2px] px-3 font-display text-[12px] font-semibold tracking-[0.1em] uppercase transition-colors',
                      active === key
                        ? 'text-ink'
                        : 'text-ink-muted hover:text-ink',
                    )}
                  >
                    {t(`nav.${key}`)}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {/* Suche: Sportart, Test, Training oder Ziel — von jedem Bildschirm aus. */}
          <Link
            to="/suche"
            aria-label={t('search.open')}
            title={t('search.open')}
            data-testid="header-search"
            className="inline-flex size-11 items-center justify-center rounded-pill text-ink-muted transition-colors hover:text-ink"
          >
            <Search size={20} aria-hidden />
          </Link>
          <AthleteSwitcher />
          {/* Ab lg die Schnellaktion der Kopfzeile; auf dem Telefon sitzt sie in der Leiste unten. */}
          <ActionOrb placement="header" />
          <span
            className="hidden border border-line px-2 py-1 font-display text-[10px] font-semibold tracking-[0.14em] uppercase text-ink-muted sm:inline-block"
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
      <span className="flex flex-col leading-none">
        <span className="font-display text-[19px] font-bold uppercase tracking-[0.16em]">Kydon</span>
        <span className="label-tag mt-0.5 text-[9px] tracking-[0.18em]">Performance Diagnostics</span>
      </span>
    </div>
  )
}
