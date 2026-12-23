
export { diaryKindOf } from '@/domain/activeWorkout'

export type Tr = (key: string, opts?: Record<string, unknown>) => string
export interface NamedSession {
  kind: 'rule' | 'open' | 'own' | 'library'
  title: string
  primaryIntent: string
  ruleId: string | null
}
/** Name einer Einheit: bei eigenen der selbst gewählte Titel, sonst die Absicht. */
export const sessionName = (s: NamedSession, t: Tr): string => ((s.kind === 'own' || s.kind === 'library') && s.title ? s.title : t(`plan.intent.${s.primaryIntent}`))

// Erst mit den Bildschirmen gebraucht, steht darum ausserhalb des Startpakets: `planBlockText.ts`.
export { blockText, sessionSource, verdictLine } from './planBlockText'
