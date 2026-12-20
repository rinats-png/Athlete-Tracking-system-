/**
 * Planung der Hinweise (R12.8): entscheidet deterministisch, was wann auf
 * welchem Kanal gezeigt wird. Gleiche Eingabe → gleiche Ausgabe; keine Uhr,
 * kein Zufall. Regeln: docs/r12/technikfeedback.md §3.
 *
 * Reihenfolge der Prüfungen je Kandidat (die erste, die nicht erfüllt ist,
 * hält ihn zurück und nennt den Grund):
 *  1. bekannt        — Kennung im Katalog bzw. Kriterium übergeben
 *  2. bestätigt      — genug Wiederholungen/Zyklen in Folge bzw. Sekunden
 *  3. Mindestqualität der belegenden Messung
 *  4. über dem Messfehler (wo verlangt; Regel 7)
 *  5. Prüfstatus     — ungeprüfte Technikurteile nur im Vorschaubau (Regel 11)
 *  6. Zeitpunkt      — der Hinweis gehört in diesen Moment
 *  7. schwere Übung  — im Satz nur Aufnahme- und Sicherheitshinweise
 *  8. Aufnahme zuerst — liegt im Satz ein Aufnahmeproblem an, schweigen
 *     Beobachtungen und Urteile (ihre Daten sind dann nicht belastbar)
 *  9. Konflikt       — je Gruppe einer; im Satz kein anderer derselben
 *     Gruppe innerhalb der Ruhezeit des zuletzt gezeigten
 * 10. Ruhezeit       — derselbe Hinweis nicht innerhalb `cooldownS`
 * 11. Kanal          — mindestens ein eingeschalteter Kanal
 * 12. Abstand/Grenze — im Satz und in der Pause höchstens ein Hinweis je
 *     Aufruf, `MIN_GAP_S` Abstand; im Satz höchstens `MAX_IN_SET`
 *
 * Nach dem Satz (Zusammenfassung) gelten 7, 8, 10 und 12 nicht: dort steht
 * alles, was belegt ist, je Konfliktgruppe einmal, nach Priorität.
 *
 * Rein.
 */
import type { TechniqueCriterion } from '@/data/cameraExercises'
import type { PlanMode } from '@/domain/planMode'
import type { ReviewState } from '@/domain/trainingTypes'
import { MAX_IN_SET, MIN_GAP_S, specFor } from './catalog'
import type { FeedbackSettings, HeldHint, HintCandidate, HintChannel, HintMoment, HintSpec, HoldReason, PlannedHint, Strain } from './types'

export interface PlanState {
  /** Zuletzt ausgegeben je Kennung (s). */
  last: Readonly<Record<string, number>>
  /** Zuletzt ausgegeben je Konfliktgruppe, mit Ende der Sperre (s). */
  groups: Readonly<Record<string, { id: string; at: number; until: number }>>
  /** Letzter Hinweis im Satz oder in der Pause (Mindestabstand). */
  lastAt: number | null
  /** Ausgegebene Hinweise während des Satzes. */
  inSetCount: number
}

/** Je Satz neu beginnen. */
export const startPlan = (): PlanState => ({ last: {}, groups: {}, lastAt: null, inSetCount: 0 })

export interface PlanContext {
  /** Jetzt (s, Zeitbasis des Zählers). */
  t: number
  moment: HintMoment
  strain: Strain
  mode: PlanMode
  settings: FeedbackSettings
  /** Kriterien der Technikurteile (für deren Katalogeintrag). */
  criteria?: readonly TechniqueCriterion[]
}

export interface PlanResult {
  state: PlanState
  emit: PlannedHint[]
  held: HeldHint[]
}

/** Wie `criterionVisible` (repCounter): im Vorschaubau jedes Urteil, sonst nur geprüfte. */
export const judgementAllowed = (review: ReviewState | undefined, mode: PlanMode): boolean => mode === 'preview' || (mode === 'live' && review?.state === 'reviewed')

const needed = (s: HintSpec): number => ('reps' in s.confirm ? s.confirm.reps : s.confirm.seconds)

function channelsFor(spec: HintSpec, moment: HintMoment, settings: FeedbackSettings): HintChannel[] {
  // Die Zusammenfassung ist ein Bild; Ton und Sprache gehören in Satz und Pause.
  if (moment === 'afterSet') return spec.channels.filter((c) => c === 'visual')
  return spec.channels.filter((c) => settings[c])
}

