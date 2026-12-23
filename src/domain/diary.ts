import type { StoredDiaryEntry, StoredDiarySession } from '@/lib/store/localStore'

/**
 * Das Tagebuch rechnen — Schicht S1 aus docs/ausbau.md.
 *
 * Alles hier ist BESCHREIBUNG, nichts ist Bewertung. Es gibt keine Ampel,
 * keine Schwelle, keine Empfehlung (§81). Die Zahlen sagen, was war; was
 * daraus folgt, sagt ein Mensch.
 *
 * Die Formeln stammen aus dem Coaching-System v4.0.0 und sind gegen dessen
 * Testbericht geprüft (Soll-Werte in tests/diary.spec.ts):
 *
 *   Session-Last   Dauer (min) × Session-RPE      Foster et al. 2001 (sRPE)
 *   Tageslast      Summe der Session-Lasten
 *   Wochenlast     Summe über sieben Tage
 *   Belastungs-    7-Tage-Mittel / 28-Tage-Mittel  «acute:chronic», hier NUR
 *   verhältnis                                      als beschreibender Quotient
 *
 * Die Einheit der Last ist dimensionslos («AU»). Sie ist nur innerhalb
 * EINER Person vergleichbar — ein RPE von 7 heisst bei zwei Menschen nicht
 * dasselbe. Deshalb gibt es hier keinen Vergleich zwischen Athleten.
 */

/**
 * Session-Last nach Foster: Dauer in Minuten mal Session-RPE (1–10).
 *
 * RPE «nicht erfasst» (`rpe: null`, ab Version 48, etwa eine vergessene
 * Einheit): keine Last — 0 hier heisst «nicht zählbar», nicht «leicht». Die
 * Anzeige nennt solche Einheiten ausdrücklich (`isRpeMissing`).
 */
export function sessionLoad(session: Pick<StoredDiarySession, 'durationMin' | 'rpe'>): number {
  // Ohne RPE steht hier 0: «Belastung null angegeben» (loadZero) oder nicht zählbar (isRpeMissing).
  return session.rpe == null ? 0 : session.durationMin * session.rpe
}

/** Ob die Anstrengung dieser Einheit nicht erfasst ist (dann keine Last). «Belastung null» ist erfasst. */
export function isRpeMissing(session: Pick<StoredDiarySession, 'rpe' | 'loadZero'>): boolean {
  return session.rpe == null && session.loadZero !== true
}

/** Last eines Tages: Summe aller Einheiten. Ohne Einheit: 0 — das ist eine echte Null. */
export function dayLoad(entry: Pick<StoredDiaryEntry, 'sessions'>): number {
  return entry.sessions.reduce((sum, s) => sum + sessionLoad(s), 0)
}

/**
 * Der KALENDERTAG eines Zeitpunkts in Ortszeit — «heute» aus Sicht des
 * Menschen, der vor dem Gerät steht.
 *
 * Gebraucht überall, wo aus der Uhr ein Tag wird, an den etwas gebucht wird
 * (Tagebuch, Trainingslog, Plantermin, Wochenleiste). `toDay` liefert den
 * UTC-Tag; der weicht in Berlin zwischen Mitternacht und 1 Uhr (Sommerzeit
 * 2 Uhr) um einen Tag ab, in New York ab 19/20 Uhr, in Tokio bis 9 Uhr
 * morgens — eine Einheit am Abend in New York stand sonst am nächsten Tag,
 * ein Lauf aus dem Uhrenimport (Ortszeit) aber am richtigen (R11.5).
 *
 * `timeZone` (IANA, etwa `Europe/Berlin`) nur für Prüffälle und Importe mit
 * fremder Zone; ohne Angabe gilt die Zeitzone des Geräts. Tagesarithmetik
 * auf «JJJJ-MM-TT» bleibt in UTC (`toDay`, `shiftDay`): dort ist sie
 * eindeutig und kennt keine Zeitumstellung.
 */
