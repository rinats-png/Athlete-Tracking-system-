import type { StoredTrainingBlock } from '../lib/store/localStore'
import type { PlanMode } from './planMode'

/**
 * Welche gespeicherten Pläne ein Bau ohne eingeschalteten Trainingsplan
 * (`off`) öffnet: nur selbst erstellte. Bewusst klein und ohne Werte-Importe —
 * die App-Hülle braucht das schon beim Start.
 *
 * «Selbst erstellt» heisst: keine Vorlage, kein Bibliotheksplan und jede
 * Einheit (auch eine entfernte) eine eigene ohne Regel. Ein gemischter Plan
 * ist es nicht. Eine Trainerzuweisung ändert daran nichts: entscheidend ist,
 * woraus der Plan besteht, nicht wer ihn geschrieben hat.
 */
export function isSelfMadeBlock(b: Pick<StoredTrainingBlock, 'templateId' | 'libraryPlanId' | 'sessions'>): boolean {
  return (
    !b.templateId &&
    !b.libraryPlanId &&
    b.sessions.every((s) => s.kind === 'own' && !s.ruleId && s.blocks.every((p) => p.type !== 'library_exercise' || !p.ruleId))
  )
}

/** Darf dieser Bau den Plan öffnen? `on` und `preview` alle, `off` nur selbst erstellte. */
export const blockOpen = (b: StoredTrainingBlock, mode: PlanMode): boolean => mode !== 'off' || isSelfMadeBlock(b)

/** Der Plan, mit dem dieser Bau arbeiten darf — ein gesperrter zählt nicht. */
export const openPlan = (b: StoredTrainingBlock | null, mode: PlanMode): StoredTrainingBlock | null => (b && blockOpen(b, mode) ? b : null)

/** Ein gespeicherter Plan, den dieser Bau nicht öffnet: dafür steht der Hinweis, nie «kein aktiver Block». */
export const lockedPlan = (b: StoredTrainingBlock | null, mode: PlanMode): StoredTrainingBlock | null => (b && !blockOpen(b, mode) ? b : null)

/** Führt `path` in eine Einheit eines Plans, den dieser Bau nicht öffnet? Dort nimmt niemand ein Ergebnis an. */
export function lockedUnitPath(path: string, blocks: StoredTrainingBlock[], mode: PlanMode): boolean {
  const id = new URLSearchParams(path.split('?')[1]).get('s')
  return id != null && blocks.some((b) => !blockOpen(b, mode) && b.sessions.some((s) => s.id === id))
}
