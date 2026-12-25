import { FOREIGN, LISTS, dayFields, derivedId, isSensitiveKey, listsOfRow, type DayLists } from '../src/domain/syncDay'
import { hashOf, type Entry } from '../src/domain/syncRecords'

/**
 * Der Auslöser `athlete_series_tagesregel`, nachgebaut für Modell und Prüfserver. Massgeblich ist die Migration;
 * `tests/tagesregel-postgres.spec.ts` vergleicht beide an einem lokalen Postgres mit Zufallseingaben.
 */
export interface SeriesVersion { payload: Entry; deleted: boolean; device: string; revision: number }

/**
 * `own`: Es schreibt, wem der Bestand gehört. `upsert`: Der Weg der ausgelieferten App. Dort läuft der Auslöser zuerst fürs
 * Einfügen und kennt die alte Zeile noch nicht; «unverändert zurückgegeben» gibt es auf ihm deshalb nicht.
 */
export function dayTrigger(old: SeriesVersion | null, next: SeriesVersion, owner: string, withdrawn = false, { own = true, upsert = false } = {}): { payload: Entry; deleted: boolean } {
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
  const shown = dayFields(before ?? {})
  // Zuletzt schrieb dasselbe Gerät, und seither niemand: Sein eigener letzter Eintrag ist damit ersetzt, und nur der.
  // Was sonst dort steht, hat es vielleicht nie gelesen, auch bei gleichem Wert.
  const same = before !== null && old!.device === next.device && (before[LISTS] === undefined || before[FOREIGN] === true)
  const id = derivedId(owner, next.revision)
  const out: DayLists = {}
  for (const key of new Set([...Object.keys(lists), ...said.keys()])) {
    const { live, over } = lists[key] ?? { live: [], over: [] }
    const v = said.get(key) ?? null
    // Widerrufen: Was diese App noch mitschickt, kommt nicht ins Konto. Im fremden Bestand bleibt, was andere mit Einwilligung
    // eintrugen. Im eigenen bleibt nur, was sie unverändert zurückgibt; was sie weglässt, ist geräumt, auch in den Listen.
    if (withdrawn && isSensitiveKey(key)) {
      if (lists[key] && (!own || (!upsert && said.has(key) && hashOf(said.get(key)) === hashOf(shown.get(key))))) out[key] = lists[key]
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
    for (const key of Object.keys({ ...written, ...before })) if (isSensitiveKey(key)) payload[key] = (out[key] && before?.[key]) ?? null
    const known = new Map(((before?.sessions ?? []) as Entry[]).map((s) => [s.id, s]))
    payload.sessions = ((written.sessions ?? []) as Entry[]).map(({ giScore: _g, energyFeel: _f, ...rest }) => {
      const theirs = known.get(rest.id) ?? {}
      return { ...rest, ...('giScore' in theirs && out[`g:${String(rest.id)}`] ? { giScore: theirs.giScore } : {}), ...('energyFeel' in theirs && out[`f:${String(rest.id)}`] ? { energyFeel: theirs.energyFeel } : {}) }
    })
  }
  return { payload: { ...payload, [LISTS]: out, [FOREIGN]: true }, deleted: false }
}

/** Der zweite Auslöser: Ist das Räumen nach einem Widerruf vermerkt, gehen Reste, die nur noch in den Listen stehen. `null`: nichts zu tun. */
export function clearLists(payload: Entry): Entry | null {
  const lists = payload[LISTS] as DayLists | undefined
  if (!lists) return null
  const shown = dayFields(payload)
  const rest = Object.entries(lists).filter(([key]) => !isSensitiveKey(key) || shown.has(key))
  return rest.length === Object.keys(lists).length ? null : { ...payload, [LISTS]: Object.fromEntries(rest) }
}
