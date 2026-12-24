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

/** Ist der Trainingsbereich in diesem Bau sichtbar? Sagt nichts über Empfehlungen, dafür `lib/adviceMode.ts`. */
export const planEnabled = (): boolean => planMode(import.meta.env?.VITE_TRAINING_PLAN) !== 'off'

/** Ungeprüftes nur in der Vorschau (CLAUDE.md, Regel 11); fachlich Geprüftes auch im Betrieb. */
export const statusVisible = (status: 'unreviewed' | 'reviewed', mode: PlanMode): boolean => mode === 'preview' || (mode === 'live' && status === 'reviewed')

/**
 * Darf die App aus Rückmeldungen von sich aus eine Steigerung oder eine
 * Entlastung vorschlagen? Die Schwellen dafür sind eine eigene, ungeprüfte
 * KYDON-Regel: nur in der Vorschau (Betreiberentscheidung 07, Abschnitt 2; eine
 * Ausnahme fürs Entlasten gibt es dort nicht). Nicht daran hängen: eigene
 * Wünsche des Nutzers, bereits übernommene Anpassungen und die Sperre von
 * Steigerungen bei Schmerz.
 */
export const suggestsFromFeedback = (mode: PlanMode): boolean => mode === 'preview'

/**
 * Modus für automatische, auf die Person bezogene Empfehlungen: berechneter
 * Plan, Planempfehlung, Last- und Tempovorschlag, Steigerung und Entlastung.
 * Ungeprüfte Regeln brauchen dafür zusätzlich zur Vorschau den eigenen
 * Schalter; fehlt er, ist es wie in einem Bau ohne Trainingsbereich. Geprüfte
 * Regeln (`live`) hängen nicht daran. Was gespeichert ist und was der Mensch
 * selbst wählt, richtet sich weiter nach `planMode`.
 */
export function adviceModeOf(plan: string | undefined, advice: string | undefined): PlanMode {
  const mode = planMode(plan)
  return mode === 'preview' && advice !== 'preview' ? 'off' : mode
}

/**
 * Lockeres Tempo in der Laufauswertung: eine ungeprüfte Regel ohne belegte
 * Anteile, darum nur mit dem Empfehlungsschalter (`adviceMode`, Regel 11).
 */
export const easyPaceVisible = (mode: PlanMode): boolean => mode === 'preview'
