/**
 * Erkennt Plandateien, die der frühere Export verfälscht hat (gespeicherte
 * Vorlagen und zugewiesene Pläne).
 *
 * Der alte Export aus einem Bibliotheksplan ließ Ausdauerteile weg und machte
 * aus «30 s», «20 m» oder «8–10» eine Wiederholungszahl (30, 20, 8). Die Datei
 * selbst sagt das nicht. Erkennbar ist es nur im Vergleich mit dem
 * Bibliotheksplan: gleiche Einheit (Titel), gleiche Übung (Name).
 *
 * Gemeldet wird nur, was sich so belegen lässt. Umbenannte Einheiten oder
 * Übungen bleiben unerkannt. Gelöscht oder geändert wird nichts.
 */
export interface SuspectReference {
  /** Titel der Einheit, wie er in der Datei steht. */
  title: string
  conditioning: boolean
  exercises: { name: string; reps: string | null }[]
}

export interface PlanSuspicion {
  /** Einheiten, denen der Ausdauerteil fehlt. */
  conditioning: string[]
  /** Übungen, bei denen aus einer Angabe mit Einheit oder Spanne eine Zahl wurde. */
  dose: { exercise: string; original: string; now: number }[]
}

/** Ab dieser Dateifassung stehen Ausdauerteile, Zeiten und Spannen eigens in der Datei; der alte Fehler betrifft sie nicht. */
const LOSSLESS_VERSION = 2

interface FileSession {
  title?: unknown
  ruleId?: unknown
  exercises?: { name?: unknown; reps?: unknown }[]
}

const plain = (reps: string) => /^\s*\d+\s*$/.test(reps)

/** `plan` ist der Text einer Plandatei oder ihr geparster Inhalt. `null` = nichts Belegbares gefunden. */
export function planSuspicion(plan: unknown, references: SuspectReference[]): PlanSuspicion | null {
  let file = plan as { version?: unknown; sessions?: FileSession[] } | null
  if (typeof plan === 'string') {
    try {
      file = JSON.parse(plan)
    } catch {
      return null
    }
  }
  // Nur Fassung 1 kann verfälscht sein. Fassung 2 führt die Teile anders und verliert nichts.
  if (!file || file.version !== 1 || !Array.isArray(file.sessions)) return null
  if (typeof file.version === 'number' && file.version >= LOSSLESS_VERSION) return null

  const byTitle = new Map<string, SuspectReference[]>()
  for (const r of references) {
    const key = r.title.slice(0, 60)
    byTitle.set(key, [...(byTitle.get(key) ?? []), r])
  }

  const conditioning = new Set<string>()
  const dose = new Map<string, PlanSuspicion['dose'][number]>()
  for (const s of file.sessions) {
    if (s?.ruleId || typeof s?.title !== 'string') continue
    const candidates = byTitle.get(s.title)
    if (!candidates) continue
    // Derselbe Titel steht in mehreren Wochen: erst wenn jede Fassung Ausdauer hat, fehlt sie sicher.
    if (candidates.every((c) => c.conditioning)) conditioning.add(s.title)
    for (const e of Array.isArray(s.exercises) ? s.exercises : []) {
      if (typeof e?.name !== 'string' || typeof e.reps !== 'number') continue
      const originals = candidates.flatMap((c) => c.exercises).filter((x) => x.name.slice(0, 60) === e.name).flatMap((x) => (x.reps == null ? [] : [x.reps]))
      if (originals.some((r) => plain(r) && Number(r) === e.reps)) continue
      const original = originals.find((r) => !plain(r) && Number.parseInt(r, 10) === e.reps)
      if (original) dose.set(`${e.name}|${original}`, { exercise: e.name, original, now: e.reps })
    }
  }
  if (conditioning.size === 0 && dose.size === 0) return null
  return { conditioning: [...conditioning], dose: [...dose.values()] }
}
