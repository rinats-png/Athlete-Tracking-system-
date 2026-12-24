import { birthsOf } from './birth'

/**
 * Die laufende Einheit: was gerade trainiert wird, seit wann, mit welchen
 * Pausen — und genug Zustand, um nach Neuladen, Wegwischen oder einem
 * Wechsel auf einen anderen Bildschirm genau dort weiterzumachen.
 *
 * WARUM NICHT IM BESTAND: eine laufende Einheit ist ein Zwischenstand auf
 * diesem Gerät, kein Datum über den Athleten. Erst «Speichern» schreibt ins
 * Tagebuch, den Plan und das Trainingslog (dort mit Schema und Abgleich).
 * Der Zwischenstand liegt deshalb unter einem eigenen Schlüssel
 * (`lib/activeWorkout.ts`) und wird nie abgeglichen.
 *
 * Der gespeicherte Wert gilt als unzuverlässig (anderer Stand der App,
 * manuell verändert): `parseActiveWorkout` prüft die Form und verwirft, was
 * nicht passt, statt einen Bildschirm abstürzen zu lassen.
 *
 * Rein: kein React, kein Speicher, keine Uhr.
 */

export type WorkoutKind = 'plan' | 'free' | 'run' | 'clock' | 'camera'

export interface ActiveWorkout {
  v: 1
  kind: WorkoutKind
  /** Anzeigename («Kraft A · Unterkörper», «Boxen 12 × 3:00»). */
  title: string
  /** Wohin «Zurück» führt (immer eine Adresse des Trainingsbereichs). */
  path: string
  startedAt: number
  /** Summe abgeschlossener Pausen in Millisekunden. */
  pausedMs: number
  /** Beginn der laufenden Pause, sonst null. */
  pausedAt: number | null
  /** Ende der laufenden Satzpause (Krafttraining), sonst null. */
  restEnd: number | null
  /** Was der jeweilige Bildschirm zum Fortsetzen braucht; er prüft es selbst. */
  data: unknown
  /**
   * Letzte Aktivität (Eingabe, Satz, Pause, Weiter). Fehlt bei älteren
   * Zwischenständen: dann gilt der Start. Grundlage der 3-h-Regel.
   */
  lastActiveAt?: number
  /**
   * Geplante Dauer der Einheit in Minuten (aus dem Plan), sonst fehlt sie.
   * Über {@link FORGOTTEN_HOURS} Stunden verschiebt sie die 3-h-Regel
   * ({@link forgottenAfterMs}).
   */
  plannedMin?: number
  /**
   * Wessen Einheit das ist (Trainer mit mehreren Athleten): nur dieser Athlet
   * setzt sie fort, und gesichert wird sie bei ihm. Fehlt bei älteren
   * Zwischenständen: dann gilt der gerade gewählte Athlet.
   */
  athleteId?: string
  /** `createdAt` dieses Athleten: `athlete-1` heisst in jedem Bestand so (`samePerson`). */
  athleteCreatedAt?: string
  /**
   * Das Konto, das sie begonnen hat (`lib/deviceAccount`): was daraus als
   * Beschwerde auf dem Gerät bleibt, gehört nur ihm.
   */
  user?: string
  /**
   * Auf einem frischen Gerät begonnen, und dann kamen mehrere Personen an: für
   * wen sie ist, hat noch niemand gesagt. Bis dahin darf jede gewählte Person
   * sie weiterführen, gespeichert wird sie erst danach (`claimedWorkout`).
   */
  undecided?: true
  /**
   * Die Plan-Einheit, aus der Lauf oder Rundenuhr gestartet wurden (gemischte
   * Einheit): sie ruht hier mit ihren Sätzen und kommt beim Speichern oder
   * Verwerfen zurück. Ihre Laufzeit zählt weiter. Nie tiefer als eine Stufe.
   */
  parent?: ActiveWorkout
}

export const WORKOUT_KINDS: readonly WorkoutKind[] = ['plan', 'free', 'run', 'clock', 'camera']

/**
 * Vergessene Einheit (docs/training-starten.md, A8/F3): nach so vielen
 * Stunden ohne Aktivität wird sie mit der bis zur letzten Aktivität
 * erfassten Zeit gesichert und beendet.
 */
export const FORGOTTEN_HOURS = 3

