/**
 * Noch nicht gespeicherte Angaben zu Beschwerden und Rückmeldung
 * (`domain/pendingReport.ts`). Gerätewert wie die laufende Einheit, nicht
 * abgeglichen; `wipeDevice` räumt ihn mit.
 */
import type { PendingReport } from '@/domain/pendingReport'
import { mine } from '@/lib/deviceAccount'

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

export function onPendingReportsChange(fn: () => void): () => void {
  window.addEventListener(EVENT, fn)
  return () => window.removeEventListener(EVENT, fn)
}
