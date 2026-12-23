import type { StoredPlannedSession, StoredTrainingBlock } from '@/lib/store/localStore'

/**
 * Supersätze (Vorbild openGym, eigene Umsetzung). Rein: kein React, kein Speicher.
 *
 * Zwei oder mehr Übungen einer Einheit mit demselben Buchstaben bilden einen
 * Supersatz: Im Player wechseln sie sich Satz um Satz ab, die Pause kommt
 * erst nach der Runde. Ein Buchstabe, den nur eine Übung trägt, gilt nicht —
 * er bleibt nach dem Löschen eines Partners stehen und stört nichts.
 */
export type SupersetLetter = 'A' | 'B' | 'C' | 'D' | 'E' | 'F'
export const SUPERSET_LETTERS: SupersetLetter[] = ['A', 'B', 'C', 'D', 'E', 'F']
type Part = StoredPlannedSession['blocks'][number]

const letterOf = (p: Part | undefined): SupersetLetter | undefined => (p && (p.type === 'exercise' || p.type === 'library_exercise') ? p.superset : undefined)

/** Gültige Gruppen: Position → Buchstabe, nur wo mindestens zwei Übungen ihn tragen. */
export function supersetGroups(parts: Part[]): Map<number, SupersetLetter> {
  const count = new Map<SupersetLetter, number>()
  parts.forEach((p) => {
    const l = letterOf(p)
    if (l) count.set(l, (count.get(l) ?? 0) + 1)
  })
  const out = new Map<number, SupersetLetter>()
  parts.forEach((p, i) => {
    const l = letterOf(p)
    if (l && (count.get(l) ?? 0) >= 2) out.set(i, l)
  })
  return out
}

export type SupersetResult = { ok: true; block: StoredTrainingBlock } | { ok: false; error: 'unknown_session' | 'not_linkable' | 'no_letter' }

/**
 * Übung `index` mit der Übung davor zu einem Supersatz verbinden — oder, wenn
 * sie schon verbunden sind, wieder lösen. Nur Übungen mit Sätzen lassen sich verbinden.
 */
export function toggleSupersetWithPrevious(block: StoredTrainingBlock, sessionId: string, index: number, now: string): SupersetResult {
  const s = block.sessions.find((x) => x.id === sessionId)
  if (!s) return { ok: false, error: 'unknown_session' }
  const cur = s.blocks[index]
  const prev = s.blocks[index - 1]
  const linkable = (p: Part | undefined) => p != null && (p.type === 'exercise' || p.type === 'library_exercise')
  if (!linkable(cur) || !linkable(prev)) return { ok: false, error: 'not_linkable' }
  const curL = letterOf(cur)
  const prevL = letterOf(prev)
  let blocks: Part[]
  if (curL && curL === prevL) {
    // Lösen: die Übung verlässt die Gruppe; bleibt die davor allein, verliert auch sie den Buchstaben.
    blocks = s.blocks.map((p, i) => (i === index ? withLetter(p, undefined) : p))
    if (supersetGroups(blocks).get(index - 1) == null) blocks = blocks.map((p, i) => (i === index - 1 ? withLetter(p, undefined) : p))
  } else {
    // Auch ein übrig gebliebener einzelner Buchstabe ist belegt: sonst zieht die neue Gruppe eine fremde Übung mit.
    const used = new Set(s.blocks.map(letterOf))
    const keep = prevL && (supersetGroups(s.blocks).has(index - 1) || s.blocks.every((p, i) => i === index - 1 || i === index || letterOf(p) !== prevL))
    const letter = keep ? prevL : SUPERSET_LETTERS.find((l) => !used.has(l))
    if (!letter) return { ok: false, error: 'no_letter' }
    // Ein bestehender Supersatz nach unten kommt mit, statt auseinanderzufallen.
    const own = supersetGroups(s.blocks).get(index)
    blocks = s.blocks.map((p, i) => (i === index || i === index - 1 || (own != null && letterOf(p) === own) ? withLetter(p, letter) : p))
  }
  return { ok: true, block: { ...block, updatedAt: now, sessions: block.sessions.map((x) => (x.id === sessionId ? { ...x, blocks } : x)) } }
}

function withLetter(p: Part, letter: SupersetLetter | undefined): Part {
  if (p.type !== 'exercise' && p.type !== 'library_exercise') return p
  const { superset: _drop, ...rest } = p
  return (letter ? { ...rest, superset: letter } : rest) as Part
}

/**
 * Welche Übung ist als Nächstes dran? `open[i]` ist die Zahl offener Sätze,
 * `done[i]` die erledigten. Ohne Supersatz: die erste Übung mit offenem Satz.
 * Im Supersatz: in dieser Gruppe die Übung mit den wenigsten erledigten
 * Sätzen (bei Gleichstand die frühere) — so wechseln sie sich ab.
 */
export function nextPart(order: number[], groups: Map<number, SupersetLetter>, open: Record<number, number>, done: Record<number, number>): number | null {
  let first = order.find((i) => (open[i] ?? 0) > 0)
  if (first == null) return null
  // Eine begonnene Gruppe, die vor dieser Übung anfängt, wird erst fertig: sonst
  // schiebt sich eine gelöste Übung dazwischen (A, –, A) in die letzte Runde.
  const at = order.indexOf(first)
  const started = order.find((i) => {
    const l = groups.get(i)
    return (open[i] ?? 0) > 0 && l != null && order.some((j, pos) => pos < at && groups.get(j) === l && (done[j] ?? 0) > 0)
  })
  if (started != null) first = started
  const g = groups.get(first)
  if (!g) return first
  const members = order.filter((i) => groups.get(i) === g && (open[i] ?? 0) > 0)
  return members.reduce((best, i) => ((done[i] ?? 0) < (done[best] ?? 0) ? i : best), members[0])
}

/**
 * Pause nach diesem Satz? Ausserhalb eines Supersatzes immer. Im Supersatz
 * erst, wenn die Runde voll ist: keine andere Übung der Gruppe hat noch
 * einen offenen Satz in dieser Runde (weniger erledigte Sätze als diese).
 */
export function restAfter(part: number, groups: Map<number, SupersetLetter>, open: Record<number, number>, done: Record<number, number>): boolean {
  const g = groups.get(part)
  if (!g) return true
  const mine = done[part] ?? 0
  return ![...groups.entries()].some(([i, l]) => l === g && i !== part && (open[i] ?? 0) > 0 && (done[i] ?? 0) < mine)
}