/**
 * Puffer nach der geplanten Dauer einer langen Einheit (über
 * {@link FORGOTTEN_HOURS} Stunden geplant, z. B. Radtraining drinnen im
 * Zeit-Vollbild, bei dem man nichts antippt).
 *
 * WARUM 60 MINUTEN: eigene Festlegung der Bedienung, keine Trainingsregel,
 * keine Studie (docs/training-starten.md, A8). Der Puffer bleibt unter der
 * 3-h-Grundregel, damit eine vergessene lange Einheit nicht länger nachläuft
 * als eine kurze.
 */
export const LONG_SESSION_BUFFER_MIN = 60

/** Höchste geplante Dauer, die ein Zwischenstand tragen darf (24 h). */
const MAX_PLANNED_MIN = 24 * 60

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export function parseActiveWorkout(raw: unknown): ActiveWorkout | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (o.v !== 1 || !WORKOUT_KINDS.includes(o.kind as WorkoutKind)) return null
  if (typeof o.title !== 'string' || typeof o.path !== 'string' || !o.path.startsWith('/plan/')) return null
  if (!num(o.startedAt) || !num(o.pausedMs) || o.pausedMs < 0) return null
  if (o.pausedAt != null && !num(o.pausedAt)) return null
  if (o.restEnd != null && !num(o.restEnd)) return null
  return {
    v: 1,
    kind: o.kind as WorkoutKind,
    title: o.title.slice(0, 80),
    path: o.path.slice(0, 300),
    startedAt: o.startedAt,
    pausedMs: o.pausedMs,
    pausedAt: (o.pausedAt as number | null) ?? null,
    restEnd: (o.restEnd as number | null) ?? null,
    data: o.data ?? null,
    ...(num(o.lastActiveAt) ? { lastActiveAt: o.lastActiveAt } : {}),
    ...(validPlannedMin(o.plannedMin) ? { plannedMin: o.plannedMin } : {}),
    ...(typeof o.athleteId === 'string' && o.athleteId ? { athleteId: o.athleteId.slice(0, 80) } : {}),
    ...(o.undecided === true ? { undecided: true as const } : {}),
    ...(typeof o.user === 'string' && o.user ? { user: o.user.slice(0, 80) } : {}),
    ...(typeof o.athleteCreatedAt === 'string' && o.athleteCreatedAt ? { athleteCreatedAt: o.athleteCreatedAt.slice(0, 40) } : {}),
    ...parentOf(o.parent),
  }
}

function parentOf(raw: unknown): { parent?: ActiveWorkout } {
  if (!raw || typeof raw !== 'object') return {}
  const p = parseActiveWorkout({ ...(raw as object), parent: undefined })
  return p?.kind === 'plan' ? { parent: p } : {}
}

/** Geplante Dauer in Minuten, 1..24 h. */
/** Wem eine laufende Einheit oder eine gemerkte Meldung gehört. */
export type Owned = { athleteId?: string; athleteCreatedAt?: string }
export type Person = { id: string; createdAt: string; origins?: string[] }

/**
 * Dieselbe Person: Kennung UND einer ihrer Anlagezeitpunkte (`birth.ts`). Die Kennung allein genügt nicht
 * (jeder frische Bestand heisst `athlete-1`). Ältere Einträge ohne
 * `athleteCreatedAt` gelten weiter nach der Kennung.
 */
export const samePerson = (x: Owned, a: Person): boolean => x.athleteId === a.id && (!x.athleteCreatedAt || birthsOf(a).includes(x.athleteCreatedAt))

/** Die Person des Eintrags liegt gerade nicht vor (anderer Bestand): nichts von ihm geht an jemand anderen. */
export const personAbsent = (x: Owned, athletes: Person[]): boolean => !!x.athleteCreatedAt && !athletes.some((a) => samePerson(x, a))

/**
 * Setzt der gewählte Athlet diese Einheit fort? Ohne Kennung: ja, ebenso, solange offen ist, wem sie gehört.
 * Gibt es ihre Person nicht mehr, führt sie niemand anderes weiter: sie wird gesichert (`useForgottenWorkout`).
 */
export const continuedBy = (w: Owned & { undecided?: true }, athleteId: string | null | undefined, athletes: Person[]): boolean => !personAbsent(w, athletes) && (w.athleteId == null || w.athleteId === athleteId || w.undecided === true)

export const validPlannedMin = (v: unknown): v is number => num(v) && v >= 1 && v <= MAX_PLANNED_MIN

/**
 * Die Einheit nach einem Wechsel, den niemand an diesem Gerät wollte: was unter
 * `from` lief, gehört `to`; `null`, wenn noch offen ist, wem. Unverändert, wenn
 * nichts davon `from` gehört.
 */
