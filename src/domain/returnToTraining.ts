/**
 * Wiedereinstieg nach einer Verletzung: Regeln einer DOKUMENTATIONSHILFE.
 *
 * Entscheiden tut immer eine Fachperson. KYDON hält fest, was sie für welche
 * Aufgabe vereinbart hat, und zeigt, was NICHT freigegeben ist. Daraus folgt:
 *  - Eine Freigabe gilt nur für die genannte Aufgabe. Laufen erlaubt weder
 *    Sprünge noch Gegnerkontakt.
 *  - Selbst erfasste Werte, eine abgelaufene Uhr oder verstrichene Tage geben
 *    nie etwas frei. Sie können nur anhalten.
 *  - Nach Verdacht auf eine Gehirnerschütterung ist an diesem Tag Schluss;
 *    danach zählt nur eine Freigabe, die später erteilt wurde.
 *  - Ein Warnzeichen sperrt genauso. Kein Warnzeichen heisst nicht «unbedenklich»:
 *    Dafür gibt es absichtlich keinen Wert und keinen Zustand.
 *
 * Diese Regeln sind eigene Vorsichtsregeln, keine Aussage einer Leitlinie.
 *
 * Noch ohne Oberfläche und ohne Speicherfeld: `docs/training/ENTWURF-WIEDEREINSTIEG.md`.
 * Rein: kein React, kein Speicher, keine Uhr.
 */
export const RETURN_TASKS = ['mobility', 'strength', 'running', 'sprint', 'jumping', 'drill_no_contact', 'contact', 'competition'] as const
export type ReturnTask = (typeof RETURN_TASKS)[number]

export interface TaskRelease {
  task: ReturnTask
  /** Vereinbarter Umfang in den Worten der Fachperson. */
  scope: string
  /** Tag der Entscheidung, YYYY-MM-DD. */
  day: string
  /** Funktion der Fachperson, kein Name («Ärztin», «Physiotherapie»). Leer = keine Freigabe. */
  by: string
}

export interface ReturnPlan {
  releases: TaskRelease[]
  /** Tag, an dem angehalten wurde; ältere und gleichtägige Freigaben ruhen. */
  haltedOn: string | null
  /** Tag des Verdachts auf eine Gehirnerschütterung. */
  concussionOn: string | null
  /** Tag, an dem ein Warnzeichen eingetragen wurde (Liste im Entwurf). */
  warningOn: string | null
}

/** Selbst Erfasstes. Dient nur dem Anhalten, nie der Freigabe. */
export interface Reaction {
  /** Stärker als vereinbart, während oder nach der Einheit. */
  worse: boolean
  concussionSuspected: boolean
  warningSign: boolean
}

export type TaskState =
  | { released: true; release: TaskRelease }
  | { released: false; reason: 'not_released' | 'halted' | 'concussion' | 'warning' }

const DAY = /^\d{4}-\d{2}-\d{2}$/
const counts = (r: TaskRelease, today: string) => DAY.test(r.day) && r.day <= today && r.by.trim() !== '' && r.scope.trim() !== ''

/** Stand einer Aufgabe. Kennt absichtlich weder Messwerte noch Uhr. */
export function taskState(plan: ReturnPlan, task: ReturnTask, today: string): TaskState {
  // Am selben Tag gilt die zuletzt eingetragene: eine Berichtigung geht vor.
  const latest = plan.releases.filter((r) => r.task === task && counts(r, today)).reduce<TaskRelease | undefined>((a, b) => (a && a.day > b.day ? a : b), undefined)
  if (plan.concussionOn && (!latest || latest.day <= plan.concussionOn)) return { released: false, reason: 'concussion' }
  if (plan.warningOn && (!latest || latest.day <= plan.warningOn)) return { released: false, reason: 'warning' }
  if (plan.haltedOn && latest && latest.day <= plan.haltedOn) return { released: false, reason: 'halted' }
  return latest ? { released: true, release: latest } : { released: false, reason: 'not_released' }
}

const later = (a: string | null, b: string) => (a != null && a > b ? a : b)

/** Eine Reaktion eintragen: verschlechtert hält an, Verdacht und Warnzeichen sperren. Gute Werte ändern nichts. */
export function applyReaction(plan: ReturnPlan, reaction: Reaction, day: string): ReturnPlan {
  if (!reaction.worse && !reaction.concussionSuspected && !reaction.warningSign) return plan
  return {
    ...plan,
    haltedOn: later(plan.haltedOn, day),
    concussionOn: reaction.concussionSuspected ? later(plan.concussionOn, day) : plan.concussionOn,
    warningOn: reaction.warningSign ? later(plan.warningOn, day) : plan.warningOn,
  }
}
