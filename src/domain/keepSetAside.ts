/**
 * Beiseitegelegtes beim Hochschreiben bewahren. Rein.
 *
 * War nur die Fassung auf dem Gerät beschädigt, trägt der Server die Stelle
 * noch heil. Das Dokument ersetzt ihn als Ganzes: Ohne diesen Schritt ginge
 * dort verloren, was hier bloss nicht lesbar war. Übernommen wird eine Stelle
 * nur, solange auf dem Gerät noch genau das steht, was die Rettung
 * hinterliess — eine spätere Eingabe des Menschen gilt.
 */
export type TrailStep = string | { id: string }

export interface HeldPlace {
  /** Weg vom Athleten zur Stelle, Listeneinträge über ihre Kennung. */
  trail?: TrailStep[]
  /** Was die Rettung dort hinterliess; fehlt, wenn der Eintrag ganz heraus ist. */
  left?: unknown
}

type Node = any

export function walkTrail(node: Node, trail: TrailStep[]): unknown {
  return trail.reduce<Node>((n, step) => (typeof step === 'string' ? n?.[step] : Array.isArray(n) ? n.find((e: Node) => e?.id === step.id) : undefined), node)
}

/** Einwilligungen kommen nie vom Server zurück, die Gesundheitsschicht hat ihren eigenen Weg. */
const NEVER = ['consent', 'health', 'peakWeeks', 'id']

export function keepSetAside<T>(document: T, remote: unknown, held: HeldPlace[], valid: (d: unknown) => boolean): T {
  let result = document
  for (const { trail, left } of held) {
    if (!trail?.length || NEVER.includes(trail[0] as string)) continue
    const theirs = walkTrail(remote, trail)
    if (theirs === undefined || JSON.stringify(walkTrail(result, trail)) !== JSON.stringify(left)) continue
    const next = structuredClone(result)
    const parent = walkTrail(next, trail.slice(0, -1)) as Node
    const last = trail[trail.length - 1]
    if (typeof last === 'string') {
      if (!parent || typeof parent !== 'object') continue
      parent[last] = theirs
    } else {
      if (!Array.isArray(parent) || left !== undefined) continue
      parent.push(theirs)
    }
    if (valid(next)) result = next
  }
  return result
}
