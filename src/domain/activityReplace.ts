import type { ParsedActivity } from '@/domain/activityImport'

// Eigene Datei: Der Bestand braucht beim Start nur das hier, nicht das Einlesen der Tabellen.

/**
 * Was beim erneuten Einlesen derselben Datei gleich bleibt, auch wenn das
 * Trennzeichen anders gelesen wird: alles ausser den Zahlen mit Trennzeichen.
 */
const rereadKey = (a: ParsedActivity) => [a.source, a.startedAt, a.sport, a.name, a.movingS, a.elapsedS].join('|')

/** `a` ist gespeichert, `b` neu gelesen. */
const reread = (a: ParsedActivity, b: ParsedActivity) => {
  // Gerätedateien tragen den Startzeitpunkt auf die Sekunde: gleicher Schlüssel heisst gleiche Datei.
  if (a.source === 'gpx' || a.source === 'tcx' || a.source === 'fit') return true
  if (b.distanceM == null) return false
  // Leer gespeichert wurde, was falsch gelesen über 1000 km lag.
  if (a.distanceM == null) return b.distanceM >= 1000
  const [small, big] = [a.distanceM, b.distanceM].sort((x, y) => x - y)
  return small > 0 && Math.abs(big / 1000 - small) <= 1
}

/**
 * Gespeicherte Einheiten, die eine neu gelesene ersetzt. Bei Tabellen nur, wenn
 * sich die Strecke wie ein anders gelesenes Trennzeichen unterscheidet (Faktor 1000),
 * nur eindeutig eins zu eins, und nie eine, die selbst wieder in der Datei steht — sonst bleibt
 * alles stehen.
 */
export function replacedActivities<T extends ParsedActivity>(stored: T[], incoming: ParsedActivity[]): T[] {
  const incomingIds = new Set(incoming.map((a) => a.id))
  const storedIds = new Set(stored.map((a) => a.id))
  const group = <A extends ParsedActivity>(list: A[]) => {
    const out = new Map<string, A[]>()
    for (const a of list) out.set(rereadKey(a), [...(out.get(rereadKey(a)) ?? []), a])
    return out
  }
  const fresh = group(incoming.filter((a) => !storedIds.has(a.id)))
  return [...group(stored.filter((a) => !incomingIds.has(a.id)))].flatMap(([key, old]) => (old.length === 1 && fresh.get(key)?.length === 1 && reread(old[0], fresh.get(key)![0]) ? old : []))
}

const sportKind = (a: ParsedActivity) => (a.sport === 'trail' ? 'run' : a.sport)

/**
 * Wahrscheinlich dieselbe Einheit, zweimal aufgezeichnet (K11): andere Kennung,
 * aber Start höchstens zwei Minuten auseinander, gleiche Sportart und Dauer
 * höchstens 10 % auseinander. Entschieden wird nichts: die Vorschau zeigt sie,
 * gelöscht wird nie etwas.
 */
export function similarActivities(stored: ParsedActivity[], incoming: ParsedActivity[]): { activity: ParsedActivity; other: ParsedActivity }[] {
  const known = new Set(stored.map((a) => a.id))
  const replaced = new Set(replacedActivities(stored, incoming).map((a) => a.id))
  const seen = stored.filter((a) => !replaced.has(a.id))
  const same = (a: ParsedActivity, b: ParsedActivity) => {
    if (sportKind(a) !== sportKind(b) || Math.abs(Date.parse(a.startedAt) - Date.parse(b.startedAt)) > 120_000) return false
    const x = a.movingS ?? a.elapsedS
    const y = b.movingS ?? b.elapsedS
    return x == null || y == null || Math.abs(x - y) <= 0.1 * Math.max(x, y)
  }
  const out: { activity: ParsedActivity; other: ParsedActivity }[] = []
  for (const a of incoming) {
    if (known.has(a.id)) continue
    const other = seen.find((b) => b.id !== a.id && same(a, b))
    if (other) out.push({ activity: a, other })
    seen.push(a)
  }
  return out
}
