import { withoutPainMarks } from '@/domain/adaptation'
import { LIST_OF, entryStanding, withdrawalsOf, withoutWithdrawnSince } from '@/domain/healthConsent'
import { QUARANTINE_KEY } from '@/lib/supabase/syncState'
import { changeSnapshots } from './backup'
import type { StoredData, StoredHealth } from './localStore'
import { HEALTH_CATEGORIES, type HealthCategory } from './schema'
import type { StoredQuarantineEntry } from './quarantine'

/**
 * Widerrufenes geht auch aus den Kopien auf dem Gerät: aus dem Stand vor einer
 * Wiederherstellung, aus den Sicherungen mit Ungesendetem und aus den
 * abgewiesenen Rohwerten. Die laufende Zweitschrift folgt dem Bestand selbst.
 *
 * DER FEHLER, DEN DAS BEHEBT: der Widerruf räumte Bestand, Server und Freigaben.
 * Der Stand vor einer Wiederherstellung behielt die Laborwerte, bis drei neuere
 * ihn verdrängten.
 *
 * Gemessen wird an der Person, nicht am Konto: eine Kopie, die für ein anderes
 * Konto wartet, enthält vielleicht dieselbe. Es läuft nach jedem Widerruf und bei
 * jedem Start noch einmal; so kommt auch dran, was beim letzten Mal liegen blieb.
 */
export async function clearWithdrawn(data: StoredData): Promise<void> {
  const now = new Map(data.athletes.filter((a) => withdrawalsOf(a.health).length > 0).map((a) => [a.id, a.health]))
  if (now.size === 0) return
  clearQuarantined(now)
  const clean = <T,>(copy: T): T => {
    const athletes = (copy as Partial<StoredData> | null)?.athletes
    if (!Array.isArray(athletes)) return copy
    let changed = false
    const next = athletes.map((a) => {
      const known = now.get(a.id)
      const health = known && a.health?.consents ? withoutWithdrawnSince(a.health, known) : a.health
      if (health === a.health) return a
      changed = true
      return { ...a, health }
    })
    return changed ? { ...copy, athletes: next } : copy
  }
  await eachCopy(clean)
}

/** Dasselbe für Beschwerden, die an erledigten Einheiten angekreuzt waren und beim Widerruf mit gelöscht wurden. */
export async function clearPainMarks(athleteId: string): Promise<void> {
  await eachCopy((copy) => {
    const athletes = (copy as Partial<StoredData> | null)?.athletes
    if (!Array.isArray(athletes)) return copy
    let changed = false
    const next = athletes.map((a) => {
      if (a.id !== athleteId || !Array.isArray(a.trainingBlocks)) return a
      const trainingBlocks = withoutPainMarks(a.trainingBlocks)
      if (trainingBlocks === a.trainingBlocks) return a
      changed = true
      return { ...a, trainingBlocks }
    })
    return changed ? { ...copy, athletes: next } : copy
  })
}

/** Jede Kopie einmal: der Stand vor einer Wiederherstellung steckt eine Ebene tiefer. */
async function eachCopy(clean: <T>(copy: T) => T): Promise<void> {
  await changeSnapshots((value) => {
    const before = (value as { before?: StoredData } | null)?.before
    if (!before) return clean(value)
    const left = clean(before)
    return left === before ? value : { ...(value as object), before: left }
  })
}

const isObject = (v: unknown): v is Record<string, unknown> => v != null && typeof v === 'object' && !Array.isArray(v)

/** Rohwerte haben kein Schema bestanden: hier zählt nur, was an ihnen lesbar ist. */
function clearQuarantined(now: Map<string, StoredHealth>): void {
  const clean = (entry: StoredQuarantineEntry): StoredQuarantineEntry | null => {
    const health = now.get(String(entry.id).split('/')[0])
    if (!health) return entry
    /** `undefined`: nichts davon gilt noch. */
    const left = (category: HealthCategory, raw: unknown): unknown => {
      if (Array.isArray(raw)) return raw.filter((e) => left(category, e) !== undefined)
      return entryStanding(health, category, isObject(raw) ? raw : null) === 'ended' ? undefined : raw
    }
    const inHealth = (raw: unknown): unknown =>
      isObject(raw) ? HEALTH_CATEGORIES.reduce((h, c) => (LIST_OF[c] in h ? { ...h, [LIST_OF[c]]: left(c, h[LIST_OF[c]]) } : h), raw) : raw
    const category = HEALTH_CATEGORIES.find((c) => entry.kind === `health.${LIST_OF[c]}`)
    const raw = category ? left(category, entry.raw) : entry.kind === 'health' ? inHealth(entry.raw) : entry.kind === 'athlete' && isObject(entry.raw) && 'health' in entry.raw ? { ...entry.raw, health: inHealth(entry.raw.health) } : entry.raw
    return raw === undefined ? null : { ...entry, raw }
  }
  try {
    for (const key of Object.keys(localStorage).filter((k) => k.startsWith(QUARANTINE_KEY))) {
      const text = localStorage.getItem(key) ?? '[]'
      const next = JSON.stringify((JSON.parse(text) as StoredQuarantineEntry[]).map(clean).filter((e) => e != null))
      if (next === '[]') localStorage.removeItem(key)
      else if (next !== text) localStorage.setItem(key, next)
    }
  } catch {
    /* Nicht zu lesen: dann auch nicht zu ordnen. */
  }
}
