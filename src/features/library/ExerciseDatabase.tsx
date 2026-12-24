import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight, ExternalLink, Search, SlidersHorizontal, X } from 'lucide-react'
import { RowThumb } from '@/components/ui/Row'
import { EMPTY_FILTER, filterExercises, type ExerciseFilter } from '@/domain/library'
import type { Complexity, LibraryExercise } from '@/domain/libraryTypes'
import { exerciseThumbUrl } from '@/data/exerciseImages'
import { ROM_KIND, notesFor } from '@/data/mobility'
import { planMode } from '@/domain/planMode'
import { useAppData } from '@/lib/store/AppDataProvider'
import { cn } from '@/lib/utils'
import { ComplexityDot, CoachPill } from './bits'
import { builtInMethod } from '@/domain/builtInMethods'
import { MethodClassInfo } from '@/features/shared/MethodClassInfo'
import { SafetyTags } from './SafetyNote'
import { isSafetyKind } from '@/domain/exerciseCaution'
import { PhotoTile } from '@/features/shared/PhotoTile'

const field = 'mt-1.5 block min-h-11 w-full rounded-md border border-line bg-surface px-3 text-[16px]'

/** Zwei Bildkacheln als Abkürzung zu den beiden grössten Gerätegruppen. */
const TILES = [
  { eq: 'eq_barbell', image: 'back_squat_1rm' },
  { eq: 'eq_bodyweight', image: 'chin_up_max_reps' },
] as const

/** Die wichtigsten Muster als Schnellfilter; alle übrigen über die Auswahl. */
const QUICK_PATTERNS = ['SQUAT_KNEE_DOMINANT', 'HINGE_HIP_EXTENSION', 'HORIZONTAL_PUSH', 'VERTICAL_PULL', 'JUMP_PLYOMETRIC', 'ANTI_EXTENSION_STABILITY', 'MOBILITY_ROM', 'CONDITIONING_CYCLIC_MIXED']

/**
 * Übungsdatenbank (132 Übungen: 128 geliefert, v1.1, dazu 4 eigene): Suche und kontrollierte
 * Filter. Mobil (R10.4): Suche oben, Schnellmuster in einer scrollbaren
 * Zeile, erweiterte Filter in einem zuklappbaren Glasfeld; aktive Filter als
 * entfernbare Marken mit «Alle zurücksetzen». Die Filter entsprechen den Feldern der Datenbank — keine freie
 * Taxonomie. Belastungshinweise stehen als «prüfen», nie als «verboten».
 */
