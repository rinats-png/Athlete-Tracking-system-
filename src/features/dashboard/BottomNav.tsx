import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { BarChart3, CalendarRange, ClipboardList, Ellipsis, Flame, House, User, Users, UsersRound, Utensils } from 'lucide-react'
import { navPick, primeNavSound } from '@/lib/navSound'
import { ActionOrb } from '@/components/signature/ActionOrb'
import { cn } from '@/lib/utils'
import { useVisualViewportInset } from '@/lib/useVisualViewportInset'
import { planEnabled } from '@/domain/planMode'

/**
 * Primäre Navigation auf Touch-Geräten.
 *
 * Drei Festlegungen, die jeweils einen konkreten Fehler verhindern:
 *
 * 1. `fixed` statt `sticky`. Eine sticky-Leiste hängt an ihrem Containing
 *    Block und pinnt nur, solange dessen Kanten im Viewport liegen; in
 *    Messungen stand sie je nach Layoutkontext mal am Viewportrand, mal
 *    weit darunter. `fixed` ist unabhängig von der Scrollposition und vom
 *    umgebenden Layout — und damit die einzige Variante, die die Zusage
 *    "immer sichtbar" wirklich hält.
 *
 * 2. `lg:hidden` statt `sm:hidden`. Ein Telefon im Querformat ist 844 px
 *    breit und lag damit über dem sm-Breakpoint — beim Drehen verschwand die
 *    Navigation. Ab lg übernimmt die Kopfzeile, darunter bleibt die Leiste.
 *
 * 3. Lupen-Dock statt fester Tabs: alle Bereiche liegen in einer Leiste,
 *    die über den Displayrand hinausläuft und seitlich verschoben wird. Die
 *    Lupe steht fest in der Mitte; was dort einrastet, ist gewählt. Symbole
 *    nahe der Mitte wachsen. Antippen holt ein Symbol in die Mitte. Dazu ein
 *    leiser Ton (`navSound`), abschaltbar unter Mehr. Bei «Bewegung
 *    reduzieren» entfallen Vergrößerung und weiches Gleiten.
 *
 * 4. Feste Höhe über `--bottom-nav-h`. Die App-Hülle reserviert exakt diesen
 *    Betrag als Innenabstand, sonst liegt der letzte Inhalt unerreichbar
 *    unter der Leiste. Eine fixierte Leiste nimmt keinen Platz im Fluss ein —
 *    der Platz muss ihr gegeben werden.
 *
 * 5. Verankerung am sichtbaren Viewport. `fixed; bottom: 0` verankert am
 *    Layout-Viewport; fallen beide auseinander (Tastatur, Zoom, mobile
 *    Emulation), sitzt die Leiste ausserhalb des Bildschirms. Der gemessene
 *    Abstand wird deshalb aufaddiert.
 */

/**
 * Die fünf Hauptbereiche des Athleten (Produktdoktrin §6): Heute, Performance,
 * Test, Fuel, Mehr. Verlauf, Analyse und Bericht gehören zu Performance; Profil,
 * Tagebuch, Training und Rechtliches liegen unter Mehr. Die Adressen blieben.
 */
