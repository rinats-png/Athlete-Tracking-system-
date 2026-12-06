import { useAppData } from '@/lib/store/AppDataProvider'
import { updateTrainingGear } from '@/domain/trainingContext'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Camera, Check, Copy, Maximize2, Minus, Plus, Repeat2, Timer, Trash2, X } from 'lucide-react'
import { parseAmount, setFieldsFor, substituteOptions, type SetField } from '@/domain/library'
import { readGear, writeGear } from '@/features/plan/gear'
import { carryForward, lastSetsAnywhere, type SetLogEntry } from '@/domain/setLog'
import type { LibraryExercise } from '@/domain/libraryTypes'
import type { StoredPlannedSession, StoredTrainingBlock, StoredWorkout } from '@/lib/store/localStore'
import { ComplexityDot } from '@/features/library/bits'
import { blockText } from '@/features/plan/planText'
import { cn } from '@/lib/utils'
import { exerciseStageImage } from '@/data/visuals'
import { REGISTRY_TO_LEGACY } from '@/data/library/legacyExerciseMap'
import { cameraRuleFor } from '@/domain/repCounter'
import { RestRing } from '@/features/workout/RestRing'
import { SetStage } from '@/features/workout/SetStage'
import { announce, cueCount, cueDone } from '@/lib/workoutCues'
import { BAR_WEIGHTS_KG, plateLine, plateLoad } from '@/domain/plates'
import { PROGRESSION_RULES } from '@/data/progressionRules'
import { progressionVisible, recentLastSets, suggestsIncrease, targetRepsOf } from '@/domain/progression'
import { planMode } from '@/domain/planMode'
import { nextPart, restAfter, supersetGroups } from '@/domain/superset'
import { formatNumber } from '@/lib/format'
import { useLocale } from '@/features/shared/useLocale'
import { formatClock } from '@/domain/workoutClock'

// Die Kameraerkennung (MediaPipe) wird erst geladen, wenn jemand sie öffnet.
const CameraCounter = lazy(() => import('@/features/workout/CameraCounter'))

/**
 * Satz-Log und Ersatz im Session Player.
 *
 * Je Übung der Einheit eine Zeile pro Satz; welche Felder sie hat, sagt der
 * Parametervertrag der Übung (höchstens drei). Ein Satz zählt, wenn er
 * abgehakt ist — vorbefüllte Zahlen allein sind kein Training. Nach dem Haken
 * läuft die Pause aus dem Plan.
 *
 * Ersatz: erst die Ersatzübungen des Plans, dann gleiches Bewegungsmuster
 * (`substituteOptions`). Dosis und Regel der Position bleiben. Standard ist
 * «nur heute»; wer will, übernimmt den Tausch für die folgenden Einheiten.
 *
 * FOKUS (Mockup «Satz für Satz, mit einer Hand»): oben steht immer der nächste
 * offene Satz mit grossen ±-Feldern und einem Knopf «Satz fertig»; die Liste
 * darunter bleibt zum Nachtragen und Korrigieren. Die Pause läuft als Ring
 * über den ganzen Bildschirm, mit ±15 s und Ton bei 3-2-1 und am Ende.
 * Übungen mit zählbarem Bewegungsmuster bieten «Kamera zählt» an.
 *
 * WERKZEUGE JE SATZ (Vorbild openGym, eigene Umsetzung): Die Satznummer
 * öffnet ein kleines Menü — Satzart (Arbeitssatz, Aufwärmen, Drop), Satz
 * kopieren, Satz löschen mit «Rückgängig». Aufwärmsätze zählen im
 * Trainingslog nicht ins Volumen und nicht in den e1RM (`domain/training.ts`).
 * Bei Langhantelübungen zeigt der Fokus die Scheiben je Seite
 * (`domain/plates.ts`); die Stange (20, 15, 10 kg) merkt sich das Gerät.
 *
 * PROGRESSION (nur Vorschau, solange ungeprüft): Spricht die 2-für-2-Regel
 * (`data/progressionRules.ts`) für eine höhere Last, steht das als Hinweis
 * mit Bedingung und Quelle im Fokus — ohne Betrag, ohne die Zahl zu ändern.
 *
 * SUPERSÄTZE (`domain/superset.ts`): Übungen mit demselben Buchstaben wechseln
 * sich im Fokus Satz um Satz ab; die Pause startet erst, wenn die Runde voll ist.
 *
 * Fortsetzen: der Zustand (Zeilen, Tausch, Pausenende) geht über `onChange`
 * an den Player, der ihn als laufende Einheit sichert, und kommt über
 * `initial` zurück.
 *
 * TRAINING STARTEN (docs/training-starten.md): `startStage` öffnet gleich das
 * Vollbild (A4); `overrides` übernimmt die Werte des Einstellungsblatts nur
 * für diese Einheit (A3). Vorbelegt wird vom letzten Satz dieser Übung — in
 * dieser Einheit (`carryForward`), sonst vom letzten Mal aus Plan UND
 * Trainingslog (`lastSetsAnywhere`), sonst aus dem Plan (A7). Bild nur der
 * aktuellen Übung, sonst ein neutrales Sportbild (`exerciseStageImage`).
 */

type Part = StoredPlannedSession['blocks'][number]
export interface Swap {
  part: number
  from: string
  fromName: string
  to: string
  toName: string
  keep: boolean
}
export interface Row {
  done: boolean
  values: Partial<Record<SetField, number | null>>
  /** Satzart; fehlt = Arbeitssatz. */
  kind?: 'warmup' | 'drop'
  /** Von Hand geändert: dann übernimmt die Zeile nichts vom vorigen Satz. */
  edited?: boolean
}

/** Werte des Einstellungsblatts je Position (nur für diese Einheit). */
export type SetOverrides = Record<number, { weightKg?: number | null; reps?: number | null; sets?: number }>

/** Stange für die Scheibenrechnung: eine Gerätevorliebe, kein Datum über den Athleten. */
const BAR_KEY = 'kydon.barKg'
const readBar = (): number => {
  try {
    const v = Number(localStorage.getItem(BAR_KEY))
    return (BAR_WEIGHTS_KG as readonly number[]).includes(v) ? v : 20
  } catch {
    return 20
  }
}

