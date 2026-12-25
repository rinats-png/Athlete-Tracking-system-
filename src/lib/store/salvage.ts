import type { z } from 'zod'
import { walkTrail, type TrailStep } from '@/domain/keepSetAside'

/**
 * Rettung eines Bestands, der die Prüfung nicht besteht.
 *
 * EIN UNZULÄSSIGER WERT DARF NUR DEN BETROFFENEN EINTRAG KOSTEN. Die frühere
 * Rettung baute jeden Athleten aus Profil, Gewichten, Terminen und Ergebnissen
 * neu auf; Tagebuch, Training, Gesundheit, Testtage, Pläne und Notizen waren
 * beim nächsten Speichern weg. Hier wird statt dessen nur die Stelle angefasst,
 * die die Prüfung beanstandet, und dann neu geprüft:
 *
 *   unmögliche Zahl      → leer (wo leer erlaubt ist)
 *   zu langer Freitext   → gekürzt
 *   zu grosses Bild      → leer (wo leer erlaubt ist), nie angeschnitten
 *   Einwilligung         → gilt ganz oder gar nicht: Ist ein Teil unlesbar,
 *                          etwa der Widerruf, gilt sie als nicht erteilt
 *   zu lange Liste       → Überzähliges beiseite
 *   sonst                → der kleinste Eintrag drumherum beiseite,
 *                          ausserhalb von Listen das einzelne Feld auf Vorgabe
 *
 * Nichts davon wird gelöscht: jeder ursprüngliche Wert steht in `setAside`.
 * Ein Athlet selbst wird nie entfernt, solange er ein Objekt ist.
 */
export interface SetAside {
  /** Bereich und Kennung für die Meldung und die gesicherte Datei. */
  kind?: string
  id?: string
  athleteId: string | null
  /** Stelle im Bestand, etwa `athletes.0.results.3`. */
  path: string
  reason: string
  /** Der Wert, wie er gespeichert war. */
  raw: unknown
  /** Derselbe Weg ab dem Athleten, über Kennungen statt Plätze (domain/keepSetAside.ts). */
  trail?: TrailStep[]
  /** Was an der Stelle zurückblieb. */
  left?: unknown
}

/**
 * Beschreibender Freitext, der gekürzt lesbar bleibt. Alles andere — Bilder,
 * Kennungen, Dosen, gespeicherte Pläne — wäre angeschnitten falsch oder
 * zerstört. Der Satz des Trainers in einem Schwerpunkt ist eine Anweisung;
 * ohne sein Ende kann er das Gegenteil sagen, deshalb geht er als Ganzes beiseite.
 */
const FREE_TEXT = new Set([
  'name', 'firstName', 'lastName', 'title', 'note', 'notes', 'label', 'goal', 'constraints', 'organisation', 'footer', 'sport', 'position',
  'surface', 'equipment', 'trainingStatus', 'tester', 'deviation', 'abortReason', 'device', 'gear', 'lab', 'customName', 'toName', 'grantedBy',
  'observation', 'decision', 'rationale', 'expected', 'actual', 'description', 'reason',
])
const mayTruncate = (path: Step[]) => FREE_TEXT.has(String(path[path.length - 1])) && path[2] !== 'focuses'

export interface Salvage<T> {
  data: T
  /** Geleerte Zahlen. */
  repaired: { where: string; field: string; value: number }[]
  /** Alles übrige, das aus dem Bestand genommen oder ersetzt wurde. */
  removed: SetAside[]
  /** Die geleerten Zahlen samt Stelle — ebenfalls zum Aufbewahren. */
  emptied: SetAside[]
}

type Step = string | number
type Node = any