export const NAV_ITEMS = [
  { key: 'athleteToday', icon: House, path: '/', alsoMatches: ['/uebersicht', '/checkin', '/woche'] },
  {
    key: 'athleteTest',
    icon: ClipboardList,
    path: '/diagnostik',
    alsoMatches: ['/tests', '/sport', '/batterie', '/ergebnis', '/beobachtung', '/hrv-messung'],
  },
  // Training (Etappe 1 des neuen Trainingsbereichs): Hub, Block, Player, Berechnung.
  { key: 'athletePlan', icon: CalendarRange, path: '/plan', alsoMatches: ['/training'] },
  {
    key: 'athletePerformance',
    icon: BarChart3,
    path: '/performance',
    alsoMatches: ['/verlauf', '/analyse', '/bericht', '/community', '/hinweise', '/einseiter'],
  },
  { key: 'fuel', icon: Flame, path: '/fuel', alsoMatches: ['/ernaehrung'] },
  {
    key: 'athleteMore',
    icon: Ellipsis,
    path: '/mehr',
    alsoMatches: ['/profil', '/tagebuch', '/cockpit', '/belastung', '/gesundheit', '/peakweek', '/sportmodul', '/sportanalyse', '/freigaben', '/team', '/preise', '/impressum', '/datenschutz', '/nutzungsbedingungen', '/auftragsverarbeitung'],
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
  { key: 'coachPlan', icon: CalendarRange, path: '/plan', alsoMatches: ['/training'] },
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
export type NavKey = AthleteNavKey | CoachNavKey | DockKey
export type NavItem = { key: NavKey; icon: typeof House; path: string; alsoMatches: readonly string[] }
export type NavRole = 'solo' | 'coach'

/** Reihenfolge ohne Trainingsbereich: Test sitzt in der Mitte der fünf. */
const WITHOUT_PLAN = ['athleteToday', 'athletePerformance', 'athleteTest', 'fuel', 'athleteMore']

/** Trainer ohne Trainingsbereich: die fünf Bereiche der Doktrin, Test in der Mitte. */
const COACH_WITHOUT_PLAN = ['coachToday', 'coachAthletes', 'coachTest', 'coachTeam', 'coachMore']

export function navItemsFor(role: NavRole): readonly NavItem[] {
  if (role === 'coach') return planEnabled() ? COACH_NAV_ITEMS : COACH_WITHOUT_PLAN.map((key) => COACH_NAV_ITEMS.find((i) => i.key === key)!)
  if (planEnabled()) return NAV_ITEMS
  return WITHOUT_PLAN.map((key) => NAV_ITEMS.find((i) => i.key === key)!)
}

export function pathForNavKey(key: NavKey): string {
  if (key === 'dockProfile') return PROFILE_DOCK.path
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

/**
 * Die Leiste unten (Lupen-Dock) zeigt mehr als die Kopfzeile: die
 * Hauptbereiche und danach, was bisher nur unter «Mehr» lag. «Mehr» selbst
 * heißt in der Leiste «Einstellungen» und steht am Ende; dort liegen weiter
 * Konto, Rechtliches und alles Übrige. Die Adressen bleiben dieselben.
 */
/**
 * DAS DOCK (Redesign nach 63461/63462): fünf feste Positionen, von links
 * nach rechts Heute, Leistung, Plus (`ActionOrb`), Ernährung, Profil —
 * für Trainer Heute, Athleten, Plus, Team, Profil. Alle übrigen Ziele
 * bleiben erreichbar: Diagnostik, Test und Training über das Plus, alles
 * Weitere über Profil → Mehr (`MoreScreen`), auf großen Bildschirmen über
 * die Kopfzeile. Das Profil trägt dabei die frühere «Mehr»-Zuordnung, damit
 * die aktive Markierung auf diesen Seiten stimmt.
 */
const PROFILE_DOCK = { key: 'dockProfile', icon: User, path: '/profil' } as const

export type DockKey = 'dockProfile'

export function dockItemsFor(role: NavRole): readonly NavItem[] {
  const main = navItemsFor(role)
  const more = main.find((i) => i.key === 'athleteMore' || i.key === 'coachMore')!
  const profile: NavItem = { ...PROFILE_DOCK, alsoMatches: ['/mehr', ...more.alsoMatches.filter((p) => p !== '/profil')] }
  const pick = (key: NavKey) => main.find((i) => i.key === key)!
  if (role === 'coach') return [pick('coachToday'), pick('coachAthletes'), pick('coachTeam'), profile]
  const fuel = { ...pick('fuel'), icon: Utensils }
  return [pick('athleteToday'), pick('athletePerformance'), fuel, profile]
}

/** Aktive Dock-Position — oder keine, wenn die Seite zu keiner der vier gehört (etwa Diagnostik). */
export function dockKeyForPath(pathname: string, items: readonly NavItem[]): NavKey | null {
  if (pathname === '/') return items[0].key
  const match = items
    .flatMap((item) => [item.path, ...item.alsoMatches].filter((path) => path !== '/' && pathname.startsWith(path)).map((path) => ({ key: item.key, path })))
    .sort((a, b) => b.path.length - a.path.length)[0]
  if (match) return match.key
  return items[0].alsoMatches.some((p) => pathname.startsWith(p)) ? items[0].key : null
}

export function BottomNav({
  active,
  onNavigate,
  items,
}: {
  active: NavKey | null
  onNavigate?: (key: NavKey) => void
  items: readonly NavItem[]
}) {
  const { t } = useTranslation()
  const visualInset = useVisualViewportInset()
  const { pathname } = useLocation()
  const choose = (key: NavKey) => {
    // Aktiver Reiter: zurück zur Startseite des Bereichs (wie die Kopfzeile),
    // dort angekommen nach oben. Kein Ton, kein Vibrieren: der Bereich wechselt nicht.
    if (key === active) {
      if (pathname !== pathForNavKey(key)) onNavigate?.(key)
      else window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
      return
    }
    primeNavSound()
    navPick()
    if (typeof navigator.vibrate === 'function') navigator.vibrate(8)
    onNavigate?.(key)
  }
  const slot = ({ key, icon: Icon }: NavItem) => {
    const isActive = key === active
    return (
      <li key={key} className="flex flex-1 justify-center">
        <button
          type="button"
          aria-current={isActive ? 'page' : undefined}
          onClick={() => choose(key)}
          data-testid={`dock-${key}`}
          className="grid size-12 place-items-center rounded-pill focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
        >
          <span
            aria-hidden
            className={cn(
              'grid size-11 place-items-center rounded-pill transition-[background-color,color,box-shadow] duration-[var(--motion-fast)]',
              isActive ? 'bg-surface-raised text-ink shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-1)]' : 'text-ink-secondary',
            )}
          >
            <Icon size={22} strokeWidth={isActive ? 2.1 : 1.8} />
          </span>
          {/* Name als Text statt aria-label: so bleibt getByLabel für Formularfelder eindeutig. */}
          <span className="sr-only">{t(`nav.short.${key}`)}</span>
        </button>
      </li>
    )
  }
  return (
    <nav
      aria-label={t('nav.primary')}
      style={visualInset > 0 ? { bottom: visualInset } : undefined}
      data-visual-inset={visualInset || undefined}
      className="no-print fixed inset-x-0 bottom-0 z-40 px-[max(14px,env(safe-area-inset-left))] pb-[calc(env(safe-area-inset-bottom)+12px)] lg:hidden"
    >
      <div data-testid="nav-dock" className="nav-glass mx-auto flex h-[68px] max-w-md items-center rounded-pill px-2">
        <ul className="flex w-full items-center">
          {items.slice(0, 2).map(slot)}
          <li className="flex flex-1 justify-center">
            <ActionOrb placement="dock" />
          </li>
          {items.slice(2).map(slot)}
        </ul>
      </div>
    </nav>
  )
}