const zoneFormats = new Map<string, Intl.DateTimeFormat>()
export function localDay(at: Date = new Date(), timeZone?: string): string {
  if (timeZone) {
    let format = zoneFormats.get(timeZone)
    if (!format) zoneFormats.set(timeZone, (format = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })))
    const parts = format.formatToParts(at)
    const part = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
    return `${part('year')}-${part('month')}-${part('day')}`
  }
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`
}

/** YYYY-MM-DD eines Zeitpunkts, in UTC — für Tagesarithmetik; «heute» kommt aus {@link localDay}. */
export function toDay(at: Date): string {
  return at.toISOString().slice(0, 10)
}

/** Tagesarithmetik auf «JJJJ-MM-TT» (UTC, ohne Zeitumstellung): `shiftDay(localDay(), -7)` = vor einer Woche. */
export function shiftDay(day: string, deltaDays: number): string {

  return toDay(new Date(Date.parse(`${day}T00:00:00Z`) + deltaDays * 86_400_000))
}

/** Eintrag eines Tages, oder null. */
export function entryOn(entries: StoredDiaryEntry[], day: string): StoredDiaryEntry | null {
  return entries.find((e) => e.day === day) ?? null
}

/**
 * Die Einträge eines Fensters, als Liste je Tag — MIT Lücken als null.
 *
 * Die Lücke steht in der Liste, weil sie im Diagramm stehen muss. Eine
 * Liste nur der vorhandenen Tage machte aus einer Woche ohne Eintrag eine
 * ruhige Kurve (§89: leer ist nicht null).
 */
export function window(
  entries: StoredDiaryEntry[],
  endDay: string,
  days: number,
): { day: string; entry: StoredDiaryEntry | null }[] {
  const byDay = new Map(entries.map((e) => [e.day, e]))
  const out: { day: string; entry: StoredDiaryEntry | null }[] = []
  for (let i = days - 1; i >= 0; i--) {
    const day = shiftDay(endDay, -i)
    out.push({ day, entry: byDay.get(day) ?? null })
  }
  return out
}

type NumericField = 'weightKg' | 'sleepHours' | 'energy' | 'stress' | 'soreness' | 'steps' | 'sleepQuality' | 'adherence'

/**
 * Mittelwert eines Feldes über die letzten `days` Tage — NUR über Tage, an
 * denen es erfasst wurde. Ein fehlender Tag zieht den Mittelwert nicht nach
 * unten; er fehlt. `n` sagt, auf wie vielen Tagen der Wert steht.
 */
export function rollingMean(
  entries: StoredDiaryEntry[],
  field: NumericField,
  endDay: string,
  days = 7,
): { mean: number | null; n: number } {
  const values = window(entries, endDay, days)
    .map(({ entry }) => entry?.[field] ?? null)
    .filter((v): v is number => v != null)
  if (values.length === 0) return { mean: null, n: 0 }
  return { mean: values.reduce((a, b) => a + b, 0) / values.length, n: values.length }
}

/** Summe der Tageslasten über die letzten `days` Tage. */
export function loadSum(entries: StoredDiaryEntry[], endDay: string, days = 7): number {
  return window(entries, endDay, days).reduce((sum, { entry }) => sum + (entry ? dayLoad(entry) : 0), 0)
}

/**
 * Lastsumme eines Fensters mit dem, was ihr fehlt. `load` ist null, wenn nichts
 * Bewertetes eine 0 trüge: kein belegter Tag, oder nur Einheiten ohne RPE neben
 * Nullen. `unrated` zählt die Einheiten, die nicht in der Summe stehen.
 */
export function windowLoad(entries: StoredDiaryEntry[], endDay: string, days = 7, busy?: ReadonlySet<string>): { load: number | null; unrated: number; known: number } {
  const unrated = window(entries, endDay, days).reduce((n, { entry }) => n + (entry?.sessions.filter(isRpeMissing).length ?? 0), 0)
  const known = documentedDays(entries, endDay, days, busy)
  const sum = loadSum(entries, endDay, days)
  return { load: sum === 0 && (unrated > 0 || known === 0) ? null : sum, unrated, known }
}

/**
 * Wie viele der Tage bis `endDay` vollständig belegt sind (Einheit mit RPE oder Ruhetag). Eine Summe
 * über weniger Tage ist nur eine Teilsumme und wird so ausgewiesen.
 */
export function documentedDays(entries: StoredDiaryEntry[], endDay: string, days = 7, busy?: ReadonlySet<string>): number {
  return window(loadDiary(entries, busy), endDay, days).filter(({ entry }) => knownDayLoad(entry) != null).length
}

/**
 * Tageslast, soweit bekannt. Kein Eintrag oder eine Einheit ohne RPE heisst
 * unbekannt, nicht 0. Ein Eintrag ohne Einheit kommt hier nur als erklärter
 * Ruhetag an (`loadDiary`).
 */
export function knownDayLoad(entry: StoredDiaryEntry | null | undefined): number | null {
  return !entry || entry.sessions.some(isRpeMissing) ? null : dayLoad(entry)
}

/**
 * Einträge, aus denen Last gelesen werden darf: mit Einheit, oder ausdrücklich
 * als Ruhetag erklärt und ohne Aktivität oder Training an dem Tag (`busy`).
 *
 * Ein Eintrag ohne Einheit und ohne Erklärung ist eine FEHLENDE Angabe, keine
 * Null: das Tagebuch hat vor Version 55 nie nach «kein Training» gefragt.
 */
export function loadDiary(entries: StoredDiaryEntry[], busy: ReadonlySet<string> = new Set()): StoredDiaryEntry[] {
  return entries.filter((e) => e.sessions.length > 0 || (e.restDay === true && !busy.has(e.day)))
}

/** Tage mit importierter Aktivität oder erfasstem Training. */
export function busyDays(...lists: (readonly { day: string }[] | undefined)[]): Set<string> {
  return new Set(lists.flatMap((l) => (l ?? []).map((x) => x.day)))
}

/** Alle belegten Ruhetage: ausdrücklich erklärt und ohne Training (`loadDiary`). */
export function documentedRestDays(entries: StoredDiaryEntry[], busy?: ReadonlySet<string>): Set<string> {
  return new Set(loadDiary(entries, busy).flatMap((e) => (e.sessions.length === 0 ? [e.day] : [])))
}

/** Ruhetage der letzten vier Wochen, die in die Lastwerte eingehen. */
export function restDays(entries: StoredDiaryEntry[], today: string, busy?: ReadonlySet<string>, days = 28): string[] {
  const trusted = loadDiary(entries, busy)
  return window(trusted, closedEnd(trusted, today), days).flatMap(({ day, entry }) => (entry && entry.sessions.length === 0 ? [day] : []))
}

/**
 * Was zum Training eines Tages dasteht. Vier Fälle, die die Oberfläche
 * auseinanderhält:
 *
 *   trained        Einheit (oder Aktivität, erfasstes Training)
 *   rest           erklärter Ruhetag: belegte Null
 *   restOverridden erklärter Ruhetag, aber es gibt Training: das Training gilt
 *   undocumented   nichts zum Training gesagt: unbekannt, nicht 0
 */
export type TrainingDayState = 'trained' | 'rest' | 'restOverridden' | 'undocumented'
export function trainingDayState(entries: StoredDiaryEntry[], day: string, busy: ReadonlySet<string> = new Set()): TrainingDayState {
  const entry = entryOn(entries, day)
  const trained = (entry?.sessions.length ?? 0) > 0 || busy.has(day)
  if (entry?.restDay === true) return trained ? 'restOverridden' : 'rest'
  return trained ? 'trained' : 'undocumented'
}

export interface TrainingDayCounts {
  trained: number
  rest: number
  undocumented: number
}

/** Die Tage eines Fensters nach Zustand; ein aufgehobener Ruhetag ist ein Trainingstag. */
export function countTrainingDays(entries: StoredDiaryEntry[], endDay: string, days: number, busy?: ReadonlySet<string>): TrainingDayCounts {
  const out: TrainingDayCounts = { trained: 0, rest: 0, undocumented: 0 }
  for (const { day } of window(entries, endDay, days)) {
    const state = trainingDayState(entries, day, busy)
    out[state === 'restOverridden' ? 'trained' : state] += 1
  }
  return out
}

/**
 * Letzter abgeschlossene Tag: ohne Einheit und ohne erklärten Ruhetag ist der
 * laufende Tag noch offen (ein Check-in am Morgen sagt nichts über den Nachmittag).
 */
export function closedEnd(entries: StoredDiaryEntry[], today: string): string {
  return entries.some((e) => e.day === today && (e.sessions.length > 0 || e.restDay === true)) ? today : shiftDay(today, -1)
}

/**
 * Mittlere Tageslast über `days` Tage bis `endDay`; null, sobald ein Tag
 * unbekannt ist. Unbekannte Tage sind weder 0 noch der Durchschnitt.
 */
export function fullLoadMean(entries: StoredDiaryEntry[], endDay: string, days: number): number | null {
  let sum = 0
  for (const { entry } of window(entries, endDay, days)) {
    const load = knownDayLoad(entry)
    if (load == null) return null
    sum += load
  }
  return sum / days
}

/** Wochenlast, nur wenn alle sieben Tage bekannt sind. */
export function weekLoad(entries: StoredDiaryEntry[], endDay: string): number | null {
  const mean = fullLoadMean(entries, endDay, 7)
  return mean == null ? null : mean * 7
}

/**
 * Was dem Lastvergleich der letzten vier Wochen fehlt: unbekannte Tage, in
 * wie vielen der Wochen sie liegen und welche es sind (jüngste zuerst). Damit
 * an der Stelle eines Werts steht, warum er fehlt.
 */
export function loadGaps(entries: StoredDiaryEntry[], today: string, busy?: ReadonlySet<string>): { weeks: number; days: number; missing: string[] } {
  const trusted = loadDiary(entries, busy)
  const end = closedEnd(trusted, today)
  const perWeek = [0, 1, 2, 3].map((k) =>
    window(trusted, shiftDay(end, -7 * k), 7).flatMap(({ day, entry }) => (knownDayLoad(entry) == null ? [day] : [])),
  )
  const missing = perWeek.flat().sort().reverse()
  return { weeks: perWeek.filter((w) => w.length > 0).length, days: missing.length, missing }
}

/**
 * Belastungsverhältnis: 7-Tage-Mittel zu 28-Tage-Mittel der Tageslast.
 *
 * Bewusst nur als Zahl, ohne «Korridor». Die Literatur zum acute:chronic
 * workload ratio ist umstritten; als Vorhersage von Verletzungen taugt er
 * nicht. Als Beschreibung — «diese Woche war das 1,4-fache deiner letzten
 * vier» — ist er ehrlich und nützlich. Gerechnet wird nur, wenn alle 28 Tage
 * bis zum letzten abgeschlossenen Tag bekannt sind (`closedEnd`,
 * `knownDayLoad`): ein Ruhetag zählt nur, wenn er erklärt ist.
 */
export const CHRONIC_DAYS = 28
export const ACUTE_DAYS = 7
export function acuteChronic(all: StoredDiaryEntry[], endDay: string, busy?: ReadonlySet<string>): number | null {
  const entries = loadDiary(all, busy)
  const end = closedEnd(entries, endDay)
  const chronic = fullLoadMean(entries, end, CHRONIC_DAYS)
  if (chronic == null || chronic <= 0) return null
  return fullLoadMean(entries, end, ACUTE_DAYS)! / chronic
}

/**
 * Gewichtstrend: Mittel der letzten sieben Tage gegen das Mittel der sieben
 * davor, in kg. Tagesgewichte schwanken um ein bis zwei Kilo durch Wasser
 * und Glykogen — deshalb Mittel gegen Mittel, nie Tag gegen Tag. Null,
 * solange nicht in beiden Fenstern mindestens drei Wägungen liegen.
 */
export const TREND_MIN_POINTS = 3
export function weightTrend(entries: StoredDiaryEntry[], endDay: string): number | null {
  const recent = rollingMean(entries, 'weightKg', endDay, 7)
  const before = rollingMean(entries, 'weightKg', shiftDay(endDay, -7), 7)
  if (recent.n < TREND_MIN_POINTS || before.n < TREND_MIN_POINTS) return null
  if (recent.mean == null || before.mean == null) return null
  return recent.mean - before.mean
}

/**
 * Vollständigkeit: Anteil der Tage im Fenster mit einem Eintrag, der den
 * Kern trägt (Gewicht ODER Schlaf ODER eine Einheit). Ein Tag mit nur einer
 * Notiz zählt nicht als erfasst — sonst wäre die Zahl leicht zu schönen.
 */
export function completeness(entries: StoredDiaryEntry[], endDay: string, days = 14): number {
  const list = window(entries, endDay, days)
  const filled = list.filter(({ entry }) => entry != null && hasCore(entry)).length
  return filled / days
}

export function hasCore(entry: StoredDiaryEntry): boolean {
  return entry.weightKg != null || entry.sleepHours != null || entry.energy != null || entry.sessions.length > 0 || entry.restDay === true
}

/** Ob ein Eintrag überhaupt etwas trägt — leere Einträge werden nicht gespeichert. */
export function isEmptyEntry(entry: StoredDiaryEntry): boolean {
  return (
    entry.weightKg == null &&
    entry.sleepHours == null &&
    entry.sleepQuality == null &&
    entry.energy == null &&
    entry.stress == null &&
    entry.soreness == null &&
    entry.steps == null &&
    entry.adherence == null &&
    entry.sessions.length === 0 &&
    entry.restDay !== true &&
    entry.note.trim() === ''
  )
}
