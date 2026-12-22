/**
 * Zusatzangaben einer Kampfsport-Runde: Seite oder Auslage, Gegenüber mit
 * Masse und gezählte gültige Aktionen je Runde.
 *
 * ZÄHLEN HEISST ANTIPPEN: «gültig» entscheidet, wer zählt (Trainer, Partner,
 * die Person selbst). Die App schätzt hier nichts und bewertet nichts. Der
 * Schlagzähler per Mikrofon (`punchCounter.ts`) ist davon getrennt.
 *
 * KEINE NEUEN FELDER IM BESTAND: beim Speichern wird daraus eine Zeile für die
 * Notiz der Einheit ({@link fightNote}).
 *
 * Rein: kein React, kein Speicher.
 */
export type FightSide = 'left' | 'right' | 'alternate'
export type FightOpponent = 'partner' | 'dummy'

export interface FightSetup {
  side: FightSide | null
  opponent: FightOpponent | null
  /** Masse von Partner oder Puppe in kg. */
  massKg: number | null
  /** Gültige Aktionen während der Runden antippen. */
  count: boolean
}

export const EMPTY_FIGHT: FightSetup = { side: null, opponent: null, massKg: null, count: false }
export const MASS_LIMITS = { min: 5, max: 250 } as const

/** Zwischenstand vom Gerät prüfen; Unbrauchbares wird «keine Angabe». */
export function parseFight(raw: unknown): FightSetup {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const opponent = o.opponent === 'partner' || o.opponent === 'dummy' ? o.opponent : null
  const kg = o.massKg
  return {
    side: o.side === 'left' || o.side === 'right' || o.side === 'alternate' ? o.side : null,
    opponent,
    massKg: opponent && typeof kg === 'number' && kg >= MASS_LIMITS.min && kg <= MASS_LIMITS.max ? Math.round(kg * 10) / 10 : null,
    count: o.count === true,
  }
}

/** Ist überhaupt etwas angegeben? */
export const hasFight = (f: FightSetup): boolean => f.side != null || f.opponent != null || f.count

/** Seite in dieser Runde (1-basiert); «im Wechsel» beginnt links. */
export function sideInRound(side: FightSide | null, round: number): 'left' | 'right' | null {
  if (side !== 'alternate') return side
  return round < 1 ? null : round % 2 === 1 ? 'left' : 'right'
}

/** Eine Aktion mehr oder weniger in dieser Runde, nie unter null. */
export function countAction(actions: readonly number[], round: number, delta: 1 | -1): number[] {
  const out = Array.from({ length: Math.max(actions.length, round) }, (_, i) => actions[i] ?? 0)
  if (round >= 1) out[round - 1] = Math.max(0, out[round - 1] + delta)
  return out
}

/** Eine Zeile für die Notiz; ohne Angaben leer. */
export function fightNote(setup: FightSetup, actions: readonly number[], text: { side: (s: FightSide) => string; opponent: (o: FightOpponent, kg: number | null) => string; actions: (total: number, perRound: string) => string }): string {
  const total = actions.reduce((a, b) => a + (b ?? 0), 0)
  return [
    setup.side ? text.side(setup.side) : null,
    setup.opponent ? text.opponent(setup.opponent, setup.massKg) : null,
    // Lange Reihen sprengen die Notiz (200 Zeichen): dann nur die Summe.
    total > 0 ? text.actions(total, actions.length > 1 && actions.length <= 12 ? actions.map((n) => n ?? 0).join('/') : '') : null,
  ].filter((x) => x != null).join(' · ')
}
