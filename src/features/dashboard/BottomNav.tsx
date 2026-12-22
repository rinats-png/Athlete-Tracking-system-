import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { BarChart3, CalendarRange, ClipboardList, Ellipsis, House, TrendingUp, User, Users, UsersRound } from 'lucide-react'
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
 * Die Bereiche des Athleten: Übersicht, Messen, Leistungsprofil, Entwickeln
 * und Mehr. Verlauf, Analyse und Bericht gehören zum Leistungsprofil; Profil,
 * Tagebuch, Ernährung (Fuel) und Rechtliches liegen unter Mehr. Die Adressen
 * blieben, die Schlüssel auch — nur die Namen sind neu.
 */
export const NAV_ITEMS = [
  { key: 'athleteToday', icon: House, path: '/', alsoMatches: ['/uebersicht', '/checkin', '/woche'] },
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
  // Entwickeln: Training-Hub, Block, Player, Berechnung. Nur mit Trainingsbereich.
  { key: 'athletePlan', icon: TrendingUp, path: '/plan', alsoMatches: ['/training'] },
  {
    key: 'athleteMore',
    icon: Ellipsis,
    path: '/mehr',
    alsoMatches: ['/profil', '/tagebuch', '/fuel', '/ernaehrung', '/cockpit', '/belastung', '/gesundheit', '/peakweek', '/sportmodul', '/sportanalyse', '/freigaben', '/team', '/preise', '/impressum', '/datenschutz', '/nutzungsbedingungen', '/auftragsverarbeitung'],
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

/** Trainer ohne Trainingsbereich: die fünf Bereiche der Doktrin, Test in der Mitte. */
const COACH_WITHOUT_PLAN = ['coachToday', 'coachAthletes', 'coachTest', 'coachTeam', 'coachMore']

export function navItemsFor(role: NavRole): readonly NavItem[] {
  if (role === 'coach') return planEnabled() ? COACH_NAV_ITEMS : COACH_WITHOUT_PLAN.map((key) => COACH_NAV_ITEMS.find((i) => i.key === key)!)
  if (planEnabled()) return NAV_ITEMS
  // Ohne Trainingsbereich gäbe es hinter «Entwickeln» nichts zu entwickeln.
  return NAV_ITEMS.filter((i) => i.key !== 'athletePlan')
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
 * DAS DOCK (Redesign nach 63461/63462): vier Positionen um den Plus-Knopf
 * (`ActionOrb`). Athlet: Übersicht, Messen, Plus, Leistungsprofil, Entwickeln
 * — mit sichtbaren Namen; das Profil sitzt dann in der Kopfzeile
 * (`headerProfileFor`) und führt zu «Mehr». Ohne Trainingsbereich steht das
 * Profil an vierter Stelle. Trainer unverändert: Heute, Athleten, Plus, Team,
 * Profil. Das Profil trägt die frühere «Mehr»-Zuordnung, damit die aktive
 * Markierung auf diesen Seiten stimmt.
 */
const PROFILE_DOCK = { key: 'dockProfile', icon: User, path: '/profil' } as const

export type DockKey = 'dockProfile'

function profileItem(main: readonly NavItem[]): NavItem {
  const more = main.find((i) => i.key === 'athleteMore' || i.key === 'coachMore')!
  return { ...PROFILE_DOCK, alsoMatches: ['/mehr', ...more.alsoMatches.filter((p) => p !== '/profil')] }
}

export function dockItemsFor(role: NavRole): readonly NavItem[] {
  const main = navItemsFor(role)
  const pick = (key: NavKey) => main.find((i) => i.key === key)!
  if (role === 'coach') return [pick('coachToday'), pick('coachAthletes'), pick('coachTeam'), profileItem(main)]
  return [pick('athleteToday'), pick('athleteTest'), pick('athletePerformance'), planEnabled() ? pick('athletePlan') : profileItem(main)]
}

/** Der Profil-Eintrag der Kopfzeile — nur wenn er im Dock keinen Platz hat. */
export function headerProfileFor(role: NavRole): NavItem | null {
  return dockItemsFor(role).some((i) => i.key === 'dockProfile') ? null : profileItem(navItemsFor(role))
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
  // Athleten sehen die Namen unter den Symbolen; beim Trainer bleibt das Dock, wie es war.
  const labelled = items.some((i) => i.key === 'athleteToday')
  const slot = ({ key, icon: Icon }: NavItem) => {
    const isActive = key === active
    if (labelled)
      return (
        <li key={key} className="flex min-w-0 flex-1 justify-center">
          <button
            type="button"
            aria-current={isActive ? 'page' : undefined}
            onClick={() => choose(key)}
            data-testid={`dock-${key}`}
            className="flex min-h-14 w-full min-w-11 flex-col items-center justify-center gap-0.5 rounded-[var(--radius-sm)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
          >
            <span
              aria-hidden
              className={cn(
                'grid h-7 w-11 shrink-0 place-items-center rounded-pill transition-[background-color,color,box-shadow] duration-[var(--motion-fast)]',
                isActive ? 'bg-surface-raised text-ink shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-1)]' : 'text-ink-secondary',
              )}
            >
              <Icon size={20} strokeWidth={isActive ? 2.1 : 1.8} />
            </span>
            <span className={cn('max-w-full text-center text-[10px] leading-[1.1] hyphens-manual [overflow-wrap:anywhere] min-[390px]:text-[11px]', isActive ? 'font-semibold text-ink' : 'text-ink-secondary')}>
              {t(`nav.short.${key}`)}
            </span>
          </button>
        </li>
      )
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
      className={cn('no-print fixed inset-x-0 bottom-0 z-40 [html:has(&)]:scroll-pb-[calc(env(safe-area-inset-bottom)+96px)] lg:[html:has(&)]:scroll-pb-0 pb-[calc(env(safe-area-inset-bottom)+12px)] lg:hidden', labelled ? 'px-[max(8px,env(safe-area-inset-left))]' : 'px-[max(14px,env(safe-area-inset-left))]')}
    >
      <div data-testid="nav-dock" className={cn('nav-glass mx-auto flex h-[68px] max-w-md items-center rounded-pill', labelled ? 'px-1.5' : 'px-2')}>
        <ul className="flex w-full items-center">
          {items.slice(0, 2).map(slot)}
          <li className={cn('flex justify-center', labelled ? 'shrink-0 px-0.5' : 'flex-1')}>
            <ActionOrb placement="dock" />
          </li>
          {items.slice(2).map(slot)}
        </ul>
      </div>
    </nav>
  )
}
