import { useDeferredValue, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useNavigationType, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight, Medal, Search, Timer } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Thumb } from '@/components/ui/PhotoCard'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAllPlanWeeks, useLibrary } from '@/features/library/useLibrary'
import { UnreviewedBanner } from '@/features/library/bits'
import { TEST_CATALOG, getTest } from '@/data/testCatalog'
import { DISCIPLINES, SPORT_CATEGORIES } from '@/data/sportProfiles'
import { TRAINING_FOCI, type TrainingFocus } from '@/data/searchFocus'
import { testThumbImage } from '@/data/testImages'
import { exerciseThumbImage, goalImage, intentImage } from '@/data/visuals'
import { INTENT_OF_TEMPLATE, libraryPlanUsable, librarySession } from '@/domain/library'
import { planMode } from '@/domain/planMode'
import { clockDocs, exerciseDocs, focusFit, groupHits, planDocs, searchAll, sessionDocs, sportDocs, sportFocusRoles, testDocs, type SearchDoc, type SearchKind } from '@/domain/search'
import { selectableClockIds } from '@/features/workout/ClockFormats'
import { useAppData } from '@/lib/store/AppDataProvider'
import { pick } from '@/i18n/pick'
import { cn } from '@/lib/utils'
import { PhotoTile } from '@/features/shared/PhotoTile'

/**
 * Suche: Sportart, Test, Training oder Trainingsziel (`domain/search.ts`).
 *
 * Eine Eingabe, ein Ziel als Chip, Treffer nach Art gruppiert — Einheiten
 * zuerst, weil man meist hierher kommt, um zu trainieren. Eine gefundene
 * Einheit startet direkt als freies Training (wie aus dem Katalog,
 * `FreeTraining.tsx`): ohne den Plan zu übernehmen, ohne Termin.
 *
 * Eingabe und Ziel stehen in der Adresse (`?q=`, `?ziel=`), damit der Weg
 * zurück aus einem Test oder einer Einheit die Suche wieder zeigt.
 *
 * EINORDNUNG je Übung und Einheit: wofür sie gedacht ist (ihre Ziele) und, ist
 * eine Sportart gewählt, ob deren Testprofil dieses Ziel misst — als Kern-
 * oder Zusatztest oder gar nicht (`sportFocusRoles`). Das ist eine Aussage
 * über das Profil, nicht über die Wirkung der Übung.
 */
const PREVIEW = 6
const freeId = () => `free-${Date.now().toString(36)}`

