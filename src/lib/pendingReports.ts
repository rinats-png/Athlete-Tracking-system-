/**
 * Noch nicht gespeicherte Angaben zu Beschwerden und Rückmeldung
 * (`domain/pendingReport.ts`). Gerätewert wie die laufende Einheit, nicht
 * abgeglichen; `wipeDevice` räumt ihn mit.
 */
import type { PendingReport } from '@/domain/pendingReport'
import { readActiveWorkout, writeActiveWorkout } from '@/lib/activeWorkout'
import { mine } from '@/lib/deviceAccount'
import { readAutoSaved, writeAutoSaved } from '@/lib/workoutPrefs'
import { samePerson, type ActiveWorkout, type Owned, type Person } from '@/domain/activeWorkout'

const KEY = 'kydon.workout.reports.v1'
const EVENT = 'kydon:reports'
/**
 * Gefiltert wird hier nicht nach Alter: eine vorgestellte Uhr löschte sonst beim
 * nächsten Schreiben, was noch sperren muss. Ob sie sperrt, entscheidet der Tag;
 * die Menge begrenzt `writePendingReports`.
 */
export function readPendingReports(): PendingReport[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown
    if (!Array.isArray(v)) return []
    return (v as PendingReport[]).filter((r) => r && typeof r.id === 'string' && typeof r.day === 'string' && typeof r.pain === 'boolean' && Array.isArray(r.sets))
  } catch {
    return []
  }
}

/** Nur die des angemeldeten Kontos: was gezeigt, gefragt und beim Sperren gelesen wird. */
export const ownPendingReports = (): PendingReport[] => readPendingReports().filter((r) => mine(r.owner))

/** `list` ist immer die ganze Ablage (`readPendingReports`), sonst gingen die anderen Konten verloren. */
export function writePendingReports(list: PendingReport[]): void {
  // Höchstens 20 je Konto: eines verdrängt nie die Meldungen eines anderen.
  const kept = list.filter((r, i) => list.slice(i + 1).filter((x) => x.owner === r.owner).length < 20)
  try {
    if (kept.length) localStorage.setItem(KEY, JSON.stringify(kept))
    else localStorage.removeItem(KEY)
  } catch {
    /* Ohne Speicher bleibt nur der Hinweis. */
  }
  window.dispatchEvent(new Event(EVENT))
}

/** Anhängen, ausser dieselbe Meldung liegt schon da (zwei Tabs sichern dieselbe Einheit). */
export function addPendingReport(r: PendingReport): void {
  const list = readPendingReports()
  const same = (x: PendingReport) => JSON.stringify({ ...x, id: '', workoutId: null }) === JSON.stringify({ ...r, id: '', workoutId: null })
  if (!list.some(same)) writePendingReports([...list, r])
}

/**
 * Der Abgleich hat Athleten eine neue Kennung gegeben (`renamed`: alt → neu aus
 * `separate` in `lib/supabase/sync.ts`): Meldungen und laufende Einheit ziehen mit.
 *
 * `ownPool`: im eigenen Bestand ist dieselbe Kennung dieselbe Person; gibt der
 * Abgleich ihr ein anderes `createdAt`, zieht auch das nach. Im Team nie — dort
 * ist es jemand anderes. Der Hinweis nach dem Sichern trägt keine Kennung.
 */
export function followRenamedAthletes(before: Person[], after: Person[], renamed: ReadonlyMap<string, string>, ownPool: boolean): void {
  const moved: [Person, Person][] = []
  for (const a of before) {
    if (after.some((x) => x.id === a.id && x.createdAt === a.createdAt)) continue
    const id = renamed.get(a.id) ?? (ownPool ? a.id : undefined)
    const next = after.find((x) => x.id === id)
    if (next) moved.push([a, next])
  }
  const to = (x: Owned) => moved.find(([a]) => samePerson(x, a))?.[1]
  const follow = <T extends Owned>(x: T): T => {
    const next = to(x)
    return next ? { ...x, athleteId: next.id, ...(x.athleteCreatedAt ? { athleteCreatedAt: next.createdAt } : {}) } : x
  }
  const reports = readPendingReports()
  if (reports.some(to)) writePendingReports(reports.map(follow))
  const rename = (w: ActiveWorkout): ActiveWorkout => ({ ...follow(w), ...(w.parent ? { parent: rename(w.parent) } : {}) })
  const running = readActiveWorkout()
  if (running && (to(running) || (running.parent && to(running.parent)))) writeActiveWorkout(rename(running))
}

/**
 * Zurückspielen und Zurücknehmen: ersetzt wird nur eine leere oder dieselbe
 * Person. Ihre Meldungen gehen auf die neue eigene über (gleiche Kennung, sonst
 * das eigene Profil, sonst die gewählte) — im Zweifel sperren, nie still
 * entsperren. Zurücknehmen ist derselbe Weg in die Gegenrichtung.
 */
export function followRestore(before: Person[], after: { athletes: (Person & { isSelf?: boolean })[]; activeAthleteId: string }): void {
  const own = after.athletes.find((a) => a.isSelf) ?? after.athletes.find((a) => a.id === after.activeAthleteId)
  const renamed = new Map(own ? before.filter((a) => !after.athletes.some((x) => x.id === a.id)).map((a) => [a.id, own.id]) : [])
  followRenamedAthletes(before, after.athletes, renamed, true)
}

/**
 * Löschen heisst auch hier löschen: die Meldungen des angemeldeten Kontos, mit
 * `athlete` nur die dieser Person. Ohne (alles löschen) gehen auch dessen
 * laufende Einheit und der Hinweis mit. Andere Konten behalten ihre.
 */
export function forgetReports(athlete?: Person): void {
  writePendingReports(readPendingReports().filter((r) => !(mine(r.owner) && (!athlete || samePerson(r, athlete)))))
  if (athlete) return
  const running = readActiveWorkout()
  if (running && mine(running.user)) writeActiveWorkout(null)
  const notice = readAutoSaved()
  if (notice && mine(notice.owner)) writeAutoSaved(null)
}

/**
 * Ruft `fn` auch gleich beim Anmelden (ein Schreiben zwischen erstem Zeichnen
 * und Zuhören ginge sonst verloren) und bei Änderungen aus einem anderen Tab:
 * sonst zeigt die Frage eine Meldung, die die Obergrenze schon verdrängt hat.
 */
export function onPendingReportsChange(fn: () => void): () => void {
  const storage = (e: StorageEvent) => {
    if (e.key === KEY) fn()
  }
  window.addEventListener(EVENT, fn)
  window.addEventListener('storage', storage)
  fn()
  return () => {
    window.removeEventListener(EVENT, fn)
    window.removeEventListener('storage', storage)
  }
}
