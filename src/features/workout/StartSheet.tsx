import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Play } from 'lucide-react'
import { PACE_RULES, PACE_SOURCES, type RiegelGroup } from '@/data/paceRules'
import { formatMinSec, formatTarget, parseRunTarget, parseTarget, type RunTargetMode, type TargetUnit } from '@/domain/targetPace'
import type { SheetPart, StartKind } from '@/domain/trainingStart'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import '../plan/terra-planning.css'

/**
 * Einstellungsblatt vor dem Start (docs/training-starten.md, A3): höchstens
 * ein Blatt, Werte vorausgefüllt (Plan → letztes Mal → leer), «Start» immer
 * an derselben Stelle unten, übernehmen ohne Änderung möglich. Was hier
 * geändert wird, gilt nur für diese Einheit — der Plan ändert sich nur über
 * die bestehende Anpassung.
 *
 * Felder je Art (Tabelle «Arten und Einstellungen»):
 * - Kraft: Gewicht je Übung, Wdh., Sätze; Progressionshinweis (nur Vorschau);
 * - Laufintervalle: Anzahl, Strecke, Zielpace oder Zielzeit je Abschnitt, Pause, Pausenart;
 * - Dauerlauf: Zielpace oder Zieldauer oder Zielstrecke;
 * - Rad, Rudern, Schwimmen: ein Zielwert (Watt, Zeit je 500 m, Zeit je 100 m).
 *
 * Zielpace (F1): aus dem Plan, aus einem Test (nur mit Quelle, Evidenz und
 * Prüfstatus; ungeprüft nur in der Vorschau) oder frei.
 *
 * Das Blatt rechnet nichts selbst: Vorbelegung und Ableitung kommen aus
 * `domain/trainingStart.ts` und `domain/targetPace.ts`.
 */

export type RunMode = RunTargetMode
export type RestKind = 'jog' | 'walk' | 'stand'

export interface RunSheetValues {
  reps: number | null
  workM: number | null
  restS: number | null
  rest: RestKind | null
  mode: RunMode
  /** Zielpace s/km (mode pace), Zielzeit je Abschnitt s (seg), Minuten (dur), Meter (dist). */
  value: number | null
}

export type SheetResult =
  | { kind: 'sets'; parts: SheetPart[] }
  | { kind: 'run'; values: RunSheetValues }
  | { kind: 'cyclic'; unit: TargetUnit; value: number | null }

/** Zielpace-Vorschläge: Plan, letztes Mal, Test (mit Beleg). */
type DraftPart = Omit<SheetPart, 'sets'> & { sets: number | null }

export interface PaceOffers {
  plan: number | null
  last: number | null
  test: { paceSPerKm: number; testName: string; day: string; group?: RiegelGroup; exponent?: number } | null
}

