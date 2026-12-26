import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckedNumberInput } from '@/components/ui/CheckedNumberInput'
import { PainUnknownNote } from '@/features/plan/PainUnknownNote'
import type { SheetHint } from '@/features/plan/startFlow'
import { Play, X } from 'lucide-react'
import { PACE_RULES, PACE_SOURCES, type RiegelGroup } from '@/data/paceRules'
import { PACE_KINDS, paceLimit, type PaceKind } from '@/domain/paceGuide'
import { formatMinSec, formatTarget, parseRunTarget, parseTarget, type RunTargetMode, type TargetUnit } from '@/domain/targetPace'
import type { SheetPart, StartKind } from '@/domain/trainingStart'
import { cn } from '@/lib/utils'
import { invalidSetFields, SET_LIMITS } from '@/domain/setLog'
import { ReviewMark } from '@/features/plan/ReviewMark'
import type { ReviewState } from '@/domain/planReview'
import { StagePortal } from './Stage'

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
  /** Nur bei `pace`: was die Zahl bedeutet (ohne Angabe: Richtwert, keine Richtungsansage). */
  paceKind?: PaceKind | null
  /** Langsame Grenze im Bereich, s/km. */
  paceSlow?: number | null
}

export type SheetResult =
  | { kind: 'sets'; parts: SheetPart[] }
  | { kind: 'run'; values: RunSheetValues }
  | { kind: 'cyclic'; unit: TargetUnit; value: number | null }

/** Zielpace-Vorschläge: Plan, letztes Mal, Test (mit Beleg). */
export interface PaceOffers {
  plan: number | null
  last: number | null
  test: { paceSPerKm: number; testName: string; day: string; group?: RiegelGroup; exponent?: number } | null
}

