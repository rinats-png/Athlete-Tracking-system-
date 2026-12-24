/**
 * Ob zwei Stände denselben Menschen meinen, gleich unter welcher Kennung und in
 * welchem Bestand. Der Zeitpunkt des Anlegens reist mit der Person und trennt
 * auch beim Abgleich zwei Personen gleicher Kennung (`separate` in `sync.ts`).
 * Dazu muss der Name stimmen oder, wenn ihn jemand geändert hat, ein Eintrag:
 * An dieser Antwort hängt, wessen Gesundheitsangaben hier gelten.
 */
const entriesOf = (person: object): Set<string> =>
  new Set(Object.entries(person).flatMap(([field, list]) => (Array.isArray(list) ? list.flatMap((x: { id?: unknown } | null) => (typeof x?.id === 'string' ? [`${field}/${x.id}`] : [])) : [])))

export function samePerson(a: unknown, b: unknown): boolean {
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  const [one, two] = [a, b] as { createdAt?: unknown; name?: unknown }[]
  if (typeof one.createdAt !== 'string' || one.createdAt !== two.createdAt) return false
  if (one.name === two.name) return true
  const there = entriesOf(b)
  return [...entriesOf(a)].some((entry) => there.has(entry))
}
