/**
 * Noch nicht gespeicherte Angaben zu Beschwerden und Rückmeldung
 * (`domain/pendingReport.ts`). Gerätewert wie die laufende Einheit, nicht
 * abgeglichen; `wipeDevice` räumt ihn mit.
 */
import type { PendingReport } from '@/domain/pendingReport'
import { readActiveWorkout, writeActiveWorkout } from '@/lib/activeWorkout'
import { mine } from '@/lib/deviceAccount'
import { readAutoSaved, writeAutoSaved } from '@/lib/workoutPrefs'
import type { ActiveWorkout } from '@/domain/activeWorkout'

const KEY = 'kydon.workout.reports.v1'
const EVENT = 'kydon:reports'
/** So lange sperrt eine Meldung (`painRecently`); danach fällt weg, wonach nicht mehr gefragt wird. */
const KEEP_MS = 15 * 86_400_000

export function readPendingReports(): PendingReport[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown
    if (!Array.isArray(v)) return []
    return (v as PendingReport[]).filter((r) => r && typeof r.id === 'string' && typeof r.day === 'string' && typeof r.pain === 'boolean' && Array.isArray(r.sets) && (r.ask || Date.now() - Date.parse(r.day) <= KEEP_MS))
  } catch {
    return []
  }
}

/** Nur die des angemeldeten Kontos: was gezeigt, gefragt und beim Sperren gelesen wird. */
export const ownPendingReports = (): PendingReport[] => readPendingReports().filter((r) => mine(r.owner))

/** `list` ist immer die ganze Ablage (`readPendingReports`), sonst gingen die anderen Konten verloren. */
export function writePendingReports(list: PendingReport[]): void {
  // Höchstens 20 je Konto: eines verdrängt nie die Meldungen eines anderen.
  const kept = list.filter((r, i) => list.slice(i + 1).filter((x) => x.owner === r.owner).length < 20)
  try {
    if (kept.length) localStorage.setItem(KEY, JSON.stringify(kept))
    else localStorage.removeItem(KEY)
  } catch {
    /* Ohne Speicher bleibt nur der Hinweis. */
  }
  window.dispatchEvent(new Event(EVENT))
}

type Person = { id: string; createdAt: string }

/**
 * Der Abgleich hat Athleten eine neue Kennung gegeben (`separate` in
 * `lib/supabase/sync.ts`): Meldungen und laufende Einheit ziehen mit. Erkannt
 * an `createdAt`, das dabei bleibt; nur bei eindeutigem Nachfolger. Der Hinweis
 * nach dem Sichern trägt keine Kennung.
 */
export function followRenamedAthletes(before: Person[], after: Person[]): void {
  const moved = new Map<string, string>()
  for (const a of before) {
    if (after.some((x) => x.id === a.id && x.createdAt === a.createdAt)) continue
    const next = after.filter((x) => x.createdAt === a.createdAt && !before.some((b) => b.id === x.id))
    if (next.length === 1) moved.set(a.id, next[0].id)
  }
  if (moved.size === 0) return
  const reports = readPendingReports()
  if (reports.some((r) => moved.has(r.athleteId))) writePendingReports(reports.map((r) => ({ ...r, athleteId: moved.get(r.athleteId) ?? r.athleteId })))
  const rename = (w: ActiveWorkout): ActiveWorkout => ({ ...w, ...(w.athleteId ? { athleteId: moved.get(w.athleteId) ?? w.athleteId } : {}), ...(w.parent ? { parent: rename(w.parent) } : {}) })
  const running = readActiveWorkout()
  if (running) writeActiveWorkout(rename(running))
}

/**
 * Löschen heisst auch hier löschen: die Meldungen des angemeldeten Kontos, mit
 * `athleteId` nur die dieses Athleten. Ohne (alles löschen) gehen auch dessen
 * laufende Einheit und der Hinweis mit. Andere Konten behalten ihre.
 */
export function forgetReports(athleteId?: string): void {
  writePendingReports(readPendingReports().filter((r) => !(mine(r.owner) && (athleteId == null || r.athleteId === athleteId))))
  if (athleteId != null) return
  const running = readActiveWorkout()
  if (running && mine(running.user)) writeActiveWorkout(null)
  const notice = readAutoSaved()
  if (notice && mine(notice.owner)) writeAutoSaved(null)
}

export function onPendingReportsChange(fn: () => void): () => void {
  window.addEventListener(EVENT, fn)
  return () => window.removeEventListener(EVENT, fn)
}
