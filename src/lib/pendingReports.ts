/**
 * Noch nicht gespeicherte Angaben zu Beschwerden und Rückmeldung
 * (`domain/pendingReport.ts`). Gerätewert wie die laufende Einheit, nicht
 * abgeglichen; `wipeDevice` räumt ihn mit.
 */
import type { PendingReport } from '@/domain/pendingReport'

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

export function writePendingReports(list: PendingReport[]): void {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list.slice(-20)))
    else localStorage.removeItem(KEY)
  } catch {
    /* Ohne Speicher bleibt nur der Hinweis. */
  }
  window.dispatchEvent(new Event(EVENT))
}

export function onPendingReportsChange(fn: () => void): () => void {
  window.addEventListener(EVENT, fn)
  return () => window.removeEventListener(EVENT, fn)
}