export function salvage<T>(
  working: unknown,
  schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: z.ZodError } },
  fallbackAthlete: () => unknown,
): Salvage<T> | null {
  // Nicht über JSON: das machte aus Infinity still ein «leer».
  const copy: Node = structuredClone(working)
  // Abbild → Ursprung: nach dem Entfernen verschieben sich die Plätze, und
  // beiseitegelegt wird der Eintrag, wie er war.
  const original = new WeakMap<object, unknown>()
  const map = (a: Node, b: Node) => {
    if (!a || typeof a !== 'object') return
    original.set(a, b)
    for (const key of Object.keys(a)) map(a[key], b?.[key])
  }
  map(copy, working)

  const repaired: Salvage<T>['repaired'] = []
  const removed: SetAside[] = []
  const emptied: SetAside[] = []
  // Zu jeder geleerten Zahl ihr Halter: fällt der später ganz heraus, wird sie
  // nicht als «geleert» gemeldet.
  const holders: object[] = []
  const rawOf = (v: unknown) => (v && typeof v === 'object' ? original.get(v) ?? v : v)

  for (let round = 0; round < 200; round++) {
    const parsed = schema.safeParse(copy)
    if (parsed.success) {
      const present = new Set<unknown>()
      const walk = (node: Node) => {
        if (!node || typeof node !== 'object') return
        present.add(node)
        Object.values(node).forEach(walk)
      }
      walk(copy)
      for (const e of [...removed, ...emptied]) {
        if (!e.trail) continue
        const athlete = (parsed.data as Node).athletes?.find((a: Node) => a.id === e.athleteId)
        const left = walkTrail(athlete, e.trail)
        if (left !== undefined) e.left = structuredClone(left)
      }
      return { data: parsed.data, repaired: repaired.filter((_, i) => present.has(holders[i])), removed, emptied }
    }

    let changed = false
    // Erst alle Stellen bestimmen, dann ändern: die Pfade gelten für den
    // Stand, der eben geprüft wurde.
    const drops = new Map<Node[], Set<unknown>>()
    const edits: (() => void)[] = []

    for (const issue of parsed.error.issues) {
      const path = issue.path as Step[]
      const chain: Node[] = [copy]
      for (const step of path) chain.push(chain[chain.length - 1]?.[step])
      const athleteId = path[0] === 'athletes' && typeof path[1] === 'number' ? String(chain[2]?.id ?? `athlete-${path[1] + 1}`) : null
      const trailTo = (depth: number): TrailStep[] | undefined => {
        if (athleteId == null) return undefined
        const steps: TrailStep[] = []
        for (let i = 2; i < depth; i++) {
          const id = Array.isArray(chain[i]) ? chain[i + 1]?.id : null
          if (typeof path[i] === 'string') steps.push(path[i] as string)
          else if (typeof id === 'string') steps.push({ id })
          else return undefined
        }
        return steps
      }
      const note = (depth: number, raw: unknown): SetAside => ({ athleteId, path: path.slice(0, depth).join('.'), reason: `${path.join('.') || '(Wurzel)'}: ${issue.message}`, raw, trail: trailTo(depth) })
      const value = chain[path.length]
      const parent = chain[path.length - 1]
      const key = path[path.length - 1]
      const limit = Number((issue as { maximum?: unknown }).maximum)

      const tooLongText = issue.code === 'too_big' && typeof value === 'string'
      const consentRow = path[2] === 'health' && path[3] === 'consents' && path.length > 5
      if (path[0] === 'athletes' && path[2] === 'consent' && path.length > 3 && !(tooLongText && key === 'grantedBy')) {
        const holder = chain[2]
        edits.push(() => {
          if (!('consent' in holder)) return
          removed.push(note(3, rawOf(holder.consent)))
          delete holder.consent
        })
        continue
      }
      if (!consentRow && path.length > 0 && Number.isFinite(value) && (issue.code === 'too_big' || issue.code === 'too_small' || (issue.code === 'invalid_type' && /number|int/.test(String((issue as { expected?: unknown }).expected))))) {
        let where = ''
        for (const node of chain.slice(1, -1)) {
          const label = node?.title || node?.plannedOn || node?.day || node?.performedAt?.slice?.(0, 10) || node?.name
          if (typeof label === 'string' && label) where = label
        }
        edits.push(() => {
          parent[key] = null
          repaired.push({ where, field: String(key), value: value as number })
          holders.push(parent)
          emptied.push(note(path.length, value))
        })
        continue
      }
      if (tooLongText && !consentRow && !mayTruncate(path)) {
        // Das Kleinste leeren, das leer sein darf: ein Bild kostet nicht das Ergebnis, an dem es hängt.
        let entry = path.length
        while (entry > 0 && typeof path[entry - 1] !== 'number') entry--
        let depth = 0
        for (let i = path.length; i > entry && depth === 0; i--) {
          const holder = chain[i - 1]
          const field = path[i - 1]
          const was = holder[field]
          holder[field] = null
          const again = schema.safeParse(copy)
          holder[field] = was
          if (again.success || !again.error.issues.some((x) => path.slice(0, i).every((step, n) => x.path[n] === step))) depth = i
        }
        if (depth > 0) {
          const at = depth
          edits.push(() => {
            const field = path[at - 1]
            if (chain[at - 1][field] === null) return
            removed.push(note(at, rawOf(chain[at])))
            chain[at - 1][field] = null
          })
          continue
        }
      }
      if (path.length > 0 && issue.code === 'too_big' && limit >= 0 && ((tooLongText && mayTruncate(path)) || Array.isArray(value)) && value.length > limit) {
        edits.push(() => {
          removed.push(note(path.length, typeof value === 'string' ? value : value.slice(limit).map(rawOf)))
          parent[key] = value.slice(0, limit)
        })
        continue
      }

      // Athlet: die Pflichtfelder ohne Vorgabe bekommen einen Ersatz.
      if (path[0] === 'athletes' && path.length === 3 && (key === 'id' || key === 'createdAt' || key === 'profile')) {
        edits.push(() => {
          if (value !== undefined) removed.push(note(3, rawOf(value)))
          parent[key] = key === 'id' ? `athlete-${(path[1] as number) + 1}` : key === 'createdAt' ? new Date().toISOString() : {}
        })
        continue
      }
      if (path.length === 1 && key === 'activeAthleteId') {
        edits.push(() => void (copy.activeAthleteId = String(copy.athletes?.[0]?.id ?? 'athlete-1')))
        continue
      }
      if (path.length === 1 && key === 'athletes') {
        edits.push(() => {
          if (value !== undefined) removed.push(note(1, rawOf(value)))
          copy.athletes = [fallbackAthlete()]
        })
        continue
      }

      // Der kleinste Eintrag einer Liste, der die Stelle enthält. Athleten
      // selbst zählen nicht — ausser der Platz enthält gar kein Objekt.
      let done = false
      for (let i = path.length - 1; i >= 0 && !done; i--) {
        const list = chain[i]
        if (!Array.isArray(list)) continue
        const element = chain[i + 1]
        if (path[0] === 'athletes' && i === 1 && element && typeof element === 'object' && !Array.isArray(element)) break
        const set = drops.get(list) ?? new Set<unknown>()
        drops.set(list, set)
        if (!set.has(path[i])) {
          set.add(path[i])
          removed.push(note(i + 1, rawOf(element)))
          changed = true
        }
        done = true
      }
      if (done) continue

      // Ausserhalb von Listen: das Feld auf seine Vorgabe setzen. Fehlt es
      // schon, ist die Ebene darüber an der Reihe.
      for (let i = path.length; i > 0; i--) {
        const holder = chain[i - 1]
        const field = path[i - 1]
        if (!holder || typeof holder !== 'object' || Array.isArray(holder) || !(field in holder)) continue
        if (path[0] === 'athletes' && i <= 2) break
        edits.push(() => {
          if (!(field in holder)) return
          removed.push(note(i, rawOf(holder[field])))
          delete holder[field]
        })
        break
      }
    }

    for (const edit of edits) {
      edit()
      changed = true
    }
    for (const [list, indices] of drops) for (const i of [...(indices as Set<number>)].sort((a, b) => b - a)) list.splice(i, 1)
    // Ein Bestand ohne Athleten wäre nicht darstellbar.
    if (Array.isArray(copy.athletes) && copy.athletes.length === 0) {
      copy.athletes.push(fallbackAthlete())
      changed = true
    }
    if (!changed) return null
  }
  return null
}
