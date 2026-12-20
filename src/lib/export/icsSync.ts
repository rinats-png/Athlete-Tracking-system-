import type { PlanIcsEvent } from '@/lib/export/ics'

/**
 * «Kalender aktualisieren» ohne Server (Variante a, docs/kalender-erinnerung.md).
 *
 * Eine PWA kann den Gerätekalender nicht selbst ändern; sie kann nur eine
 * neue Datei anbieten. Damit ein erneuter Import die Termine ERSETZT statt
 * verdoppelt, braucht jeder Termin
 *
 * - eine feste UID (`planEventUid`, aus Block, Einheit und Plantermin — nie
 *   zufällig, nie aus dem verschobenen Tag),
 * - eine `SEQUENCE`, die nur steigt, wenn sich der Inhalt ändert, und
 * - `LAST-MODIFIED` mit dem Zeitpunkt dieser Änderung.
 *
 * Dafür merkt sich das Gerät, was zuletzt exportiert wurde: je UID einen
 * Fingerabdruck des Inhalts, den Zähler, den Änderungszeitpunkt und den
 * Termin selbst (für die Absage). Fällt ein exportierter, noch kommender
 * Termin weg (Einheit gestrichen, Block ersetzt), geht er beim nächsten
 * Export als `STATUS:CANCELLED` mit erhöhter `SEQUENCE` mit. Erledigtes und
 * Vergangenes wird weder abgesagt noch neu geschrieben.
 *
 * Rein: kein Speicher, keine Uhr — `today` und `now` werden übergeben; den
 * Merkzettel liest und schreibt `lib/calendarExport.ts`.
 */

export interface ExportedEvent {
  /** Fingerabdruck des exportierten Inhalts. */
  fp: string
  seq: number
  /** Zeitpunkt der letzten inhaltlichen Änderung (ISO). */
  modified: string
  /** Der Termin, wie er exportiert wurde (für die Absage). */
  ev: PlanIcsEvent
  cancelled?: boolean
}

export interface ExportRecord {
  v: 1
  /** Zeitpunkt des letzten Exports (ISO). */
  at: string
  events: Record<string, ExportedEvent>
}

/**
 * Feste UID eines Termins. Wochentagspläne: wie bisher Block, Einheit und
 * Plantermin (ein verschobener Termin behält seine UID). Rotation: der
 * Plantermin wandert dort mit dem heutigen Tag, darum Einheit und Blockwoche.
 */
export function planEventUid(blockId: string, sessionId: string, planned: string, week: number, rotation: boolean): string {
  return rotation ? `${blockId}-${sessionId}-w${week}` : `${blockId}-${sessionId}-${planned}`
}

/** FNV-1a (32 Bit) als Hex — reicht, um Änderungen zu erkennen; kein Schutz. */
function hash(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

/** Fingerabdruck dessen, was im Kalender sichtbar ist (ohne Zähler und Zeitstempel). */
export function eventFingerprint(e: PlanIcsEvent): string {
  return hash(JSON.stringify([e.date, e.time ?? null, e.durationMin ?? null, e.title, e.description, e.alarm ? [e.alarm.minutesBefore, e.alarm.dayAt] : null]))
}

/** Fingerabdruck des ganzen Exports (zur Anzeige und Prüfung). */
export function exportFingerprint(record: ExportRecord | null): string | null {
  if (!record) return null
  return hash(JSON.stringify(Object.keys(record.events).sort().map((k) => [k, record.events[k].fp, record.events[k].cancelled ? 1 : 0])))
}

export interface ExportPlan {
  /** Was in die Datei geht: offene Termine, dann Absagen. */
  events: PlanIcsEvent[]
  /** Der neue Merkzettel nach diesem Export. */
  record: ExportRecord
  /** Termine mit neuem oder geändertem Inhalt bzw. neue Absagen. */
  changed: number
  cancelled: number
}

/**
 * Den Export rechnen.
 *
 * @param current offene, kommende Termine (heute und später), wie sie in die Datei sollen
 * @param keep UIDs aller Termine, die es im Plan noch gibt (auch erledigt oder vergangen) — sie werden nie abgesagt
 * @param prev der Merkzettel des letzten Exports (oder null)
 */
export function planExport(current: PlanIcsEvent[], keep: ReadonlySet<string>, prev: ExportRecord | null, today: string, now: string): ExportPlan {
  const before = prev?.events ?? {}
  const events: PlanIcsEvent[] = []
  const record: ExportRecord = { v: 1, at: now, events: {} }
  let changed = 0
  let cancelled = 0
  const seen = new Set<string>()
  for (const e of current) {
    seen.add(e.uid)
    const fp = eventFingerprint(e)
    const old = before[e.uid]
    const same = old != null && old.fp === fp && !old.cancelled
    const seq = old == null ? 0 : same ? old.seq : old.seq + 1
    const modified = same ? old.modified : now
    if (!same) changed++
    record.events[e.uid] = { fp, seq, modified, ev: strip(e) }
    events.push({ ...e, sequence: seq, lastModified: modified, cancelled: false })
  }
  for (const [uid, old] of Object.entries(before)) {
    if (seen.has(uid) || keep.has(uid) || old.ev.date < today) continue
    // Weggefallen: absagen (einmal mit erhöhtem Zähler; danach unverändert wiederholen).
    const seq = old.cancelled ? old.seq : old.seq + 1
    const modified = old.cancelled ? old.modified : now
    if (!old.cancelled) {
      changed++
      cancelled++
    }
    record.events[uid] = { ...old, seq, modified, cancelled: true }
    events.push({ ...old.ev, sequence: seq, lastModified: modified, cancelled: true, alarm: null })
  }
  return { events, record, changed, cancelled }
}

/**
 * Hat sich der Plan seit dem letzten Export geändert? Ohne früheren Export:
 * nein (es gibt nichts zu aktualisieren). Vergangenes und Erledigtes zählt
 * nicht — nur, was im Kalender jetzt falsch stünde.
 */
export function exportPending(current: PlanIcsEvent[], keep: ReadonlySet<string>, prev: ExportRecord | null, today: string): boolean {
  if (!prev) return false
  return planExport(current, keep, prev, today, prev.at).changed > 0
}

const strip = (e: PlanIcsEvent): PlanIcsEvent => ({ uid: e.uid, date: e.date, title: e.title, description: e.description, time: e.time ?? null, durationMin: e.durationMin ?? null, alarm: e.alarm ?? null })

/** Gespeicherten Merkzettel prüfen; was nicht passt, gilt als «kein Export». */
export function parseExportRecord(raw: unknown): ExportRecord | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (o.v !== 1 || typeof o.at !== 'string' || !o.events || typeof o.events !== 'object') return null
  const events: Record<string, ExportedEvent> = {}
  for (const [uid, x] of Object.entries(o.events as Record<string, unknown>)) {
    const e = x as Partial<ExportedEvent> | null
    const ev = e?.ev as Partial<PlanIcsEvent> | undefined
    if (!e || typeof e.fp !== 'string' || typeof e.seq !== 'number' || typeof e.modified !== 'string' || !ev || typeof ev.date !== 'string' || typeof ev.title !== 'string') continue
    events[uid] = { fp: e.fp, seq: Math.max(0, Math.floor(e.seq)), modified: e.modified, ev: strip({ uid, date: ev.date, title: ev.title, description: typeof ev.description === 'string' ? ev.description : '', time: typeof ev.time === 'string' ? ev.time : null, durationMin: typeof ev.durationMin === 'number' ? ev.durationMin : null, alarm: null }), ...(e.cancelled ? { cancelled: true } : {}) }
  }
  return { v: 1, at: o.at, events }
}
