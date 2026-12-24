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
 *
 * AUSSER ER WURDE MITGENOMMEN (`kydon.team.carry`): Dann ist die eigene erste
 * Person selbst im Team, unter ihrer Kennung oder, wenn die dort vergeben war,
 * unter einer neuen (`separate` in `sync.ts`). Wer es ist, steht im Stand des
 * Abgleichs (`self`). Ihre Zeilen bleiben die des eigenen Kontos: Sonst träfe
 * ihr Widerruf im Team die Befunde und Freigaben von vorher nicht.
 *
 * JEDE KENNUNG HAT IN BEIDE RICHTUNGEN GENAU EIN GEGENÜBER, auch die, die es
 * hier nicht gibt. So trifft nichts, was im Team geschieht, einen anderen.
 */
export const FIRST = 'athlete-1'

/** Der Bestand des Teams auf diesem Gerät; `null`: es ist der eigene. */
export function teamPool(): string | null {
  const { pool } = readSyncState()
  return pool && pool !== readSyncOwner() ? pool : null
}
/** Wer hier unter welcher Kennung steht: Wechselt das während eines Laufs, gilt dessen Zuordnung nicht mehr. */
export const standing = (): string => `${teamPool() ?? ''}/${readSyncState().self ?? ''}`

const TEAM_FIRST = `${FIRST}@`
/** Die eigene Person, während ein Team hier ist, und umgekehrt: Unter dieser Kennung steht auf dem Gerät niemand. */
export const isElsewhere = (id: string): boolean => id.startsWith(TEAM_FIRST)

/** Vom Gerät ins Konto. Ohne Angabe gilt der Bestand, der jetzt hier ist. */
export function rowId(id: string, pool: string | null = teamPool(), self: string | null = readSyncState().self): string {
  if (!pool || self === FIRST) return id
  const there = TEAM_FIRST + pool
  if (id === FIRST) return there
  return id === (self || there) ? FIRST : id === there ? self! : id
}
/** Vom Konto aufs Gerät: die Umkehrung. */
export function localId(row: string): string {
  const pool = teamPool()
  const { self } = readSyncState()
  if (!pool || self === FIRST) return row
  const there = TEAM_FIRST + pool
  if (row === there) return FIRST
  return row === FIRST ? self || there : row === self ? there : row
}
