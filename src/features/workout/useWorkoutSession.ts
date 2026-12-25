import { useCallback, useEffect, useRef } from 'react'
import { continuedBy, pauseWorkout, resumeWorkout, startWorkout, touchWorkout, validPlannedMin, workoutElapsedS, type ActiveWorkout, type WorkoutKind } from '@/domain/activeWorkout'
import { keepDraftTicks } from '@/features/plan/painTick'
import { readActiveWorkout, useActiveWorkout, writeActiveWorkout } from '@/lib/activeWorkout'
import { useWakeLock } from '@/lib/useWakeLock'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useTicker } from './useTicker'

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
export function useWorkoutSession(input: { kind: WorkoutKind; title: string; path: string | null; data?: unknown; autoStart?: boolean; plannedMin?: number | null; unit?: string; parentPath?: string | null }) {
  const active = useActiveWorkout()
  // `unit`: Kennung der Einheit, wo eine Adresse mehrere trägt (freies Training).
  // Ein Zwischenstand einer anderen Einheit ist dann ein Konflikt, nicht «meiner».
  const { path, unit, parentPath } = input
  // Trainer: derselbe Plan bei zwei Athleten hat dieselbe Adresse — die Einheit gehört nur einem.
  // Gibt es die Person nicht mehr, führt sie niemand anderes weiter: sie wird gesichert (`useForgottenWorkout`).
  const { activeAthleteId: athleteId, athletes } = useAppData()
  const sameAthlete = useCallback((w: ActiveWorkout) => continuedBy(w, athleteId, athletes), [athleteId, athletes])
  const athleteCreatedAt = athletes.find((a) => a.id === athleteId)?.createdAt
  const owns = useCallback((w: ActiveWorkout) => {
    if (path == null || w.path !== path || !sameAthlete(w)) return false
    const other = (w.data as { session?: { id?: unknown } } | null)?.session?.id
    return unit == null || other == null || other === unit
  }, [path, unit, sameAthlete])
  const mine = active && owns(active) ? active : null
  // Lauf oder Uhr aus der laufenden Plan-Einheit (`parentPath`): kein Konflikt, sie ruht darunter.
  const isParent = (w: ActiveWorkout) => parentPath != null && w.kind === 'plan' && w.path === parentPath && sameAthlete(w)
  const conflict = active != null && mine == null && !isParent(active)
  // Die eigene Einheit ruht unter Lauf oder Uhr.
  const parked = mine == null && active?.parent && owns(active.parent) ? active.parent : null
  const begin = (data: unknown): ActiveWorkout | null => {
    if (input.path == null) return null
    const fresh = startWorkout({ kind: input.kind, title: input.title, path: input.path, now: Date.now(), data, plannedMin: input.plannedMin, athleteId, athleteCreatedAt })
    const cur = readActiveWorkout()
    // Eine schon ruhende Einheit bleibt ruhen, auch wenn die darüber ersetzt wird: sonst gingen ihre Sätze verloren.
    const parent = cur && (isParent(cur) ? cur : (cur.parent ?? null))
    return parent ? { ...fresh, parent: { ...parent, parent: undefined } } : fresh
  }
  /** Den Zwischenstand ersetzen; angekreuzte Beschwerden gehen dabei nicht mit. */
  const put = (next: ActiveWorkout) => {
    keepDraftTicks(readActiveWorkout(), next, athletes, athleteId)
    writeActiveWorkout(next)
  }
  const started = useRef(false)

  useEffect(() => {
    // Einmal je Öffnen entscheiden: läuft schon etwas, wird fortgesetzt; sonst
    // starten. Danach nie wieder von selbst — sonst begänne nach «Speichern»
    // (Zwischenstand gelöscht) sofort eine neue Einheit.
    if (started.current || input.path == null || input.autoStart === false) return
    started.current = true
    if (readActiveWorkout()) return
    writeActiveWorkout(startWorkout({ kind: input.kind, title: input.title, path: input.path, now: Date.now(), data: input.data, plannedMin: input.plannedMin, athleteId, athleteCreatedAt }))
  }, [input.kind, input.title, input.path, input.data, input.autoStart, input.plannedMin, athleteId, athleteCreatedAt])

  // Geplante Dauer nachtragen (Zwischenstand von vorher oder Plan erst später geladen) — keine Aktivität.
  const plannedMin = validPlannedMin(input.plannedMin) ? input.plannedMin : undefined
  useEffect(() => {
    if (plannedMin == null || input.path == null) return
    const cur = readActiveWorkout()
    if (cur && cur.path === input.path && sameAthlete(cur) && cur.plannedMin !== plannedMin) writeActiveWorkout({ ...cur, plannedMin })
  }, [plannedMin, input.path, sameAthlete])

  const running = mine != null && mine.pausedAt == null
  useWakeLock(running)
  const now = useTicker(mine != null, 500)

  const patch = useCallback((fn: (w: ActiveWorkout) => ActiveWorkout, activity = true) => {
    const cur = readActiveWorkout()
    if (cur && owns(cur)) writeActiveWorkout(activity ? touchWorkout(fn(cur), Date.now()) : fn(cur))
  }, [owns])

  /** Felder in den Zwischenstand legen, ohne die übrigen zu ersetzen — auch in eine ruhende Einheit. */
  const mergeData = useCallback((part: object, activity = true) => {
    const cur = readActiveWorkout()
    if (!cur) return
    const merge = (w: ActiveWorkout): ActiveWorkout => ({ ...w, data: { ...(w.data as object | null), ...part } })
    if (owns(cur)) writeActiveWorkout(activity ? touchWorkout(merge(cur), Date.now()) : merge(cur))
    else if (cur.parent && owns(cur.parent)) writeActiveWorkout({ ...cur, parent: merge(cur.parent) })
  }, [owns])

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
      if (cur && owns(cur)) writeActiveWorkout(touchWorkout(cur, n))
    }
    window.addEventListener('pointerdown', touch, true)
    window.addEventListener('keydown', touch, true)
    return () => {
      window.removeEventListener('pointerdown', touch, true)
      window.removeEventListener('keydown', touch, true)
    }
  }, [mineNow, owns])

  return {
    workout: mine,
    conflict: conflict ? active : null,
    parked,
    mergeData,
    elapsedS: mine ? workoutElapsedS(mine, now) : 0,
    now,
    start: (data?: unknown) => {
      const next = begin(data ?? undefined)
      if (next) put(next)
    },
    /**
     * Die eigene laufende Einheit auf eine andere umhängen (Wechsel im Player,
     * solange nichts abgehakt ist): die Startzeit bleibt, der Zwischenstand
     * gehört danach der neuen.
     */
    retarget: (next: { path: string; title: string; plannedMin: number | null; data: unknown }) => {
      const cur = readActiveWorkout()
      if (!cur || !owns(cur)) return
      const { plannedMin: _old, ...rest } = cur
      writeActiveWorkout(touchWorkout({ ...rest, path: next.path, title: next.title.slice(0, 80), restEnd: null, data: next.data, ...(validPlannedMin(next.plannedMin) ? { plannedMin: next.plannedMin } : {}) }, Date.now()))
    },
    /** Zwischenstand ersetzen; `activity: false` für Automatik (Standortpunkt ohne Strecke, Phasenwechsel nach Zeit). */
    setData: (data: unknown, opts?: { activity?: boolean }) => patch((w) => ({ ...w, data }), opts?.activity ?? true),
    /** Den Start vorziehen (Phase überspringen): die Uhr rechnet nur aus Start und Pausen. */
    shiftStart: (ms: number) => patch((w) => ({ ...w, startedAt: w.startedAt - Math.max(0, ms) })),
    /** Uhr zurückdrehen (Rundenuhr «+10 s»): nie vor den Start der Einheit. */
    rewind: (ms: number) => patch((w) => ({ ...w, startedAt: Math.min(w.startedAt + Math.max(0, ms), (w.pausedAt ?? Date.now()) - w.pausedMs) })),
    pause: () => patch((w) => pauseWorkout(w, Date.now())),
    resume: () => patch((w) => resumeWorkout(w, Date.now())),
    /** Gespeichert oder verworfen: der Zwischenstand verschwindet; eine ruhende Plan-Einheit kommt zurück. */
    clear: () => {
      const cur = readActiveWorkout()
      if (!cur || input.path == null || owns(cur)) writeActiveWorkout(cur?.parent ? touchWorkout(cur.parent, Date.now()) : null)
      else if (cur.parent && owns(cur.parent)) writeActiveWorkout({ ...cur, parent: undefined })
    },
    /** Eine andere laufende Einheit verwerfen und diese starten. */
    replace: (data?: unknown) => {
      // Ruht die eigene Einheit unter Lauf oder Uhr, kommt sie mit ihrem Stand zurück statt leer neu.
      const next = parked ? touchWorkout(parked, Date.now()) : begin(data)
      if (next) put(next)
    },
  }
}
