import { lazy, Suspense, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Pencil, Plus, Trash2, Video } from 'lucide-react'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { StatTile } from '@/components/ui/StatTile'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { AREA_IMAGES } from '@/data/visuals'
import { Thumb } from '@/components/ui/PhotoCard'
import { exerciseThumbUrl } from '@/data/exerciseImages'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { exerciseByKey } from '@/data/exercises'
import {
  blockCompare,
  e1rmHistory,
  exerciseSummary,
  setsPerMuscle,
  workoutSetCount,
  workoutVolume,
} from '@/domain/training'
import { localDay } from '@/domain/diary'
import { newId } from '@/lib/store/localStore'
import type { StoredWorkout } from '@/lib/store/localStore'
import { formatDate, formatNumber } from '@/lib/format'
import { pick } from '@/i18n/pick'
import { WorkoutEditor } from './WorkoutEditor'
import { MuscleBars } from './MuscleBars'
import { E1rmTrend } from './E1rmTrend'
import { WorkoutImportPanel } from './WorkoutImportPanel'
import { MotionTrendPanel } from './MotionTrendPanel'
import { PhotoCard } from '@/components/ui/PhotoCard'
import { testThumbImage } from '@/data/testImages'
import { PhotoTile } from '@/features/shared/PhotoTile'

// Die Körperumrisse (rund 100 KB) kommen erst, wenn die Karte gezeigt wird.
const MuscleMap = lazy(() => import('./MuscleMap'))

/** Einheiten je Seite der Liste. */
const LIST_PAGE = 30

function blank(day: string): StoredWorkout {
  const now = new Date().toISOString()
  return { id: newId(), day, title: '', exercises: [], durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: now, updatedAt: now }
}

/**
 * Das Trainingslog — Schicht S2 (docs/ausbau.md).
 *
 * Drei Flächen, keine Tabelle:
 *   Einheiten   eine Karte je Einheit, neueste zuerst — Titel, Tag, Sätze,
 *               Volumen. Antippen öffnet den Editor.
 *   Bestwerte   je Übung der beste e1RM mit seinem Verlauf und dem
 *               Blockvergleich: «letzte vier Wochen gegen die vier davor».
 *   Diese Woche Sätze je Muskelgruppe als Balken.
 *
 * Nichts hier empfiehlt. Der e1RM ist eine Schätzung und heisst so; der
 * Blockvergleich nennt «über» oder «unter» erst jenseits der eigenen
 * Schwankung und rät nie, ein Plateau zu brechen (§81).
 */
/** Bild einer Einheit: die erste Übung mit Bild, sonst das Bereichsbild. */
const workoutImage = (w: StoredWorkout) => w.exercises.map((x) => exerciseThumbUrl(x.exerciseKey)).find(Boolean) ?? AREA_IMAGES.training

