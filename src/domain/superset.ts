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
 * sie schon verbunden sind, wieder lösen. Bestehende Partner beider Übungen
 * bleiben dabei: Aus zwei Gruppen wird eine. Nur Übungen mit Sätzen lassen sich verbinden.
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
    // Nur gültige Gruppen zählen; übrig gebliebene einzelne Buchstaben fallen dabei weg.
    const groups = supersetGroups(s.blocks)
    const used = new Set(groups.values())
    const mine = groups.get(index)
    const letter = groups.get(index - 1) ?? mine ?? SUPERSET_LETTERS.find((l) => !used.has(l))
    if (!letter) return { ok: false, error: 'no_letter' }
    blocks = s.blocks.map((p, i) => withLetter(p, i === index || i === index - 1 || (mine != null && groups.get(i) === mine) ? letter : groups.get(i)))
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
 * `done[i]` die erledigten Arbeitssätze. Ohne Supersatz: die erste Übung mit offenem Satz.
 * Im Supersatz: in dieser Gruppe die Übung mit den wenigsten erledigten
 * Sätzen (bei Gleichstand die frühere) — so wechseln sie sich ab. Die Gruppe steht
 * an der Stelle ihrer ersten Übung und wird fertig, bevor eine Übung dazwischen drankommt.
 * `warm[i]`: der nächste offene Satz ist ein Aufwärmsatz; die kommen vor den Runden dran.
 */
export function nextPart(order: number[], groups: Map<number, SupersetLetter>, open: Record<number, number>, done: Record<number, number>, warm: Record<number, boolean> = {}): number | null {
  const place = (i: number) => (groups.has(i) ? order.findIndex((x) => groups.get(x) === groups.get(i)) : order.indexOf(i))
  const first = order.filter((i) => (open[i] ?? 0) > 0).sort((a, b) => place(a) - place(b))[0]
  if (first == null) return null
  const g = groups.get(first)
  if (!g) return first
  const members = order.filter((i) => groups.get(i) === g && (open[i] ?? 0) > 0)
  const warming = members.find((i) => warm[i])
  if (warming != null) return warming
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