export function claimedWorkout(w: ActiveWorkout, from: string, to: string | null): ActiveWorkout {
  const one = (x: ActiveWorkout): ActiveWorkout => {
    if (x.athleteId !== from || (to == null && x.undecided)) return x
    // Der Anlagezeitpunkt gehört zur alten Person: bliebe er stehen, gälte die neue als abwesend (`personAbsent`).
    const { undecided: _open, athleteCreatedAt: _since, ...rest } = x
    return to == null ? { ...rest, undecided: true } : { ...rest, athleteId: to }
  }
  const [unit, parent] = [one(w), w.parent && one(w.parent)]
  return unit === w && parent === w.parent ? w : { ...unit, ...(parent ? { parent } : {}) }
}

/** Laufzeit in Sekunden ohne Pausen. */
export function workoutElapsedS(w: Pick<ActiveWorkout, 'startedAt' | 'pausedMs' | 'pausedAt'>, now: number): number {
  return Math.max(0, ((w.pausedAt ?? now) - w.startedAt - w.pausedMs) / 1000)
}

/** Letzte Aktivität; ältere Zwischenstände ohne Feld: der Start. */
export const lastActivity = (w: Pick<ActiveWorkout, 'startedAt' | 'lastActiveAt'>): number => w.lastActiveAt ?? w.startedAt

/** Ist die Einheit über {@link FORGOTTEN_HOURS} Stunden geplant (Ausnahme der 3-h-Regel)? */
export const isLongPlanned = (w: Pick<ActiveWorkout, 'plannedMin'>): boolean => validPlannedMin(w.plannedMin) && w.plannedMin > FORGOTTEN_HOURS * 60

/**
 * Ab wann nach dem Start eine lange geplante Einheit frühestens als vergessen
 * gilt: geplante Dauer + {@link LONG_SESSION_BUFFER_MIN} (gemessen an der
 * Uhr seit dem Start, Pausen eingeschlossen — eine pausierte, vergessene
 * Einheit soll nicht ewig liegen). Ohne Ausnahme: null.
 */
export function forgottenAfterMs(w: Pick<ActiveWorkout, 'plannedMin'>): number | null {
  return isLongPlanned(w) ? ((w.plannedMin as number) + LONG_SESSION_BUFFER_MIN) * 60_000 : null
}

/**
 * Vergessen? Grundregel: seit {@link FORGOTTEN_HOURS} Stunden keine
 * Aktivität. Ausnahme: ist die Einheit länger als drei Stunden geplant,
 * greift das automatische Speichern zusätzlich erst nach geplanter Dauer +
 * Puffer seit dem Start — eine vierstündige Radeinheit im Zeit-Vollbild
 * ohne Tipp wird also nicht nach drei Stunden beendet.
 */
export function isForgotten(w: Pick<ActiveWorkout, 'startedAt' | 'lastActiveAt' | 'plannedMin'>, now: number): boolean {
  if (now - lastActivity(w) < FORGOTTEN_HOURS * 3_600_000) return false
  const after = forgottenAfterMs(w)
  return after == null || now - w.startedAt >= after
}

/**
 * Erfasste Zeit einer vergessenen Einheit: Laufzeit bis zur letzten
 * Aktivität (eine laufende Pause davor zählt nicht mit).
 *
 * Lange geplante Einheit (Ausnahme oben): mindestens die Laufzeit bis zur
 * geplanten Dauer, nie darüber. Grund: genau diese Einheiten laufen ohne
 * Tipp (Zeit-Vollbild, Rad drinnen) — die letzte Aktivität wäre dort der
 * Start und die Einheit verschwände mit null Minuten. Die geplante Dauer ist
 * die eigene Angabe des Plans, sie wird nie überschritten und im Eintrag als
 * angenommen benannt (`forgottenAssumedPlanned`).
 */
export function forgottenElapsedS(w: Pick<ActiveWorkout, 'startedAt' | 'pausedMs' | 'pausedAt' | 'lastActiveAt' | 'plannedMin'>, now?: number): number {
  const byActivity = Math.max(0, (Math.min(lastActivity(w), w.pausedAt ?? Number.POSITIVE_INFINITY) - w.startedAt - w.pausedMs) / 1000)
  if (!isLongPlanned(w)) return byActivity
  const planned = (w.plannedMin as number) * 60
  // Laufzeit ohne Pausen bis jetzt (bzw. bis zur laufenden Pause); ohne `now`: unbegrenzt.
  const running = now == null && w.pausedAt == null ? planned : workoutElapsedS(w, now ?? w.pausedAt ?? 0)
  return Math.max(byActivity, Math.min(running, planned))
}

