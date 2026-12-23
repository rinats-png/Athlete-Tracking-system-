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
 * Meldungen und laufende Einheit auf eine andere Person umschreiben; `report`
 * und `unit` sagen je Eintrag, auf welche.
 */
function relocate(report: (r: PendingReport) => Person | undefined, unit: (w: ActiveWorkout) => Person | undefined): void {
  const follow = <T extends Owned>(x: T, next: Person | undefined): T => (next ? { ...x, athleteId: next.id, ...(x.athleteCreatedAt ? { athleteCreatedAt: next.createdAt } : {}) } : x)
  const reports = readPendingReports()
  if (reports.some(report)) writePendingReports(reports.map((r) => follow(r, report(r))))
  const rename = (w: ActiveWorkout): ActiveWorkout => ({ ...follow(w, unit(w)), ...(w.parent ? { parent: rename(w.parent) } : {}) })
  const running = readActiveWorkout()
  if (running && (unit(running) || (running.parent && unit(running.parent)))) writeActiveWorkout(rename(running))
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
    if (present(after, a)) continue
    const id = renamed.get(a.id) ?? (ownPool ? a.id : undefined)
    const next = after.find((x) => x.id === id)
    if (next) moved.push([a, next])
  }
  const to = (x: Owned) => moved.find(([a]) => samePerson(x, a))?.[1]
  relocate(to, to)
}

const present = (list: Person[], a: Person) => list.some((x) => x.id === a.id && x.createdAt === a.createdAt)

/**
 * Wen beim Zurückspielen eine Person aus der Sicherung ersetzt hat (steht im
 * Wiederherstellungspunkt). `own`: die neue ist die eigene; `reports` und
 * `units` (Startzeit laufender Einheiten): was dabei mit wegzog.
 */
export type Replaced = { from: Person; to: Person; own: boolean; reports: string[]; units?: number[] }

/**
 * Ersetzt wird nur eine leere oder dieselbe Person. Ihre Nachfolgerin ist die
 * mit gleicher Kennung, sonst das eigene Profil, sonst die gewählte: im Zweifel
 * sperren, nie still entsperren.
 */
export function replacedBy(before: Person[], after: { athletes: (Person & { isSelf?: boolean })[]; activeAthleteId: string }): Replaced[] {
  const own = after.athletes.find((a) => a.isSelf) ?? after.athletes.find((a) => a.id === after.activeAthleteId)
  const running = readActiveWorkout()
  return before.filter((a) => !present(after.athletes, a)).flatMap((a) => {
    const to = after.athletes.find((x) => x.id === a.id) ?? own
    if (!to) return []
    const reports = readPendingReports().filter((r) => samePerson(r, a)).map((r) => r.id)
    const units = [running, running?.parent].flatMap((w) => (w && samePerson(w, a) ? [w.startedAt] : []))
    return [{ from: { id: a.id, createdAt: a.createdAt }, to: { id: to.id, createdAt: to.createdAt }, own: to.id === a.id || to.isSelf === true, reports, units }]
  })
}

export function followRestore(replaced: Replaced[]): void {
  const to = (x: Owned) => replaced.find((p) => samePerson(x, p.from))?.to
  relocate(to, to)
}

/**
 * Zurücknehmen: nur die gemerkten Paare, und nur wo die alte Person wieder da
 * und die neue weg ist. Alle anderen Meldungen bleiben, wo sie sind. War die
 * neue nicht die eigene, kehrt nur zurück, was mit ihr gekommen war.
 */
export function followUndo(replaced: Replaced[], after: Person[]): void {
  const back = replaced.filter((p) => present(after, p.from) && !present(after, p.to))
  relocate(
    (r) => back.find((p) => samePerson(r, p.to) && (p.own || p.reports.includes(r.id)))?.from,
    (w) => back.find((p) => samePerson(w, p.to) && (p.own || p.units?.includes(w.startedAt)))?.from,
  )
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
