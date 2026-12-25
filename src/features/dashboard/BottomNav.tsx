import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { CalendarRange, ChartNoAxesCombined, CircleUserRound, ClipboardCheck, Dumbbell, Ellipsis, House, Layers, ScanLine, Users } from 'lucide-react'
import { navPick, primeNavSound } from '@/lib/navSound'
import { cn } from '@/lib/utils'
import { useVisualViewportInset } from '@/lib/useVisualViewportInset'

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
 * 3. Feste Einträge mit Symbol und Namen (17B). Ein leiser Ton beim Wechsel
 *    (`navSound`) ist unter Mehr abschaltbar.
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
    icon: ScanLine,
    path: '/diagnostik',
    alsoMatches: ['/tests', '/sport', '/batterie', '/ergebnis', '/beobachtung', '/hrv-messung'],
  },
  {
    key: 'athletePerformance',
    icon: ChartNoAxesCombined,
    path: '/performance',
    alsoMatches: ['/verlauf', '/analyse', '/bericht', '/community', '/hinweise', '/einseiter'],
  },
  // Entwickeln: Training-Hub, Block, Player, Berechnung. Auch ohne Plan-Schalter: eigene Pläne und freies Training bleiben offen.
  { key: 'athletePlan', icon: Dumbbell, path: '/plan', alsoMatches: ['/training'] },
  {
    key: 'athleteMore',
    icon: Ellipsis,
    path: '/mehr',
    alsoMatches: ['/profil', '/tagebuch', '/fuel', '/ernaehrung', '/cockpit', '/belastung', '/gesundheit', '/peakweek', '/sportmodul', '/sportanalyse', '/freigaben', '/team', '/preise', '/impressum', '/datenschutz', '/nutzungsbedingungen', '/auftragsverarbeitung'],
  },
] as const

/**
 * Die Bereiche des Trainers (Produktdoktrin §6): Heute, Athleten, Plan, Test,
 * Team, Mehr. Der Trainer arbeitet in Fragen, nicht in Themen: wer braucht
 * Aufmerksamkeit (Heute, Athleten), was wird gemessen (Test), wie steht die
 * Gruppe da (Team). Alles andere liegt unter Mehr.
 */
