import { readSyncOwner, readSyncState } from './syncState'

/**
 * Unter welcher Kennung eine Person im eigenen Konto steht.
 *
 * DER FEHLER, DEN DAS BEHEBT: Die erste Person heisst in jedem Bestand gleich
 * (`emptyData`). Gesundheitszeilen, Freigaben und das Gedächtnis über
 * Einwilligungen hängen aber am angemeldeten Konto, nicht am Bestand. Im Team
 * galt die dortige erste Person darum als die eigene: Sie bekam deren Befunde,
 * ein Widerruf für sie räumte die eigenen Angaben, und wurde sie gelöscht,
 * gingen die eigenen Zeilen auf dem Server mit.
 *
 * Im Bestand eines Teams trägt sie deshalb im Konto dessen Kennung dazu.
 * UMGEKEHRT GENAUSO: Zweimal angewandt kommt die Kennung wieder heraus, und wer
 * im Konto als erste Person steht, trägt hier den Zusatz. So trifft nichts, was
 * im Team geschieht, die eigene Person. Alle anderen Kennungen sind einmalig.
 */
export const FIRST = 'athlete-1'

/** Der Bestand des Teams auf diesem Gerät; `null`: es ist der eigene. */
export function teamPool(): string | null {
  const { pool } = readSyncState()
  return pool && pool !== readSyncOwner() ? pool : null
}
/** Ob diese Person hier eine andere ist als die gleichnamige im eigenen Bestand. */
export const isTeamFirst = (id: string): boolean => id === FIRST && teamPool() != null

/** Vom Gerät ins Konto und zurück. */
export function rowId(id: string): string {
  const pool = teamPool()
  if (!pool) return id
  const there = `${FIRST}@${pool}`
  return id === FIRST ? there : id === there ? FIRST : id
}