/** Hat die gesicherte Zeit die geplante Dauer angenommen (statt bis zur letzten Aktivität)? */
export function forgottenAssumedPlanned(w: Pick<ActiveWorkout, 'startedAt' | 'pausedMs' | 'pausedAt' | 'lastActiveAt' | 'plannedMin'>, now?: number): boolean {
  if (!isLongPlanned(w)) return false
  return forgottenElapsedS(w, now) > forgottenElapsedS({ ...w, plannedMin: undefined }, now)
}

/** Absichten, die im Tagebuch Ausdauer sind. */
const ENDURANCE_INTENTS: readonly string[] = ['AEROBIC_BASE', 'THRESHOLD', 'VO2MAX', 'REPEATED_SPRINT', 'REPEATED_HIGH_INTENSITY', 'LONG_ENDURANCE', 'RECOVERY_AEROBIC']

/** Welche Art Tagebuch-Einheit zur Intention gehört. */
export const diaryKindOf = (intent: string): 'strength' | 'endurance' => (ENDURANCE_INTENTS.includes(intent) ? 'endurance' : 'strength')

/** Ergometer der Übungsdatenbank (Rudern, SkiErg, Air Bike). */
export const ERGOMETER_IDS: readonly string[] = ['EX_COND_119_RUDERERGOMETER', 'EX_COND_120_SKIERG', 'EX_COND_121_ASSAULT_BIKE_AIR_BIKE']

/**
 * Art einer geführten Einheit. Selbst zusammengestellte tragen keine Absicht:
 * nur Ergometer ist Ausdauer, jede Mischung bleibt Kraft.
 */
export function diaryKindOfSession(s: { kind: string; primaryIntent: string; blocks: ReadonlyArray<{ type: string; exerciseId?: string }> }): 'strength' | 'endurance' {
  const onlyErgometer = s.kind === 'own' && s.blocks.length > 0 && s.blocks.every((b) => b.type === 'library_exercise' && ERGOMETER_IDS.includes(b.exerciseId ?? ''))
  return onlyErgometer ? 'endurance' : diaryKindOf(s.primaryIntent)
}

/** Notiz einer Plan-Einheit im Tagebuch: die Kennung «plan:…», dahinter die eigene Notiz (etwa aus der Rundenuhr). */
export const planNote = (sessionId: string, note?: string | null): string => `plan:${sessionId}${note?.trim() ? ` · ${note.trim()}` : ''}`.slice(0, 200)
const isPlanNote = (note: string, sessionId: string): boolean => note === planNote(sessionId) || note.startsWith(`${planNote(sessionId)} · `)

/**
 * Früher als Kraft gespeicherte Ausdauereinheiten: Kennungen der
 * Tagebuch-Einheiten, deren Ursprung EINDEUTIG ist — eine Plan-Erledigung
 * zeigt auf sie, die Notiz nennt dieselbe geplante Einheit, und deren
 * Absicht ist Ausdauer. Freie und selbst erfasste Einträge bleiben, wie sie sind.
 */
export function mislabelledEnduranceIds(athlete: {
  trainingBlocks: ReadonlyArray<{ sessions: ReadonlyArray<{ id: string; primaryIntent: string }>; completions: ReadonlyArray<{ sessionId: string; diarySessionId: string | null }> }>
  diary: ReadonlyArray<{ sessions: ReadonlyArray<{ id: string; kind: string; note: string }> }>
}): string[] {
  const origin = new Map<string, string>()
  for (const b of athlete.trainingBlocks) {
    for (const c of b.completions) {
      const planned = b.sessions.find((s) => s.id === c.sessionId)
      if (c.diarySessionId && planned && diaryKindOf(planned.primaryIntent) === 'endurance') origin.set(c.diarySessionId, c.sessionId)
    }
  }
  return athlete.diary.flatMap((e) => e.sessions.filter((s) => s.kind === 'strength' && origin.has(s.id) && isPlanNote(s.note, origin.get(s.id) ?? '')).map((s) => s.id))
}

// Erst mit den Bildschirmen gebraucht, steht darum ausserhalb des Startpakets: `activeWorkoutRun.ts`.
export { startWorkout, touchWorkout, pauseWorkout, resumeWorkout, validMinutes, shownNote, measuredMinutes } from './activeWorkoutRun'
