import { useTranslation } from 'react-i18next'
import { BarChart3, CalendarRange, ClipboardList, Ellipsis, House, Users, UsersRound } from 'lucide-react'
import { navPick, primeNavSound } from '@/lib/navSound'
import { cn } from '@/lib/utils'
import { useVisualViewportInset } from '@/lib/useVisualViewportInset'
import { planEnabled } from '@/domain/planMode'

/** Hauptbereiche mit ihren ursprünglichen Zielen und Deep Links. */
export const NAV_ITEMS = [
  { key: 'athleteToday', icon: House, path: '/', alsoMatches: ['/uebersicht', '/checkin', '/woche'] },
  { key: 'athletePlan', icon: CalendarRange, path: '/plan', alsoMatches: ['/training', '/wettkampf'] },
  {
    key: 'athleteTest',
    icon: ClipboardList,
    path: '/diagnostik',
    alsoMatches: ['/tests', '/sport', '/batterie', '/ergebnis', '/beobachtung', '/hrv-messung'],
  },
  {
    key: 'athletePerformance',
    icon: BarChart3,
    path: '/performance',
    alsoMatches: ['/verlauf', '/analyse', '/bericht', '/community', '/hinweise', '/einseiter'],
  },
  {
    key: 'athleteMore',
    icon: Ellipsis,
    path: '/mehr',
    alsoMatches: ['/profil', '/tagebuch', '/cockpit', '/fuel', '/ernaehrung', '/fragen', '/brief', '/suche', '/admin', '/belastung', '/gesundheit', '/peakweek', '/sportmodul', '/sportanalyse', '/freigaben', '/team', '/preise', '/impressum', '/datenschutz', '/nutzungsbedingungen', '/auftragsverarbeitung'],
  },
] as const

/**
 * Die Bereiche des Trainers (Produktdoktrin §6): Heute, Athleten, (Plan), Test,
 * Team, Mehr. Der Trainer arbeitet in Fragen, nicht in Themen: wer braucht
 * Aufmerksamkeit (Heute, Athleten), was wird gemessen (Test), wie steht die
 * Gruppe da (Team). Alles andere liegt unter Mehr.
 */
export const COACH_NAV_ITEMS = [
  { key: 'coachToday', icon: House, path: '/', alsoMatches: [] },
  { key: 'coachAthletes', icon: Users, path: '/trainer', alsoMatches: ['/cockpit'] },
  // Plan (Trainingsbereich Etappe 11): Block, Kalender, Vorlagen, Zuweisen. Nur mit Trainingsbereich.
  { key: 'coachPlan', icon: CalendarRange, path: '/plan', alsoMatches: ['/training', '/wettkampf'] },
  {
    key: 'coachTest',
    icon: ClipboardList,
    path: '/trainer/testtag',
    alsoMatches: ['/trainer/gruppentest', '/tests', '/diagnostik', '/batterie', '/sport', '/ergebnis'],
  },
  {
    key: 'coachTeam',
    icon: UsersRound,
    path: '/trainer/team',
    alsoMatches: ['/trainer/vergleich', '/trainer/gruppenbericht', '/trainer/heatmap', '/trainer/nachweis', '/team'],
  },
  { key: 'coachMore', icon: Ellipsis, path: '/mehr', alsoMatches: ['/profil', '/verlauf', '/analyse', '/bericht', '/tagebuch', '/training', '/fuel', '/ernaehrung', '/belastung', '/hinweise', '/preise', '/impressum', '/datenschutz', '/nutzungsbedingungen', '/auftragsverarbeitung'] },
] as const

export type AthleteNavKey = (typeof NAV_ITEMS)[number]['key']
export type CoachNavKey = (typeof COACH_NAV_ITEMS)[number]['key']
export type NavKey = AthleteNavKey | CoachNavKey
export type NavItem = { key: NavKey; icon: typeof House; path: string; alsoMatches: readonly string[] }
export type NavRole = 'solo' | 'coach'

export function navItemsFor(role: NavRole): readonly NavItem[] {
  const available = role === 'coach' ? COACH_NAV_ITEMS : NAV_ITEMS
  return planEnabled() ? available : available.filter((item) => item.path !== '/plan')
}

export function pathForNavKey(key: NavKey): string {
  return [...NAV_ITEMS, ...COACH_NAV_ITEMS].find((item) => item.key === key)?.path ?? '/'
}

/**
 * Aktiver Eintrag aus dem Pfad. Längster Treffer gewinnt, damit
 * /tests/cooper_12min ebenfalls den Tab "Tests" markiert.
 */
export function navKeyForPath(pathname: string, role: NavRole = 'solo', items: readonly NavItem[] = navItemsFor(role)): NavKey {
  const match = items
    .flatMap((item) =>
      [item.path, ...item.alsoMatches]
        .filter((path) => path !== '/' && pathname.startsWith(path))
        .map((path) => ({ key: item.key, path })),
    )
    .sort((a, b) => b.path.length - a.path.length)[0]
  return match?.key ?? items[0].key
}

/** Die gleichen Ziele bilden unten Tabs und am Desktop eine beschriftete Leiste. */
export function BottomNav({ active, onNavigate, items, desktop = false }: {
  active: NavKey
  onNavigate?: (key: NavKey) => void
  items: readonly NavItem[]
  desktop?: boolean
}) {
  const visualInset = useVisualViewportInset()
  return <Navigation active={active} onNavigate={onNavigate} items={items} desktop={desktop} visualInset={visualInset} />
}

export function Navigation({ active, onNavigate, items, desktop, visualInset = 0 }: {
  active: NavKey
  onNavigate?: (key: NavKey) => void
  items: readonly NavItem[]
  desktop: boolean
  visualInset?: number
}) {
  const { t } = useTranslation()
  return (
    <nav
      aria-label={t('nav.primary')}
      style={!desktop && visualInset > 0 ? { bottom: visualInset } : undefined}
      data-visual-inset={!desktop && visualInset > 0 ? visualInset : undefined}
      className={cn('kydon-nav', desktop ? 'kydon-nav--rail' : 'kydon-nav--tabs')}
    >
      <ul className="kydon-nav__list">
        {items.map(({ key, icon: Icon }) => (
          <li key={key} className="min-w-0">
            <button
              type="button"
              aria-current={key === active ? 'page' : undefined}
              onClick={() => {
                if (key !== active) {
                  primeNavSound()
                  navPick()
                }
                onNavigate?.(key)
              }}
              className="kydon-nav__link"
            >
              <Icon size={20} strokeWidth={key === active ? 2.25 : 1.65} aria-hidden />
              <span>{t(key === 'athleteTest' ? 'terra.testNav' : `nav.short.${key}`)}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
