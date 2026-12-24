import { Link } from 'react-router-dom'
import { Activity, BarChart3, BookOpen, Calendar, CalendarCheck, Circle, Clipboard, Dumbbell, FileText, Gauge, HeartPulse, Info, Lightbulb, LineChart, ListChecks, Lock, MessageCircle, ScanLine, Search, Share2, ShieldCheck, Tag, Timer, Trophy, User, Users, Utensils, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useAppData } from '@/lib/store/AppDataProvider'
import { navPick, navSoundEnabled, primeNavSound, setNavSoundEnabled } from '@/lib/navSound'

/**
 * Mehr — alles, was nicht zu den fünf Hauptbereichen gehört (Produktdoktrin §6).
 *
 * Die Seite ersetzt keine Funktion, sie ordnet nur: jeder Eintrag führt auf
 * dieselbe Adresse wie vorher. Für Trainer stehen die Messbereiche mit
 * dabei, weil dort der Testkatalog nicht mehr in der Leiste liegt.
 */
/** `label`: vorhandener Navigationsname, wo die Seite früher in der Leiste stand. */
type MoreItem = { key: string; to: string; label?: string; coach?: boolean }
const GROUPS: { key: string; items: MoreItem[] }[] = [
  {
    key: 'measure',
    items: [
      { key: 'testday', to: '/trainer/testtag', label: 'nav.short.coachTest', coach: true },
      { key: 'catalog', to: '/tests' },
      { key: 'diagnostics', to: '/diagnostik' },
      { key: 'observation', to: '/beobachtung' },
    ],
  },
  {
    key: 'evaluate',
    items: [
      { key: 'brief', to: '/brief' },
      { key: 'weeklyReport', to: '/trainer/wochenbericht' },
      { key: 'week', to: '/woche' },
      { key: 'ask', to: '/fragen' },
      { key: 'history', to: '/verlauf' },
      { key: 'analysis', to: '/analyse' },
      { key: 'runs', to: '/analyse/laeufe' },
      { key: 'report', to: '/bericht' },
      { key: 'hints', to: '/hinweise' },
    ],
  },
  {
    key: 'between',
    items: [
      { key: 'plan', to: '/plan', label: 'planHub.title' },
      { key: 'diary', to: '/tagebuch' },
      { key: 'training', to: '/training' },
      { key: 'load', to: '/belastung' },
      { key: 'cockpit', to: '/cockpit' },
      { key: 'fuel', to: '/fuel' },
      { key: 'hrv', to: '/hrv-messung' },
      { key: 'health', to: '/gesundheit', label: 'nav.short.dockHealth' },
      { key: 'peakweek', to: '/peakweek', label: 'nav.short.dockPeakWeek' },
    ],
  },
  {
    key: 'team',
    items: [
      { key: 'athletes', to: '/trainer', label: 'nav.short.coachAthletes', coach: true },
      { key: 'coachTeam', to: '/trainer/team', label: 'nav.short.coachTeam', coach: true },
      { key: 'shares', to: '/freigaben', label: 'nav.short.dockShares' },
    ],
  },
  {
    key: 'account',
    items: [
      { key: 'profile', to: '/profil' },
      { key: 'pricing', to: '/preise' },
      { key: 'imprint', to: '/impressum' },
      { key: 'privacy', to: '/datenschutz' },
      { key: 'terms', to: '/nutzungsbedingungen' },
      { key: 'dpa', to: '/auftragsverarbeitung' },
    ],
  },
]

const ICONS: Record<string, LucideIcon> = {
  testday: CalendarCheck, catalog: ScanLine, diagnostics: Activity, observation: Clipboard, brief: Calendar, weeklyReport: FileText, week: BarChart3, ask: MessageCircle,
  history: LineChart, analysis: Gauge, runs: Timer, report: FileText, hints: Lightbulb, plan: ListChecks, diary: BookOpen, training: Dumbbell, load: Activity, cockpit: Gauge,
  fuel: Utensils, hrv: HeartPulse, health: ShieldCheck, peakweek: Trophy, athletes: Users, coachTeam: Users, shares: Share2, profile: User, pricing: Tag,
  imprint: Info, privacy: Lock, terms: FileText, dpa: FileText,
}

export function MoreScreen() {
  const { t } = useTranslation()
  const { role } = useAppData()
  return (
    <div data-testid="more-screen">
      <ScreenHeader eyebrow={t('more.eyebrow')} title={t('more.title')} intro={t('more.intro')} />
      <Link to="/suche" data-testid="more-search" className="mb-4 flex min-h-[52px] items-center gap-2.5 rounded-pill border border-line bg-surface px-5 text-[15px] text-ink-secondary shadow-[var(--elev-1)]">
        <Search size={18} aria-hidden />
        {t('more.search')}
      </Link>
      <div className="grid gap-4 lg:grid-cols-2">
        <SettingsPanel />
        {GROUPS.map((group) => {
          // Der Messbereich ist für Trainer hier, für Athleten liegt er in der Leiste.
          // Seit dem Dock mit fünf Positionen stehen die Messbereiche für
          // alle Rollen hier (vorher nur für Trainer, Athleten hatten «Test»
          // in der Leiste).
          const items = group.items
            .filter((i) => i.key !== 'weeklyReport' || role === 'coach')
            .filter((i) => !i.coach || role === 'coach')
          if (items.length === 0) return null
          return (
            <RowGroup key={group.key} testId={`more-${group.key}`} title={group.key === 'team' ? t('nav.short.coachTeam') : t(`more.group.${group.key}`)}>
              {items.map((item) => {
                const Icon = ICONS[item.key] ?? Circle
                return <Row key={item.key} to={item.to} lead={<RowThumb><Icon aria-hidden /></RowThumb>} title={t(item.label ?? `more.item.${item.key}`)} />
              })}
            </RowGroup>
          )
        })}
      </div>
    </div>
  )
}

/** Geräte-Einstellungen. In der Leiste heißt diese Seite deshalb «Einstellungen». */
function SettingsPanel() {
  const { t } = useTranslation()
  const [sound, setSound] = useState(navSoundEnabled)
  return (
    <RowGroup testId="more-settings" title={t('more.settings.title')}>
      <label className="flex min-h-14 items-center gap-3 py-3 text-[16px]">
        <span className="flex-1">
          {t('more.settings.navSound')}
          <span className="block text-[13px] text-ink-secondary">{t('more.settings.navSoundHint')}</span>
        </span>
        <input
          type="checkbox"
          role="switch"
          data-testid="nav-sound"
          checked={sound}
          onChange={(e) => {
            setSound(e.target.checked)
            setNavSoundEnabled(e.target.checked)
            if (e.target.checked) {
              primeNavSound()
              navPick()
            }
          }}
          className="size-5 accent-[var(--accent)]"
        />
      </label>
    </RowGroup>
  )
}