export function planHints(state: PlanState, candidates: readonly HintCandidate[], ctx: PlanContext): PlanResult {
  const held: HeldHint[] = []
  const hold = (id: HintCandidate['id'], reason: HoldReason) => held.push({ id, reason })
  const live = ctx.moment !== 'afterSet'

  // Feste Reihenfolge: Priorität, dann Kennung.
  const withSpec = candidates
    .map((c) => ({ c, s: specFor(c.id, ctx.criteria) }))
    .sort((a, b) => (b.s?.priority ?? -1) - (a.s?.priority ?? -1) || a.c.id.localeCompare(b.c.id))

  // 1–7: belegt und zulässig?
  const ok: { c: HintCandidate; s: HintSpec }[] = []
  for (const { c, s } of withSpec) {
    if (!s) hold(c.id, 'unknown')
    else if (c.confirmations < needed(s)) hold(c.id, 'unconfirmed')
    else if (s.minQuality > 0 && (c.quality == null || c.quality < s.minQuality)) hold(c.id, 'quality')
    else if (s.beyondError && c.beyondError !== true) hold(c.id, 'withinError')
    else if (s.kind === 'technique' && !judgementAllowed(c.review ?? s.review, ctx.mode)) hold(c.id, 'unreviewed')
    else if (!s.moments.includes(ctx.moment)) hold(c.id, 'moment')
    else if (ctx.moment === 'inSet' && ctx.strain === 'heavy' && s.kind !== 'capture' && s.kind !== 'safety') hold(c.id, 'heavy')
    else ok.push({ c, s })
  }

  // 8: ein anliegendes Aufnahmeproblem geht im Satz allem anderen vor.
  const captureActive = ctx.moment === 'inSet' && ok.some((x) => x.s.kind === 'capture')
  const afterCapture = ok.filter((x) => {
    if (captureActive && (x.s.kind === 'observation' || x.s.kind === 'technique')) {
      hold(x.c.id, 'captureFirst')
      return false
    }
    return true
  })

  // 9: je Konfliktgruppe einer; im Satz und in der Pause keine andere Kennung derselben Gruppe während deren Sperre.
  const seen = new Set<string>()
  const single = afterCapture.filter((x) => {
    const g = state.groups[x.s.group]
    if (seen.has(x.s.group) || (live && g && g.id !== x.c.id && ctx.t < g.until)) {
      hold(x.c.id, 'conflict')
      return false
    }
    seen.add(x.s.group)
    return true
  })

  const emit: PlannedHint[] = []
  const toPlanned = (x: { c: HintCandidate; s: HintSpec }, channels: HintChannel[]): PlannedHint => ({
    id: x.c.id,
    kind: x.s.kind,
    moment: ctx.moment,
    channels,
    at: ctx.t,
    priority: x.s.priority,
    textKey: x.s.textKey,
    uncertain: x.c.uncertain,
    points: x.c.points,
    params: x.c.params,
    unreviewed: x.s.kind === 'technique' && (x.c.review ?? x.s.review)?.state !== 'reviewed',
  })

  if (!live) {
    for (const x of single) emit.push(toPlanned(x, channelsFor(x.s, ctx.moment, ctx.settings)))
    return { state, emit, held }
  }

  // 10–12: Ruhezeit, Kanal, Abstand und Grenze; höchstens einer je Aufruf.
  let next = state
  for (const x of single) {
    const last = state.last[x.c.id]
    if (last != null && ctx.t - last < x.s.cooldownS) {
      hold(x.c.id, 'cooldown')
      continue
    }
    const channels = channelsFor(x.s, ctx.moment, ctx.settings)
    if (channels.length === 0) {
      hold(x.c.id, 'noChannel')
      continue
    }
    if (emit.length > 0 || (state.lastAt != null && ctx.t - state.lastAt < MIN_GAP_S)) {
      hold(x.c.id, 'gap')
      continue
    }
    if (ctx.moment === 'inSet' && state.inSetCount >= MAX_IN_SET) {
      hold(x.c.id, 'limit')
      continue
    }
    emit.push(toPlanned(x, channels))
    next = {
      last: { ...next.last, [x.c.id]: ctx.t },
      groups: { ...next.groups, [x.s.group]: { id: x.c.id, at: ctx.t, until: ctx.t + x.s.cooldownS } },
      lastAt: ctx.t,
      inSetCount: next.inSetCount + (ctx.moment === 'inSet' ? 1 : 0),
    }
  }
  return { state: next, emit, held }
}
