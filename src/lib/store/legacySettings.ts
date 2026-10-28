import { cleanBounds } from '@/domain/ownAdaptation'
import { cleanMaxAgeSettings } from '@/domain/testMaxAge'
import type { ValidatedData } from './schema'

/**
 * Übernahme zweier Einstellungen, die bis Schema 47 neben dem Bestand auf dem
 * Gerät lagen, in den Bestand (Schema 48):
 *
 *   kydon.ownBounds.v1    eigene Grenzen je Block   → `trainingBlocks[].ownBounds`
 *   kydon.coachMaxAge.v1  Höchstalter je Test       → `athletes[].coachMaxAge`
 *
 * WARUM NICHT IN DER MIGRATION SELBST: Eine Migration in `schema.ts` sieht nur
 * den Bestand. Sie läuft auch für Importdateien und Serverdokumente, die mit
 * dem Gerätespeicher nichts zu tun haben. Der Ladeweg (`localStore.loadData`)
 * ist die eine Stelle, an der beides zusammenkommt: Bestand und Gerät.
 *
 * REGELN:
 *   1. Was schon im Bestand steht, gewinnt — es ist der jüngere Stand.
 *   2. Das Höchstalter galt bisher für das ganze Gerät; es geht an jeden
 *      Athleten, der noch keines hat. So bleibt die Empfehlung dieselbe.
 *   3. Eigene Grenzen gehen an den Block mit derselben Kennung; zu einem
 *      gelöschten Block gibt es nichts zu übernehmen.
 *   4. Die alten Schlüssel werden erst entfernt, wenn der Bestand mit den
 *      übernommenen Werten gespeichert ist (`adoptLegacySettings`).
 *
 * Rein bis auf `readLegacySettings`/`removeLegacySettings`.
 */
export const LEGACY_OWN_BOUNDS_KEY = 'kydon.ownBounds.v1'
export const LEGACY_COACH_MAX_AGE_KEY = 'kydon.coachMaxAge.v1'

export interface LegacySettings {
  ownBounds: unknown
  coachMaxAge: unknown
}

/** Die alten Werte lesen; fehlt ein Schlüssel oder ist er kaputt: null. */
export function readLegacySettings(): LegacySettings | null {
  try {
    const bounds = localStorage.getItem(LEGACY_OWN_BOUNDS_KEY)
    const maxAge = localStorage.getItem(LEGACY_COACH_MAX_AGE_KEY)
    if (bounds == null && maxAge == null) return null
    const parse = (raw: string | null): unknown => {
      if (raw == null) return null
      try {
        return JSON.parse(raw)
      } catch {
        return null
      }
    }
    return { ownBounds: parse(bounds), coachMaxAge: parse(maxAge) }
  } catch {
    return null
  }
}

export function removeLegacySettings(): void {
  try {
    localStorage.removeItem(LEGACY_OWN_BOUNDS_KEY)
    localStorage.removeItem(LEGACY_COACH_MAX_AGE_KEY)
  } catch {
    /* Kein Speicher — nichts zu entfernen. */
  }
}

const isEmptyMaxAge = (m: { defaultDays: number | null; perTest: Record<string, number> } | undefined) =>
  !m || (m.defaultDays == null && Object.keys(m.perTest ?? {}).length === 0)

/** Die alten Werte in den Bestand legen (Regeln oben). `changed`: ob sich etwas geändert hat. */
export function mergeLegacySettings(data: ValidatedData, legacy: LegacySettings): { data: ValidatedData; changed: boolean } {
  let changed = false
  const maxAge = cleanMaxAgeSettings(legacy.coachMaxAge)
  const hasMaxAge = !isEmptyMaxAge(maxAge)
  const byBlock: Record<string, ReturnType<typeof cleanBounds>> = {}
  if (legacy.ownBounds && typeof legacy.ownBounds === 'object') {
    for (const [blockId, raw] of Object.entries(legacy.ownBounds as Record<string, unknown>)) {
      const clean = cleanBounds(raw)
      if (Object.keys(clean).length > 0) byBlock[blockId] = clean
    }
  }
  const athletes = data.athletes.map((a) => {
    let next = a
    if (hasMaxAge && isEmptyMaxAge(a.coachMaxAge)) {
      next = { ...next, coachMaxAge: maxAge }
      changed = true
    }
    if (a.trainingBlocks.some((b) => byBlock[b.id] && !b.ownBounds)) {
      next = { ...next, trainingBlocks: next.trainingBlocks.map((b) => (byBlock[b.id] && !b.ownBounds ? { ...b, ownBounds: byBlock[b.id] } : b)) }
      changed = true
    }
    return next
  })
  return { data: changed ? { ...data, athletes } : data, changed }
}