export const COACH_NAV_ITEMS = [
  { key: 'coachToday', icon: House, path: '/', alsoMatches: [] },
  { key: 'coachAthletes', icon: Users, path: '/trainer', alsoMatches: ['/cockpit'] },
  // Plan (Trainingsbereich Etappe 11): Block, Kalender, Vorlagen, Zuweisen (ohne Plan-Schalter nur Block und Kalender eigener Pläne).
  { key: 'coachPlan', icon: CalendarRange, path: '/plan', alsoMatches: ['/training'] },
  {
    key: 'coachTest',
    icon: ClipboardCheck,
    path: '/trainer/testtag',
    alsoMatches: ['/trainer/gruppentest', '/tests', '/diagnostik', '/batterie', '/sport', '/ergebnis'],
  },
  {
    key: 'coachTeam',
    icon: Layers,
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

export function navItemsFor(role: NavRole): readonly NavItem[] {
  return role === 'coach' ? COACH_NAV_ITEMS : NAV_ITEMS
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
 * DAS DOCK (Marke 17B): nur die Bereiche, mit sichtbaren Namen. Athlet:
 * Übersicht, Messen, Leistungsprofil, Entwickeln; das Profil sitzt in der
 * Kopfzeile (`headerProfileFor`) und führt zu «Mehr». Trainer: Heute, Athleten, Test, Team,
 * Profil. Die Schnellaktionen (`ActionOrb`) liegen in der Kopfzeile. Das
 * Profil trägt die frühere «Mehr»-Zuordnung, damit die aktive Markierung auf
 * diesen Seiten stimmt.
 */
const PROFILE_DOCK = { key: 'dockProfile', icon: CircleUserRound, path: '/profil' } as const

export type DockKey = 'dockProfile'

function profileItem(main: readonly NavItem[]): NavItem {
  const more = main.find((i) => i.key === 'athleteMore' || i.key === 'coachMore')!
  return { ...PROFILE_DOCK, alsoMatches: ['/mehr', ...more.alsoMatches.filter((p) => p !== '/profil')] }
}

export function dockItemsFor(role: NavRole): readonly NavItem[] {
  const main = navItemsFor(role)
  const pick = (key: NavKey) => main.find((i) => i.key === key)!
  if (role === 'coach') return [pick('coachToday'), pick('coachAthletes'), pick('coachTest'), pick('coachTeam'), profileItem(main)]
  return [pick('athleteToday'), pick('athleteTest'), pick('athletePerformance'), pick('athletePlan')]
}

/** Der Profil-Eintrag der Kopfzeile; unter lg nur sichtbar, wenn er nicht schon in der Leiste steht. */
export function headerProfileFor(role: NavRole): NavItem {
  return profileItem(navItemsFor(role))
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

const TEXTFELD = 'textarea, input:not([type=checkbox], [type=radio], [type=button], [type=range], [type=file])'

/** Ein Textfeld hat den Fokus und der sichtbare Ausschnitt ist niedrig: Bildschirmtastatur (oder sehr flaches Fenster). */
function useTippt(): boolean {
  const [tippt, setTippt] = useState(false)
  useEffect(() => {
    // Erst nach dem Fokuswechsel lesen: beim Verlassen steht sonst noch das alte Feld.
    const pruefe = () => setTimeout(() => setTippt((window.visualViewport?.height ?? window.innerHeight) < 500 && !!document.activeElement?.matches(TEXTFELD)))
    document.addEventListener('focusin', pruefe)
    document.addEventListener('focusout', pruefe)
    window.visualViewport?.addEventListener('resize', pruefe)
    window.addEventListener('resize', pruefe)
    return () => {
      document.removeEventListener('focusin', pruefe)
      document.removeEventListener('focusout', pruefe)
      window.visualViewport?.removeEventListener('resize', pruefe)
      window.removeEventListener('resize', pruefe)
    }
  }, [])
  return tippt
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
  // Offene Tastatur: die Leiste gäbe hier nur Höhe weg, die Feld und Bestätigung brauchen.
  const tippt = useTippt()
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
        <li key={key} className="flex min-w-0 flex-1 justify-center">
          <button
            type="button"
            aria-current={isActive ? 'page' : undefined}
            onClick={() => choose(key)}
            data-testid={`dock-${key}`}
            className="flex min-h-[56px] w-full min-w-[44px] flex-col items-center justify-center gap-[3px] rounded-[var(--radius-sm)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
          >
            <span
              aria-hidden
              className="nav-pill grid h-8 w-[53px] max-w-full shrink-0 place-items-center text-ink-muted transition-colors duration-[var(--motion-fast)]"
            >
              <Icon size={20} strokeWidth={isActive ? 2.4 : 1.85} />
            </span>
            <span className={cn('max-w-full text-center text-[clamp(10px,0.625rem,13px)] leading-[1.3] tracking-[-0.02em] hyphens-auto [overflow-wrap:anywhere] min-[390px]:text-[clamp(10.5px,0.65625rem,13px)]', isActive ? 'font-[750] text-accent-text' : 'font-[550] text-ink-muted')}>
              {t(`nav.short.${key}`)}
            </span>
          </button>
        </li>
      )
  }
  return (
    <nav
      hidden={tippt}
      aria-label={t('nav.primary')}
      style={visualInset > 0 ? { bottom: visualInset } : undefined}
      data-visual-inset={visualInset || undefined}
      className={'nav-glass no-print fixed inset-x-0 bottom-0 z-40 [html:has(&)]:scroll-pb-[calc(env(safe-area-inset-bottom)+96px)] lg:[html:has(&)]:scroll-pb-0 pb-[env(safe-area-inset-bottom)] lg:hidden'}
    >
      <div data-testid="nav-dock" className="mx-auto flex min-h-[72px] max-w-lg items-center px-2 pt-[5px] pb-2 bg-surface">
        <ul className="flex w-full items-center">{items.map(slot)}</ul>
      </div>
    </nav>
  )
}