export function StartSheet({ title, kind, parts, progression, run, paceOffers, cyclic, onStart, onClose }: {
  title: string
  kind: StartKind
  /** Kraft: je Übung des (ersten) Kraftblocks. */
  parts?: SheetPart[]
  /** Kraft: Progressionshinweis je Position (nur, wo die Regel ihn zeigt). */
  progression?: Record<number, boolean>
  /** Lauf: Vorbelegung. */
  run?: RunSheetValues
  paceOffers?: PaceOffers
  /** Rad, Rudern, Schwimmen: Einheit und Vorbelegung. */
  cyclic?: { unit: TargetUnit; value: number | null }
  onStart: (r: SheetResult) => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [list, setList] = useState<DraftPart[]>(parts ?? [])
  const [rv, setRv] = useState<RunSheetValues | null>(run ?? null)
  const [text, setText] = useState(() => (run?.value == null ? '' : run.mode === 'pace' || run.mode === 'seg' ? formatMinSec(run.value) : run.mode === 'dist' ? String(run.value / 1000) : String(run.value)))
  const [cyc, setCyc] = useState(() => (cyclic?.value != null ? formatTarget(cyclic.unit, cyclic.value) : ''))
  const setPart = (i: number, k: 'weightKg' | 'reps' | 'sets', v: string) => {
    const n = Number(v)
    const value = v === '' || !Number.isFinite(n) ? null : Math.max(k === 'sets' ? 1 : 0, Math.min(k === 'weightKg' ? 1000 : k === 'reps' ? 300 : 20, k === 'weightKg' ? n : Math.round(n)))
    setList((current) => current.map((p, index) => index === i ? { ...p, [k]: value, sources: p.sources ? { ...p.sources, [k]: undefined } : undefined } : p))
  }

  const start = () => {
    if (kind === 'strength' || kind === 'bodyweight' || kind === 'mixed') onStart({ kind: 'sets', parts: list.map((part, i) => ({ ...part, sets: part.sets ?? parts?.[i]?.sets ?? 1 })) })
    else if (rv) onStart({ kind: 'run', values: { ...rv, value: parseRunTarget(rv.mode, text) } })
    else if (cyclic) onStart({ kind: 'cyclic', unit: cyclic.unit, value: parseTarget(cyclic.unit, cyc) })
  }

  const input = 'mt-1 block min-h-12 w-full min-w-0 rounded-md border border-line bg-plane px-3 text-[18px]'
  const chip = (on: boolean) => cn('min-h-11 rounded-md border px-3 text-[13px]', on ? 'border-accent bg-accent-quiet font-semibold text-accent-text' : 'border-line')
  const rule = PACE_RULES[0]
  const source = PACE_SOURCES[rule.evidence.sourceIds[0]]
  const fieldSource = (part: DraftPart, field: 'weightKg' | 'reps' | 'sets') => {
    const source = part.sources?.[field]
    return source && <span className="mt-1 block text-xs text-ink-secondary">{t(`terraPlanning.source.${source}`)}</span>
  }

  return (
    <Sheet open onClose={onClose} title={title} testId="start-sheet" className="planning-start-sheet">
      <div className="planning-start-content">
          <p className="mb-4 text-sm text-ink-secondary">{t('startSheet.onlyToday')}</p>

          {(kind === 'strength' || kind === 'bodyweight' || kind === 'mixed') && (
            <ul className="space-y-3">
              {list.map((p, i) => (
                <li key={p.part} className="rounded-md border border-line p-3" data-testid={`start-sheet-part-${p.part}`}>
                  <p className="text-base leading-snug font-semibold">{p.name}</p>
                  {p.planQuantity && <p className="mt-1 text-sm text-ink-secondary">{t('terraPlanning.source.plan')} · {p.planQuantity}</p>}
                  <div className="planning-start-fields mt-2">
                    {p.load && (
                      <label className="text-[12px]">
                        <span className="text-sm font-medium">{t('setlog.f.weightKg')}</span>
                        <input type="number" inputMode="decimal" min={0} max={1000} step={0.5} value={p.weightKg ?? ''} onChange={(e) => setPart(i, 'weightKg', e.target.value)} data-testid={`start-sheet-weight-${p.part}`} className={input} />
                        {fieldSource(p, 'weightKg')}
                      </label>
                    )}
                    {!p.measured && <label className="text-[12px]">
                      <span className="text-sm font-medium">{t('setlog.f.reps')}</span>
                      <input type="number" inputMode="numeric" min={0} max={300} value={p.reps ?? ''} onChange={(e) => setPart(i, 'reps', e.target.value)} data-testid={`start-sheet-reps-${p.part}`} className={input} />
                      {fieldSource(p, 'reps')}
                    </label>}
                    <label className="text-[12px]">
                      <span className="text-sm font-medium">{t('startSheet.sets')}</span>
                      <input type="number" inputMode="numeric" min={1} max={20} value={p.sets ?? ''} onChange={(e) => setPart(i, 'sets', e.target.value)} data-testid={`start-sheet-sets-${p.part}`} className={input} />
                      {fieldSource(p, 'sets')}
                    </label>
                  </div>
                  {progression?.[p.part] && (
                    <p className="mt-2 text-[12px] text-accent-text" data-testid={`start-sheet-progression-${p.part}`}>
                      {t('setlog.progression.title')} · <span className="text-ink-muted">{t('setlog.progression.source')}</span>
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}

          {rv && (
            <div className="space-y-3">
              {kind === 'run_intervals' && (
                <div className="grid grid-cols-3 gap-2">
                  {([['reps', 'workout.run.reps'], ['workM', 'workout.run.workM'], ['restS', 'startSheet.restS']] as const).map(([k, label]) => (
                    <label key={k} className="text-[12px]">
                      <span className="text-sm font-medium">{t(label)}</span>
                      <input type="number" inputMode="numeric" min={0} value={rv[k] ?? ''} onChange={(e) => setRv({ ...rv, [k]: e.target.value === '' ? null : Number(e.target.value) })} data-testid={`start-sheet-${k}`} className={input} />
                    </label>
                  ))}
                </div>
              )}
              {kind === 'run_intervals' && (
                <div role="radiogroup" aria-label={t('startSheet.restKind')} className="flex flex-wrap gap-2">
                  {(['jog', 'walk', 'stand'] as const).map((k) => (
                    <button key={k} type="button" role="radio" aria-checked={rv.rest === k} onClick={() => setRv({ ...rv, rest: rv.rest === k ? null : k })} data-testid={`start-sheet-rest-${k}`} className={chip(rv.rest === k)}>{t(`workout.run.restKind.${k}`)}</button>
                  ))}
                </div>
              )}
              <div role="radiogroup" aria-label={t('startSheet.target')} className="flex flex-wrap gap-2">
                {(kind === 'run_intervals' ? (['pace', 'seg'] as const) : (['pace', 'dur', 'dist'] as const)).map((m) => (
                  <button key={m} type="button" role="radio" aria-checked={rv.mode === m} onClick={() => { if (rv.mode !== m) { setRv({ ...rv, mode: m }); setText('') } }} data-testid={`start-sheet-mode-${m}`} className={chip(rv.mode === m)}>{t(`startSheet.mode.${m}`)}</button>
                ))}
              </div>
              <label className="block text-[12px]">
                <span className="text-sm font-medium">{t(`startSheet.field.${rv.mode}`)}</span>
                <input type="text" inputMode={rv.mode === 'pace' || rv.mode === 'seg' ? 'text' : 'decimal'} placeholder={rv.mode === 'pace' ? '4:30' : rv.mode === 'seg' ? '3:36' : rv.mode === 'dur' ? '45' : '10'} value={text} onChange={(e) => setText(e.target.value)} data-testid="start-sheet-target" className={input} />
              </label>
              {rv.mode === 'pace' && paceOffers && (paceOffers.plan != null || paceOffers.last != null || paceOffers.test) && (
                <div className="space-y-2" data-testid="start-sheet-pace-offers">
                  <div className="flex flex-wrap gap-2">
                    {paceOffers.plan != null && <button type="button" onClick={() => setText(formatTarget('pace_km', paceOffers.plan))} data-testid="start-sheet-pace-plan" className={chip(false)}>{t('startSheet.fromPlan', { pace: formatTarget('pace_km', paceOffers.plan) })}</button>}
                    {paceOffers.last != null && <button type="button" onClick={() => setText(formatTarget('pace_km', paceOffers.last))} data-testid="start-sheet-pace-last" className={chip(false)}>{t('startSheet.fromLast', { pace: formatTarget('pace_km', paceOffers.last) })}</button>}
                    {paceOffers.test && <button type="button" onClick={() => setText(formatTarget('pace_km', paceOffers.test?.paceSPerKm ?? null))} data-testid="start-sheet-pace-test" className={chip(false)}>{t('startSheet.fromTest', { pace: formatTarget('pace_km', paceOffers.test.paceSPerKm) })}</button>}
                  </div>
                  {paceOffers.test && (
                    <p className="text-[11px] text-ink-muted" data-testid="start-sheet-pace-why">
                      {t('startSheet.testWhy', { test: paceOffers.test.testName, day: `${paceOffers.test.day.slice(8, 10)}.${paceOffers.test.day.slice(5, 7)}.${paceOffers.test.day.slice(0, 4)}` })} {paceOffers.test.group && paceOffers.test.exponent != null && <span data-testid="start-sheet-pace-group">{t('startSheet.riegelGroup', { exp: paceOffers.test.exponent.toFixed(3).replace('.', t('startSheet.decimal')), group: t(`startSheet.riegel.${paceOffers.test.group}`) })} </span>}{source.citation} · {t('plan.evidence.strength', { level: t(`plan.strength.${rule.evidence.strength}`) })} · <span className="font-semibold text-warning" data-testid="start-sheet-pace-review">{rule.review.state === 'reviewed' ? t('plan.review.reviewed', { name: rule.review.reviewer, date: rule.review.reviewedOn }) : t('plan.review.unreviewed')}</span>
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {cyclic && (
            <label className="block text-[12px]">
              <span className="text-sm font-medium">{t(`startSheet.unit.${cyclic.unit}`)}</span>
              <input type="text" inputMode={cyclic.unit === 'watt' ? 'numeric' : 'text'} placeholder={cyclic.unit === 'watt' ? '200' : cyclic.unit === 'split_500' ? '2:05' : '1:50'} value={cyc} onChange={(e) => setCyc(e.target.value)} data-testid="start-sheet-target" className={input} />
            </label>
          )}
        </div>
      <div className="planning-start-actions">
        <Button type="button" onClick={start} data-testid="start-sheet-go" size="lg" variant="primary" className="w-full">
          <Play size={20} aria-hidden />{t('startSheet.go')}
        </Button>
      </div>
    </Sheet>
  )
}
