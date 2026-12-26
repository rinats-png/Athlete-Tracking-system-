import { createPortal, flushSync } from 'react-dom'
import { defaultRestS } from '@/lib/workoutPrefs'
import { lazy, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Umbruch } from '@/components/ui/Umbruch'
import { ActionArea } from '@/components/ui/ActionArea'
import { Button } from '@/components/ui/Button'
import { Notice } from '@/components/ui/Notice'
import { Camera, Check, Copy, Maximize2, Minus, Pencil, Plus, Repeat2, Square, Trash2 } from 'lucide-react'
import { fieldsForDose, plannedDose, setFieldsFor, placeGear, substituteOptions, type SetField } from '@/domain/library'
import { PLACES, readGear, readPlace, switchPlace, writeGear, type Place } from '@/features/plan/gear'
import { brokenSet, invalidSetFields, lastSetsAnywhere, MAX_SETS_PER_EXERCISE, MAX_SETS_PER_SESSION, maxRowsFor, missingCount, previousSet, reopenUncounted, rowsAfterSwap, rowsWithFields, SET_LIMITS, withUnreadable, withValue, type LoggedExercise, type SetLogEntry } from '@/domain/setLog'
import { motionHistory, type MotionSetSummaryV1 } from '@/domain/motionRecord'
import type { LibraryExercise } from '@/domain/libraryTypes'
import type { StoredPlannedSession, StoredTrainingBlock, StoredWorkout } from '@/lib/store/localStore'
import { focusUnreadable } from '@/lib/focusUnreadable'
import { ComplexityDot } from '@/features/library/bits'
import { blockText } from '@/features/plan/planText'
import { cn } from '@/lib/utils'
import { exerciseStageImage } from '@/data/visuals'
import { pictureProps } from '@/data/exerciseImages'
import { catalogKeyOf, exerciseIdOfKey } from '@/domain/catalogKey'
import { cameraRuleFor } from '@/domain/repCounter'
import { RestRing } from '@/features/workout/RestRing'
import { SetStage } from '@/features/workout/SetStage'
import { announce, cueCount, cueDone } from '@/lib/workoutCues'
import { BAR_WEIGHTS_KG, plateLine, plateLoad } from '@/domain/plates'
import { loadHintOf } from '@/features/plan/startFlow'
import { safetyCautions } from '@/domain/exerciseCaution'
import { SafetyNote, SafetyTags } from '@/features/library/SafetyNote'
import { planMode } from '@/domain/planMode'
import { adviceMode } from '@/lib/adviceMode'
import { localDay } from '@/domain/diary'
import { applyFormat, carryFormat, clearFormat, copyRow, formatShortfall, withoutLoadSuggestions } from '@/domain/setFormats'
import { setFormat, type SetFormat } from '@/data/setFormats'
import { RepTotalLine, SetFormatPicker } from '@/features/plan/SetFormatPicker'
import { LoadHintCard } from '@/features/plan/LoadHintCard'
import { nextPart, restAfter, supersetGroups } from '@/domain/superset'
import { formatAmount, formatNumber } from '@/lib/format'
import { useLocale } from '@/features/shared/useLocale'
import { DecimalInput } from '@/components/ui/DecimalInput'
import { LoadablePart } from '@/features/shared/LoadablePart'
import { methodsForExercise } from '@/domain/builtInMethods'
import { BuiltInMethodNotes } from '@/features/shared/BuiltInMethodNotes'

// Die Kameraerkennung (MediaPipe) wird erst geladen, wenn jemand sie öffnet.
const CameraCounter = lazy(() => import('@/features/workout/CameraCounter'))

/** Zwei Berührungen so kurz hintereinander sind ein Doppeltipp (eigene Festlegung der Bedienung). */
const DOUBLE_TAP_MS = 350

/**
 * Ist dieser Klick der zweite eines Doppeltipps auf «Satz fertig»? Die Maus
 * zählt selbst mit (`detail`); bei Berührung (und Taste) zählt der Abstand.
 */
function isSecondTap(e: MouseEvent, confirmedAt: number): boolean {
  if (e.detail > 1) return true
  return (e.nativeEvent as Partial<PointerEvent>).pointerType !== 'mouse' && Date.now() - confirmedAt < DOUBLE_TAP_MS
}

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
 * offene Satz mit grossen ±-Feldern und darunter «Satz bestätigen» im
 * Inhaltsfluss (keine klebende Taste: sie verdeckte Felder); die Liste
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
 * Bei einer Spanne («6–8») gilt zuerst die doppelte Progression, unter 18 nur
 * «Technik vor Last»; `loadHint` wählt genau einen Hinweis.
 *
 * SATZFORMEN (`domain/setFormats.ts`): 10 × 10, Cluster, Reduktion und andere
 * ordnen die offenen Sätze einer Übung; gezählt wird nur das Eingetragene.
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
 *
 * Erledigte Sätze überstehen einen Tausch: sie bleiben bei der Übung, mit der
 * sie gemacht wurden (`Row.was`), und stehen als feste Zeile in der Liste.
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
  /** War abgehakt, bis die Wiederholungszahl gelöscht wurde (`withValue`). */
  lapsed?: boolean
  /** Unlesbares wörtlich, je Feld. */
  text?: Partial<Record<SetField, string>>
  /** Haken versucht, aber die Zählangabe fehlt: der Hinweis steht an der Zeile. */
  short?: boolean
  /** Bewegungsdaten, wenn die Kamera den Satz gezählt hat (R12.9); wird nicht mitkopiert. */
  motion?: MotionSetSummaryV1
  /** Vor einem Tausch erledigt: die Übung, mit der der Satz gemacht wurde. */
  was?: LoggedExercise
  /** Satzform (`domain/setFormats.ts`): Kennung, Zielwiederholungen, eigene Pause, Anteil der Last. */
  fmt?: string
  goal?: number | null
  restS?: number
  share?: number
  /** Satzform nach dem Erledigen gelöst (nur Zwischenstand, nie im Bestand). */
  released?: boolean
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
  /** Vollbild (Ansatz A) statt Karte (Ansatz C); übersteht Neuladen. */
  stage?: boolean
  /** Abgehakte Sätze mit Ungültigem («Kniebeuge 1: 90kg»): stehen in der Notiz, wenn die Einheit ohne diesen Bildschirm gesichert wird. */
  unread?: string[]
  /** Positionen, die der Athlet ausgelassen hat, weil nichts passt (K08). */
  skipped?: number[]
}

/** Die zwei Felder, die der Fokus gross zeigt (das dritte bleibt in der Liste). */
const focusFields = (fields: SetField[]): SetField[] => {
  const order: SetField[] = ['weightKg', 'reps', 'durationS', 'distanceM', 'rir', 'rpe']
  return order.filter((f) => fields.includes(f)).slice(0, 2)
}

const LEGACY_FIELDS: SetField[] = ['weightKg', 'reps', 'rir']

const loggable = (p: Part) => p.type === 'library_exercise' || p.type === 'strength' || p.type === 'exercise'
const plannedSets = (p: Part) => (p.type === 'library_exercise' || p.type === 'strength' || p.type === 'exercise' ? (p.sets ?? 1) : 1)
const plannedReps = (p: Part): string | null => (p.type === 'library_exercise' ? p.reps : p.type === 'strength' || p.type === 'exercise' ? (p.reps != null ? String(p.reps) : null) : null)
const restOf = (p: Part) => (p.type === 'library_exercise' ? p.restS : null)

