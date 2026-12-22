/**
 * Der Bau-Schalter der Training Engine, bewusst in einer eigenen kleinen Datei:
 * die Navigation braucht ihn schon beim Start, ohne das Regelregister zu laden.
 */

export type PlanMode = 'off' | 'preview' | 'live'

/** Aus dem Bau-Schalter. Alles außer `preview` ist aus; `live` wird nur durch geprüfte Regeln wirksam. */
export function planMode(flag: string | undefined): PlanMode {
  if (flag === 'preview') return 'preview'
  if (flag === 'on') return 'live'
  return 'off'
}

/** Ungeprüftes nur in der Vorschau (CLAUDE.md, Regel 11); fachlich Geprüftes auch im Betrieb. */
export const statusVisible = (status: 'unreviewed' | 'reviewed', mode: PlanMode): boolean => mode === 'preview' || (mode === 'live' && status === 'reviewed')

/**
 * Darf die App aus Rückmeldungen von sich aus eine Steigerung vorschlagen? Die
 * Schwellen dafür sind eine eigene, ungeprüfte KYDON-Regel: nur in der Vorschau
 * (Betreiberentscheidung 07, Abschnitt 2). Vorschläge zum Entlasten und eigene
 * Wünsche des Nutzers hängen nicht daran.
 */
export const suggestsMoreLoad = (mode: PlanMode): boolean => mode === 'preview'

/** Ist der Trainingsbereich in diesem Bau sichtbar? */
export const planEnabled = (): boolean => planMode(import.meta.env?.VITE_TRAINING_PLAN) !== 'off'