export function SearchScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigationType = useNavigationType()
  // Das Feld führt seinen Wert selbst: hinge er an der Adresse, gingen auf langsamen Geräten Zeichen verloren.
  const [query, setQuery] = useState(() => params.get('q') ?? '')
  useEffect(() => {
    // Nur fremde Wechsel (zurück, Menü) übernehmen, nicht das eigene Mitschreiben.
    // Die Marke bleibt im Verlaufseintrag stehen: «zurück» dorthin ist kein eigenes Mitschreiben.
    const own = navigationType === 'REPLACE' && (location.state as { typed?: boolean } | null)?.typed
    if (!own) setQuery(params.get('q') ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key])
  const searched = useDeferredValue(query)
  const chip = (TRAINING_FOCI as readonly string[]).includes(params.get('ziel') ?? '') ? (params.get('ziel') as TrainingFocus) : null
  const [open, setOpen] = useState<Partial<Record<SearchKind, boolean>>>({})
  const { data } = useAppData()
  const discipline = DISCIPLINES.find((d) => d.id === data.profile.disciplineId) ?? null
  const roles = useMemo(() => sportFocusRoles(discipline, TEST_CATALOG), [discipline])
  /** «Ziel: Griffkraft · Rumpf» und, mit Sportart, was deren Profil davon misst. */
  const fitLines = (doc: SearchDoc) => {
    if (doc.focus.length === 0) return null
    const names = (fs: string[]) => fs.map((f) => t(`search.focus.${f}`)).join(' · ')
    const fit = focusFit(doc.focus, roles)
    const sport = discipline ? pick(discipline.name, locale) : null
    return (
      <span className="mt-0.5 block text-[12px] text-ink-muted" data-testid={`search-fit-${doc.id}`}>
        {t('search.fit.goals', { list: names(doc.focus) })}
        {sport && (fit.core.length > 0
          ? ` · ${t('search.fit.core', { sport, list: names(fit.core) })}`
          : fit.optional.length > 0
            ? ` · ${t('search.fit.optional', { sport, list: names(fit.optional) })}`
            : ` · ${t('search.fit.none', { sport })}`)}
      </span>
    )
  }

  // Ohne Plan-Schalter bleiben die Übungen; Einheiten und Pläne sind gesperrt.
  const planOn = planMode(import.meta.env?.VITE_TRAINING_PLAN) !== 'off'
  const { exercises, index } = useLibrary()
  const weeks = useAllPlanWeeks(planOn)

  const base = useMemo(() => [...testDocs(TEST_CATALOG, DISCIPLINES), ...sportDocs(DISCIPLINES)], [])
  const library = useMemo(() => {
    if (!exercises) return []
    if (!planOn) return exerciseDocs(exercises)
    if (!index) return []
    const w = weeks ?? {}
    // Regel 11: dieselbe Sperre wie in der Bibliothek — kein Treffer auf
    // einen Plan oder eine Einheit, die im aktuellen Modus nicht nutzbar ist.
    const plans = index.plans.filter((p) => libraryPlanUsable(p, index.methodRules, planMode(import.meta.env?.VITE_TRAINING_PLAN)))
    return [...sessionDocs(plans, w, exercises, DISCIPLINES), ...planDocs(plans, w, DISCIPLINES), ...exerciseDocs(exercises)]
  }, [planOn, index, exercises, weeks])
  // Die Uhr ist in jedem Bau offen; verborgene Vorlagen fehlen auch hier.
  const clocks = useMemo(() => clockDocs(selectableClockIds().map((id) => ({ id, name: t(`workout.clock.preset.${id}`) }))), [t])
  const groups = useMemo(() => groupHits(searchAll([...library, ...clocks, ...base], searched, chip ? [chip] : [])), [library, clocks, base, searched, chip])
  const active = query.trim() !== '' || chip != null
  const sessionsLoading = planOn && active && (weeks == null || index == null || exercises == null)

  const setParam = (key: 'q' | 'ziel', value: string | null) => {
    const next = new URLSearchParams(params)
    if (key === 'q') setQuery(value ?? '')
    else if (query) next.set('q', query)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true, state: { typed: true } })
    setOpen({})
  }

  const start = (doc: SearchDoc) => {
    const ref = doc.session
    const plan = ref && index?.plans.find((p) => p.plan_id === ref.planId)
    const w = ref && weeks?.[ref.planId]
    if (!ref || !plan || !w || !index || !exercises) return
    const session = librarySession(plan, w, ref.week, ref.index, index, exercises, freeId())
    if (session) navigate('/plan/frei', { state: { session } })
  }

  const name = (doc: SearchDoc) => (typeof doc.name === 'string' ? doc.name : pick(doc.name, locale))
  const linkRow = (to: string, testId: string, thumb: ReactNode, title: string, sub: string, extra: ReactNode = null) => (
    <li key={testId}>
      <Link to={to} data-testid={testId} className="flex min-h-16 items-center gap-3 px-4 py-2 transition-colors hover:bg-accent-quiet">
        {thumb}
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-medium hyphens-auto [overflow-wrap:anywhere]">{title}</span>
          {sub && <span className="mt-0.5 block text-[12px] text-ink-secondary">{sub}</span>}
          {extra}
        </span>
        <ChevronRight size={16} aria-hidden className="shrink-0 text-ink-muted" />
      </Link>
    </li>
  )

  const row = (doc: SearchDoc) => {
    switch (doc.kind) {
      case 'session': {
        const s = doc.session!
        return (
          <li key={doc.id} className="flex min-h-16 items-center gap-3 px-4 py-2">
            <Thumb src={intentImage(INTENT_OF_TEMPLATE[s.template])} />
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-medium hyphens-auto [overflow-wrap:anywhere]">{name(doc)}</span>
              <span className="mt-0.5 block text-[12px] text-ink-secondary">{t('search.sessionSub', { plan: s.planTitle, week: s.week })}</span>
              {fitLines(doc)}
            </span>
            <button
              type="button"
              onClick={() => start(doc)}
              data-testid={`search-start-${doc.id}`}
              className="k-action min-h-11 shrink-0 px-4 text-[14px] font-semibold"
            >
              {t('player.start')}
            </button>
          </li>
        )
      }
      case 'test': {
        const test = getTest(doc.id)
        return (
          <li key={doc.id} className="flex min-h-16 items-center gap-3 px-4 py-2">
            <Link to={`/tests/${doc.id}/details`} data-testid={`search-test-${doc.id}`} className="flex min-w-0 flex-1 items-center gap-3">
              <Thumb src={testThumbImage(doc.id)} />
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-medium hyphens-auto [overflow-wrap:anywhere]">{name(doc)}</span>
                {test && <span className="mt-0.5 block text-[12px] text-ink-secondary">{t(`categoriesShort.${test.category}`)}</span>}
              </span>
            </Link>
            <Link to={`/tests/${doc.id}`} data-testid={`search-measure-${doc.id}`} className="inline-flex min-h-11 shrink-0 items-center rounded-pill border border-accent px-4 text-[13px] font-semibold text-accent-text">
              {t('search.measure')}
            </Link>
          </li>
        )
      }
      case 'sport': {
        const d = DISCIPLINES.find((x) => x.id === doc.id)
        return linkRow(
          `/sport/${doc.id}`,
          `search-sport-${doc.id}`,
          <span className="thumb inline-flex items-center justify-center bg-accent-quiet text-accent-text"><Medal size={18} aria-hidden /></span>,
          name(doc),
          d ? `${pick(SPORT_CATEGORIES.find((c) => c.id === d.categoryId)?.name, locale)} · ${t('search.sportSub', { count: d.tests.filter((x) => x.role === 'core').length })}` : '',
        )
      }
      case 'clock':
        return linkRow(
          `/plan/uhr?format=${doc.id}`,
          `search-clock-${doc.id}`,
          <span className="thumb inline-flex items-center justify-center bg-accent-quiet text-accent-text"><Timer size={18} aria-hidden /></span>,
          name(doc),
          t('workout.clock.title'),
        )
      case 'plan': {
        const p = index?.plans.find((x) => x.plan_id === doc.id)
        return linkRow(`/plan/programme/${doc.id}`, `search-plan-${doc.id}`, <Thumb src={goalImage(p?.goal)} />, name(doc), p ? t('prog.metaShort', { weeks: p.weeks, days: p.sessions_per_week }) : '')
      }
      case 'exercise': {
        const e = exercises?.find((x) => x.id === doc.id)
        return linkRow(`/plan/uebungen/${doc.id}`, `search-exercise-${doc.id}`, <Thumb src={exerciseThumbImage(doc.id)} />, name(doc), e?.section ?? '', fitLines(doc))
      }
    }
  }

  return (
    <div data-testid="search-screen">
      <ScreenHeader eyebrow={t('search.eyebrow')} title={t('search.title')} intro={t('search.intro')} />

      <label className="mb-3 block">
        <span className="sr-only">{t('search.label')}</span>
        <span className="flex min-h-[52px] items-center gap-2.5 rounded-pill border border-glass-border bg-surface-raised px-4 shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-1)] focus-within:border-[var(--focus)] focus-within:shadow-[0_0_0_2px_var(--focus)]">
          <Search size={18} aria-hidden className="shrink-0 text-ink-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setParam('q', e.target.value)}
            placeholder={t('search.placeholder')}
            autoFocus
            enterKeyHint="search"
            data-testid="search-input"
            className="min-h-11 w-full min-w-0 text-ellipsis bg-transparent text-[16px] outline-none placeholder:text-[clamp(13px,4vw,16px)] placeholder:text-ellipsis"
            // Den Fokus zeigt die ganze Suchzeile (focus-within); der globale
            // :focus-visible-Rahmen stünde sonst eckig in der runden Zeile.
            style={{ outline: 'none' }}
          />
        </span>
      </label>

      {!active && (
        <div className="mb-3 grid grid-cols-2 gap-3">
          <PhotoTile image="run_5k" title={t('search.focus.endurance')} testId="search-tile-endurance" onClick={() => setParam('ziel', 'endurance')} className="min-h-[112px]" />
          <PhotoTile image="back_squat_1rm" title={t('search.focus.max_strength')} testId="search-tile-strength" onClick={() => setParam('ziel', 'max_strength')} className="min-h-[112px]" />
        </div>
      )}

      <p className="label-tag mb-1.5">{t('search.focusLabel')}</p>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t('search.focusLabel')} data-testid="search-foci">
        {TRAINING_FOCI.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={chip === f}
            onClick={() => setParam('ziel', chip === f ? null : f)}
            data-testid={`search-focus-${f}`}
            className={cn('min-h-11 rounded-pill border px-3 text-[13px]', chip === f ? 'border-accent bg-accent-quiet font-semibold text-accent-text' : 'border-glass-border bg-glass-strong text-ink-secondary')}
          >
            {t(`search.focus.${f}`)}
          </button>
        ))}
      </div>

      {!active && <p className="text-[14px] text-ink-secondary" data-testid="search-hint">{t('search.hint')}</p>}

      {active && groups.length === 0 && !sessionsLoading && (
        <p className="text-[14px] text-ink-secondary" data-testid="search-none">{t('search.none')}</p>
      )}

      {sessionsLoading && <p className="mb-3 text-[13px] text-ink-muted" data-testid="search-loading">{t('search.loadingSessions')}</p>}

      {groups.map((g) => {
        const shown = open[g.kind] ? g.hits : g.hits.slice(0, PREVIEW)
        return (
          <Panel key={g.kind} className="mb-4" data-testid={`search-group-${g.kind}`}>
            <PanelHeader title={t(`search.kind.${g.kind}`)} subtitle={t('search.count', { count: g.hits.length })} />
            {g.kind === 'session' && (
              <div className="px-4">
                <UnreviewedBanner testId="search-unreviewed" />
              </div>
            )}
            <ul className="divide-y divide-line">{shown.map((h) => row(h.doc))}</ul>
            {g.hits.length > PREVIEW && !open[g.kind] && (
              <button
                type="button"
                onClick={() => setOpen((o) => ({ ...o, [g.kind]: true }))}
                data-testid={`search-more-${g.kind}`}
                className="inline-flex min-h-11 items-center px-4 text-[13px] text-accent-text underline underline-offset-2"
              >
                {t('search.showAll', { count: g.hits.length })}
              </button>
            )}
          </Panel>
        )
      })}
    </div>
  )
}

export default SearchScreen