export interface SetLoggerState {
  rows: Record<number, Row[]>
  swaps: Swap[]
  restEnd: number | null
  restTotal: number
  restPausedAt?: number | null
  restMinimized?: boolean
  /** Vollbild (Ansatz A) statt Karte (Ansatz C); übersteht Neuladen. */
  stage?: boolean
}

/** Die zwei Felder, die der Fokus gross zeigt (das dritte bleibt in der Liste). */
const focusFields = (fields: SetField[]): SetField[] => {
  const order: SetField[] = ['weightKg', 'reps', 'durationS', 'distanceM', 'rir', 'rpe']
  return order.filter((f) => fields.includes(f)).slice(0, 2)
}

const LEGACY_FIELDS: SetField[] = ['weightKg', 'reps', 'rir']
/** Pause, wenn der Plan keine nennt (freies Training): änderbar mit ±15 s. */
const DEFAULT_REST_S = 90

const loggable = (p: Part) => p.type === 'library_exercise' || p.type === 'strength' || p.type === 'exercise'
const plannedSets = (p: Part) => (p.type === 'library_exercise' || p.type === 'strength' || p.type === 'exercise' ? (p.sets ?? 1) : 1)
const plannedReps = (p: Part): string | null => (p.type === 'library_exercise' ? p.reps : p.type === 'strength' || p.type === 'exercise' ? (p.reps != null ? String(p.reps) : null) : null)
const restOf = (p: Part) => (p.type === 'library_exercise' ? p.restS : null)
const plannedAmount = (p: Part) => parseAmount(plannedReps(p)?.replace(/(\d\s*)(?:sek|sec)\b/i, '$1s'))

function seed(p: Part, fields: SetField[], last: SetLogEntry[] | undefined, override?: SetOverrides[number]): Row[] {
  const amount = plannedAmount(p)
  const rows = Array.from({ length: Math.min(20, override?.sets ?? plannedSets(p)) }, (_, i) => {
    const prev = last?.find((s) => s.set === i + 1) ?? last?.[last.length - 1]
    const values: Row['values'] = {}
    for (const f of fields) {
      if (f === 'reps') values.reps = amount?.kind === 'reps' ? amount.min : null
      else if (f === 'durationS') values.durationS = amount?.kind === 'seconds' ? amount.min : null
      else if (f === 'distanceM') values.distanceM = amount?.kind === 'distance_m' ? amount.min : null
      else if (f === 'weightKg') values.weightKg = prev?.weightKg ?? null
      else if (f === 'rpe') values.rpe = p.type === 'library_exercise' ? p.rpe : null
      else values[f] = null
    }
    return { done: false, values }
  })
  return override ? applyOverride(rows, override) : rows
}

/** Werte des Blatts auf offene, nicht von Hand geänderte Zeilen legen; Satzzahl angleichen. */
function applyOverride(rows: Row[], o: SetOverrides[number]): Row[] {
  let list = rows.map((r) => {
    if (r.done || r.edited) return r
    const values = { ...r.values }
    if (o.weightKg !== undefined && 'weightKg' in values) values.weightKg = o.weightKg
    if (o.reps !== undefined && 'reps' in values && o.reps != null) values.reps = o.reps
    return { ...r, values }
  })
  if (o.sets != null) {
    const want = Math.min(20, Math.max(1, o.sets))
    while (list.length < want) list = [...list, { done: false, values: { ...(list[list.length - 1]?.values ?? {}) } }]
    // Kürzen nur um offene Zeilen am Ende — erledigte Sätze bleiben.
    while (list.length > want && !list[list.length - 1].done) list = list.slice(0, -1)
  }
  return list
}

/** Schritt der ±-Knöpfe im Fokus. */
const STEP: Record<SetField, number> = { weightKg: 2.5, reps: 1, rir: 1, rpe: 0.5, durationS: 5, distanceM: 10 }

const LIMITS: Record<SetField, { min: number; max: number; step: number }> = {
  weightKg: { min: 0, max: 1000, step: 0.5 },
  reps: { min: 0, max: 300, step: 1 },
  rir: { min: 0, max: 10, step: 1 },
  rpe: { min: 1, max: 10, step: 0.5 },
  durationS: { min: 0, max: 36000, step: 1 },
  distanceM: { min: 0, max: 100000, step: 1 },
}

