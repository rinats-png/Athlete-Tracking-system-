import { useCallback, useEffect, useRef } from 'react'
import { parseActiveWorkout, pauseWorkout, resumeWorkout, startWorkout, touchWorkout, validPlannedMin, workoutElapsedS, type ActiveWorkout, type WorkoutKind } from '@/domain/activeWorkout'
import { readActiveWorkout, useActiveWorkout, writeActiveWorkout } from '@/lib/activeWorkout'
import { useWakeLock } from '@/lib/useWakeLock'
import type { IntervalResult, TimedBlockOutcome } from '@/domain/timedBlockResult'
import { useTicker } from './useTicker'

export interface WorkoutBlockResult {
  durationMin: number
  rpe: number
  distanceM: number | null
  rounds?: number | null
  reps?: number | null
  elapsedS?: number
  timeCapReached?: boolean
  outcome?: TimedBlockOutcome
  intervals?: IntervalResult[]
}

const canHostBlock = (workout: ActiveWorkout | null) => workout?.kind === 'plan' || (workout?.kind === 'free' && workout.path === '/plan/frei')

/** Das Haupttraining wird als Teil des einen laufenden Zwischenstands mitgeführt. */
export function plannedHandoff(workout: ActiveWorkout): ActiveWorkout | null {
  if (workout.kind !== 'clock' && workout.kind !== 'run') return null
  const data = workout.data as { back?: string | null; parentWorkout?: unknown } | null
  const parent = parseActiveWorkout(data?.parentWorkout)
  return parent && canHostBlock(parent) && parent.path === data?.back ? parent : null
}

/**
 * Die laufende Einheit eines Player-Bildschirms.
 *
 * Öffnen heisst starten: liegt keine Einheit auf dem Gerät, beginnt sie beim
 * ersten Anzeigen (ein Tipp vom Startknopf bis zur laufenden Uhr). Liegt
 * schon eine mit derselben Adresse da, geht es dort weiter — auch nach
 * Neuladen. Liegt eine ANDERE da, startet nichts von selbst (`conflict`):
 * der Bildschirm fragt, ob weitermachen oder verwerfen.
 *
 * Solange die Einheit läuft und nicht pausiert ist, bleibt der Bildschirm wach.
 *
 * AKTIVITÄT (3-h-Regel, `domain/activeWorkout.ts`): jede Änderung über diesen
 * Hook und jeder Tipp auf den Bildschirm der Einheit (höchstens alle 30 s
 * vermerkt) zählt als letzte Aktivität.
 */