export function ExerciseDatabase({ exercises }: { exercises: LibraryExercise[] }) {
  const { t } = useTranslation()
  const [f, setF] = useState<ExerciseFilter>(EMPTY_FILTER)
  const list = useMemo(() => filterExercises(exercises, f), [exercises, f])
  // «Bewegt/gehalten» gilt nur innerhalb der Beweglichkeit.
  const set = (patch: Partial<ExerciseFilter>) => setF((x) => ({ ...x, ...('pattern' in patch ? { rom: null } : {}), ...patch }))
  const { data } = useAppData()
  // Der Aufwärm-Hinweis ordnet nur ein, was eine Studie fand, und steht in jedem Bau. Die übrigen
  // legen ein Zusatzprogramm nahe (Schulter, Rumpf, Hüfte) und bleiben ungeprüft in der Vorschau.
  const preview = planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'preview'
  const notes = notesFor(f.pattern, data.profile.disciplineId).filter((n) => preview || n.id === 'warmup')
  const patterns = useMemo(() => [...new Set(exercises.flatMap((e) => e.patterns))].sort(), [exercises])
  const equipment = useMemo(() => [...new Set(exercises.flatMap((e) => e.equipment))].sort(), [exercises])
  const categories = useMemo(() => [...new Set(exercises.map((e) => e.category))], [exercises])

  const chip = (active: boolean) => cn('min-h-11 shrink-0 whitespace-nowrap rounded-pill border px-4 text-[13px]', active ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line')
  const [open, setOpen] = useState(false)
  /** Aktive Filter als entfernbare Marken; die Suche zählt nicht, sie steht sichtbar oben. */
  const active: { key: string; label: string; clear: Partial<ExerciseFilter> }[] = [
    ...(f.pattern ? [{ key: 'pattern', label: t(`lib.pattern.${f.pattern}`), clear: { pattern: null } }] : []),
    ...(f.equipment ? [{ key: 'equipment', label: t(`lib.eq.${f.equipment}`), clear: { equipment: null } }] : []),
    ...(f.category ? [{ key: 'category', label: t(`lib.cat.${f.category}`), clear: { category: null } }] : []),
    ...(f.complexity ? [{ key: 'complexity', label: t(`lib.complexity.${f.complexity}`), clear: { complexity: null } }] : []),
    ...(f.selfGuidedOnly ? [{ key: 'self', label: t('lib.filter.selfShort'), clear: { selfGuidedOnly: false } }] : []),
  ]

  return (
    <div data-testid="exdb">
      {/* Suche bleibt immer direkt erreichbar (R10.4), die Filtertaste steht in ihrem Feld. */}
      <div className="relative mb-2">
        <label className="block">
          <span className="sr-only">{t('exlib.search')}</span>
          <Search size={18} aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted" />
          <input type="search" value={f.query} onChange={(e) => set({ query: e.target.value })} placeholder={t('exlib.search')} data-testid="exdb-search" className={cn(field, 'mt-0 min-h-[52px] rounded-pill pr-24 pl-10')} />
        </label>
        <button type="button" aria-expanded={open} aria-controls="exdb-filters" aria-label={t('lib.filter.toggle')} onClick={() => setOpen((o) => !o)} data-testid="exdb-filter-toggle"
          className={cn('absolute top-1/2 right-1 inline-flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center gap-1 rounded-pill px-2.5', open || active.length ? 'text-accent-text' : 'text-ink-secondary')}>
          <SlidersHorizontal size={18} aria-hidden />
          {active.length > 0 && <span className="grid min-w-5 place-items-center rounded-pill bg-accent px-1.5 text-[12px] leading-5 font-semibold text-accent-ink" data-testid="exdb-filter-count">{active.length}</span>}
        </button>
      </div>
      {!f.query && (
        <div className="mb-2 grid grid-cols-2 gap-2">
          {TILES.map((tile) => (
            <PhotoTile key={tile.eq} image={tile.image} title={t(`lib.eq.${tile.eq}`)} testId={`exdb-tile-${tile.eq}`} pressed={f.equipment === tile.eq} onClick={() => set({ equipment: f.equipment === tile.eq ? null : tile.eq })} className="min-h-[64px] !py-2" />
          ))}
        </div>
      )}
      {/* Schnellmuster, waagrecht scrollbar statt fünf Zeilen Umbruch. */}
      <div className="mb-2 flex items-center gap-2">
        <div className="exdb-rail flex min-w-0 flex-1 gap-2 overflow-x-auto" role="group" aria-label={t('lib.filter.pattern')}>
          <button type="button" aria-pressed={f.pattern == null} onClick={() => set({ pattern: null })} className={chip(f.pattern == null)} data-testid="exdb-pattern-all">{t('tpl.goal.all')}</button>
          {QUICK_PATTERNS.filter((p) => patterns.includes(p)).map((p) => (
            <button key={p} type="button" aria-pressed={f.pattern === p} onClick={() => set({ pattern: f.pattern === p ? null : p })} className={chip(f.pattern === p)} data-testid={`exdb-pattern-${p}`}>{t(`lib.pattern.${p}`)}</button>
          ))}
        </div>
      </div>
      {f.pattern === 'MOBILITY_ROM' && (
        <div className="mb-2 flex gap-2" role="group" aria-label={t('lib.rom.title')} data-testid="exdb-rom">
          {([null, 'active', 'passive'] as const).map((k) => (
            <button key={k ?? 'all'} type="button" aria-pressed={f.rom === k} onClick={() => set({ rom: k })} className={chip(f.rom === k)} data-testid={`exdb-rom-${k ?? 'all'}`}>{k ? t(`lib.rom.${k}`) : t('tpl.goal.all')}</button>
          ))}
        </div>
      )}
      {notes.map((n) => (
        <div key={n.id} className="mb-2">
        <p className="text-[13px] text-ink-secondary" data-testid={`exdb-note-${n.id}`}>
          {t(`lib.methodNote.${n.id}`)}{' '}
          {n.sources.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="mr-2 inline-flex min-h-11 items-center gap-1 text-accent-text underline underline-offset-2">{t('setlog.format.source', { name: s.label })}<ExternalLink size={12} aria-hidden /></a>)}
        </p>
        {n.id === 'warmup' && <MethodClassInfo name={t('method.builtIn.warmup.name')} method={builtInMethod('warmup')} testId="exdb-method-warmup" template={false} note={t('method.builtIn.warmup.note')} />}
        </div>
      ))}
      {active.length > 0 && (
        <div className="mb-2 flex flex-wrap items-center gap-1.5" data-testid="exdb-active" aria-label={t('lib.filter.active')} role="group">
          {active.map((a) => (
            <button key={a.key} type="button" onClick={() => set(a.clear)} aria-label={t('lib.filter.remove', { name: a.label })} data-testid={`exdb-active-${a.key}`}
              className="inline-flex min-h-9 items-center gap-1 rounded-pill bg-accent-quiet py-1 pr-2 pl-3 text-[12.5px] text-accent-text">
              {a.label}<X size={14} aria-hidden />
            </button>
          ))}
          <button type="button" onClick={() => setF({ ...EMPTY_FILTER, query: f.query })} data-testid="exdb-reset" className="min-h-9 px-2 text-[12.5px] font-medium text-ink-secondary underline underline-offset-2">{t('lib.filter.reset')}</button>
        </div>
      )}
      {/* Erweiterte Filter im Glas, beim Öffnen zu — die Liste steht oben. */}
      <div id="exdb-filters" hidden={!open} data-testid="exdb-filters" className="panel mb-3 px-4 pt-3 pb-1" data-depth="raised" data-light="green">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-[13px]"><span className="label-tag">{t('lib.filter.pattern')}</span>
            <select value={f.pattern ?? ''} onChange={(e) => set({ pattern: e.target.value || null })} className={field} data-testid="exdb-pattern">
              <option value="">{t('tpl.goal.all')}</option>
              {patterns.map((p) => <option key={p} value={p}>{t(`lib.pattern.${p}`)}</option>)}
            </select>
          </label>
          <label className="block text-[13px]"><span className="label-tag">{t('lib.filter.equipment')}</span>
            <select value={f.equipment ?? ''} onChange={(e) => set({ equipment: e.target.value || null })} className={field} data-testid="exdb-equipment">
              <option value="">{t('tpl.goal.all')}</option>
              {equipment.map((q) => <option key={q} value={q}>{t(`lib.eq.${q}`)}</option>)}
            </select>
          </label>
          <label className="block text-[13px]"><span className="label-tag">{t('lib.filter.category')}</span>
            <select value={f.category ?? ''} onChange={(e) => set({ category: e.target.value || null })} className={field} data-testid="exdb-category">
              <option value="">{t('tpl.goal.all')}</option>
              {categories.map((c) => <option key={c} value={c}>{t(`lib.cat.${c}`)}</option>)}
            </select>
          </label>
          <label className="block text-[13px]"><span className="label-tag">{t('lib.filter.complexity')}</span>
            <select value={f.complexity ?? ''} onChange={(e) => set({ complexity: (e.target.value || null) as Complexity | null })} className={field} data-testid="exdb-complexity">
              <option value="">{t('tpl.goal.all')}</option>
              {(['LOW', 'MODERATE', 'HIGH'] as const).map((c) => <option key={c} value={c}>{t(`lib.complexity.${c}`)}</option>)}
            </select>
          </label>
        </div>
        <label className="mt-1 flex min-h-11 items-center gap-3 text-[14px]">
          <input type="checkbox" checked={f.selfGuidedOnly} onChange={(e) => set({ selfGuidedOnly: e.target.checked })} data-testid="exdb-self" className="size-5" />
          {t('lib.filter.selfGuided')}
        </label>
      </div>

      {/* Bildliste direkt auf dem Grund: Bild, Name, eine ruhige Unterzeile. */}
      <section data-testid="exdb-list">
        <h2 className="section-title mt-1 mb-1">{t('exlib.count', { n: list.length })}</h2>
        {list.length === 0 ? (
          <p className="py-3 text-[14px] text-ink-secondary">{t('exlib.none')}</p>
        ) : (
          <ul className="panel grid px-4 lg:grid-cols-2 lg:gap-x-8">
            {list.map((e) => {
              const img = exerciseThumbUrl(e.id)
              // Belastungshinweise beschreiben (prüfen, Variante wählen) und stehen als Text; Sicherheitshinweise bleiben als Schild.
              const load = e.caution.filter((c) => !isSafetyKind(c))
              return (
                <li key={e.id} className="border-b border-line last:border-b-0">
                  <Link to={`/plan/uebungen/${e.id}`} data-testid={`exdb-item-${e.id}`} className="flex h-full min-h-[72px] items-center gap-3.5 py-2">
                    <span className="grid w-[57px] shrink-0 place-items-center [--cutout-glow:radial-gradient(closest-side,light-dark(transparent,rgb(255_255_255/0.34)),light-dark(transparent,rgb(255_255_255/0.14))_72%,transparent)] min-[360px]:w-[66px]"><RowThumb image={img}><ComplexityDot level={e.complexity} /></RowThumb></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16px] leading-snug font-semibold tracking-[-0.01em] hyphens-auto [overflow-wrap:anywhere]">{e.name}</span>
                      <span className="mt-0.5 block text-[13px] leading-snug text-ink-secondary">
                        {t(`lib.cat.${e.category}`)} · {t(`lib.complexity.${e.complexity}`)}{ROM_KIND[e.id] ? ` · ${t(`lib.rom.${ROM_KIND[e.id]}`)}` : ''}
                      </span>
                      {load.length > 0 && <span className="mt-0.5 block text-[13px] leading-snug text-ink-muted hyphens-auto">{t('lib.loadShort', { list: load.slice(0, 2).map((c) => t(`lib.cautionShort.${c}`)).join(', ') })}</span>}
                      <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-ink-secondary empty:hidden">
                        <CoachPill gate={e.coachGate} />
                        <SafetyTags id={e.id} own={e.caution} pregnancy={false} />
                      </span>
                    </span>
                    <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-muted" />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