export function StartSheet({ title, kind, review = null, distanceParts = [], timeParts = [], parts, progression, run, paceOffers, cyclic, onStart, onClose }: {
  title: string
  kind: StartKind
  /** Prüfstatus der Einheit: der schnelle Weg geht am Kopf der Karte vorbei. */
  review?: ReviewState | null
  /** Übungen, deren Vorgabe eine Strecke (m) bzw. eine Zeit ist statt Wiederholungen. */
  distanceParts?: number[]
  timeParts?: number[]
  /** Kraft: je Übung des (ersten) Kraftblocks. */
  parts?: SheetPart[]
  /** Kraft: Progressionshinweis je Position (nur, wo die Regel ihn zeigt). */
  progression?: Record<number, SheetHint>
  /** Lauf: Vorbelegung. */
  run?: RunSheetValues
  paceOffers?: PaceOffers
  /** Rad, Rudern, Schwimmen: Einheit und Vorbelegung. */
  cyclic?: { unit: TargetUnit; value: number | null }
  onStart: (r: SheetResult) => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [list, setList] = useState<SheetPart[]>(parts ?? [])
  const [rv, setRv] = useState<RunSheetValues | null>(run ?? null)
  const [text, setText] = useState(() => (run?.value == null ? '' : run.mode === 'pace' || run.mode === 'seg' ? formatMinSec(run.value) : run.mode === 'dist' ? String(run.value / 1000) : String(run.value)))
  const [slow, setSlow] = useState(() => (run?.paceSlow == null ? '' : formatMinSec(run.paceSlow)))
  const [cyc, setCyc] = useState(() => (cyclic?.value != null ? formatTarget(cyclic.unit, cyclic.value) : ''))
  const go = useRef<HTMLButtonElement>(null)
  useEffect(() => go.current?.focus(), [])

  const setPart = (i: number, k: 'weightKg' | 'reps' | 'sets', v: number | null) =>
    setList((l) => l.map((p, n) => (n === i ? { ...p, [k]: k === 'sets' ? (v ?? 0) : v } : p)))
  // Nichts wird still begrenzt: ungültige Werte bleiben stehen und sperren den Start.
  const invalidOf = (p: SheetPart) => [
    ...invalidSetFields({ weightKg: p.weightKg, ...(distanceParts.includes(p.part) ? { distanceM: p.reps } : { reps: p.reps }) }).map((f) => t('setlog.invalid', { field: t(`setlog.f.${f}`), min: SET_LIMITS[f].min, max: SET_LIMITS[f].max })),
    ...(Number.isInteger(p.sets) && p.sets >= 1 && p.sets <= 20 ? [] : [t('setlog.invalid', { field: t('startSheet.sets'), min: 1, max: 20 })]),
  ]
  const blocked = list.some((p) => invalidOf(p).length > 0) || (kind === 'run_intervals' && rv != null && [rv.reps, rv.workM, rv.restS].some((v) => v != null && !Number.isInteger(v)))

  const paceKind = rv?.mode === 'pace' ? (rv.paceKind ?? null) : null
  const paceSlow = paceKind === 'range' ? parseRunTarget('pace', slow) : null
  // Ein Bereich braucht zwei Grenzen, die langsame hinter der schnellen: sonst gäbe es still keine Ansage.
  const rangeOpen = paceKind === 'range' && !paceLimit('range', parseRunTarget('pace', text), paceSlow)
  const start = () => {
    if (rangeOpen) return
    if (blocked) return
    if (kind === 'strength' || kind === 'bodyweight' || kind === 'mixed') onStart({ kind: 'sets', parts: list })
    else if (rv) onStart({ kind: 'run', values: { ...rv, value: parseRunTarget(rv.mode, text), paceKind, paceSlow } })
    else if (cyclic) onStart({ kind: 'cyclic', unit: cyclic.unit, value: parseTarget(cyclic.unit, cyc) })
  }

  const input = 'mt-1 block min-h-12 w-full min-w-0 rounded-[14px] border border-line-strong bg-surface-raised px-3 text-[18px]'
  // Auswahlgruppe: Pfeiltasten wandern und wählen, die Tabulatortaste trifft nur die gewählte.
  const arrows = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')]
    const next = all[(all.indexOf(document.activeElement as HTMLButtonElement) + step + all.length) % all.length]
    next.focus()
    next.click()
  }
  const chip = (on: boolean) => cn('min-h-11 rounded-pill border px-3 text-[13px]', on ? 'border-accent bg-accent-quiet font-semibold text-accent-text' : 'border-line')
  const rule = PACE_RULES[0]
  const source = PACE_SOURCES[rule.evidence.sourceIds[0]]

  return (
    <StagePortal onEscape={onClose}>
    <div className="fixed inset-0 z-[65] flex outline-none flex-col justify-end bg-black/50" data-testid="start-sheet" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="start-sheet-title" className="flex max-h-[90dvh] flex-col rounded-t-[var(--radius-hero)] border border-glass-border bg-surface text-ink shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-3)]">
        <div className="flex items-center gap-2 px-4 pt-3">
          <div className="min-w-0 flex-1">
            <p className="label-tag">{t('startSheet.eyebrow')}</p>
            <h2 id="start-sheet-title" className="font-display text-[24px] leading-tight [overflow-wrap:anywhere] font-semibold">{title}</h2>
            <ReviewMark state={review} testId="start-sheet-unreviewed" />
          </div>
          <button type="button" onClick={onClose} aria-label={t('startSheet.close')} data-testid="start-sheet-close" className="grid size-11 place-items-center rounded-full"><X size={20} aria-hidden /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 pb-3">
          <p className="mb-3 text-[12px] text-ink-secondary">{t('startSheet.onlyToday')}</p>

          {progression && Object.values(progression).some((h) => h && h !== 'youth') && <PainUnknownNote className="mb-3" />}

          {(kind === 'strength' || kind === 'bodyweight' || kind === 'mixed') && (
            <ul className="space-y-3">
              {list.map((p, i) => (
                <li key={p.part} className="rounded-2xl bg-plane/60 p-3" data-testid={`start-sheet-part-${p.part}`}>
                  <p className="line-clamp-2 font-display text-[17px] leading-tight font-semibold">{p.name}</p>
                  <div className={cn('mt-2 grid gap-2', ['grid-cols-1', 'grid-cols-2', 'grid-cols-3'][(p.load ? 1 : 0) + (timeParts.includes(p.part) ? 0 : 1)])}>
                    {p.load && (
                      <label className="text-[12px]">
                        <span className="label-tag">{t('setlog.f.weightKg')}</span>
                        <CheckedNumberInput report={false} value={p.weightKg} onValue={(x) => setPart(i, 'weightKg', x)} data-testid={`start-sheet-weight-${p.part}`} className={input} />
                      </label>
                    )}
                    {!timeParts.includes(p.part) && (
                    <label className="text-[12px]">
                      <span className="label-tag">{distanceParts.includes(p.part) ? t('workout.run.workM') : t('setlog.f.reps')}</span>
                      <CheckedNumberInput whole report={false} min={0} max={distanceParts.includes(p.part) ? SET_LIMITS.distanceM.max : SET_LIMITS.reps.max} value={p.reps} onValue={(v) => setPart(i, 'reps', v)} data-testid={`start-sheet-reps-${p.part}`} className={input} />
                    </label>
                    )}
                    <label className="text-[12px]">
                      <span className="label-tag">{t('startSheet.sets')}</span>
                      <CheckedNumberInput whole report={false} min={1} max={20} value={p.sets === 0 ? null : p.sets} onValue={(v) => setPart(i, 'sets', v)} data-testid={`start-sheet-sets-${p.part}`} className={input} />
                    </label>
                  </div>
                  {invalidOf(p).length > 0 && <p role="alert" className="mt-2 text-[12px] text-warning" data-testid={`start-sheet-invalid-${p.part}`}>{invalidOf(p).join(' ')}</p>}
                  {progression?.[p.part] && (
                    <p className="mt-2 text-[12px] text-accent-text" data-testid={`start-sheet-progression-${p.part}`}>
                      {t(`setlog.${progression[p.part]}.title`)}{progression[p.part] === 'youth' && `. ${t('setlog.youth.why')}`} · {progression[p.part] === 'progression' && `${t('setlog.progression.short')} `}<span className="text-ink-muted">{t(`setlog.${progression[p.part]}.source`)}</span>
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
                      <span className="label-tag">{t(label)}</span>
                      <CheckedNumberInput whole min={0} value={rv[k]} onValue={(v) => setRv({ ...rv, [k]: v })} data-testid={`start-sheet-${k}`} className={input} />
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
                  <button key={m} type="button" role="radio" aria-checked={rv.mode === m} onClick={() => { setRv({ ...rv, mode: m }); setText('') }} data-testid={`start-sheet-mode-${m}`} className={chip(rv.mode === m)}>{t(`startSheet.mode.${m}`)}</button>
                ))}
              </div>
              <label className="block text-[12px]">
                <span className="label-tag">{t(`startSheet.field.${rv.mode}`)}</span>
                <input type="text" inputMode={rv.mode === 'pace' || rv.mode === 'seg' ? 'text' : 'decimal'} placeholder={rv.mode === 'pace' ? '4:30' : rv.mode === 'seg' ? '3:36' : rv.mode === 'dur' ? '45' : '10'} value={text} onChange={(e) => setText(e.target.value)} data-testid="start-sheet-target" className={input} />
              </label>
              {rv.mode === 'pace' && (
                <div className="space-y-2" data-testid="start-sheet-pace-kind">
                  <div role="radiogroup" aria-label={t('startSheet.paceKind.label')} className="flex flex-wrap gap-2" onKeyDown={arrows}>
                    {([null, ...PACE_KINDS] as const).map((k) => (
                      <button key={k ?? 'guide'} type="button" role="radio" aria-checked={paceKind === k} tabIndex={paceKind === k ? 0 : -1} onClick={() => setRv({ ...rv, paceKind: k })} data-testid={`start-sheet-pacekind-${k ?? 'guide'}`} className={chip(paceKind === k)}>{t(`startSheet.paceKind.${k ?? 'guide'}`)}</button>
                    ))}
                  </div>
                  {paceKind === 'range' && (
                    <label className="block text-[12px]">
                      <span className="label-tag">{t('startSheet.paceSlow')}</span>
                      <input type="text" inputMode="text" placeholder="6:00" value={slow} onChange={(e) => setSlow(e.target.value)} data-testid="start-sheet-pace-slow" className={input} />
                    </label>
                  )}
                  {rangeOpen && <p className="text-[12px] text-warning" data-testid="start-sheet-pace-range-open">{t('startSheet.paceRangeOpen')}</p>}
                </div>
              )}
              {rv.mode === 'pace' && paceOffers && (paceOffers.plan != null || paceOffers.last != null || paceOffers.test) && (
                <div className="space-y-2" data-testid="start-sheet-pace-offers">
                  <div className="flex flex-wrap gap-2">
                    {paceOffers.plan != null && <button type="button" onClick={() => setText(formatTarget('pace_km', paceOffers.plan))} data-testid="start-sheet-pace-plan" className={chip(false)}>{t('startSheet.fromPlan', { pace: formatTarget('pace_km', paceOffers.plan) })}</button>}
                    {paceOffers.last != null && <button type="button" onClick={() => setText(formatTarget('pace_km', paceOffers.last))} data-testid="start-sheet-pace-last" className={chip(false)}>{t('startSheet.fromLast', { pace: formatTarget('pace_km', paceOffers.last) })}</button>}
                    {paceOffers.test && <button type="button" onClick={() => setText(formatTarget('pace_km', paceOffers.test?.paceSPerKm ?? null))} data-testid="start-sheet-pace-test" className={chip(false)}>{t('startSheet.fromTest', { pace: formatTarget('pace_km', paceOffers.test.paceSPerKm) })}</button>}
                  </div>
                  {paceOffers.test && (
                    <p className="text-[12px] text-ink-muted" data-testid="start-sheet-pace-why">
                      {t('startSheet.testWhy', { test: paceOffers.test.testName, day: `${paceOffers.test.day.slice(8, 10)}.${paceOffers.test.day.slice(5, 7)}.${paceOffers.test.day.slice(0, 4)}` })} {paceOffers.test.group && paceOffers.test.exponent != null && <span data-testid="start-sheet-pace-group">{t('startSheet.riegelGroup', { exp: paceOffers.test.exponent.toFixed(3).replace('.', t('startSheet.decimal')), group: t(`startSheet.riegel.${paceOffers.test.group}`) })} </span>}{source.citation} · {t('plan.evidence.strength', { level: t(`plan.strength.${rule.evidence.strength}`) })} · <span className="font-semibold text-warning" data-testid="start-sheet-pace-review">{rule.review.state === 'reviewed' ? t('plan.review.reviewed', { name: rule.review.reviewer, date: rule.review.reviewedOn }) : t('plan.review.unreviewed')}</span>
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {cyclic && (
            <label className="block text-[12px]">
              <span className="label-tag">{t(`startSheet.unit.${cyclic.unit}`)}</span>
              <input type="text" inputMode={cyclic.unit === 'watt' ? 'numeric' : 'text'} placeholder={cyclic.unit === 'watt' ? '200' : cyclic.unit === 'split_500' ? '2:05' : '1:50'} value={cyc} onChange={(e) => setCyc(e.target.value)} data-testid="start-sheet-target" className={input} />
            </label>
          )}
        </div>
        {/* «Start» immer an derselben Stelle: unten, volle Breite. */}
        <div className="border-t border-line px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button ref={go} type="button" onClick={start} disabled={blocked || rangeOpen} data-testid="start-sheet-go" className="k-action disabled:opacity-45 flex min-h-16 w-full items-center justify-center gap-2 text-[19px] font-semibold">
            <Play size={20} aria-hidden />{t('startSheet.go')}
          </button>
        </div>
      </div>
    </div>
    </StagePortal>
  )
}
