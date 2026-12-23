import { FOREIGN, LISTS, dayFields, derivedId, isSensitiveKey, listsOfRow, type DayLists } from '../src/domain/syncDay'
import type { Entry } from '../src/domain/syncRecords'

/**
 * Der Auslöser `athlete_series_tagesregel`, nachgebaut für Modell und Prüfserver. Massgeblich ist die Migration;
 * `tests/tagesregel-postgres.spec.ts` vergleicht beide an einem lokalen Postgres mit Zufallseingaben.
 */
export interface SeriesVersion { payload: Entry; deleted: boolean; device: string; revision: number }

export function dayTrigger(old: SeriesVersion | null, next: SeriesVersion, owner: string, withdrawn = false): { payload: Entry; deleted: boolean } {
  const empty = Object.keys(next.payload).length === 0
  // Die App mit Listen löscht mit leerem Inhalt, ebenso der Grabstein einer Person.
  if (empty || (next.payload[LISTS] !== undefined && next.payload[FOREIGN] === undefined && !next.deleted)) return { payload: next.payload, deleted: next.deleted }
  // Eine schon gelöschte Zeile noch einmal gelöscht: nichts zu tun.
  if (next.deleted && (!old || old.deleted)) return { payload: {}, deleted: true }
  const before = old && !old.deleted ? old.payload : null
  // Eine App ohne Listen löscht einen Tag: Das leert seine Felder. Die Zeile bleibt, sonst käme er von einem anderen Gerät zurück.
  const written: Entry = next.deleted ? { id: next.payload.id, day: next.payload.day, createdAt: next.payload.createdAt, updatedAt: next.payload.updatedAt, sessions: [] } : next.payload
  const lists: DayLists = before ? listsOfRow(before, owner, old!.revision) : {}
  const said = dayFields(written)
  // Zuletzt schrieb dasselbe Gerät, und seither niemand: Sein eigener letzter Eintrag ist damit ersetzt, und nur der.
  // Was sonst dort steht, hat es vielleicht nie gelesen, auch bei gleichem Wert.
  const same = before !== null && old!.device === next.device && (before[LISTS] === undefined || before[FOREIGN] === true)
  const id = derivedId(owner, next.revision)
  const out: DayLists = {}
  for (const key of new Set([...Object.keys(lists), ...said.keys()])) {
    const { live, over } = lists[key] ?? { live: [], over: [] }
    const v = said.get(key) ?? null
    // Widerrufen: Was diese App noch mitschickt, kommt nicht ins Konto. Was andere mit Einwilligung eintrugen, bleibt.
    if (withdrawn && isSensitiveKey(key)) {
      if (lists[key]) out[key] = lists[key]
      continue
    }
    if (v === null && live.length === 0) {
      if (over.length > 0) out[key] = lists[key]
      continue
    }
    const replaced = same ? live.filter((e) => e.id === derivedId(owner, old!.revision)).map((e) => e.id) : []
    out[key] = { live: [...live.filter((e) => !replaced.includes(e.id)), { id, v }], over: [...over, ...replaced] }
  }
  const payload: Entry = { ...written }
  if (withdrawn) {
    for (const key of Object.keys({ ...written, ...before })) if (isSensitiveKey(key)) payload[key] = before?.[key] ?? null
    const known = new Map(((before?.sessions ?? []) as Entry[]).map((s) => [s.id, s]))
    payload.sessions = ((written.sessions ?? []) as Entry[]).map(({ giScore: _g, energyFeel: _f, ...rest }) => {
      const own = known.get(rest.id) ?? {}
      return { ...rest, ...('giScore' in own ? { giScore: own.giScore } : {}), ...('energyFeel' in own ? { energyFeel: own.energyFeel } : {}) }
    })
  }
  return { payload: { ...payload, [LISTS]: out, [FOREIGN]: true }, deleted: false }
}
