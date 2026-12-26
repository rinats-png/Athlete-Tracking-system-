import { fetchMyAssignments, reportCompletion, reportMoves } from '@/lib/supabase/planAssign'
import { reportedMoves, reportedSets } from '@/domain/assignmentReport'
import type { StoredTrainingBlock } from '@/lib/store/localStore'

/**
 * Erledigte Einheiten eines zugewiesenen Blocks an den Server melden.
 *
 * Idempotent: der Server schreibt je (Zuweisung, Einheit, Tag) eine Zeile und
 * überschreibt bei Wiederholung; er schreibt nur, so weit der Athlet «erledigt»
 * freigegeben hat, und nullt Dauer, RPE und Puls ohne ihre eigene Freigabe.
 * Messen und Erledigen laufen also ohne Netz; was nicht ankam, geht beim
 * nächsten Öffnen nach.
 *
 * Ab Schema 47 (Bereich 17): mit der Freigabe «Verschiebungen und Sätze»
 * zusätzlich der geplante Tag und die erfassten Sätze je Einheit sowie alle
 * verschobenen Termine (von → nach, Uhrzeit). Ohne diese Freigabe verlässt
 * davon nichts das Gerät; der Server prüft sie ein zweites Mal.
 */
export async function syncAssignedCompletions(block: StoredTrainingBlock): Promise<void> {
  if (!block.assignmentId) return
  const mine = await fetchMyAssignments()
  const a = mine.ok ? mine.value.find((x) => x.id === block.assignmentId && x.status === 'accepted') : undefined
  // Ohne Antwort des Servers wie bisher melden: der Server verwirft, was nicht freigegeben ist.
  if (a && !a.shareDone) return
  const details = a?.shareDetails === true
  for (const c of block.completions) {
    await reportCompletion(block.assignmentId, { key: c.sessionId, day: c.day, durationMin: c.durationMin, rpe: c.rpe, avgHr: c.avgHr, maxHr: c.maxHr }, details ? { plannedDay: c.planDay ?? null, sets: reportedSets(c.sets) } : undefined)
  }
  if (details) await reportMoves(block.assignmentId, reportedMoves(block))
}

/** Nur die Verschiebungen melden (nach einem Verschieben im Kalender), mit derselben Freigabeprüfung. */
export async function syncAssignedMoves(block: StoredTrainingBlock): Promise<void> {
  if (!block.assignmentId) return
  const mine = await fetchMyAssignments()
  const a = mine.ok ? mine.value.find((x) => x.id === block.assignmentId && x.status === 'accepted') : undefined
  if (!a || !a.shareDone || !a.shareDetails) return
  await reportMoves(block.assignmentId, reportedMoves(block))
}