export function useWorkoutSession(input: { kind: WorkoutKind; title: string; path: string | null; data?: unknown; autoStart?: boolean; plannedMin?: number | null; parentPath?: string | null; instanceId?: string }) {
  const active = useActiveWorkout()
  const belongsHere = useCallback((w: ActiveWorkout | null) => {
    if (!w || input.path == null || w.path !== input.path) return false
    const data = w.data as { session?: { id?: string } } | null
    return input.instanceId == null || data?.session?.id === input.instanceId
  }, [input.path, input.instanceId])
  const mine = belongsHere(active) ? active : null
  const matchesParent = (w: ActiveWorkout | null) => canHostBlock(w) && w?.path === input.parentPath
  const conflict = active != null && mine == null && !matchesParent(active)
  const started = useRef(false)

  useEffect(() => {
    // Einmal je Öffnen entscheiden: läuft schon etwas, wird fortgesetzt; sonst
    // starten. Danach nie wieder von selbst — sonst begänne nach «Speichern»
    // (Zwischenstand gelöscht) sofort eine neue Einheit.
    if (started.current || input.path == null || input.autoStart === false) return
    started.current = true
    if (readActiveWorkout()) return
    writeActiveWorkout(startWorkout({ kind: input.kind, title: input.title, path: input.path, now: Date.now(), data: input.data, plannedMin: input.plannedMin }))
  }, [input.kind, input.title, input.path, input.data, input.autoStart, input.plannedMin])

  // Geplante Dauer nachtragen (Zwischenstand von vorher oder Plan erst später geladen) — keine Aktivität.
  const plannedMin = validPlannedMin(input.plannedMin) ? input.plannedMin : undefined
  useEffect(() => {
    if (plannedMin == null || input.path == null) return
    const cur = readActiveWorkout()
    if (cur && belongsHere(cur) && cur.plannedMin !== plannedMin) writeActiveWorkout({ ...cur, plannedMin })
  }, [plannedMin, input.path, belongsHere])

  const running = mine != null && mine.pausedAt == null
  useWakeLock(running)
  const now = useTicker(mine != null, 500)

  const patch = useCallback((fn: (w: ActiveWorkout) => ActiveWorkout, activity = true) => {
    const cur = readActiveWorkout()
    if (cur && belongsHere(cur)) writeActiveWorkout(activity ? touchWorkout(fn(cur), Date.now()) : fn(cur))
  }, [belongsHere])

  // Tippen oder Tasten auf dem Bildschirm der Einheit zählt als Aktivität.
  const mineNow = mine != null
  useEffect(() => {
    if (!mineNow) return
    let last = 0
    const touch = () => {
      const n = Date.now()
      if (n - last < 30_000) return
      last = n
      const cur = readActiveWorkout()
      if (cur && belongsHere(cur)) writeActiveWorkout(touchWorkout(cur, n))
    }
    window.addEventListener('pointerdown', touch, true)
    window.addEventListener('keydown', touch, true)
    return () => {
      window.removeEventListener('pointerdown', touch, true)
      window.removeEventListener('keydown', touch, true)
    }
  }, [mineNow, belongsHere])

  return {
    workout: mine,
    conflict: conflict ? active : null,
    elapsedS: mine ? workoutElapsedS(mine, now) : 0,
    now,
    start: (data?: unknown) => {
      if (input.path == null) return
      const current = readActiveWorkout()
      const now = Date.now()
      const payload = current && matchesParent(current) && data != null && typeof data === 'object' ? { ...data, parentWorkout: current } : data
      writeActiveWorkout(startWorkout({ kind: input.kind, title: input.title, path: input.path, now, data: payload, plannedMin: input.plannedMin }))
    },
    /** Zwischenstand ersetzen; `activity: false` für Automatik (Standortpunkt ohne Strecke, Phasenwechsel nach Zeit). */
    setData: (data: unknown, opts?: { activity?: boolean }) => patch((w) => ({ ...w, data }), opts?.activity ?? true),
    updateData: <T,>(update: (data: T | null) => T, opts?: { activity?: boolean }) =>
      patch((w) => ({ ...w, data: update((w.data ?? null) as T | null) }), opts?.activity ?? true),
    /** Den Start vorziehen (Phase überspringen): die Uhr rechnet nur aus Start und Pausen. */
    shiftStart: (ms: number) => patch((w) => ({ ...w, startedAt: w.startedAt - Math.max(0, ms) })),
    /** Uhr zurückdrehen (Rundenuhr «+10 s»): nie vor den Start der Einheit. */
    rewind: (ms: number) => patch((w) => ({ ...w, startedAt: Math.min(w.startedAt + Math.max(0, ms), (w.pausedAt ?? Date.now()) - w.pausedMs) })),
    pause: () => patch((w) => pauseWorkout(w, Date.now())),
    resume: () => patch((w) => resumeWorkout(w, Date.now())),
    /** Gespeichert oder verworfen: der Zwischenstand verschwindet. */
    clear: () => {
      const cur = readActiveWorkout()
      if (!cur || belongsHere(cur)) writeActiveWorkout(null)
    },
    returnToPlan: (result?: WorkoutBlockResult) => {
      const cur = readActiveWorkout()
      if (!cur || cur.path !== input.path) return
      const parent = plannedHandoff(cur)
      if (!parent) return writeActiveWorkout(null)
      const data = parent.data as Record<string, unknown> | null
      writeActiveWorkout(touchWorkout({ ...parent, data: result ? { ...data, fromWorkout: result } : data }, Date.now()))
    },
    /** Eine andere laufende Einheit verwerfen und diese starten. */
    replace: (data?: unknown) => {
      if (input.path == null) return
      writeActiveWorkout(startWorkout({ kind: input.kind, title: input.title, path: input.path, now: Date.now(), data, plannedMin: input.plannedMin }))
    },
  }
}