export function SetLogger({ session, exercises, planSubs, blocks, workouts = [], onChange, canKeep = true, initial = null, autoCamera = false, elapsedS = null, startStage = false, overrides = null, stageRequest = 0 }: {
  session: StoredPlannedSession
  /** Trainingslog, für «letztes Mal» auch aus freiem Training. */
  workouts?: StoredWorkout[]
  /** Gleich im Vollbild beginnen (Training starten, A4); ein gesicherter Stand geht vor. */
  startStage?: boolean
  /** Werte des Einstellungsblatts (A3). */
  overrides?: SetOverrides | null
  /** Jede neue Zahl öffnet das Vollbild (Start aus dem Blatt oder «Training starten» im Player). */
  stageRequest?: number
  /** Übungsdatenbank; `null`, solange sie lädt (dann gelten Standardfelder, Ersatz wartet). */
  exercises: LibraryExercise[] | null
  planSubs: Record<string, string[]>
  blocks: StoredTrainingBlock[]
  onChange: (state: { sets: SetLogEntry[]; swaps: Swap[]; logger: SetLoggerState }) => void
  /** «Auch künftig tauschen» anbieten — nicht bei freiem Training, dort gibt es keinen Plan. */
  canKeep?: boolean
  /** Gesicherter Zwischenstand einer laufenden Einheit (Fortsetzen nach Neuladen). */
  initial?: SetLoggerState | null
  /** Kamera gleich öffnen (Schnellstart «Kamera»). */
  autoCamera?: boolean
  /** Laufzeit der Einheit (oben in Vollbild und Pause). */
  elapsedS?: number | null
}) {
  const { t } = useTranslation()
  const [swaps, setSwaps] = useState<Swap[]>(initial?.swaps ?? [])
  const [rows, setRows] = useState<Record<number, Row[]>>(initial?.rows ?? {})
  const [picking, setPicking] = useState<number | null>(null)
  const { trainingContext, saveTrainingContext } = useAppData()
  const [deviceGear, setDeviceGear] = useState(readGear)
  const gear = trainingContext?.trainingGear ?? deviceGear
  const filterGear = trainingContext?.trainingGear != null && gear.length === 0 ? ['eq_bodyweight'] : gear
  const setGear = (next: string[]) => {
    if (trainingContext) {
      saveTrainingContext(trainingContext.testGear == null ? { trainingGear: next } : updateTrainingGear(next, trainingContext.testGear))
      return
    }
    setDeviceGear(next)
    writeGear(next)
  }
  const [restEnd, setRestEnd] = useState<number | null>(initial?.restEnd != null && initial.restEnd > (initial.restPausedAt ?? Date.now()) ? initial.restEnd : null)
  const [restTotal, setRestTotal] = useState(initial?.restTotal ?? 0)
  const [restPausedAt, setRestPausedAt] = useState<number | null>(initial?.restPausedAt ?? null)
  const [restMinimized, setRestMinimized] = useState(initial?.restMinimized ?? false)
  const [confirmed, setConfirmed] = useState<{ part: number; before: Row[]; after: Row[] } | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [camera, setCamera] = useState(autoCamera)
  const [stage, setStage] = useState(initial?.stage ?? startStage)
  const swipeX = useRef<number | null>(null)
  const [menu, setMenu] = useState<{ i: number; n: number } | null>(null)
  const [undo, setUndo] = useState<{ i: number; n: number; row: Row } | null>(null)
  const [barKg, setBarKg] = useState(readBar)
  const locale = useLocale()
  const restored = useRef(initial != null && Object.keys(initial.rows).length > 0)

  const byId = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises])
  const groups = useMemo(() => supersetGroups(session.blocks), [session.blocks])
  /** Offene und erledigte Sätze je Position, für Abwechseln und Pause im Supersatz. */
  const counts = (r: Record<number, Row[]>) => {
    const open: Record<number, number> = {}
    const done: Record<number, number> = {}
    for (const [k, list] of Object.entries(r)) {
      open[Number(k)] = list.filter((x) => !x.done).length
      done[Number(k)] = list.filter((x) => x.done).length
    }
    return { open, done }
  }
  const parts = session.blocks.map((p, i) => ({ p, i })).filter(({ p }) => loggable(p))

  const current = (i: number, p: Part): { id: string | null; name: string } => {
    const sw = swaps.find((s) => s.part === i)
    if (sw) return { id: sw.to, name: sw.toName }
    if (p.type === 'library_exercise') return { id: p.exerciseId, name: p.name }
    if (p.type === 'exercise') return { id: null, name: p.name }
    return { id: null, name: blockText(p, t) }
  }
  /** Letztes Mal dieser Übung (Plan und Trainingslog). */
  const lastOf = (id: string | null, name: string) => (id ? lastSetsAnywhere(id, name, blocks, workouts, (x) => REGISTRY_TO_LEGACY[x]) : null)
  const fieldsOf = (i: number, p: Part): SetField[] => {
    const id = current(i, p).id
    const e = id ? byId.get(id) : undefined
    const fields: SetField[] = e ? setFieldsFor(e.parameters) : p.type === 'library_exercise' ? ['weightKg', 'reps', 'rpe'] : LEGACY_FIELDS
    const amount = plannedAmount(p)
    if (!amount || amount.kind === 'reps') return fields
    const doseField: SetField = amount.kind === 'seconds' ? 'durationS' : 'distanceM'
    return [doseField, ...fields.filter((f) => f !== 'durationS' && f !== 'distanceM' && f !== 'reps')].slice(0, 3)
  }

  // Neue Einheit oder getauschte Übung: Zeilen neu anlegen (mit dem, was beim letzten Mal war).
  // Dieselbe Übung behält ihre Zeilen — auch wenn die Übungsdatenbank erst
  // später lädt und sich damit die Felder ändern. Sonst gingen erledigte
  // Sätze verloren (und ein gesicherter Stand beim Fortsetzen).
  const seededFor = useRef<{ session: string; ids: Record<number, string | null> } | null>(restored.current ? { session: session.id, ids: Object.fromEntries(parts.map(({ p, i }) => [i, current(i, p).id])) } : null)
  const key = parts.map(({ p, i }) => `${i}:${current(i, p).id}:${fieldsOf(i, p).join(',')}`).join('|')
  useEffect(() => {
    const before = seededFor.current?.session === session.id ? seededFor.current.ids : null
    const ids = Object.fromEntries(parts.map(({ p, i }) => [i, current(i, p).id]))
    setRows((old) => {
      const next: Record<number, Row[]> = {}
      for (const { p, i } of parts) {
        const id = ids[i]
        const name = current(i, p).name
        const fresh = seed(p, fieldsOf(i, p), lastOf(id, name)?.sets, overrides?.[i])
        next[i] = before && before[i] === id && old[i] ? old[i].map((row, n) => row.done ? row : { ...row, values: { ...fresh[n]?.values, ...row.values } }) : fresh
      }
      return next
    })
    seededFor.current = { session: session.id, ids }
    restored.current = false
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id, key])

  useEffect(() => {
    if (parts.some(({ i }) => rows[i] == null)) return
    const sets: SetLogEntry[] = []
    for (const { p, i } of parts) {
      const c = current(i, p)
      ;(rows[i] ?? []).forEach((r, n) => {
        if (!r.done) return
        sets.push({ part: i, exerciseId: c.id, name: c.name.slice(0, 120) || '—', set: n + 1, reps: r.values.reps ?? null, weightKg: r.values.weightKg ?? null, rir: r.values.rir ?? null, rpe: r.values.rpe ?? null, durationS: r.values.durationS ?? null, distanceM: r.values.distanceM ?? null, ...(r.kind ? { kind: r.kind } : {}) })
      })
    }
    onChange({ sets, swaps, logger: { rows, swaps, restEnd, restTotal, restPausedAt, restMinimized, stage } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, swaps, restEnd, restTotal, restPausedAt, restMinimized, stage])

  // Werte des Einstellungsblatts, die erst nach dem Anlegen der Zeilen kommen (Blatt über der Karte).
  useEffect(() => {
    if (stageRequest > 0) setStage(true)
  }, [stageRequest])

  const appliedOverrides = useRef<SetOverrides | null>(overrides)
  useEffect(() => {
    if (!overrides || appliedOverrides.current === overrides) return
    appliedOverrides.current = overrides
    setRows((r) => {
      const next = { ...r }
      for (const [k, o] of Object.entries(overrides)) if (next[Number(k)]) next[Number(k)] = applyOverride(next[Number(k)], o)
      return next
    })
  }, [overrides])

  const beeped = useRef<number | null>(null)
  const clearRest = () => {
    setRestEnd(null)
    setRestPausedAt(null)
    setRestMinimized(false)
  }
  useEffect(() => {
    if (restEnd == null || restPausedAt != null) return
    const id = setInterval(() => {
      const n = Date.now()
      setNow(n)
      const left = Math.ceil((restEnd - n) / 1000)
      // 3-2-1 als kurzer Ton, am Ende ein deutliches Signal (auch ohne Vibration auf iOS).
      if (!document.hidden && left >= 1 && left <= 3 && beeped.current !== left) {
        beeped.current = left
        cueCount()
      }
      if (n >= restEnd) {
        beeped.current = null
        clearRest()
        if (!document.hidden) {
          cueDone()
          announce({ phrase: 'restOver' }, t('workout.say.restOver'), locale)
        }
      }
    }, 200)
    return () => clearInterval(id)
  }, [restEnd, restPausedAt, t, locale])

  // «Rückgängig» steht sechs Sekunden, dann ist der Satz endgültig weg.
  useEffect(() => {
    if (!undo) return
    const id = setTimeout(() => setUndo(null), 6000)
    return () => clearTimeout(id)
  }, [undo])

  if (parts.length === 0) return null

  const setValue = (i: number, n: number, f: SetField, v: string) =>
    setRows((r) => ({ ...r, [i]: r[i].map((row, k) => (k === n ? { ...row, edited: true, values: { ...row.values, [f]: v === '' ? null : Math.min(LIMITS[f].max, Math.max(LIMITS[f].min, Number(v))) } } : row)) }))
  /**
   * Haken setzen oder lösen. Die Pause startet nur aus dem Fokus («Satz
   * fertig»): die Liste ist zum Nachtragen da, und wer nachträgt, will keinen
   * Ring vor den übrigen Zeilen.
   */
  const tick = (i: number, n: number, p: Part, startRest = false) => {
    const before = rows[i]
    const was = before?.[n]?.done
    if (was == null || (startRest && restEnd != null)) return
    const checked = before.map((row, k) => (k === n ? { ...row, done: !row.done } : row))
    const after = was ? checked : carryForward(checked, n)
    const next = { ...rows, [i]: after }
    // Erledigt: die offenen Folgesätze übernehmen Gewicht und Wdh dieses Satzes (A7).
    setRows(next)
    setConfirmed(startRest && !was ? { part: i, before, after } : null)
    const rest = restOf(p) ?? DEFAULT_REST_S
    // Im Supersatz geht es ohne Pause zur nächsten Übung der Runde.
    const roundDone = (() => {
      const c = counts(next)
      return restAfter(i, groups, c.open, c.done)
    })()
    if (startRest && !was && rest && roundDone) {
      const currentTime = Date.now()
      beeped.current = null
      setNow(currentTime)
      setRestTotal(rest)
      setRestPausedAt(null)
      setRestMinimized(false)
      setRestEnd(currentTime + rest * 1000)
    }
  }
  const addSet = (i: number) => setRows((r) => {
    const list = r[i] ?? []
    if (list.length >= 20) return r
    const last = list[list.length - 1]
    return { ...r, [i]: [...list, { done: false, values: { ...(last?.values ?? {}) } }] }
  })
  const setKind = (i: number, n: number, kind: Row['kind']) =>
    setRows((r) => ({ ...r, [i]: r[i].map((row, k) => (k === n ? { ...row, kind } : row)) }))
  /** Satz kopieren: dieselben Zahlen, offen, direkt darunter. */
  const copySet = (i: number, n: number) =>
    setRows((r) => {
      const list = r[i] ?? []
      if (list.length >= 20) return r
      return { ...r, [i]: [...list.slice(0, n + 1), { done: false, values: { ...list[n].values }, kind: list[n].kind }, ...list.slice(n + 1)] }
    })
  const deleteSet = (i: number, n: number) => {
    const row = rows[i]?.[n]
    if (!row) return
    setRows((r) => ({ ...r, [i]: r[i].filter((_, k) => k !== n) }))
    setUndo({ i, n, row })
    setMenu(null)
  }
  const restoreSet = () => {
    if (!undo) return
    setRows((r) => {
      const list = r[undo.i] ?? []
      return { ...r, [undo.i]: [...list.slice(0, undo.n), undo.row, ...list.slice(undo.n)] }
    })
    setUndo(null)
  }
  const cycleBar = () => {
    const next = BAR_WEIGHTS_KG[(BAR_WEIGHTS_KG.indexOf(barKg as (typeof BAR_WEIGHTS_KG)[number]) + 1) % BAR_WEIGHTS_KG.length]
    setBarKg(next)
    try {
      localStorage.setItem(BAR_KEY, String(next))
    } catch {
      /* ohne Speicher gilt die Wahl bis zum Neuladen */
    }
  }
  const pick = (i: number, p: Part, e: LibraryExercise) => {
    if (p.type !== 'library_exercise') return
    setSwaps((s) => [...s.filter((x) => x.part !== i), ...(e.id === p.exerciseId ? [] : [{ part: i, from: p.exerciseId, fromName: p.name, to: e.id, toName: e.name, keep: false }])])
    setPicking(null)
  }
  const restLeft = restEnd != null ? Math.max(0, Math.ceil((restEnd - (restPausedAt ?? now)) / 1000)) : 0
  const undoConfirmed = confirmed && rows[confirmed.part] === confirmed.after ? () => {
    setRows((r) => ({ ...r, [confirmed.part]: confirmed.before }))
    setConfirmed(null)
    clearRest()
  } : undefined
  const toggleRest = () => {
    if (restEnd == null) return
    const currentTime = Date.now()
    setNow(currentTime)
    if (restPausedAt != null) setRestEnd(restEnd + (currentTime - restPausedAt))
    setRestPausedAt(restPausedAt == null ? currentTime : null)
  }
  const adjustRest = (deltaS: number) => {
    if (restEnd == null) return
    const restartAt = restPausedAt ?? Date.now()
    const adjusted = Math.max(restartAt + 1000, restEnd + deltaS * 1000)
    setNow(Date.now())
    setRestTotal(Math.max(1, restTotal + (adjusted - restEnd) / 1000))
    setRestEnd(adjusted)
  }
  const doneCount = Object.values(rows).flat().filter((r) => r.done).length

  // Der nächste offene Satz: erste Übung mit offenem Satz, dort der erste offene.
  const focus = (() => {
    const c = counts(rows)
    const target = nextPart(parts.map(({ i }) => i), groups, c.open, c.done)
    for (const [k, { p, i }] of parts.entries()) {
      if (i !== target) continue
      const list = rows[i] ?? []
      const n = list.findIndex((r) => !r.done)
      if (n < 0) continue
      const c = current(i, p)
      const fields = focusFields(fieldsOf(i, p))
      const ex = c.id ? byId.get(c.id) : undefined
      const last = lastOf(c.id, c.name)
      const lastSet = last?.sets.find((x) => x.set === n + 1) ?? last?.sets.at(-1)
      const reps = plannedReps(p)
      const amount = plannedAmount(p)
      const values = list[n].values
      return {
        p,
        i,
        n,
        of: list.length,
        order: k + 1,
        name: c.name,
        fields,
        // Nur das Bild DIESER Übung, sonst ein neutrales Sportbild (A7).
        image: exerciseStageImage(c.id ?? (p.type === 'strength' || p.type === 'exercise' ? p.exerciseKey : null)),
        target: [reps, p.type === 'library_exercise' && p.rpe != null ? `RPE ${p.rpe}` : null].filter(Boolean).join(' · ') || null,
        targetReps: amount?.kind === 'reps' ? amount.min : null,
        summary: [values.weightKg != null ? `${values.weightKg} kg` : null, values.reps != null ? `× ${values.reps}` : null].filter(Boolean).join(' '),
        last: lastSet ? t('workout.focus.last', { value: [lastSet.weightKg != null ? `${lastSet.weightKg} kg` : '', lastSet.reps != null ? `× ${lastSet.reps}` : '', lastSet.durationS != null ? `${lastSet.durationS} s` : ''].filter(Boolean).join(' ') }) : null,
        countable: fieldsOf(i, p).includes('reps') ? cameraRuleFor(c.id, ex?.patterns) : null,
        barbell: fieldsOf(i, p).includes('weightKg') && (ex?.equipment ?? []).includes('eq_barbell'),
        // Nur für den ersten Satz der Übung: der Hinweis gilt der Einheit, nicht jedem Satz.
        progression: (() => {
          const rule = PROGRESSION_RULES[0]
          const target = targetRepsOf(reps)
          if (n !== 0 || !c.id || !fieldsOf(i, p).includes('weightKg') || !progressionVisible(rule, planMode(import.meta.env?.VITE_TRAINING_PLAN))) return null
          const recent = recentLastSets(c.id, blocks, rule.consecutiveSessions)
          return suggestsIncrease(rule, recent, target) ? { rule, target: target as number, recent } : null
        })(),
        kind: list[n].kind,
        doneInPart: list.filter((r) => r.done).length,
        // Die nächste Übung mit offenen Sätzen (für «Nächste: …» im Vollbild).
        nextName: (() => {
          const after = [...parts.slice(k + 1), ...parts.slice(0, k)].find(({ i: j }) => (rows[j] ?? []).some((r) => !r.done))
          return after ? current(after.i, after.p).name : null
        })(),
        superset: groups.get(i) ?? null,
        swappable: p.type === 'library_exercise' && exercises != null,
      }
    }
    return null
  })()

  return (
    <section className="terra-workout-log mt-4" data-testid="set-logger" aria-label={t('setlog.title')}>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-display text-[16px] font-bold">{t('setlog.title')}</h3>
        <span className="text-[12px] text-ink-secondary" data-testid="setlog-count">{t('setlog.count', { n: doneCount })}</span>
      </div>
      <p className="mb-3 text-[12px] text-ink-secondary">{t('setlog.note')}</p>
      {restEnd != null && restMinimized && (
        <button type="button" className="terra-stage-control mb-3 w-full justify-start" onClick={() => setRestMinimized(false)} data-testid="rest-restore">
          <Timer size={18} className="text-energy" aria-hidden />{t('workout.bar.rest', { time: formatClock(restLeft) })}
          {restPausedAt != null && <span className="text-ink-secondary">· {t('workout.paused')}</span>}
        </button>
      )}
      {focus ? (
        <div
          data-testid="setlog-focus"
          className="mb-4 rounded-2xl border border-line bg-surface p-4"
          // Nach links wischen öffnet das Vollbild (Ansatz C → A).
          onTouchStart={(e) => { swipeX.current = e.touches[0]?.clientX ?? null }}
          onTouchEnd={(e) => {
            const x0 = swipeX.current
            swipeX.current = null
            const x1 = e.changedTouches[0]?.clientX
            if (x0 != null && x1 != null && x0 - x1 > 70) setStage(true)
          }}
        >
          <div className="flex gap-1" aria-hidden>
            {parts.map(({ i }) => {
              const list = rows[i] ?? []
              const all = list.length > 0 && list.every((r) => r.done)
              return <span key={i} className={cn('h-1.5 flex-1 rounded-pill', all ? 'bg-accent' : i === focus.i ? 'bg-accent/50' : 'bg-line')} />
            })}
          </div>
          <div className="mt-3 flex items-center gap-3">
            {focus.image && <img src={focus.image} alt="" decoding="async" className="size-16 shrink-0 rounded-xl object-cover" />}
            <div className="min-w-0">
              <p className="label-tag">
                {t('workout.focus.exercise', { n: focus.order, of: parts.length })}
                {focus.superset && <span className="ml-2 rounded-pill bg-accent-quiet px-2 text-accent-text" data-testid="setlog-focus-superset">{t('setlog.superset', { letter: focus.superset })}</span>}
              </p>
              <p className="font-display text-[30px] leading-none font-bold" data-testid="setlog-focus-name">{focus.name}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
            <span className="label-tag !text-accent-text" data-testid="setlog-focus-set">
              {t('workout.focus.set', { n: focus.n + 1, of: focus.of })}
              {focus.kind && ` · ${t(`setlog.kind.${focus.kind}`)}`}
            </span>
            {focus.target && <span className="label-tag">{t('workout.focus.target', { target: focus.target })}</span>}
          </div>
          <div className={cn('mineral-surface mt-3 grid gap-3 rounded-xl border border-line p-3', focus.fields.length > 1 ? 'grid-cols-2' : 'grid-cols-1')}>
            {focus.fields.map((f) => {
              const v = rows[focus.i]?.[focus.n]?.values[f] ?? null
              const step = STEP[f]
              return (
                <div key={f} className="text-center">
                  <p className="label-tag mb-1.5">{t(`setlog.f.${f}`)}</p>
                  <div className="flex items-center justify-between rounded-xl bg-plane p-1.5">
                    <button type="button" aria-label={t('workout.focus.less', { field: t(`setlog.f.${f}`) })} onClick={() => setValue(focus.i, focus.n, f, String(Math.max(LIMITS[f].min, (v ?? 0) - step)))} data-testid={`setlog-focus-minus-${f}`} className="grid size-11 shrink-0 place-items-center rounded-lg bg-line"><Minus size={18} aria-hidden /></button>
                    <input type="number" inputMode="decimal" min={LIMITS[f].min} max={LIMITS[f].max} step={LIMITS[f].step} value={v ?? ''} onChange={(e) => setValue(focus.i, focus.n, f, e.target.value)} aria-label={`${focus.name} ${t('setlog.set')} ${focus.n + 1} ${t(`setlog.f.${f}`)}`} data-testid={`setlog-focus-${f}`} className="readout w-full min-w-0 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none bg-transparent text-center font-display text-[40px] leading-none font-bold outline-none" />
                    <button type="button" aria-label={t('workout.focus.more', { field: t(`setlog.f.${f}`) })} onClick={() => setValue(focus.i, focus.n, f, String(Math.min(LIMITS[f].max, (v ?? 0) + step)))} data-testid={`setlog-focus-plus-${f}`} className="grid size-11 shrink-0 place-items-center rounded-lg bg-line"><Plus size={18} aria-hidden /></button>
                  </div>
                </div>
              )
            })}
          </div>
          {focus.barbell && (() => {
            const kg = rows[focus.i]?.[focus.n]?.values.weightKg ?? null
            if (kg == null || kg <= 0) return null
            const load = plateLoad(kg, barKg)
            const fmt = (v: number) => formatNumber(v, locale, v % 1 === 0 ? 0 : 2)
            return (
              <p className="mt-2.5 flex flex-wrap items-center gap-x-2 text-[13px]" data-testid="setlog-plates">
                <span className="text-ink-secondary">{load.perSide.length > 0 ? t('setlog.plates.perSide', { plates: plateLine(load, fmt) }) : kg < barKg ? t('setlog.plates.belowBar') : t('setlog.plates.barOnly')}</span>
                {load.remainderKg > 0 && <span className="text-warning">{t('setlog.plates.rest', { rest: fmt(load.remainderKg) })}</span>}
                <button type="button" onClick={cycleBar} data-testid="setlog-bar" className="min-h-11 text-[12px] text-accent-text underline underline-offset-2">
                  {t('setlog.plates.bar', { kg: barKg })}
                </button>
              </p>
            )
          })()}
          {focus.last && <p className="mt-2.5 text-[13px] text-ink-secondary">{focus.last}</p>}
          {focus.progression && (
            <div className="mt-3 rounded-xl border border-accent/50 bg-accent-quiet px-3 py-2 text-[13px]" data-testid="setlog-progression">
              <p className="font-semibold">{t('setlog.progression.title')}</p>
              <p className="mt-0.5 text-ink-secondary">
                {t('setlog.progression.why', { n: focus.progression.rule.consecutiveSessions, over: focus.progression.rule.repsOverTarget, target: focus.progression.target, reps: focus.progression.recent.map((r) => r.reps).join(' · ') })}
              </p>
              <p className="mt-1 text-[11px] text-ink-muted">{t('setlog.progression.source')}</p>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setStage(true)} data-testid="setlog-stage-open" className="inline-flex min-h-11 items-center gap-1.5 rounded-pill border border-line px-4 text-[13px]"><Maximize2 size={15} aria-hidden />{t('stage.fullscreen')}</button>
            {focus.countable && (
              <button type="button" onClick={() => setCamera(true)} data-testid="setlog-camera" className="inline-flex min-h-11 items-center gap-1.5 rounded-pill border border-line px-4 text-[13px]"><Camera size={15} aria-hidden />{t('workout.camera.chip')}</button>
            )}
            {focus.swappable && (
              <button type="button" onClick={() => { setPicking(focus.i); document.querySelector(`[data-testid="setlog-part-${focus.i}"]`)?.scrollIntoView({ block: 'center' }) }} className="inline-flex min-h-11 items-center gap-1.5 rounded-pill border border-line px-4 text-[13px]"><Repeat2 size={15} aria-hidden />{t('setlog.swap')}</button>
            )}
          </div>
        </div>
      ) : doneCount > 0 ? (
        <p className="mb-4 rounded-2xl border border-accent bg-accent-quiet px-4 py-3 text-[14px]" data-testid="setlog-all-done">{t('workout.focus.allDone')}</p>
      ) : null}
      {focus && restEnd == null && (
        <div className="sticky bottom-[calc(var(--bottom-nav-h,0px)+env(safe-area-inset-bottom)+0.75rem)] z-[55] mb-4">
          <button type="button" onClick={(event) => { if (event.detail <= 1) tick(focus.i, focus.n, focus.p, true) }} data-testid="setlog-done-set" className="terra-stage-primary">
            <Check size={22} aria-hidden />{t('workout.focus.done')}
          </button>
        </div>
      )}
      {stage && focus && restEnd == null && (() => {
        const all = fieldsOf(focus.i, focus.p)
        const bigField = all.find((f) => f === 'reps') ?? all.find((f) => f === 'durationS' || f === 'distanceM') ?? all[0]
        const smallField = all.includes('weightKg') && bigField !== 'weightKg' ? 'weightKg' : null
        const values = rows[focus.i]?.[focus.n]?.values ?? {}
        return (
          <SetStage
            name={focus.name}
            order={focus.order}
            ofParts={parts.length}
            setN={focus.n + 1}
            setOf={focus.of}
            doneSets={focus.doneInPart}
            target={focus.target}
            kindLabel={focus.kind ? t(`setlog.kind.${focus.kind}`) : null}
            image={focus.image}
            big={{ field: bigField, value: values[bigField] ?? null }}
            small={smallField ? { field: smallField, value: values[smallField] ?? null } : null}
            step={STEP}
            last={focus.last}
            nextName={focus.nextName}
            elapsedS={elapsedS}
            onValue={(f, v) => setValue(focus.i, focus.n, f, String(v))}
            onDone={() => tick(focus.i, focus.n, focus.p, true)}
            onClose={() => setStage(false)}
          />
        )
      })()}
      {restEnd != null && !restMinimized && <RestRing leftS={restLeft} totalS={restTotal} paused={restPausedAt != null} next={focus ? `${focus.name} · ${t('workout.focus.set', { n: focus.n + 1, of: focus.of })}${focus.summary ? ` · ${focus.summary}` : ''}` : null} nextImage={focus ? focus.image : null} elapsedS={elapsedS} onAdjust={adjustRest} onPause={toggleRest} onSkip={clearRest} onClose={() => setRestMinimized(true)} onUndo={undoConfirmed} />}
      {camera && focus && (
        <Suspense fallback={null}>
          <CameraCounter
            rule={focus.countable as NonNullable<typeof focus.countable>}
            name={focus.name}
            target={focus.targetReps}
            onClose={() => setCamera(false)}
            onSet={(reps) => {
              setValue(focus.i, focus.n, 'reps', String(reps))
              setCamera(false)
              tick(focus.i, focus.n, focus.p, true)
            }}
          />
        </Suspense>
      )}
      <ol className="space-y-3">
        {parts.map(({ p, i }) => {
          const c = current(i, p)
          const sw = swaps.find((s) => s.part === i)
          const fields = fieldsOf(i, p)
          const target = p.type === 'library_exercise' ? byId.get(p.exerciseId) : undefined
          const last = lastOf(c.id, c.name)
          const options = target && exercises ? substituteOptions(target, exercises, planSubs, filterGear) : []
          const unfiltered = target && exercises && filterGear.length > 0 ? substituteOptions(target, exercises, planSubs) : options
          const hidden = unfiltered.filter((o) => !options.some((x) => x.exercise.id === o.exercise.id)).length
          // Zur Auswahl stehen die Geräte, die bei dieser Übung und ihren Ersatzübungen vorkommen, und die schon gewählten.
          const gearChoices = [...new Set([...(target?.equipment ?? []), ...unfiltered.flatMap((o) => o.exercise.equipment), ...gear])].filter((q) => q !== 'eq_bodyweight').sort()
          return (
            <li key={i} className="rounded-md border border-line p-3" data-testid={`setlog-part-${i}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display text-[15px] font-bold" data-testid={`setlog-name-${i}`}>
                    {groups.get(i) && <span className="mr-2 rounded-pill bg-accent-quiet px-2 align-middle text-[11px] text-accent-text" data-testid={`setlog-superset-${i}`}>{t('setlog.superset', { letter: groups.get(i) })}</span>}
                    {c.name}
                  </p>
                  <p className="text-[12px] text-ink-secondary">{p.type === 'library_exercise' ? blockText({ ...p, name: c.name }, t).split(': ').slice(1).join(': ') : p.type === 'exercise' ? blockText(p, t) : ''}</p>
                  {sw && <p className="mt-1 text-[12px] text-accent-text" data-testid={`setlog-swapped-${i}`}>{t('setlog.swappedFrom', { name: sw.fromName })}</p>}
                  {last && <p className="mt-1 text-[12px] text-ink-muted" data-testid={`setlog-last-${i}`}>{t('setlog.last', { day: `${last.day.slice(8, 10)}.${last.day.slice(5, 7)}.`, sets: last.sets.map((s) => [s.weightKg != null ? `${s.weightKg} kg` : '', s.reps != null ? `× ${s.reps}` : '', s.durationS != null ? `${s.durationS} s` : ''].filter(Boolean).join(' ')).join(' · ') })}</p>}
                </div>
                {p.type === 'library_exercise' && (
                  <button type="button" onClick={() => setPicking(picking === i ? null : i)} aria-expanded={picking === i} disabled={!exercises} data-testid={`setlog-swap-${i}`} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-pill border border-line px-3 text-[12px] disabled:opacity-45">
                    <Repeat2 size={14} aria-hidden />{t('setlog.swap')}
                  </button>
                )}
              </div>

              {picking === i && (
                <div className="mt-2 rounded-md bg-surface-raised p-2" data-testid={`setlog-options-${i}`}>
                  <p className="mb-1 px-1 text-[12px] text-ink-secondary">{t('setlog.swapNote')}</p>
                  {gearChoices.length > 0 && (
                    <div className="mb-2 px-1" data-testid={`setlog-gear-${i}`}>
                      <p className="label-tag">{t('setlog.gear')}</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {gearChoices.map((q) => (
                          <button key={q} type="button" aria-pressed={gear.includes(q)} onClick={() => setGear(gear.includes(q) ? gear.filter((x) => x !== q) : [...gear, q])} data-testid={`setlog-gear-${q}`} className={cn('min-h-9 rounded-pill border px-3 text-[12px]', gear.includes(q) ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line text-ink-secondary')}>
                            {t(`lib.eq.${q}`)}
                          </button>
                        ))}
                      </div>
                      <p className="mt-1 text-[11px] text-ink-muted" data-testid={`setlog-gear-note-${i}`}>
                        {filterGear.length === 0 ? t('setlog.gearNone') : hidden > 0 ? t('setlog.gearHidden', { count: hidden }) : t('setlog.gearAll')}
                        {gear.length > 0 && <button type="button" onClick={() => setGear([])} className="ml-2 underline underline-offset-2" data-testid={`setlog-gear-clear-${i}`}>{t('setlog.gearClear')}</button>}
                      </p>
                    </div>
                  )}
                  {options.length === 0 ? <p className="px-1 text-[13px] text-ink-secondary">{t('setlog.noOptions')}</p> : (
                    <ul>
                      {options.map(({ exercise: e, fromPlan }) => (
                        <li key={e.id}>
                          <button type="button" onClick={() => pick(i, p, e)} data-testid={`setlog-option-${e.id}`} className="flex min-h-11 w-full items-center gap-2 rounded px-1 text-left text-[14px] hover:bg-accent-quiet">
                            <ComplexityDot level={e.complexity} />
                            <span className="flex-1">{e.name}</span>
                            {fromPlan && <span className="rounded-pill border border-line px-2 text-[11px] text-ink-secondary">{t('setlog.fromPlan')}</span>}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {sw && <button type="button" onClick={() => target && pick(i, p, target)} className="mt-1 min-h-11 px-1 text-[13px] text-accent-text underline underline-offset-2" data-testid={`setlog-unswap-${i}`}>{t('setlog.unswap')}</button>}
                </div>
              )}
              {sw && canKeep && (
                <label className="mt-2 flex min-h-11 items-center gap-3 text-[13px]">
                  <input type="checkbox" checked={sw.keep} onChange={(e) => setSwaps((s) => s.map((x) => (x.part === i ? { ...x, keep: e.target.checked } : x)))} data-testid={`setlog-keep-${i}`} className="size-5" />
                  {t('setlog.keep')}
                </label>
              )}

              <table className="mt-2 w-full text-[13px]">
                <thead>
                  <tr className="text-left text-[11px] text-ink-secondary">
                    <th className="w-10 font-normal">{t('setlog.set')}</th>
                    {fields.map((f) => <th key={f} className="font-normal">{t(`setlog.f.${f}`)}</th>)}
                    <th className="w-12" />
                  </tr>
                </thead>
                <tbody>
                  {(rows[i] ?? []).flatMap((r, n) => [
                    <tr key={n} className={cn(r.done && 'text-accent-text')}>
                      <td className="py-1 font-semibold">
                        <button
                          type="button"
                          onClick={() => setMenu(menu?.i === i && menu.n === n ? null : { i, n })}
                          aria-expanded={menu?.i === i && menu.n === n}
                          aria-label={t('setlog.menu', { n: n + 1 })}
                          data-testid={`setlog-menu-${i}-${n}`}
                          className={cn('grid min-h-11 min-w-9 place-items-center rounded-md', r.kind && 'text-[12px] text-ink-secondary')}
                        >
                          {r.kind ? t(`setlog.kindShort.${r.kind}`) : n + 1}
                        </button>
                      </td>
                      {fields.map((f) => (
                        <td key={f} className="py-1 pr-1.5">
                          <input type="number" inputMode="decimal" min={LIMITS[f].min} max={LIMITS[f].max} step={LIMITS[f].step} value={r.values[f] ?? ''} onChange={(e) => setValue(i, n, f, e.target.value)} aria-label={`${t('setlog.set')} ${n + 1} ${t(`setlog.f.${f}`)}`} data-testid={`setlog-${i}-${n}-${f}`} className="min-h-11 w-full min-w-0 rounded-md border border-line bg-surface px-2 text-[16px]" />
                        </td>
                      ))}
                      <td className="py-1 text-right">
                        <button type="button" onClick={() => tick(i, n, p)} aria-pressed={r.done} aria-label={t('setlog.tick', { n: n + 1 })} data-testid={`setlog-tick-${i}-${n}`} className={cn('grid min-h-11 min-w-11 place-items-center rounded-full border', r.done ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>
                          {r.done ? <Check size={18} aria-hidden /> : <X size={14} aria-hidden className="opacity-30" />}
                        </button>
                      </td>
                    </tr>,
                    menu?.i === i && menu.n === n ? (
                      <tr key={`${n}-menu`}>
                        <td colSpan={fields.length + 2} className="pb-2">
                          <div className="flex flex-wrap gap-1.5 rounded-md bg-surface-raised p-2" data-testid={`setlog-menu-open-${i}-${n}`}>
                            <div role="group" aria-label={t('setlog.kindLabel')} className="flex flex-wrap gap-1.5">
                              {([undefined, 'warmup', 'drop'] as const).map((k) => (
                                <button key={k ?? 'work'} type="button" aria-pressed={r.kind === k} onClick={() => setKind(i, n, k)} data-testid={`setlog-kind-${i}-${n}-${k ?? 'work'}`} className={cn('min-h-11 rounded-pill border px-3 text-[12px]', r.kind === k ? 'border-accent bg-accent-quiet font-semibold text-accent-text' : 'border-line')}>
                                  {t(`setlog.kind.${k ?? 'work'}`)}
                                </button>
                              ))}
                            </div>
                            <button type="button" onClick={() => { copySet(i, n); setMenu(null) }} disabled={(rows[i] ?? []).length >= 20} data-testid={`setlog-copy-${i}-${n}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-pill border border-line px-3 text-[12px] disabled:opacity-45"><Copy size={13} aria-hidden />{t('setlog.copy')}</button>
                            <button type="button" onClick={() => deleteSet(i, n)} data-testid={`setlog-delete-${i}-${n}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-pill border border-line px-3 text-[12px]"><Trash2 size={13} aria-hidden />{t('setlog.delete')}</button>
                          </div>
                        </td>
                      </tr>
                    ) : null,
                  ])}
                </tbody>
              </table>
              <button type="button" onClick={() => addSet(i)} data-testid={`setlog-add-${i}`} className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-[13px] text-accent-text"><Plus size={14} aria-hidden />{t('setlog.add')}</button>
              {undo?.i === i && (
                <p className="mt-1 flex items-center gap-3 text-[13px]" role="status" data-testid={`setlog-undo-${i}`}>
                  {t('setlog.deleted', { n: undo.n + 1 })}
                  <button type="button" onClick={restoreSet} className="min-h-11 font-semibold text-accent-text underline underline-offset-2">{t('setlog.undo')}</button>
                </p>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