function seed(p: Part, fields: SetField[], last: SetLogEntry[] | undefined, override?: SetOverrides[number]): Row[] {
  const dose = plannedDose(plannedReps(p))
  const rows = Array.from({ length: Math.min(MAX_SETS_PER_EXERCISE, override?.sets ?? plannedSets(p)) }, (_, i) => {
    const prev = previousSet(last, i)
    const values: Row['values'] = {}
    for (const f of fields) {
      if (f === 'reps') values.reps = dose.reps
      else if (f === 'durationS') values.durationS = dose.durationS
      else if (f === 'distanceM') values.distanceM = dose.distanceM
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
    // Tragen und Schieben: das Blatt führt dieselbe Zahl als Strecke.
    else if (o.reps != null && !('reps' in values) && 'distanceM' in values) values.distanceM = o.reps
    return { ...r, values }
  })
  if (o.sets != null) {
    const want = Math.min(MAX_SETS_PER_EXERCISE, Math.max(1, o.sets))
    while (list.length < want) list = [...list, { done: false, values: { ...(list[list.length - 1]?.values ?? {}) } }]
    // Kürzen nur um offene Zeilen am Ende — erledigte Sätze bleiben.
    while (list.length > want && !list[list.length - 1].done && !list[list.length - 1].lapsed) list = list.slice(0, -1)
  }
  return list
}

/** Klammerzusatz eines Übungsnamens («Back Squat»). */
export const nameZusatz = (name: string): string | null => /\(([^()]+)\)\s*$/.exec(name)?.[1] ?? null

/** Niedriger Ausschnitt (Tastatur offen, quer): die Felder unter den Kopf rollen, damit die Bestätigung darunter mit sichtbar ist. */
function feldInSicht(e: React.FocusEvent<HTMLElement>) {
  if (!(e.target instanceof HTMLInputElement)) return
  const block = e.currentTarget
  const feld = e.target.closest('[data-zahlfeld]')
  setTimeout(() => {
    if ((window.visualViewport?.height ?? window.innerHeight) >= 500 || !block.contains(document.activeElement)) return
    // Stehen die Felder untereinander (grosse Schrift), zählt das Feld mit dem Fokus, nicht der Anfang beider.
    const gestapelt = new Set([...block.children].map((k) => (k as HTMLElement).offsetTop)).size > 1
    ;(gestapelt && feld ? feld : block).scrollIntoView({ block: 'start' })
  }, 300)
}

/** Schritt der ±-Knöpfe im Fokus. */
/** Unlesbarer Text («90kg») steht als NaN im Satz: er ist ungültig, nicht leer. Das Feld behält seinen Text. */
const readable = (v: number | null | undefined): number | null => (v == null || Number.isNaN(v) ? null : v)
const STEP: Record<SetField, number> = { weightKg: 2.5, reps: 1, rir: 1, rpe: 0.5, durationS: 5, distanceM: 10 }

export function SetLogger({ session, exercises, planSubs, blocks, workouts = [], onChange, canKeep = true, initial = null, autoCamera = false, elapsedS = null, kopf, startStage = false, overrides = null, stageRequest = 0, minor = false, warmParts, onFinish }: {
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
  /** Unter 18: statt eines Steigerungshinweises «Technik vor Last»; in der Vorschau geht das Vollbild nicht von selbst auf, dort stünde der Satz nicht. */
  minor?: boolean
  /** Positionen, deren Sätze als Aufwärmsätze beginnen (bewegtes Aufwärmen im freien Training). */
  warmParts?: number[]
  /** «Einheit beenden» unter dem Erfassten (führt zum Abschluss des Bildschirms). */
  onFinish?: () => void
  /** Laufzeit der Einheit (oben in Vollbild und Pause). */
  elapsedS?: number | null
  /** Kopf des Bildschirms mit der Übung im Fokus (freies Training); wird immer genau einmal gezeichnet, auch ohne Satz-Übung. */
  kopf?: (uebung: string | null) => React.ReactNode
}) {
  const { t } = useTranslation()
  const [swaps, setSwaps] = useState<Swap[]>(initial?.swaps ?? [])
  const [rows, setRows] = useState<Record<number, Row[]>>(() => Object.fromEntries(Object.entries(reopenUncounted(initial?.rows ?? {})).map(([i, list]) => [i, withUnreadable(withoutLoadSuggestions(list, adviceMode()))])))
  const [picking, setPicking] = useState<number | null>(null)
  const [gear, setGearState] = useState<string[]>(readGear)
  const setGear = (next: string[]) => {
    setGearState(next)
    writeGear(next)
  }
  const [place, setPlace] = useState<Place>(readPlace)
  const toPlace = (p: Place) => {
    setGearState(switchPlace(p))
    setPlace(p)
  }
  const [skipped, setSkipped] = useState<number[]>(initial?.skipped ?? [])
  const [query, setQuery] = useState('')
  const [restEnd, setRestEnd] = useState<number | null>(initial?.restEnd != null && initial.restEnd > Date.now() ? initial.restEnd : null)
  const [restTotal, setRestTotal] = useState(initial?.restTotal ?? 0)
  // Pause abgelaufen (auch während das Fenster zu war): einmal sichtbar, ohne Ton-Nachholen.
  const [restOver, setRestOver] = useState(() => initial?.restEnd != null && initial.restEnd <= Date.now())
  const confirmedAt = useRef(0)
  const [now, setNow] = useState(() => Date.now())
  const [camera, setCamera] = useState(autoCamera)
  /** Der im Fokus bearbeitete Satz: bleibt dort, bis er abgeschlossen ist, auch wenn der Haken schon wieder steht. */
  const [pin, setPin] = useState<{ i: number; n: number } | null>(null)
  const [stage, setStage] = useState(initial?.stage ?? (startStage && !(minor && planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'preview')))
  const swipeX = useRef<number | null>(null)
  const [menu, setMenu] = useState<{ i: number; n: number } | null>(null)
  const [undo, setUndo] = useState<{ i: number; n: number; row: Row } | null>(null)
  const [barKg, setBarKg] = useState(readBar)
  /** Satzform, die zuletzt nicht ganz gepasst hat (je Übung nur der Hinweis, kein Stand). */
  const [tooLong, setTooLong] = useState<{ i: number; id: SetFormat['id'] } | null>(null)
  const locale = useLocale()
  // Gewichte im Format der Sprache (102,5 statt 102.5); ganze Zahlen ohne Nachkommastellen.
  const kg = (v: number) => formatAmount(v, locale)
  const restored = useRef(initial != null && Object.keys(initial.rows).length > 0)

  const byId = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises])
  const groups = useMemo(() => supersetGroups(session.blocks), [session.blocks])
  /** Offene Sätze und erledigte Arbeitssätze je Position, für Abwechseln und Pause im Supersatz. Aufwärmsätze verschieben die Runden nicht. */
  const counts = (r: Record<number, Row[]>) => {
    const open: Record<number, number> = {}
    const done: Record<number, number> = {}
    const warm: Record<number, boolean> = {}
    for (const [k, list] of Object.entries(r)) {
      open[Number(k)] = list.filter((x) => !x.done).length
      done[Number(k)] = list.filter((x) => x.done && x.kind !== 'warmup').length
      warm[Number(k)] = list.find((x) => !x.done)?.kind === 'warmup'
    }
    return { open, done, warm }
  }
  const parts = session.blocks.map((p, i) => ({ p, i })).filter(({ p }) => loggable(p))

  const current = (i: number, p: Part): { id: string | null; name: string } => {
    const sw = swaps.find((s) => s.part === i)
    if (sw) return { id: sw.to, name: sw.toName }
    if (p.type === 'library_exercise') return { id: p.exerciseId, name: p.name }
    if (p.type === 'exercise') return { id: exerciseIdOfKey(p.exerciseKey), name: p.name }
    return { id: exerciseIdOfKey(p.type === 'strength' ? p.exerciseKey : null), name: blockText(p, t) }
  }
  /** Letztes Mal dieser Übung (Plan und Trainingslog). */
  const lastOf = (id: string | null, name: string) => (id ? lastSetsAnywhere(id, name, blocks, workouts, catalogKeyOf) : null)
  const fieldsOf = (i: number, p: Part): SetField[] => {
    const id = current(i, p).id
    const e = id ? byId.get(id) : undefined
    const fields: SetField[] = e ? setFieldsFor(e.parameters) : p.type === 'library_exercise' ? ['weightKg', 'reps', 'rpe'] : LEGACY_FIELDS
    // Die Vorgabe gilt der geplanten Übung; ein Ersatz behält seine eigenen Felder.
    return swaps.some((s) => s.part === i) ? fields : fieldsForDose(fields, plannedReps(p))
  }

  // Neue Einheit oder getauschte Übung: Zeilen neu anlegen (mit dem, was beim letzten Mal war).
  // Dieselbe Übung behält ihre Zeilen — auch wenn die Übungsdatenbank erst
  // später lädt und sich damit die Felder ändern. Sonst gingen erledigte
  // Sätze verloren (und ein gesicherter Stand beim Fortsetzen).
  const seededFor = useRef<{ session: string; ex: Record<number, LoggedExercise> } | null>(restored.current ? { session: session.id, ex: Object.fromEntries(parts.map(({ p, i }) => [i, current(i, p)])) } : null)
  const key = parts.map(({ p, i }) => `${i}:${current(i, p).id}:${fieldsOf(i, p).join(',')}`).join('|')
  useEffect(() => {
    const before = seededFor.current?.session === session.id ? seededFor.current.ex : null
    const ex = Object.fromEntries(parts.map(({ p, i }) => [i, current(i, p)]))
    setRows((old) => {
      const next: Record<number, Row[]> = {}
      for (const { p, i } of parts) {
        const now = ex[i]
        const seeded = seed(p, fieldsOf(i, p), lastOf(now.id, now.name)?.sets, overrides?.[i])
        const fresh = warmParts?.includes(i) ? seeded.map((r) => ({ ...r, kind: 'warmup' as const })) : seeded
        const was = before?.[i]
        if (!was || !old[i]) next[i] = fresh
        else if (was.id !== now.id) next[i] = rowsAfterSwap(old[i], was, now, fresh)
        // Gleiche Übung: die Zeilen bleiben. Neue Felder gibt es erst, wenn die Datenbank da ist.
        else next[i] = exercises ? rowsWithFields(old[i], fresh) : old[i]
      }
      return next
    })
    seededFor.current = { session: session.id, ex }
    restored.current = false
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id, key])

  useEffect(() => {
    const sets: SetLogEntry[] = []
    for (const { p, i } of parts) {
      const c = current(i, p)
      ;(rows[i] ?? []).forEach((r, n) => {
        if (!r.done) return
        const done = r.was ?? c
        sets.push({ part: i, exerciseId: done.id, name: done.name.slice(0, 120) || '—', set: n + 1, reps: r.values.reps ?? null, weightKg: r.values.weightKg ?? null, rir: r.values.rir ?? null, rpe: r.values.rpe ?? null, durationS: r.values.durationS ?? null, distanceM: r.values.distanceM ?? null, ...(r.kind ? { kind: r.kind } : {}), ...(r.motion ? { motion: r.motion } : {}) })
      })
    }
    const unread = parts.flatMap(({ p, i }) => (rows[i] ?? []).flatMap((r, n) => (brokenSet(r) ? [`${current(i, p).name} ${n + 1}: ${invalidSetFields(r.values).map((f) => r.text?.[f] ?? String(r.values[f])).join(', ')}`] : [])))
    onChange({ sets, swaps, logger: { rows, swaps, restEnd, restTotal, stage, ...(unread.length > 0 ? { unread } : {}), ...(skipped.length > 0 ? { skipped } : {}) } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, swaps, restEnd, restTotal, stage, skipped])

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
  useEffect(() => {
    if (restEnd == null) return
    const id = setInterval(() => {
      const n = Date.now()
      setNow(n)
      const left = Math.ceil((restEnd - n) / 1000)
      // 3-2-1 als kurzer Ton, am Ende ein deutliches Signal (auch ohne Vibration auf iOS).
      if (left >= 1 && left <= 3 && beeped.current !== left) {
        beeped.current = left
        cueCount()
      }
      if (n >= restEnd) {
        beeped.current = null
        setRestEnd(null)
        setRestOver(true)
        cueDone()
        announce({ phrase: 'restOver' }, t('workout.say.restOver'), locale)
      }
    }, 200)
    return () => clearInterval(id)
  }, [restEnd])

  useEffect(() => {
    if (!restOver) return
    // Die acht Sekunden zählen erst, wenn jemand hinsehen kann.
    let id: number | undefined
    const seen = () => {
      clearTimeout(id)
      if (document.visibilityState !== 'hidden') id = window.setTimeout(() => setRestOver(false), 8000)
    }
    seen()
    document.addEventListener('visibilitychange', seen)
    return () => {
      clearTimeout(id)
      document.removeEventListener('visibilitychange', seen)
    }
  }, [restOver])

  // «Rückgängig» steht sechs Sekunden, dann ist der Satz endgültig weg.
  useEffect(() => {
    if (!undo) return
    const id = setTimeout(() => setUndo(null), 6000)
    return () => clearTimeout(id)
  }, [undo])

  if (parts.length === 0) return kopf ? <div className="mt-4">{kopf(null)}</div> : null

  const countFields = (i: number): SetField[] => {
    const part = parts.find((x) => x.i === i)
    return part ? fieldsOf(i, part.p) : []
  }
  /** Hinweis am Satz, dem die Zählangabe fehlt: nach dem Haken, nicht schon vorher. */
  const missingText = (i: number, n: number): string | null => {
    const row = rows[i]?.[n]
    if (!row || row.was || !(row.lapsed || row.short) || invalidSetFields(row.values).length > 0) return null
    const need = missingCount(countFields(i), row.values)
    return need.length > 0 ? t('setlog.missing', { field: need.map((f) => t(`setlog.f.${f}`)).join(' / ') }) : null
  }

  // Eingaben bleiben stehen, wie sie getippt wurden. Ungültiges wird nicht
  // begrenzt: der Satz gilt dann nicht als erledigt, und die Zeile sagt warum.
  const setValue = (i: number, n: number, f: SetField, v: string, inList = false, raw?: string) => {
    setPin(inList ? null : { i, n })
    setRows((r) => ({
      ...r,
      [i]: r[i].map((row, k) => (k === n ? withValue(row, countFields(i), f, v === '' ? null : Number(v), raw) : row)),
    }))
  }
  /** Plus und Minus rechnen nicht mit Ungültigem («90kg», 1500 kg): still gekappt würden aus 1500 abgehakte 1000 kg. */
  const stepFocus = (f: SetField, next: () => string) => {
    if (!focus) return
    if (invalidSetFields(rows[focus.i]?.[focus.n]?.values ?? {}).includes(f)) {
      // Das Vollbild hat kein Textfeld: zurück zur Karte, dort steht der Text.
      // Sofort schliessen: solange die Bühne offen ist, ist die Seite `inert` und nimmt keinen Fokus an.
      flushSync(() => setStage(false))
      document.querySelector<HTMLInputElement>(`[data-testid="setlog-focus-${f}"]`)?.focus()
      return
    }
    setValue(focus.i, focus.n, f, next())
  }
  const invalidText = (values: Row['values']) => invalidSetFields(values).map((f) => t(Number.isNaN(values[f]) ? 'setlog.notNumber' : 'setlog.invalid', { field: t(`setlog.f.${f}`), min: SET_LIMITS[f].min, max: SET_LIMITS[f].max })).join(' ')
  /**
   * Haken setzen oder lösen. Die Pause startet nur aus dem Fokus («Satz
   * fertig»): die Liste ist zum Nachtragen da, und wer nachträgt, will keinen
   * Ring vor den übrigen Zeilen. `counted`: von der Kamera gezählt, steht erst
   * nach dem nächsten Rendern in `rows`.
   */
  const tick = (i: number, n: number, p: Part, startRest = false, counted?: number) => {
    // «Satz fertig» am festgehaltenen, schon wieder abgehakten Satz schliesst ihn ab, statt ihn auszuhaken.
    const was = rows[i]?.[n]?.done && !startRest
    // Unlesbarer Text im Feld (rot markiert) kommt als «leer» an: nicht abhaken, sondern hinspringen.
    const bad = !was && document.querySelector<HTMLInputElement>(`:is([data-testid^="setlog-${i}-${n}-"], [data-testid^="setlog-focus-"])[data-number-state="invalid"]`)
    if (bad) {
      flushSync(() => setStage(false))
      bad.focus()
      return
    }
    // Mit ungültiger Eingabe wird nichts abgehakt; die Meldung steht in der Karte.
    if (!was && invalidSetFields(rows[i]?.[n]?.values ?? {}).length > 0) {
      setStage(false)
      return
    }
    // Ohne Wiederholungen, Zeit oder Strecke käme der Satz nicht ins Trainingslog: er bleibt offen und sagt, was fehlt.
    if (!was && missingCount(fieldsOf(i, p), { ...rows[i]?.[n]?.values, ...(counted != null ? { reps: counted } : {}) }).length > 0) {
      setStage(false)
      setRows((r) => ({ ...r, [i]: r[i].map((row, k) => (k === n ? { ...row, short: true } : row)) }))
      return
    }
    // Mehr erledigte Sätze nimmt das Protokoll nicht an: offen lassen, der Hinweis steht über der Liste.
    if (!was && !rows[i]?.[n]?.done && Object.values(rows).flat().filter((r) => r.done).length >= MAX_SETS_PER_SESSION) {
      setStage(false)
      return
    }
    setPin(null)
    if (startRest) {
      confirmedAt.current = Date.now()
      setRestOver(false)
    }
    const next = { ...rows, [i]: rows[i].map((row, k) => (k === n ? { ...row, done: !was, lapsed: undefined } : row)) }
    // Erledigt: die offenen Folgesätze übernehmen Gewicht und Wdh dieses Satzes (A7).
    setRows((r) => {
      if (!r[i][n].done && invalidSetFields(r[i][n].values).length > 0) return r
      const list = r[i].map((row, k) => (k === n ? { ...row, done: !was, lapsed: undefined } : row))
      return { ...r, [i]: was ? list : carryFormat(list, n) }
    })
    const rest = rows[i]?.[n]?.restS ?? restOf(p) ?? defaultRestS()
    // Im Supersatz geht es ohne Pause zur nächsten Übung der Runde.
    const roundDone = (() => {
      const c = counts(next)
      return restAfter(i, groups, c.open, c.done)
    })()
    if (startRest && !was && rest && roundDone) {
      setNow(Date.now())
      setRestTotal(rest)
      setRestEnd(Date.now() + rest * 1000)
    }
  }
  const addSet = (i: number) => setRows((r) => {
    const list = r[i] ?? []
    if (list.length >= maxRowsFor(r, i)) return r
    const last = list[list.length - 1]
    // Aufwärmsatz nur im Aufwärmteil, und nur, wenn davor keiner auf Arbeitssatz gestellt ist: sonst fehlte er still im Volumen.
    const warm = warmParts?.includes(i) && (!last || last.kind === 'warmup')
    return { ...r, [i]: [...list, { done: false, values: Object.fromEntries(Object.entries(last?.values ?? {}).map(([f, v]) => [f, readable(v)])), ...(warm ? { kind: 'warmup' as const } : {}) }] }
  })
  const setKind = (i: number, n: number, kind: Row['kind']) =>
    setRows((r) => ({ ...r, [i]: r[i].map((row, k) => (k === n ? { ...row, kind } : row)) }))
  /** Satz kopieren: dieselben Zahlen, offen, direkt darunter. */
  const copySet = (i: number, n: number) => {
    setPin(null)
    setRows((r) => {
      const list = r[i] ?? []
      if (list.length >= maxRowsFor(r, i)) return r
      return { ...r, [i]: [...list.slice(0, n + 1), copyRow(list[n]), ...list.slice(n + 1)] }
    })
  }
  const deleteSet = (i: number, n: number) => {
    const row = rows[i]?.[n]
    if (!row) return
    setPin(null)
    setRows((r) => ({ ...r, [i]: r[i].filter((_, k) => k !== n) }))
    setUndo({ i, n, row })
    setMenu(null)
  }
  const restoreSet = () => {
    if (!undo) return
    setPin(null)
    setRows((r) => {
      const list = r[undo.i] ?? []
      if (list.length >= maxRowsFor(r, undo.i)) return r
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
  /** Ein abgehakter Satz, der gerade nicht zählt (Ungültiges, Wiederholungen leer), fiele bei Tausch oder Satzform samt Gewicht weg: erst berichtigen. */
  const heldBack = (i: number) => {
    const n = (rows[i] ?? []).findIndex((r) => r.lapsed)
    if (n < 0) return false
    const { values } = rows[i][n]
    const f = invalidSetFields(values)[0] ?? missingCount(countFields(i), values)[0]
    return f != null && focusUnreadable(`[data-testid="setlog-${i}-${n}-${f}"]`)
  }
  const pick = (i: number, p: Part, e: LibraryExercise) => {
    if (p.type !== 'library_exercise' || heldBack(i)) return
    setPin(null)
    setSwaps((s) => [...s.filter((x) => x.part !== i), ...(e.id === p.exerciseId ? [] : [{ part: i, from: p.exerciseId, fromName: p.name, to: e.id, toName: e.name, keep: false }])])
    setPicking(null)
  }
  const restLeft = restEnd != null ? Math.max(0, Math.ceil((restEnd - now) / 1000)) : 0
  const doneCount = Object.values(rows).flat().filter((r) => r.done).length
  const rowCount = Object.values(rows).flat().length
  const full = (i: number) => (rows[i] ?? []).length >= maxRowsFor(rows, i)
  const pickFormat = (i: number, f: SetFormat | null) => {
    if (heldBack(i)) return
    setPin(null)
    const list = rows[i] ?? []
    const max = maxRowsFor(rows, i)
    setTooLong(f && formatShortfall(list, f.id, f.steps, max) ? { i, id: f.id } : null)
    setRows((r) => ({ ...r, [i]: f ? applyFormat(r[i] ?? [], f.id, f.steps, max) : clearFormat(r[i] ?? []) }))
  }

  // Der nächste offene Satz: erste Übung mit offenem Satz, dort der erste offene.
  const focus = (() => {
    const c = counts(rows)
    const held = pin && rows[pin.i]?.[pin.n]
    const pinned = held && !held.was && (held.done || held.lapsed) ? pin : null
    const active = parts.filter(({ i }) => !skipped.includes(i))
    const target = pinned ? pinned.i : nextPart(active.map(({ i }) => i), groups, c.open, c.done, c.warm)
    for (const [k, { p, i }] of parts.entries()) {
      if (i !== target) continue
      const list = rows[i] ?? []
      const n = pinned ? pinned.n : list.findIndex((r) => !r.done)
      if (n < 0) continue
      const c = current(i, p)
      const fields = focusFields(fieldsOf(i, p))
      const ex = c.id ? byId.get(c.id) : undefined
      const last = lastOf(c.id, c.name)
      const warmup = list[n].kind === 'warmup'
      const lastSet = previousSet(last?.sets, list.slice(0, n).filter((r) => !r.was && (r.kind === 'warmup') === warmup).length, warmup)
      const reps = plannedReps(p)
      const values = list[n].values
      return {
        p,
        i,
        n,
        of: list.length,
        order: k + 1,
        name: c.name,
        safety: safetyCautions(c.id).map((k) => t(`lib.cautionShort.${k}`)).join(' · ') || null,
        fields,
        // Nur das Bild DIESER Übung, sonst ein neutrales Sportbild (A7).
        image: exerciseStageImage(c.id ?? (p.type === 'strength' || p.type === 'exercise' ? p.exerciseKey : null)),
        target: [list[n].fmt ? list[n].goal : reps, p.type === 'library_exercise' && p.rpe != null ? `RPE ${p.rpe}` : null].filter(Boolean).join(' · ') || null,
        targetReps: list[n].fmt ? (list[n].goal ?? null) : plannedDose(reps).reps,
        weightKg: readable(values.weightKg),
        summary: [readable(values.weightKg) != null ? `${kg(values.weightKg!)} kg` : null, readable(values.reps) != null ? `× ${values.reps}` : null].filter(Boolean).join(' '),
        last: lastSet ? t('workout.focus.last', { value: [lastSet.weightKg != null ? `${kg(lastSet.weightKg)}\u00a0kg` : '', lastSet.reps != null ? `×\u00a0${lastSet.reps}` : '', lastSet.durationS != null ? `${lastSet.durationS}\u00a0s` : ''].filter(Boolean).join('\u00a0') }) : null,
        countable: fieldsOf(i, p).includes('reps') ? cameraRuleFor(c.id, ex?.patterns) : null,
        barbell: fieldsOf(i, p).includes('weightKg') && (ex?.equipment ?? []).includes('eq_barbell'),
        // Nur für den ersten Satz der Übung: der Hinweis gilt der Einheit, nicht jedem Satz.
        progression: n === 0 && !warmParts?.includes(i) && !list[n].fmt && c.id && p.type === 'library_exercise' && fieldsOf(i, p).includes('weightKg')
          ? loadHintOf({ exerciseId: c.id, planned: { reps, sets: p.sets }, hasReserve: fieldsOf(i, p).includes('rir'), lastDay: last?.day ?? null, minor, today: localDay(), session, blocks })
          : null,
        kind: list[n].kind,
        doneInPart: list.filter((r, x) => r.done && x !== n).length,
        // Die nächste Übung mit offenen Sätzen (für «Als Nächstes» im Vollbild), mit ihrem Bild (A7).
        ...(() => {
          // Im Supersatz ist der Partner dran, nicht die nächste in der Liste.
          const ahead = groups.has(i) ? counts({ ...rows, [i]: list.map((r, x) => (x === n ? { ...r, done: true } : r)) }) : null
          const partner = ahead ? nextPart(active.map((x) => x.i), groups, ahead.open, ahead.done, ahead.warm) : null
          const after = parts.find((x) => partner != null && partner !== i && x.i === partner) ?? [...parts.slice(k + 1), ...parts.slice(0, k)].find(({ i: j }) => !skipped.includes(j) && (rows[j] ?? []).some((r) => !r.done))
          if (!after) return { nextName: null, nextImage: null }
          const nc = current(after.i, after.p)
          return { nextName: nc.name, nextImage: exerciseStageImage(nc.id ?? (after.p.type === 'strength' || after.p.type === 'exercise' ? after.p.exerciseKey : null)) }
        })(),
        superset: groups.get(i) ?? null,
        swappable: p.type === 'library_exercise' && exercises != null,
      }
    }
    return null
  })()

  /** «82,5 kg × 6»: was «Satz fertig» abhakt. */
  const focusDose = (() => {
    const v = focus ? rows[focus.i]?.[focus.n]?.values : null
    // Bei Ungültigem nennt die Taste keine Dosis: gespeichert würde nichts davon.
    if (!v || invalidSetFields(v).length > 0) return null
    const work = v.reps != null ? kg(v.reps) + (v.weightKg == null ? ` ${t('setlog.f.reps')}` : '') : v.distanceM != null ? `${kg(v.distanceM)} m` : v.durationS != null ? `${kg(v.durationS)} s` : null
    return [v.weightKg != null ? `${kg(v.weightKg)} kg` : null, work].filter(Boolean).join(' × ') || null
  })()

  /** Vorgabe der Übung; eine nackte Satzzahl wird als «3 Sätze» gesagt. */
  const vorgabe = (p: Part, name: string) => {
    const text = p.type === 'library_exercise' ? blockText({ ...p, name }, t).split(': ').slice(1).join(': ') : p.type === 'exercise' ? blockText(p, t) : ''
    return p.type === 'library_exercise' && p.sets != null && text === `${p.sets}` ? t('training.list.sets', { count: p.sets }) : text
  }

  /** «80 kg × 8»: was in einer Zeile steht. */
  const rowText = (v: Row['values']) => [readable(v.weightKg) != null ? `${kg(v.weightKg!)} kg` : '', readable(v.reps) != null ? `× ${v.reps}` : '', readable(v.durationS) != null ? `${v.durationS} s` : '', readable(v.distanceM) != null ? `${v.distanceM} m` : ''].filter(Boolean).join(' ')
  const confirmed = parts.flatMap(({ p, i }) => (rows[i] ?? []).flatMap((r, n) => (r.done ? [{ key: `${i}-${n}`, name: (r.was ?? current(i, p)).name, n: n + 1, kind: r.kind, text: rowText(r.values) }] : [])))

  /** Der Kopf trägt die Übung schon als Titel (freies Training ohne Ausdauerteil): der Name steht sichtbar nur dort. */
  const titelOben = !!kopf && parts.length === session.blocks.length

  return (
    // Ab 1024 px zwei Spalten: links der nächste Satz, rechts das Erfasste. Auf dem Telefon
    // bleiben die Spalten `contents`, damit die Haupttaste über die ganze Liste kleben kann.
    <section className={cn('lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-x-8', !kopf && 'mt-4')} data-testid="set-logger" aria-label={t('setlog.title')}>
      {kopf && <div className="lg:col-span-2">{kopf(focus?.name ?? null)}</div>}
      <div className="contents lg:col-span-2 lg:block">
      <div>
        <SafetyNote ids={parts.map(({ p, i }) => current(i, p).id)} className="mb-3" />
      </div>
      </div>
      <div className="contents lg:block">
      {focus ? (
        <div
          data-testid="setlog-focus"
          className="mb-2 [@media(orientation:landscape)_and_(max-height:500px)]:grid [@media(orientation:landscape)_and_(max-height:500px)]:grid-cols-2 [@media(orientation:landscape)_and_(max-height:500px)]:content-start [@media(orientation:landscape)_and_(max-height:500px)]:gap-x-3 [&>p]:col-span-full"
          // Nach links wischen öffnet das Vollbild (Ansatz C → A).
          onTouchStart={(e) => { swipeX.current = e.touches[0]?.clientX ?? null }}
          onTouchEnd={(e) => {
            const x0 = swipeX.current
            swipeX.current = null
            const x1 = e.changedTouches[0]?.clientX
            if (x0 != null && x1 != null && x0 - x1 > 70) setStage(true)
          }}
        >
          {/* Dunkle Karte: welche Übung, welcher Satz, was zuletzt ging — noch nichts davon ist eingetragen. */}
          <div className="deep-card relative flex min-h-[156px] flex-col justify-between gap-3 overflow-hidden p-[18px] [@media(max-height:700px)]:min-h-0 [@media(max-height:700px)]:gap-1 [@media(max-height:700px)]:py-3">
            {focus.image && (
              <>
                <img {...pictureProps(focus.image, 240)} alt="" decoding="async" className="pointer-events-none absolute top-1 right-[58px] bottom-0 h-[calc(100%-4px)] w-[34%] object-contain object-right-bottom" />
                <span aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,var(--k-deep)_34%,transparent_82%)]" />
              </>
            )}
            <div className="relative flex flex-wrap items-start justify-between gap-2">
              <span className="hero-chip max-w-full" data-testid="setlog-focus-set">
                {t('workout.focus.set', { n: focus.n + 1, of: focus.of })}
                {focus.kind && ` · ${t(`setlog.kind.${focus.kind}`)}`}
              </span>
              <button type="button" onClick={() => setStage(true)} data-testid="setlog-stage-open" aria-label={t('stage.fullscreen')} title={t('stage.fullscreen')} className="ml-auto grid size-[48px] shrink-0 place-items-center rounded-pill border border-white/20 bg-black/35 text-white"><Maximize2 size={19} aria-hidden /></button>
            </div>
            <div className="relative">
              <p className="text-[12.5px] text-ink-secondary">
                {parts.length > 1 && t('workout.focus.exercise', { n: focus.order, of: parts.length })}
                {focus.superset && <span className="ml-2 rounded-pill bg-white/15 px-2" data-testid="setlog-focus-superset">{t('setlog.superset', { letter: focus.superset })}</span>}
              </p>
              <p className={titelOben ? 'sr-only' : cn('k-h2 hyphens-auto [overflow-wrap:anywhere]', focus.image && 'max-w-[56%]')} data-testid="setlog-focus-name"><Umbruch text={focus.name} /></p>
              {/* Der Titel oben trägt den Grundnamen, die Karte den Klammerzusatz. */}
              {titelOben && nameZusatz(focus.name) && <p aria-hidden className="k-h2 max-w-[56%] hyphens-auto [overflow-wrap:anywhere]">{nameZusatz(focus.name)}</p>}
              {(focus.last || focus.target) && (
                <p className={cn('mt-1 text-ink-secondary', titelOben ? 'max-w-[56%] text-[14px]' : 'text-[13px]')}>
                  {[focus.last, focus.target ? t('workout.focus.target', { target: focus.target }) : null].filter(Boolean).join(' · ')}
                </p>
              )}
              {parts.length > 1 && (
                <div className="mt-2 flex gap-1" aria-hidden>
                  {parts.map(({ i }) => {
                    const list = rows[i] ?? []
                    const all = list.length > 0 && list.every((r) => r.done)
                    return <span key={i} className={cn('h-1 flex-1 rounded-pill', all ? 'bg-accent-text' : i === focus.i ? 'bg-white/55' : 'bg-white/20')} />
                  })}
                </div>
              )}
            </div>
          </div>
          <div onFocus={feldInSicht} className={cn('mt-3 grid scroll-mt-[74px] gap-2.5 [@media(orientation:landscape)_and_(max-height:500px)]:mt-0', focus.fields.length > 1 ? 'grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))]' : 'grid-cols-1')}>
            {focus.fields.map((f) => {
              const v = readable(rows[focus.i]?.[focus.n]?.values[f])
              const step = STEP[f]
              const taste = 'grid h-11 min-w-[44px] flex-1 place-items-center rounded-[var(--radius-field)] text-ink-secondary active:bg-plane @max-[9.25rem]:bg-plane @[9.25rem]:w-11 @[9.25rem]:flex-none'
              return (
                <div key={f} data-zahlfeld className="@container min-w-0 rounded-[18px] bg-surface p-1.5 pt-2.5 shadow-[var(--elev-1)] scroll-mt-[112px]">
                  <p className="flex items-center justify-between gap-1 px-2.5 text-[13px] leading-snug text-ink-secondary">
                    <span className="min-w-0 [overflow-wrap:anywhere]">{t(`setlog.fl.${f}`)}</span>
                    <Pencil size={13} aria-hidden className="shrink-0 text-ink-muted @max-[8.5rem]:hidden" />
                  </p>
                  {/* R11.8: die Zahl hat die ganze Feldbreite (28–40 px, folgt der Spalte), damit «102,5» bei 320 px passt. */}
                  <div className="flex flex-wrap items-center gap-1 @[9.25rem]:flex-nowrap">
                    <DecimalInput draft={rows[focus.i]?.[focus.n]?.text?.[f]} value={v} step={STEP[f]} min={SET_LIMITS[f].min} max={SET_LIMITS[f].max} onValue={(x, unreadable, raw) => setValue(focus.i, focus.n, f, unreadable ? 'NaN' : x == null ? '' : String(x), false, raw)} aria-label={`${focus.name} ${t('setlog.set')} ${focus.n + 1} ${t(`setlog.f.${f}`)}`} data-testid={`setlog-focus-${f}`} className="readout order-1 block min-h-11 w-full min-w-0 basis-full rounded-[10px] -outline-offset-2 @[9.25rem]:order-2 @[9.25rem]:w-0 @[9.25rem]:flex-1 @[9.25rem]:basis-0 @[9.25rem]:text-center @[9.25rem]:text-[22px] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none bg-transparent px-1 @[9.25rem]:px-0 font-display text-[clamp(25px,calc((100cqi_-_8px)/3.6),32px)] leading-none font-bold" />
                    <button type="button" aria-label={t('workout.focus.less', { field: t(`setlog.f.${f}`) })} onClick={() => stepFocus(f, () => String(Math.max(SET_LIMITS[f].min, (v ?? 0) - step)))} data-testid={`setlog-focus-minus-${f}`} className={cn(taste, 'order-2 @[9.25rem]:order-1')}><Minus size={20} aria-hidden /></button>
                    <button type="button" aria-label={t('workout.focus.more', { field: t(`setlog.f.${f}`) })} onClick={() => stepFocus(f, () => String(Math.min(SET_LIMITS[f].max, (v ?? 0) + step)))} data-testid={`setlog-focus-plus-${f}`} className={cn(taste, 'order-3')}><Plus size={20} aria-hidden /></button>
                  </div>
                </div>
              )
            })}
          </div>
          {invalidSetFields(rows[focus.i]?.[focus.n]?.values ?? {}).length > 0 && (
            <p role="alert" className="mt-2.5 text-[13px] text-warning" data-testid="setlog-focus-invalid">{invalidText(rows[focus.i]?.[focus.n]?.values ?? {})}</p>
          )}
          {missingText(focus.i, focus.n) && <p role="alert" className="mt-2.5 text-[13px] text-warning" data-testid="setlog-focus-missing">{missingText(focus.i, focus.n)}</p>}
        </div>
      ) : doneCount > 0 ? (
        <p className="mb-4 rounded-2xl border border-accent bg-accent-quiet px-4 py-3 text-[14px]" data-testid="setlog-all-done">{t('workout.focus.allDone')}</p>
      ) : null}
      {focus?.barbell && (() => {
            const kg = rows[focus.i]?.[focus.n]?.values.weightKg ?? null
            // Dieselbe Grenze wie die Eingabeprüfung: zu Ungültigem gibt es keine Scheiben.
            if (kg == null || !(kg > 0) || invalidSetFields({ weightKg: kg }).length > 0) return null
            const load = plateLoad(kg, barKg)
            const fmt = (v: number) => formatNumber(v, locale, v % 1 === 0 ? 0 : 2)
            return (
              <p className="-mt-1 -mb-0.5 flex flex-wrap items-center gap-x-1.5 px-1.5 text-[13px] text-ink-secondary" data-testid="setlog-plates">
                <button type="button" onClick={cycleBar} data-testid="setlog-bar" className="min-h-11 underline decoration-dotted underline-offset-4">
                  {t('setlog.plates.bar', { kg: barKg })}
                </button>
                <span className="text-ink-secondary">{load.perSide.length > 0 ? t('setlog.plates.perSide', { plates: plateLine(load, fmt) }) : kg < barKg ? t('setlog.plates.belowBar') : t('setlog.plates.barOnly')}</span>
                {load.remainderKg > 0 && <span className="text-warning">{t('setlog.plates.rest', { rest: fmt(load.remainderKg) })}</span>}
              </p>
            )
          })()}
      {focus && (
        // Im Inhaltsfluss, nie klebend: eine schwebende Taste läge über Wiederholungen, ± und Stangenwahl (130 %, 320 px).
        // Die eingetragenen Werte stehen auf der Taste; der Vorbelegt-Hinweis folgt unter «Heute erfasst» (Entwurf 104).
        <ActionArea className="mb-2 !gap-1.5">
          <Button variant="primary" size="lg" className="!min-h-[49px] !py-1.5" onClick={(e) => { if (!isSecondTap(e, confirmedAt.current)) tick(focus.i, focus.n, focus.p, true) }} data-testid="setlog-done-set">
            <span>
              {t('setlog.confirm')}
              {/* Die Felder können über dem Ausschnitt liegen: die Taste sagt, was sie abhakt. */}
              {focusDose && <span className="block text-[13px] leading-tight font-medium tabular-nums" data-testid="setlog-done-dose">{focusDose}</span>}
            </span>
            <Check size={18} aria-hidden className="shrink-0" />
          </Button>
        </ActionArea>
      )}
      {focus?.progression && <LoadHintCard hint={focus.progression} />}
      </div>
      <div className="contents lg:block">
      {/* Nur Bestätigtes steht hier: Vorgaben oben sind noch kein Eintrag. */}
      <div className="mt-4 mb-2 flex flex-wrap items-baseline justify-between gap-x-3 lg:mt-0">
        <h2 className="section-title">{t('setlog.today')}</h2>
        <p className="text-[15px] font-bold text-accent-text tabular-nums"><span data-testid="setlog-count">{doneCount}</span> {t('setlog.ofTotal', { n: rowCount })}</p>
      </div>
      {focus && confirmed.length === 0 && <Notice testId="setlog-prefilled" className="mb-3">{t('setlog.prefilled')}</Notice>}
      {confirmed.length > 0 && (
        <ul className="mb-4 divide-y divide-line border-y border-line" data-testid="setlog-confirmed">
          {confirmed.map((c) => (
            <li key={c.key} className="flex min-h-12 items-center gap-3 py-1.5">
              <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-accent-ink"><Check size={16} /></span>
              <span className="min-w-0 flex-1 text-[13px] text-ink-secondary [overflow-wrap:anywhere]">{parts.length > 1 && `${c.name} · `}{t('setlog.set')} {c.n}{c.kind && ` · ${t(`setlog.kind.${c.kind}`)}`}</span>
              <span className="text-[16px] font-bold tabular-nums">{c.text}</span>
            </li>
          ))}
        </ul>
      )}
      {onFinish && (
        <button type="button" onClick={onFinish} data-testid="setlog-end" className="mb-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-pill bg-[var(--segment-track)] px-6 text-[0.9375rem] font-bold text-accent-text">
          {t('setlog.endUnit')}
          <Square size={16} aria-hidden />
        </button>
      )}
      {focus && (focus.countable || focus.swappable) && (
        <div className="-mt-2 mb-3 flex flex-wrap justify-center gap-x-2">
          {focus.countable && (
            <button type="button" onClick={() => setCamera(true)} data-testid="setlog-camera" className="inline-flex min-h-12 items-center gap-1.5 rounded-pill px-4 text-[13px] text-ink-secondary"><Camera size={16} aria-hidden />{t('workout.camera.chip')}</button>
          )}
          {focus.swappable && (
            <button type="button" onClick={() => { setPicking(focus.i); document.querySelector(`[data-testid="setlog-part-${focus.i}"]`)?.scrollIntoView({ block: 'center' }) }} className="inline-flex min-h-12 items-center gap-1.5 rounded-pill px-4 text-[13px] text-ink-secondary"><Repeat2 size={16} aria-hidden />{t('setlog.swap')}</button>
          )}
        </div>
      )}
      {(rowCount > MAX_SETS_PER_SESSION || doneCount >= MAX_SETS_PER_SESSION) && (
        <p role="alert" className="mb-3 text-[13px] text-warning" data-testid="setlog-max-session">{t('setlog.max.session', { max: MAX_SETS_PER_SESSION })}</p>
      )}
      {stage && focus && restEnd == null && (() => {
        const all = fieldsOf(focus.i, focus.p)
        const bigField = all.find((f) => f === 'reps') ?? all.find((f) => f === 'durationS' || f === 'distanceM') ?? all[0]
        const smallField = all.includes('weightKg') && bigField !== 'weightKg' ? 'weightKg' : null
        const values = rows[focus.i]?.[focus.n]?.values ?? {}
        return (
          <SetStage
            safety={focus.safety}
            name={focus.name}
            order={focus.order}
            ofParts={parts.length}
            setN={focus.n + 1}
            setOf={focus.of}
            doneSets={focus.doneInPart}
            target={focus.target}
            kindLabel={focus.kind ? t(`setlog.kind.${focus.kind}`) : null}
            image={focus.image}
            big={{ field: bigField, value: readable(values[bigField]), raw: rows[focus.i]?.[focus.n]?.text?.[bigField] }}
            small={smallField ? { field: smallField, value: readable(values[smallField]), raw: rows[focus.i]?.[focus.n]?.text?.[smallField] } : null}
            step={STEP}
            last={focus.last}
            nextName={focus.nextName}
            nextImage={focus.nextImage}
            elapsedS={elapsedS}
            onValue={(f, v) => stepFocus(f, () => String(Math.min(SET_LIMITS[f].max, Math.max(SET_LIMITS[f].min, v))))}
            onDone={(e) => { if (!isSecondTap(e, confirmedAt.current)) tick(focus.i, focus.n, focus.p, true) }}
            onClose={() => setStage(false)}
          />
        )
      })()}
      {/* Der Ansagebereich steht immer: ein erst mit dem Text eingehängter wird oft nicht vorgelesen. */}
      {createPortal(
        <div role="status" data-testid="setlog-rest-live" className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[75] mx-auto w-fit">
          {restOver && restEnd == null && <p data-testid="setlog-rest-over" className="rounded-pill border border-accent bg-surface px-4 py-2 text-[15px] font-semibold text-ink shadow-lg">{t('workout.rest.over')}</p>}
        </div>,
        document.body,
      )}
      {restEnd != null && <RestRing leftS={restLeft} totalS={restTotal} next={focus ? `${focus.name} · ${t('workout.focus.set', { n: focus.n + 1, of: focus.of })}${focus.summary ? ` · ${focus.summary}` : ''}` : null} nextImage={focus ? focus.image : null} elapsedS={elapsedS} onAdjust={(d) => setRestEnd((e) => (e == null ? e : Math.max(Date.now() + 1000, e + d * 1000)))} onSkip={(e) => { if (!isSecondTap(e, confirmedAt.current)) setRestEnd(null) }} />}
      {camera && focus && (
        <LoadablePart onDismiss={() => setCamera(false)}>
          <CameraCounter
            rule={focus.countable as NonNullable<typeof focus.countable>}
            name={focus.name}
            target={focus.targetReps}
            weightKg={focus.weightKg}
            // Frühere Kamerasätze: aus dem Trainingslog und aus dieser Einheit, ohne Aufwärmsätze.
            pastMotion={[
              ...motionHistory(workouts).filter((p) => p.kind !== 'warmup').map((p) => p.motion),
              ...Object.values(rows).flat().flatMap((r) => (r.kind !== 'warmup' && r.motion ? [r.motion] : [])),
            ]}
            onClose={() => setCamera(false)}
            onSet={(reps, motion) => {
              setValue(focus.i, focus.n, 'reps', String(reps))
              setRows((r) => ({ ...r, [focus.i]: r[focus.i].map((row, k) => (k === focus.n ? { ...row, motion: motion ?? undefined } : row)) }))
              setCamera(false)
              tick(focus.i, focus.n, focus.p, true, reps)
            }}
          />
        </LoadablePart>
      )}
      {(warmParts?.length ?? 0) > 0 && <BuiltInMethodNotes ids={['warmup']} testId="setlog-method" className="mb-3" />}
      <h2 className="text-[15px] font-bold">{t('setlog.all')}</h2>
      <p className="mb-1 text-[13px] text-ink-secondary">{t('setlog.note')}</p>
      <ol className="divide-y divide-line">
        {parts.map(({ p, i }) => {
          const c = current(i, p)
          const sw = swaps.find((s) => s.part === i)
          const fields = fieldsOf(i, p)
          const target = p.type === 'library_exercise' ? byId.get(p.exerciseId) : undefined
          const last = lastOf(c.id, c.name)
          const available = placeGear(place, gear)
          const options = target && exercises ? substituteOptions(target, exercises, planSubs, available) : []
          const unfiltered = target && exercises && available.length > 0 ? substituteOptions(target, exercises, planSubs) : options
          const hidden = unfiltered.filter((o) => !options.some((x) => x.exercise.id === o.exercise.id)).length
          // Zur Auswahl stehen die Geräte, die bei dieser Übung und ihren Ersatzübungen vorkommen, und die schon gewählten.
          const gearChoices = [...new Set([...(target?.equipment ?? []), ...unfiltered.flatMap((o) => o.exercise.equipment), ...gear])].filter((q) => q !== 'eq_bodyweight').sort()
          return (
            <li key={i} className="@container py-3" data-testid={`setlog-part-${i}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="hyphens-auto font-display text-[15px] font-semibold" data-testid={`setlog-name-${i}`}>
                    {groups.get(i) && <span className="mr-2 rounded-pill bg-accent-quiet px-2 align-middle text-[12px] text-accent-text" data-testid={`setlog-superset-${i}`}>{t('setlog.superset', { letter: groups.get(i) })}</span>}
                    {c.name}
                  </p>
                  <SafetyTags id={c.id} />
                  <p className="text-[12px] text-ink-secondary">{vorgabe(p, c.name)}</p>
                  {sw && <p className="mt-1 text-[12px] text-accent-text" data-testid={`setlog-swapped-${i}`}>{t('setlog.swappedFrom', { name: sw.fromName })}</p>}
                  {last && <p className="mt-1 text-[12px] text-ink-muted" data-testid={`setlog-last-${i}`}>{t('setlog.last', { day: `${last.day.slice(8, 10)}.${last.day.slice(5, 7)}.`, sets: last.sets.map((s) => [s.weightKg != null ? `${kg(s.weightKg)} kg` : '', s.reps != null ? `× ${s.reps}` : '', s.durationS != null ? `${s.durationS} s` : ''].filter(Boolean).join(' ')).join(' · ') })}</p>}
                </div>
                {p.type === 'library_exercise' && (
                  <button type="button" onClick={() => { setQuery(''); setPicking(picking === i ? null : i) }} aria-expanded={picking === i} disabled={!exercises} data-testid={`setlog-swap-${i}`} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-pill border border-line px-3 text-[12px] disabled:opacity-45">
                    <Repeat2 size={14} aria-hidden />{t('setlog.swap')}
                  </button>
                )}
              </div>

              {skipped.includes(i) && (
                <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-ink-secondary" data-testid={`setlog-skipped-${i}`}>
                  {t('setlog.skipped')}
                  <button type="button" onClick={() => setSkipped((x) => x.filter((v) => v !== i))} data-testid={`setlog-unskip-${i}`} className="min-h-11 px-1 text-accent-text underline underline-offset-2">{t('setlog.unskip')}</button>
                </p>
              )}
              {c.id && <BuiltInMethodNotes ids={methodsForExercise(c.id).map((m) => m.id)} testId={`setlog-method-${i}`} className="mt-2" />}

              {picking === i && (
                <div className="mt-2 rounded-md bg-surface-raised p-2" data-testid={`setlog-options-${i}`}>
                  <p className="mb-1 px-1 text-[12px] text-ink-secondary">{t('setlog.swapNote')}</p>
                  <div className="mb-2 px-1" data-testid={`setlog-place-${i}`}>
                    <p className="label-tag">{t('setlog.place.title')}</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {PLACES.map((x) => (
                        <button key={x} type="button" aria-pressed={place === x} onClick={() => toPlace(x)} data-testid={`setlog-place-${x}`} className={cn('min-h-11 rounded-pill border px-3 text-[12px]', place === x ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line text-ink-secondary')}>{t(`setlog.place.${x}`)}</button>
                      ))}
                    </div>
                  </div>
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
                      <p className="mt-1 text-[12px] text-ink-muted" data-testid={`setlog-gear-note-${i}`}>
                        {gear.length === 0 ? t(place === 'gym' ? 'setlog.gearNone' : 'setlog.gearNoneAway') : hidden > 0 ? t('setlog.gearHidden', { count: hidden }) : t('setlog.gearAll')}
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
                            <span className="min-w-0 flex-1">{e.name} <SafetyTags id={e.id} /></span>
                            {fromPlan && <span className="rounded-pill border border-line px-2 text-[12px] text-ink-secondary">{t('setlog.fromPlan')}</span>}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-2 px-1">
                    <label className="block text-[12px] text-ink-secondary">{t('setlog.manual')}
                      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} data-testid={`setlog-manual-${i}`} className="mt-1 block min-h-11 w-full rounded-[12px] border border-line bg-surface px-3 text-[16px] text-ink" />
                    </label>
                    {query.trim().length >= 2 && (
                      <ul>
                        {(exercises ?? []).filter((e) => e.name.toLowerCase().includes(query.trim().toLowerCase()) && (e.coachGate !== 'COACH_REQUIRED' || target?.coachGate === 'COACH_REQUIRED')).slice(0, 8).map((e) => (
                          <li key={e.id}>
                            <button type="button" onClick={() => pick(i, p, e)} data-testid={`setlog-manual-${i}-${e.id}`} className="flex min-h-11 w-full items-center gap-2 rounded px-1 text-left text-[14px] hover:bg-accent-quiet">
                              <ComplexityDot level={e.complexity} />
                              <span className="min-w-0 flex-1">{e.name} <SafetyTags id={e.id} /></span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    {!skipped.includes(i) && <button type="button" onClick={() => { setSkipped((x) => [...x, i]); setPin(null); setPicking(null) }} data-testid={`setlog-skip-${i}`} className="mt-1 min-h-11 text-[13px] text-ink-secondary underline underline-offset-2">{t('setlog.skip')}</button>}
                  </div>
                  {sw && <button type="button" onClick={() => target && pick(i, p, target)} className="mt-1 min-h-11 px-1 text-[13px] text-accent-text underline underline-offset-2" data-testid={`setlog-unswap-${i}`}>{t('setlog.unswap')}</button>}
                </div>
              )}
              {sw && canKeep && (
                <label className="mt-2 flex min-h-11 items-center gap-3 text-[13px]">
                  <input type="checkbox" checked={sw.keep} onChange={(e) => setSwaps((s) => s.map((x) => (x.part === i ? { ...x, keep: e.target.checked } : x)))} data-testid={`setlog-keep-${i}`} className="size-5" />
                  {t('setlog.keep')}
                </label>
              )}

              {/* Grosse Schrift (schmal in rem): Felder umbrechen, jedes mit eigenem Namen, statt zu schrumpfen. */}
              <table className="mt-2 w-full text-[13px] @max-[15rem]:block">
                <thead className="@max-[15rem]:sr-only">
                  <tr className="text-left text-[12px] text-ink-secondary">
                    <th className="w-10 font-normal">{t('setlog.set')}</th>
                    {fields.map((f) => <th key={f} className="font-normal">{t(`setlog.f.${f}`)}</th>)}
                    <td className="w-12" />
                  </tr>
                </thead>
                <tbody className="@max-[15rem]:block">
                  {(rows[i] ?? []).flatMap((r, n) => r.was ? [
                    <tr key={n} className="text-ink-secondary @max-[15rem]:flex @max-[15rem]:flex-wrap @max-[15rem]:items-center @max-[15rem]:gap-x-2" data-testid={`setlog-was-${i}-${n}`}>
                      <td className="py-1 text-center font-semibold">{r.kind ? t(`setlog.kindShort.${r.kind}`) : n + 1}</td>
                      <td colSpan={fields.length} className="py-2 text-[12px]">{`${r.was.name}: ${[r.values.weightKg != null ? `${kg(r.values.weightKg)} kg` : '', r.values.reps != null ? `× ${r.values.reps}` : '', r.values.durationS != null ? `${r.values.durationS} s` : '', r.values.distanceM != null ? `${r.values.distanceM} m` : ''].filter(Boolean).join(' ')}`}</td>
                      <td className="py-1 text-right"><span role="img" aria-label={t('setlog.tick', { n: n + 1 })} className="inline-grid min-h-11 min-w-11 place-items-center text-accent-text"><Check size={18} aria-hidden /></span></td>
                    </tr>,
                  ] : [
                    <tr key={n} className={cn('@max-[15rem]:flex @max-[15rem]:flex-wrap @max-[15rem]:items-end @max-[15rem]:justify-between @max-[15rem]:gap-x-2 @max-[15rem]:py-2', r.done ? 'bg-[var(--k-tone-ok)] font-semibold text-[var(--k-tone-ok-ink)]' : 'text-ink-secondary')}>
                      <td className="py-1 font-semibold">
                        <button
                          type="button"
                          onClick={() => setMenu(menu?.i === i && menu.n === n ? null : { i, n })}
                          aria-expanded={menu?.i === i && menu.n === n}
                          aria-label={t('setlog.menu', { n: n + 1 })}
                          data-testid={`setlog-menu-${i}-${n}`}
                          className={cn('grid min-h-[48px] min-w-[44px] place-items-center rounded-md', r.kind && 'text-[12px] text-ink-secondary')}
                        >
                          {r.kind ? t(`setlog.kindShort.${r.kind}`) : n + 1}
                        </button>
                      </td>
                      {fields.map((f) => (
                        <td key={f} className="py-1 pr-1.5 @max-[15rem]:order-last @max-[15rem]:grow @max-[15rem]:basis-[6rem]">
                          <span aria-hidden className="hidden text-[12px] font-normal @max-[15rem]:block">{t(`setlog.f.${f}`)}</span>
                          <DecimalInput data-ticked={(brokenSet(r) && invalidSetFields(r.values).includes(f)) || undefined} draft={r.text?.[f]} value={readable(r.values[f])} step={STEP[f]} min={SET_LIMITS[f].min} max={SET_LIMITS[f].max} onValue={(x, unreadable, raw) => setValue(i, n, f, unreadable ? 'NaN' : x == null ? '' : String(x), true, raw)} aria-label={`${t('setlog.set')} ${n + 1} ${t(`setlog.f.${f}`)}`} data-testid={`setlog-${i}-${n}-${f}`} className={cn('min-h-12 w-full min-w-0 rounded-[12px] border px-2 text-[16px] @max-[20rem]:px-1', r.done ? 'border-transparent bg-surface text-ink' : 'border-dashed border-line-strong bg-transparent')} />
                        </td>
                      ))}
                      <td className="py-1 text-right">
                        <button type="button" onClick={() => tick(i, n, p)} aria-pressed={r.done} aria-label={t('setlog.tick', { n: n + 1 })} data-testid={`setlog-tick-${i}-${n}`} className={cn('grid min-h-[48px] min-w-[48px] place-items-center rounded-full border', r.done ? 'border-accent bg-accent text-accent-ink' : 'border-dashed border-line-strong')}>
                          <Check size={18} aria-hidden className={cn(!r.done && 'opacity-35')} />
                        </button>
                      </td>
                    </tr>,
                    invalidSetFields(r.values).length > 0 ? (
                      <tr key={`${n}-invalid`} className="@max-[15rem]:block">
                        <td colSpan={fields.length + 2} className="pb-1 text-[12px] text-warning @max-[15rem]:block" data-testid={`setlog-invalid-${i}-${n}`}>{invalidText(r.values)}</td>
                      </tr>
                    ) : null,
                    missingText(i, n) ? (
                      <tr key={`${n}-missing`} className="@max-[15rem]:block">
                        <td colSpan={fields.length + 2} className="pb-1 text-[12px] text-warning @max-[15rem]:block" data-testid={`setlog-missing-${i}-${n}`}><p role={focus?.i === i && focus.n === n ? undefined : 'alert'}>{missingText(i, n)}</p></td>
                      </tr>
                    ) : null,
                    menu?.i === i && menu.n === n ? (
                      <tr key={`${n}-menu`} className="@max-[15rem]:block">
                        <td colSpan={fields.length + 2} className="pb-2 @max-[15rem]:block">
                          <div className="flex flex-wrap gap-1.5 rounded-md bg-surface-raised p-2" data-testid={`setlog-menu-open-${i}-${n}`}>
                            <div role="group" aria-label={t('setlog.kindLabel')} className="flex flex-wrap gap-1.5">
                              {([undefined, 'warmup', 'drop'] as const).map((k) => (
                                <button key={k ?? 'work'} type="button" aria-pressed={r.kind === k} onClick={() => setKind(i, n, k)} data-testid={`setlog-kind-${i}-${n}-${k ?? 'work'}`} className={cn('min-h-11 rounded-pill border px-3 text-[12px]', r.kind === k ? 'border-accent bg-accent-quiet font-semibold text-accent-text' : 'border-line')}>
                                  {t(`setlog.kind.${k ?? 'work'}`)}
                                </button>
                              ))}
                            </div>
                            <button type="button" onClick={() => { copySet(i, n); setMenu(null) }} disabled={full(i)} data-testid={`setlog-copy-${i}-${n}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-pill border border-line px-3 text-[12px] disabled:opacity-45"><Copy size={13} aria-hidden />{t('setlog.copy')}</button>
                            <button type="button" onClick={() => deleteSet(i, n)} data-testid={`setlog-delete-${i}-${n}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-pill border border-line px-3 text-[12px]"><Trash2 size={13} aria-hidden />{t('setlog.delete')}</button>
                          </div>
                        </td>
                      </tr>
                    ) : null,
                  ])}
                </tbody>
              </table>
              <button type="button" onClick={() => addSet(i)} disabled={full(i)} data-testid={`setlog-add-${i}`} className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-[13px] text-accent-text disabled:opacity-45"><Plus size={14} aria-hidden />{t('setlog.add')}</button>
              {full(i) && (
                <p className="text-[12px] text-ink-secondary" data-testid={`setlog-max-${i}`}>
                  {(rows[i] ?? []).length >= MAX_SETS_PER_EXERCISE ? t('setlog.max.exercise', { max: MAX_SETS_PER_EXERCISE }) : t('setlog.max.session', { max: MAX_SETS_PER_SESSION })} {t('setlog.max.delete')}
                </p>
              )}
              <RepTotalLine index={i} rows={(rows[i] ?? []).filter((r) => !r.was)} goal={plannedDose(plannedReps(p)).reps} />
              {/* Im Supersatz ordnet schon das Abwechseln die Sätze. */}
              {fields.includes('reps') && !groups.get(i) && (
                <SetFormatPicker index={i} rows={rows[i] ?? []} onPick={(f) => pickFormat(i, f)} />
              )}
              {tooLong?.i === i && (() => {
                // Aus dem jetzigen Stand gerechnet: passt die Form inzwischen, verschwindet der Hinweis.
                const short = formatShortfall(rows[i] ?? [], tooLong.id, setFormat(tooLong.id)!.steps, maxRowsFor(rows, i))
                return short && (
                  <p role="alert" className="mt-1 text-[13px] text-warning" data-testid={`setfmt-toolong-${i}`}>
                    {t('setlog.format.tooLong', { name: t(`setlog.format.name.${tooLong.id}`), need: short.need, free: short.free })}
                  </p>
                )
              })()}
              {undo?.i === i && (
                <p className="mt-1 flex items-center gap-3 text-[13px]" role="status" data-testid={`setlog-undo-${i}`}>
                  {t('setlog.deleted', { n: undo.n + 1 })}
                  <button type="button" onClick={restoreSet} disabled={full(i)} className="min-h-11 font-semibold text-accent-text underline underline-offset-2 disabled:opacity-45">{t('setlog.undo')}</button>
                </p>
              )}
            </li>
          )
        })}
      </ol>
      </div>
    </section>
  )
}