export function TrainingScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { workouts, saveWorkout, deleteWorkout, role, data } = useAppData()
  const today = localDay()
  // `?neu=1` (aus «Training starten → Etwas eintragen») öffnet gleich den Editor.
  const [params] = useSearchParams()
  const [editing, setEditing] = useState<StoredWorkout | null>(() => (params.get('neu') === '1' ? blank(today) : null))

  const sorted = useMemo(() => [...workouts].sort((a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt)), [workouts])
  // Die Liste wächst über Jahre auf Tausende Einheiten (R11.7: 2 600 Einheiten
  // = 10 s Aufbau, 11 000 DOM-Änderungen bei 4× gedrosselter CPU). Gezeigt
  // werden die neuesten; ältere kommen seitenweise auf Wunsch dazu.
  const [shown, setShown] = useState(LIST_PAGE)
  const summary = useMemo(() => exerciseSummary(workouts), [workouts])
  // Verlauf und Blockvergleich laufen je Übung über ALLE Einheiten — nur neu
  // rechnen, wenn sich die Einheiten ändern, nicht bei jedem Öffnen des Editors.
  const bests = useMemo(
    () =>
      summary.slice(0, 12).map((s) => {
        const def = exerciseByKey(s.exerciseKey)
        return {
          s,
          def,
          history: def ? e1rmHistory(workouts, s.exerciseKey) : [],
          block: def ? blockCompare(workouts, s.exerciseKey, today) : null,
        }
      }),
    [summary, workouts, today],
  )
  const muscles = useMemo(() => setsPerMuscle(workouts, today, 7), [workouts, today])
  const weekSets = Object.values(muscles).reduce((a, b) => a + b, 0)
  const weekVolume = useMemo(() => {
    const from = new Date(Date.parse(`${today}T00:00:00Z`) - 7 * 86_400_000).toISOString().slice(0, 10)
    return workouts.filter((w) => w.day > from && w.day <= today).reduce((s, w) => s + workoutVolume(w), 0)
  }, [workouts, today])

  const nameOf = (w: StoredWorkout) =>
    w.title ||
    w.exercises
      .slice(0, 2)
      .map((e) => {
        const d = exerciseByKey(e.exerciseKey)
        return d ? pick(d.name, locale) : e.customName
      })
      .filter(Boolean)
      .join(' · ') ||
    t('training.untitled')

  return (
    <>
      <ScreenHeader
        eyebrow={t('training.eyebrow')}
        title={t('training.title')}
        intro={role === 'coach' ? t('training.introCoach') : t('training.intro')}
      />

      {/* Wie in der Vorlage: die eine Bildkarte mit der Haupttaste, darunter zwei Kacheln. Das Log bleibt unverändert. */}
      {!editing && (
        <div className="mb-4 lg:max-w-[720px]">
          <PhotoCard image={testThumbImage('back_squat_1rm')} className="min-h-[190px] justify-end gap-1 p-5" data-testid="training-hero">
            {sorted[0] && <span className="hero-chip absolute top-4 left-4">{formatDate(`${sorted[0].day}T12:00:00Z`, locale)}</span>}
            <h2 className="text-[24px] leading-tight font-bold tracking-[-0.03em] hyphens-auto [overflow-wrap:anywhere]">{sorted[0] ? nameOf(sorted[0]) : t('training.list.title')}</h2>
            {sorted[0] && <p className="text-[14px] leading-snug opacity-85">{t('training.list.sets', { count: workoutSetCount(sorted[0]) })} · {formatNumber(workoutVolume(sorted[0]), locale, 0)} kg·Wdh</p>}
            <button type="button" onClick={() => setEditing(blank(today))} className="k-action mt-2 inline-flex min-h-12 w-fit items-center gap-2 rounded-pill px-6 text-[15px] font-bold">
              <Plus size={16} aria-hidden />
              {t('training.new')}
            </button>
          </PhotoCard>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <PhotoTile to="/plan/frei/neu" testId="training-tile-strength" image="chin_up_max_reps" title={t('quickStart.strength')} className="min-h-[112px]" />
            <PhotoTile to="/plan/lauf" testId="training-tile-run" image="run_5k" title={t('quickStart.run')} className="min-h-[112px]" />
          </div>
        </div>
      )}

      {editing && (
        <Panel ticked float className="mb-4 px-4 py-4">
          <WorkoutEditor
            initial={editing}
            onSave={(w) => {
              saveWorkout(w)
              setEditing(null)
            }}
            onCancel={() => setEditing(null)}
          />
        </Panel>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Panel>
            <PanelHeader title={t('training.list.title')} note={t('training.list.why')} />
            {sorted.length === 0 ? (
              <p className="px-4 py-4 text-[13px] text-ink-secondary">{t('training.list.empty')}</p>
            ) : (
              <>
                <ul className="divide-y divide-line" data-testid="training-list">
                  {sorted.slice(0, shown).map((w) => (
                    <li key={w.id} className="flex flex-wrap items-center gap-x-[12px] gap-y-1 px-4 py-3">
                      <Thumb src={workoutImage(w)} />
                      <button type="button" className="min-h-11 min-w-0 flex-[1_1_108px] text-left" onClick={() => setEditing(w)} aria-label={`${t('training.list.edit')}: ${nameOf(w)}`}>
                        <p className="font-display text-[15px] leading-snug hyphens-auto [overflow-wrap:anywhere] font-semibold">{nameOf(w)}</p>
                        <p className="text-[12px] text-ink-muted">
                          {formatDate(`${w.day}T12:00:00Z`, locale)} · {t('training.list.sets', { count: workoutSetCount(w) })} ·{' '}
                          <span className="readout">{formatNumber(workoutVolume(w), locale, 0)}</span> kg·Wdh
                          {w.durationMin && w.rpe ? ` · ${w.durationMin * w.rpe} AU` : ''}
                        </p>
                      </button>
                      <div className="ml-auto flex shrink-0 gap-[4px]">
                        <Button variant="ghost" size="icon" aria-label={`${t('training.list.edit')}: ${nameOf(w)}`} onClick={() => setEditing(w)}>
                          <Pencil size={14} aria-hidden />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label={`${t('training.list.delete')}: ${nameOf(w)}`} onClick={() => deleteWorkout(w.id)}>
                          <Trash2 size={14} aria-hidden />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
                {sorted.length > shown && (
                  <div className="border-t border-line px-4 py-2">
                    <Button variant="ghost" size="sm" data-testid="training-list-more" onClick={() => setShown((n) => n + LIST_PAGE)}>
                      {t('training.list.more', { count: sorted.length - shown })}
                    </Button>
                  </div>
                )}
              </>
            )}
          </Panel>

          <Panel>
            <PanelHeader title={t('training.best.title')} subtitle={t('training.best.why')} />
            {summary.length === 0 ? (
              <p className="px-4 py-4 text-[13px] text-ink-secondary">{t('training.best.empty')}</p>
            ) : (
              <ul className="divide-y divide-line">
                {bests.map(({ s, def, history, block }) => {
                  const name = def ? pick(def.name, locale) : s.customName
                  return (
                    <li key={`${s.exerciseKey}:${s.customName}`} className="grid grid-cols-1 gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
                      <div className="flex min-w-0 items-center gap-3">
                        <Thumb src={exerciseThumbUrl(s.exerciseKey) ?? AREA_IMAGES.training} />
                        <div className="min-w-0">
                        <p className="text-[14px] leading-snug hyphens-auto [overflow-wrap:anywhere]">{name}</p>
                        <p className="text-[12px] text-ink-secondary">
                          <span className="readout">{formatNumber(s.best, locale, 1)}</span> kg e1RM · {t('training.best.sessions', { count: s.sessions })}
                          {s.noReserve && ` · ${t('training.editor.noReserve')}`}
                        </p>
                        {block && block.verdict !== 'insufficient' && (
                          <p className="mt-0.5 text-[12px] text-ink-muted">
                            {t(`training.best.block.${block.verdict}`, { delta: formatNumber(Math.abs(block.deltaPercent ?? 0), locale, 1) })}
                          </p>
                        )}
                        </div>
                      </div>
                      {/* Ein einzelner Punkt ist kein Verlauf. */ history.length > 1 && <E1rmTrend points={history} label={`${name}: ${t('training.best.trend')}`} />}
                    </li>
                  )
                })}
              </ul>
            )}
          </Panel>

          {/* Bewegung aus der Kamera je Übung (R12.9); erscheint nur mit Kamerasätzen. */}
          <MotionTrendPanel workouts={workouts} />
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title={t('training.week.title')} note={t('training.week.why')} />
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8em),1fr))] divide-x divide-line">
              <StatTile label={t('training.week.sets')} value={String(weekSets)} />
              <StatTile label={t('training.week.volume')} value={formatNumber(weekVolume, locale, 0)} unit="kg·Wdh" />
            </div>
            <MuscleBars sets={muscles} />
            {weekSets > 0 && (
              <Suspense fallback={null}>
                <MuscleMap sets={muscles} sex={data.profile.sex} />
              </Suspense>
            )}
          </Panel>

          <WorkoutImportPanel />

          {/* Laufanalyse aus einem Video (docs/laufanalyse-app.md) */}
          <RowGroup testId="training-gait-link">
            <Row to="/training/laufanalyse" title={t('gait.entry.title')} sub={t('gait.entry.sub')} lead={<RowThumb><Video aria-hidden /></RowThumb>} />
          </RowGroup>

          <Panel>
            <div className="px-4 py-3">
              <p className="text-[13px] leading-snug text-ink-secondary">{t('training.diaryLink.why')}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link to="/tagebuch">
                    {t('training.diaryLink.open')}
                    <ArrowRight size={14} aria-hidden />
                  </Link>
                </Button>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/cockpit">
                    {t('cockpit.title')}
                    <ArrowRight size={14} aria-hidden />
                  </Link>
                </Button>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </>
  )
}
